// 戦いの難しさの試算。 node tools/balance.mjs で表を出す（ node tools/balance.mjs 50 で各50回 ）。
// 一部だけ見る時は node tools/balance.mjs 50 x_kane,isari（名前の頭でもよい：x_）
// 決まりは docs/2026-12-06-敵と遭遇-設計.md の1章：
//   力押し@推奨Lv 7割以上 ／ 力押し@推奨Lv−2 3割以下（雑魚は5割以下） ／ 役割@推奨Lv−2 7割以上
//   筋の戦い（cellar / scouts）は物語の入口。下のLvで負けることは求めず、
//   逆に「Lv1・初期装備・持ち物なし・力押し」で7割以上勝てることを確かめる
import { pathToFileURL } from "node:url";
import {
  createBattle,
  tick,
  commands,
  act,
  BATTLES,
  FOES,
} from "../src/battle.js";
import { newHero, statsOf, equipBest, HERO_BASE } from "../src/data/rpg.js";

export const PARTY = ["nagi", "sayo", "hayase"];
// 持ち物の前提。回復の道具を高くしたので少なめ（買えば 干し魚20×2＋潮飴45＋気つけ草100＋火薬玉50＋煙玉55＝290銭）
export const BAG = { hoshiuo: 2, shioame: 1, kitsuke: 1, kayaku: 1, kemuri: 1 };
// 筋の戦いに入るときの顔ぶれ（物語のとおり）
export const STORY = {
  cellar: ["nagi", "sayo"],
  scouts: ["nagi", "sayo", "hayase"],
};

// 戦いの種類（目安の厳しさを決める）。設計書3章の表と同じ
export const KIND = {
  cellar: "筋",
  hami_small: "雑魚",
  cellar_shell: "雑魚",
  cellar_shadow: "雑魚",
  cellar_jar: "強め",
  nushi: "腕だめし",
  kure: "腕だめし",
  mio_kui: "強め",
  chika_jar: "雑魚",
  chika_mist: "雑魚",
  kagiban: "腕だめし",
  dock_mud: "雑魚",
  dock_glow: "雑魚",
  funakui: "腕だめし",
  kane_still: "雑魚",
  kane_mist: "雑魚",
  kagenui: "腕だめし",
  kako_steam: "雑魚",
  kako_rock: "雑魚",
  saka_wish: "強め",
  hainushi: "腕だめし",
  yumi_kiri: "強め",
  tani_kaname: "強め",
  n_kiri: "強め",
  tani_yobu: "強め",
  tou_peb: "雑魚",
  tou_root: "雑魚",
  iwa_root: "強め",
  kuzurenushi: "腕だめし",
  kare_heat: "雑魚",
  kare_salt: "雑魚",
  kare_wish: "強め",
  izuminushi: "腕だめし",
  toki_leaf: "雑魚",
  toki_frost: "雑魚",
  uronushi: "腕だめし",
  chin_bi: "雑魚",
  chin_ito: "雑魚",
  tsuribikui: "腕だめし",
  z_hari: "雑魚",
  kane_hari: "強め",
  hari_nushi: "2人",
  x_kane: "組", // 回復役のいない、決まった3人。力押しの代わりに「素直」で見る（2人の戦いと同じ）
  x_shin: "組",
  x_ito: "道", // 育てに戻れない一本道の途中。下のLvで負けることは求めない
  isari: "背",
  scouts: "筋",
  shachi_beach: "雑魚",
  raid_shield: "雑魚",
  raid_drum: "強め",
  kogashira: "腕だめし",
  iso_crab: "雑魚",
  iso_bird: "雑魚",
  hami_pack: "雑魚",
  hami_call: "強め",
  sea_toge: "雑魚",
  sea_mix: "雑魚",
  dusk_yodomi: "雑魚",
};

export const seeded =
  (seed = 1) =>
  () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

// その時点で店で買える装備
export function gearFor(rec) {
  if (rec >= 31) return ["hakuto2", "yumi2", "tsuchi2", "tsuru1", "ono1", "suzu1", "yoroi2", "yoroi3", "yoroi3"];
  if (rec >= 5) return ["hakuto2", "yumi2", "tsuchi2", "yoroi2", "yoroi3"];
  if (rec >= 3) return ["hakuto1", "yumi1", "tsuchi1", "yoroi1"];
  return [];
}

// 物語の途中で必ず手に入る玉。[玉, 通す人, 手に入ったあとの推奨Lv]
// 寄り道の玉（潮玉・笛）と二つ名は入れない（balance-beads.mjs で別に見る）
export const STORY_BEADS = [
  ["kai", "nagi", 3],
  ["issen", "nagi", 8],
  ["kugi", "hayase", 11],
  ["suzu", "sayo", 14],
  ["yuno", "sayo", 17],
  ["neishi", "hayase", 20],
  ["shio", "nagi", 23],
];
// 顔ぶれの決まった戦い（8章の父とナギ）は、その2人で戦う
const teamOf = (id) => BATTLES[id].team || PARTY;
// 玉の育ち：手に入れてから推奨Lvが3上がれば中、9上がれば大とみなす
export function storyBeads(heroes, rec) {
  for (const [id, who, at] of STORY_BEADS) {
    if (rec < at) continue;
    const st = heroes[who];
    if (!st) continue; // その戦いに出ない人の玉
    if (!st.beads) st.beads = [];
    const slots = st.lv >= 24 ? 4 : st.lv >= 12 ? 3 : 2;
    if (st.beads.length < slots) st.beads.push({ id, pts: rec - at >= 9 ? 36 : rec - at >= 3 ? 12 : 0 });
  }
}

// Lv と装備をそろえた3人（全快）。その章までの玉を通してある
export function makeParty(lv, rec, ids = PARTY) {
  const s = { party: ids.slice(), heroes: {}, items: {}, flags: {} };
  for (const id of ids) {
    s.heroes[id] = newHero(id);
    s.heroes[id].lv = Math.max(1, lv);
  }
  for (const k of gearFor(rec)) s.items[k] = 1;
  equipBest(s);
  storyBeads(s.heroes, rec);
  for (const id of ids) {
    const m = statsOf(id, s.heroes[id]);
    s.heroes[id].hp = m.maxHp;
    s.heroes[id].tp = m.maxTp;
  }
  return s.heroes;
}

const ratio = (h) => h.hp / h.maxHp;

function view(b) {
  const c = commands(b);
  const me = b.heroes.find((h) => h.id === b.active);
  const live = b.heroes.filter((h) => h.hp > 0);
  return {
    c,
    me,
    live,
    down: b.heroes.find((h) => h.hp <= 0),
    worst: live.reduce((a, h) => (ratio(h) < ratio(a) ? h : a), live[0]),
    foes: b.foes.map((f, i) => ({ f, i })).filter((x) => x.f.hp > 0),
    tech: (id) => c.techs.find((t) => t.id === id && t.ok),
    has: (k) => (b.bag[k] || 0) > 0,
    at: (h) => b.heroes.indexOf(h),
  };
}

// 力押し：たたかう連打（生きている先頭の敵）。体力が減ったら回復の道具か満ち笛だけ
export function brute(b) {
  const v = view(b);
  if (v.down && v.has("kitsuke"))
    return { type: "item", key: "kitsuke", target: v.at(v.down) };
  if (ratio(v.worst) < 0.5) {
    if (v.me.id === "sayo" && v.tech("michibue"))
      return { type: "tech", id: "michibue" };
    if (ratio(v.worst) < 0.45 && v.has("hoshiuo"))
      return { type: "item", key: "hoshiuo", target: v.at(v.worst) };
  }
  return { type: "attack", target: v.foes[0].i };
}

// 素直：たたかうと、「まつ」→2人技だけ。2人だけの戦い（回復役がいない）は、力押しの代わりにこれで見る
export function simple(b) {
  const v = view(b);
  if (v.down && v.has("kitsuke")) return { type: "item", key: "kitsuke", target: v.at(v.down) };
  if (ratio(v.worst) < 0.5) {
    if (v.tech("nigirimeshi")) return { type: "tech", id: "nigirimeshi" };
    if (v.has("hoshiuo")) return { type: "item", key: "hoshiuo", target: v.at(v.worst) };
  }
  if (v.c.duo.length) return { type: "duo", partner: v.c.duo[0].partner, key: v.c.duo[0].key };
  if (v.c.wait && v.live.some((h) => h !== v.me && h.gauge >= 45 && h.gauge < 100)) return { type: "wait" };
  return { type: "attack", target: v.foes[0].i };
}

// イサリ：灯が明るくなったら、みんなで背を向ける。ほかは元の打ち手のまま
export const turned = (policy) => (b) => (commands(b).back ? { type: "back" } : policy(b));

// 役割を組む：くせに合わせて動く
export function roles(b) {
  const v = view(b);
  const { c, me, live, foes } = v;
  const n = foes.length;
  const T = (id, target) => ({ type: "tech", id, target });
  const coverUp = foes.some((x) => x.f.cover);
  const big = foes.some((x) => x.f.big);

  // 起こす・立て直す
  if (v.down) {
    if (me.id === "sayo" && v.tech("omichi")) return T("omichi");
    if (v.has("kitsuke"))
      return { type: "item", key: "kitsuke", target: v.at(v.down) };
  }
  const low = live.filter((h) => ratio(h) < 0.5).length;
  if (me.id === "sayo" && low) {
    if (low >= 2 && v.tech("omichi")) return T("omichi");
    if (v.tech("michibue")) return T("michibue");
    if (v.has("shioame"))
      return { type: "item", key: "shioame", target: v.at(me) };
  }
  if (ratio(v.worst) < 0.35 && v.has("hoshiuo"))
    return { type: "item", key: "hoshiuo", target: v.at(v.worst) };

  // 溜めには、目くらまし・かばう・遅らせ
  const charger = foes.find((x) => x.f.charging && !x.f.miss);
  const guarded = live.some((h) => h.guard > 0);
  if (charger && !guarded) {
    if (me.id === "sayo" && v.tech("hiya") && !coverUp)
      return T("hiya", charger.i);
    if (me.id === "hayase" && v.tech("niodachi")) return T("niodachi");
    const smoke = c.duo.find((d) => d.name === "潮けむり");
    if (smoke) return { type: "duo", partner: smoke.partner, key: smoke.key };
    if (v.has("kemuri")) return { type: "item", key: "kemuri" };
    if (me.id === "nagi" && v.tech("hikinami") && charger.f.gauge >= 40)
      return T("hikinami");
  }

  if (c.trio) return { type: "trio" };

  // 4章からの仲間：止める・縛る・受ける
  if (me.id === "tsugumi") {
    if (charger && v.tech("tomesuzu")) return T("tomesuzu", charger.i);
    if (big && v.tech("yoin") && foes.some((x) => x.f.hurtMul < 1.5)) return T("yoin");
    if (n >= 2 && v.tech("yunagi") && foes.some((x) => !(x.f.slowT > 0))) return T("yunagi");
  }
  if (me.id === "migiwa") {
    if (charger && v.tech("moyai")) return T("moyai", charger.i);
    if (n >= 2 && v.tech("nageono")) return T("nageono", foes[0].i);
  }
  if (me.id === "ganji") {
    if (charger && !guarded && v.tech("migawari")) return T("migawari");
    if (!(b.wallN > 0) && v.tech("ishigaki")) return T("ishigaki");
  }

  // 硝子の殻：閉じているあいだは2人技を待って割り、割れているあいだに重い一撃
  const shut = foes.find((x) => x.f.shell);
  if (shut) {
    const open = !shut.f.shellOn;
    const duo = c.duo.find((d) => d.name === "潮あかり");
    const guard = live.some((h) => h.guard > 0);
    if (ratio(v.worst) < 0.45 && v.tech("nigirimeshi")) return T("nigirimeshi");
    if (charger && me.id === "touma" && !guard && v.tech("ban")) return T("ban");
    if (duo && !open) return { type: "duo", partner: duo.partner, key: duo.key };
    if (!open && c.wait) return { type: "wait" };
    if (me.id === "nagi" && open && v.tech("nagibarai")) return T("nagibarai", shut.i);
    if (me.id === "nagi" && open && v.tech("issen")) return T("issen", shut.i);
    if (me.id === "touma" && open && v.tech("hikkake")) return T("hikkake", shut.i);
    if (duo) return { type: "duo", partner: duo.partner, key: duo.key };
  }

  // 弱らせてから重い一撃
  if (
    me.id === "nagi" &&
    v.tech("sokobiki") &&
    (n >= 2 || big) &&
    foes.some((x) => x.f.atkMul > 0.75)
  )
    return T("sokobiki");
  if (
    me.id === "hayase" &&
    v.tech("jinarashi") &&
    (n >= 2 || big) &&
    foes.some((x) => x.f.hurtMul < 1.3)
  )
    return T("jinarashi");
  // 火薬玉は守りを無視する。数がいるうちに投げる
  if (
    n >= 2 &&
    v.has("kayaku") &&
    foes.filter((x) => x.f.hp > 30 && !x.f.hard).length >= 2
  )
    return { type: "item", key: "kayaku" };

  // まつ→2人技（敵ぜんぶに届く。盾持ちにも、鳥にも、硬い殻にも効く）
  if (c.duo.length) {
    const hurt = live.some((h) => ratio(h) < 0.7);
    const order = hurt
      ? ["返し波", "大潮", "潮けむり"]
      : ["返し波", "潮けむり", "大潮"];
    const pick = order
      .map((name) => c.duo.find((d) => d.name === name))
      .find(Boolean) || c.duo[0];
    return { type: "duo", partner: pick.partner, key: pick.key };
  }
  if (c.wait && live.some((h) => h !== me && h.gauge >= 45 && h.gauge < 100))
    return { type: "wait" };

  // ひとりで動くとき。先に倒す相手：呼び手 → 鼓手 → 盾持ち → 溜め → 狙い撃ち → 体力の低い順
  const rank = (f) =>
    f.heals
      ? 0
      : f.drum
        ? 1
        : f.cover
          ? 2
          : f.pattern && f.pattern.includes("charge")
            ? 3
            : f.aim
              ? 4
              : 5;
  const sorted = foes
    .slice()
    .sort((a, b2) => rank(a.f) - rank(b2.f) || a.f.hp - b2.f.hp);
  const tgt = sorted[0];
  if (me.id === "migiwa" && v.tech("nicho")) return T("nicho", tgt.i);
  if (me.id === "homura" && v.tech("hikaki")) return T("hikaki", tgt.i);
  if (me.id === "ganji" && ratio(me) < 0.6 && v.tech("kaeshiishi")) return T("kaeshiishi", tgt.i);
  const near = me.id !== "sayo";
  const unsafe = (x) => near && (x.f.fly || x.f.thorn);
  const hard = tgt.f.def >= 14;
  const human = foes.every((x) => x.f.kind !== "hami");
  if (me.id === "nagi") {
    if (hard && v.tech("nagibarai")) return T("nagibarai", tgt.i);
    if (n >= 3 && v.tech("uzumaki")) return T("uzumaki");
    if ((hard || unsafe(tgt) || tgt.f.hp > me.atk) && v.tech("issen"))
      return T("issen", tgt.i);
    if (n >= 2 && v.tech("hikinami") && (unsafe(tgt) || coverUp))
      return T("hikinami");
  }
  if (me.id === "hayase") {
    if (
      n >= 2 &&
      human &&
      v.tech("shibukiuchi") &&
      (coverUp || n >= 3 || unsafe(tgt))
    )
      return T("shibukiuchi");
    if ((hard || tgt.f.hp > me.atk * 2) && v.tech("iwakudaki"))
      return T("iwakudaki", tgt.i);
    if ((hard || unsafe(tgt) || tgt.f.hp > me.atk) && v.tech("kuiuchi"))
      return T("kuiuchi", tgt.i);
  }
  if (me.id === "sayo") {
    if (n >= 2 && me.tp >= 21 && v.tech("yanoame")) return T("yanoame");
    if (me.tp >= 13 && v.tech("hiya") && !coverUp) return T("hiya", tgt.i);
  }
  // わざの力が尽きたら潮飴（サヨの分を1つ残す）
  if (near && me.tp < 5 && (b.bag.shioame || 0) > 1 && (hard || unsafe(tgt)))
    return { type: "item", key: "shioame", target: v.at(me) };
  const safe = sorted.find((x) => !unsafe(x));
  return { type: "attack", target: (unsafe(tgt) && safe ? safe : tgt).i };
}

// 1戦。勝てば "win"。長引いたら負けに数える
export function fight(id, lv, policy, seed, extra = {}) {
  const rec = BATTLES[id].rec;
  const team = teamOf(id);
  const guest = team.some((h) => !HERO_BASE[h] || HERO_BASE[h].guest); // 8章の父は、記録を持たない客
  const b = createBattle(team, id, seeded(seed), makeParty(lv, rec, guest ? PARTY : team), BAG, extra);
  for (let i = 0; i < 40000 && !b.result; i++) {
    tick(b, 50);
    if (!b.active) continue;
    if (!act(b, policy(b)))
      act(b, { type: "attack", target: b.foes.findIndex((f) => f.hp > 0) });
    b.events.length = 0;
  }
  return b.result || "lose";
}

export function rate(id, lv, policy, n = 20, extra = {}) {
  let win = 0;
  for (let k = 1; k <= n; k++)
    if (fight(id, lv, policy, k * 7919 + 13, extra) === "win") win++;
  return win / n;
}

// 物語の入口：Lv1・初期装備・持ち物なし・力押しで勝てる割合
export function entryRate(id, n = 20) {
  let win = 0;
  for (let k = 1; k <= n; k++) {
    const b = createBattle(STORY[id], id, seeded(k * 7919 + 13), null, {});
    for (let i = 0; i < 40000 && !b.result; i++) {
      tick(b, 50);
      if (!b.active) continue;
      if (!act(b, brute(b)))
        act(b, { type: "attack", target: b.foes.findIndex((f) => f.hp > 0) });
      b.events.length = 0;
    }
    if (b.result === "win") win++;
  }
  return win / n;
}

function table(n, only) {
  const pct = (x) =>
    x === null ? "  —" : String(Math.round(x * 100)).padStart(3) + "%";
  const lines = [];
  lines.push(
    `各${n}回。装備＝その時点で店で買える物。玉＝その章までに物語で手に入る物。道具＝干し魚2・潮飴1・気つけ草1・火薬玉1・煙玉1`,
  );
  lines.push(
    "id             種類     推奨  力押し@推奨  力押し@−2  役割@−2   判定",
  );
  let bad = 0;
  for (const id of Object.keys(KIND)) {
    if (only && !only.some((k) => id.startsWith(k))) continue;
    const rec = BATTLES[id].rec;
    const lo = Math.max(1, rec - 2);
    const same = lo === rec; // 推奨Lv1 は、これより下が無い
    // イサリだけは、左＝背を向ける力押し、まんなか＝一度も背を向けない力押し（負けてよい）、右＝背を向ける役割
    const back = KIND[id] === "背";
    const a = rate(id, rec, KIND[id] === "2人" || KIND[id] === "組" ? simple : back ? turned(brute) : brute, n);
    const bLow = same ? null : rate(id, back ? rec : lo, brute, n);
    const r = rate(id, lo, back ? turned(roles) : roles, n);
    const story = KIND[id] === "筋";
    const road = KIND[id] === "道";
    const cap = KIND[id] === "雑魚" ? 0.5 : 0.3;
    const entry = story ? entryRate(id, n) : null;
    const ok =
      a >= 0.7 && r >= 0.7 && (story ? entry >= 0.7 : same || road || bLow <= cap);
    if (!ok) bad++;
    const note = story
      ? `（入口：Lv1・持ち物なし・${STORY[id].length}人の力押し ${pct(entry).trim()}）`
      : same
        ? "（下のLvなし）"
        : rec - lo < 2
          ? `（Lv${lo}で試算）`
          : "";
    lines.push(
      `${id.padEnd(14)} ${KIND[id].padEnd(4, "　")} ${String(rec).padStart(3)}   ${pct(a)}        ${pct(bLow)}       ${pct(r)}     ${ok ? "○" : "×"}${note}`,
    );
  }
  lines.push(bad ? `目安の外：${bad}戦` : "ぜんぶ目安の内");
  lines.push("");
  lines.push("敵の数字");
  lines.push("key          名前            体力  攻め  守り  速さ  経験  お金");
  for (const [k, f] of Object.entries(FOES))
    lines.push(
      `${k.padEnd(12)} ${f.name.padEnd(8, "　")} ${String(f.hp).padStart(5)} ${String(f.atk).padStart(5)} ${String(f.def).padStart(5)} ${String(f.spd).padStart(5)} ${String(f.exp).padStart(5)} ${String(f.gold).padStart(5)}`,
    );
  return lines.join("\n");
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  console.log(table(Number(process.argv[2]) || 20, process.argv[3] ? process.argv[3].split(",") : null));
}
