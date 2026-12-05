// 戦闘の計算だけ（絵と操作は battleui.js）。
// 各人に時間のゲージ（潮が満ちるのを待つ）。たまった人から命令。命令を選ぶあいだ時間は止まる。
import {
  HERO_BASE,
  ITEMS,
  newHero,
  statsOf,
  techsOf,
  gainExp,
} from "./data/rpg.js";

export const HEROES = HERO_BASE;

export const FOES = {
  sunahami: {
    name: "スナハミ",
    hp: 60,
    atk: 12,
    def: 2,
    spd: 0.9,
    kind: "hami",
    color: "#6a4c8c",
    exp: 8,
    gold: 10,
  },
  yuhami: {
    name: "ユウハミ",
    hp: 130,
    atk: 19,
    def: 5,
    spd: 0.85,
    kind: "hami",
    color: "#a2567a",
    exp: 22,
    gold: 24,
  },
  shinhami: {
    name: "シンハミ",
    hp: 1500,
    atk: 60,
    def: 20,
    spd: 0.95,
    kind: "hami",
    color: "#c0473f",
    exp: 260,
    gold: 300,
    big: true,
    all: "大口",
  },
  scout: {
    name: "鯱党の斥候",
    hp: 110,
    atk: 16,
    def: 4,
    spd: 1.0,
    kind: "human",
    color: "#8a3b34",
    exp: 16,
    gold: 20,
  },
  kogashira: {
    name: "鯱党の小頭",
    hp: 760,
    atk: 48,
    def: 16,
    spd: 1.0,
    kind: "human",
    color: "#5a2b4a",
    exp: 120,
    gold: 150,
    big: true,
    all: "なぎ払い",
  },
};

// コボレビ：常火からこぼれた火のかけら。硬く、すばしこく、すぐ逃げる。倒せば経験が多い
FOES.koborebi = {
  name: "コボレビ",
  hp: 5,
  atk: 8,
  def: 0,
  spd: 1.7,
  kind: "spark",
  color: "#f6e7a0",
  exp: 180,
  gold: 5,
  hard: true, // どんな攻めも傷は1（守りを通す技だけ3）
  flee: 3, // 3回動いたら、次に逃げる
};

export const BATTLES = {
  cellar: { foes: ["sunahami", "sunahami"] },
  scouts: { foes: ["scout", "scout", "scout"] },
  // くり返し戦える相手（場面に見えている敵）
  hami_small: { foes: ["sunahami", "sunahami"], rare: { key: "koborebi", rate: 0.12 } },
  hami_pack: { foes: ["sunahami", "yuhami", "sunahami"], rare: { key: "koborebi", rate: 0.15 } },
  kobore: { foes: ["koborebi"] },
  shachi_beach: { foes: ["scout", "scout"] },
  // 腕だめし（強い相手。勝つと良い物が手に入る）
  kogashira: { foes: ["scout", "kogashira", "scout"] },
  nushi: { foes: ["yuhami", "shinhami", "yuhami"] },
};

// 型の相性：しぶきは人に強く、ハミに弱い
const RESIST = { hami: { shibuki: 0.5 }, human: { shibuki: 1.5 } };

const DUO = {
  "hiki+michi": { name: "大潮", note: "敵ぜんぶを叩き、味方も少し立て直す" },
  "hiki+shibuki": {
    name: "返し波",
    note: "敵ぜんぶを強く叩き、相手の手を振り出しに戻す",
  },
  "michi+shibuki": {
    name: "潮けむり",
    note: "敵ぜんぶを叩き、次の一手を外させる",
  },
};
export const TRIO_NAME = "海鳴り";
export const TRIO_NOTE =
  "3人の潮を合わせる大技。敵ぜんぶを強く打つ";

const FILL_MS = 3000; // 速さ1の人のゲージが満ちるまで
const TIDE = { attack: 15, tech: 22, duo: 35 };

function duoKey(a, b) {
  return [HEROES[a].type, HEROES[b].type].sort().join("+");
}
export function duoName(a, b) {
  const d = DUO[duoKey(a, b)];
  return d ? d.name : null;
}
export function duoNote(a, b) {
  const d = DUO[duoKey(a, b)];
  return d ? d.note : "";
}

// roster: 記録にある各人の育ち（s.heroes）。bag: 持ち物（s.items）。どちらも写しを使い、勝ったときだけ書き戻す
export function createBattle(
  partyIds,
  battleId,
  rng = Math.random,
  roster = null,
  bag = null,
) {
  const def = BATTLES[battleId] || BATTLES.cellar;
  const heroes = partyIds
    .filter((id) => HEROES[id])
    .map((id) => {
      const st = (roster && roster[id]) || newHero(id);
      const m = statsOf(id, st);
      return {
        id,
        ...m,
        lv: st.lv,
        hp: Math.max(1, Math.min(m.maxHp, st.hp)), // 倒れたままでも、ふらふらで立つ
        tp: Math.max(0, Math.min(m.maxTp, st.tp)),
        techs: techsOf(id, st.lv),
        gauge: 0,
        guard: 0,
      };
    });
  // まれに、経験の多い相手が混じる（3体のときは最後の1体と入れ替わる）
  const keys = def.foes.slice();
  if (def.rare && rng() < def.rare.rate) {
    if (keys.length >= 3) keys[keys.length - 1] = def.rare.key;
    else keys.push(def.rare.key);
  }
  const foes = keys.map((key, i) => ({
    id: "e" + i,
    key,
    ...FOES[key],
    maxHp: FOES[key].hp,
    gauge: 0,
    miss: false,
    atkMul: 1,
    hurtMul: 1,
  }));
  return {
    id: battleId,
    rng,
    heroes,
    foes,
    bag: { ...(bag || {}) },
    power: 1, // 力水などで上がる、味方の攻めの倍率
    haste: 1, // 早潮の薬で上がる、味方のゲージの速さの倍率
    tide: 0, // 潮位。満ちると3人技
    active: null, // 命令を待っている人
    result: null, // "win" | "lose"
    reward: {
      exp: foes.reduce((n, f) => n + f.exp, 0),
      gold: foes.reduce((n, f) => n + f.gold, 0),
    },
    events: [], // 絵の側が読んで消す：{kind, side, index, amount, text}
  };
}

const alive = (list) => list.filter((u) => u.hp > 0);

function judge(b) {
  if (alive(b.foes).length === 0) b.result = "win";
  else if (alive(b.heroes).length === 0) b.result = "lose";
  if (b.result) b.active = null;
}

function vary(b) {
  return 0.9 + 0.2 * b.rng();
}

function hitFoe(b, index, power, type, pierce = false) {
  const f = b.foes[index];
  if (!f || f.hp <= 0) return;
  const res = (RESIST[f.kind] && RESIST[f.kind][type]) || 1;
  const cut = pierce ? 0 : f.def / 2;
  const amount = f.hard
    ? pierce
      ? 3
      : 1
    : Math.max(1, Math.round(power * b.power * res * f.hurtMul * vary(b) - cut));
  f.hp = Math.max(0, f.hp - amount);
  b.events.push({
    kind: "hit",
    side: "foe",
    index,
    amount,
    weak: res > 1,
    dull: res < 1,
  });
}

function hitAllFoes(b, power, type) {
  b.foes.forEach((f, i) => f.hp > 0 && hitFoe(b, i, power, type));
}

function healAll(b, rate, revive = false) {
  b.heroes.forEach((h, i) => {
    if (h.hp <= 0 && !revive) return;
    const amount = Math.min(h.maxHp - h.hp, Math.round(h.maxHp * rate));
    if (amount <= 0) return;
    h.hp += amount;
    b.events.push({ kind: "heal", side: "hero", index: i, amount });
  });
}

function foeTurn(b, f) {
  f.gauge = 0;
  if (f.flee) {
    f.fleeT = (f.fleeT || 0) + 1;
    if (f.fleeT > f.flee) {
      // 逃げた。経験もお金も残さない
      f.hp = 0;
      f.fled = true;
      b.reward.exp -= f.exp;
      b.reward.gold -= f.gold;
      b.events.push({ kind: "name", text: f.name + "は逃げた" });
      return;
    }
  }
  const targets = alive(b.heroes);
  if (!targets.length) return;
  const wall = targets.find((h) => h.guard > 0);
  const h =
    wall ||
    targets[Math.min(targets.length - 1, Math.floor(b.rng() * targets.length))];
  const index = b.heroes.indexOf(h);
  // 大きな相手は、3手に1度、味方ぜんぶを打つ
  f.turns = (f.turns || 0) + 1;
  if (f.all && f.turns % 3 === 0 && !f.miss) {
    b.events.push({ kind: "name", text: f.all });
    for (const t of targets) {
      const i = b.heroes.indexOf(t);
      let dmg = Math.max(1, Math.round(f.atk * 0.75 * f.atkMul * vary(b) - t.def / 2));
      if (t.guard > 0) dmg = Math.max(1, Math.round(dmg / 2));
      t.hp = Math.max(0, t.hp - dmg);
      if (t.hp === 0) {
        t.gauge = 0;
        t.guard = 0;
      }
      b.events.push({ kind: "hit", side: "hero", index: i, amount: dmg, by: b.foes.indexOf(f) });
    }
    return;
  }
  if (wall) wall.guard -= 1;
  if (f.miss) {
    f.miss = false;
    b.events.push({ kind: "miss", side: "hero", index });
    return;
  }
  let amount = Math.max(1, Math.round(f.atk * f.atkMul * vary(b) - h.def / 2));
  if (wall) amount = Math.max(1, Math.round(amount / 2));
  h.hp = Math.max(0, h.hp - amount);
  if (h.hp === 0) {
    h.gauge = 0;
    h.guard = 0;
  }
  b.events.push({
    kind: "hit",
    side: "hero",
    index,
    amount,
    by: b.foes.indexOf(f),
  });
}

export function tick(b, dtMs) {
  if (b.result) return;
  if (!b.active) {
    for (const u of alive(b.heroes))
      u.gauge = Math.min(100, u.gauge + (u.spd * b.haste * dtMs * 100) / FILL_MS);
    for (const f of alive(b.foes)) {
      f.gauge = Math.min(100, f.gauge + (f.spd * dtMs * 100) / FILL_MS);
      if (f.gauge >= 100) {
        foeTurn(b, f);
        judge(b);
        if (b.result) return;
      }
    }
  }
  if (!b.active) {
    // 「まつ」を選んだ人は、ゲージを満たしたまま仲間を待つ。待っていない人が先に動く
    const full = alive(b.heroes).filter((h) => h.gauge >= 100);
    const ready = full.find((h) => !h.hold);
    if (ready) b.active = ready.id;
    else if (full.length && full.length === alive(b.heroes).length) {
      // みんな満ちて待っている。待ちを解いて、最初の人に戻す
      for (const h of full) h.hold = false;
      b.active = full[0].id;
    }
  }
}

// いま命令できること
export function commands(b) {
  const me = b.heroes.find((h) => h.id === b.active);
  if (!me || b.result)
    return {
      attack: false,
      tech: null,
      techs: [],
      items: [],
      duo: [],
      trio: false,
      wait: false,
    };
  const ready = alive(b.heroes).filter((h) => h.id !== me.id && h.gauge >= 100);
  return {
    attack: true,
    tech: me.techs[0] ? me.techs[0].name : null,
    techs: me.techs.map((t) => ({
      id: t.id,
      name: t.name,
      tp: t.tp,
      note: t.note,
      ok: me.tp >= t.tp,
      needsTarget: !!t.eff.one,
    })),
    items: Object.keys(ITEMS)
      .filter((k) => (b.bag[k] || 0) > 0 && !ITEMS[k].fieldOnly)
      .map((k) => {
        const e = ITEMS[k].eff;
        const needsHero = !(e.allHp || e.bomb || e.smoke || e.power || e.haste);
        return {
          key: k,
          name: ITEMS[k].name,
          note: ITEMS[k].note,
          count: b.bag[k],
          needsHero,
        };
      }),
    // 待てるのは、まだゲージの満ちていない仲間がいるときだけ
    wait: alive(b.heroes).some((h) => h.id !== me.id && h.gauge < 100),
    duo: ready
      .filter((h) => duoName(me.id, h.id))
      .map((h) => ({ partner: h.id, name: duoName(me.id, h.id) })),
    trio:
      b.heroes.length >= 3 &&
      alive(b.heroes).length === b.heroes.length &&
      ready.length >= 2 &&
      b.tide >= 100,
  };
}

function useTech(b, me, t, target) {
  const e = t.eff;
  me.tp -= t.tp;
  b.events.push({ kind: "name", text: t.name });
  const firstFoe = b.foes.findIndex((f) => f.hp > 0);
  if (e.one) {
    const j = b.foes[target] && b.foes[target].hp > 0 ? target : firstFoe;
    hitFoe(b, j, me.atk * e.one, e.type, !!e.pierce);
    if (e.blind && b.foes[j]) b.foes[j].miss = true;
  }
  if (e.all) hitAllFoes(b, me.atk * e.all, e.type);
  if (e.slow) for (const f of b.foes) f.gauge = Math.max(0, f.gauge - e.slow);
  if (e.reset) for (const f of b.foes) f.gauge = 0;
  if (e.atkDown)
    for (const f of b.foes) f.atkMul = Math.min(f.atkMul, e.atkDown);
  if (e.defDown)
    for (const f of b.foes) f.hurtMul = Math.max(f.hurtMul, e.defDown);
  if (e.heal) healAll(b, e.heal, !!e.revive);
  if (e.haste)
    for (const h of alive(b.heroes))
      if (h !== me) h.gauge = Math.min(100, h.gauge + e.haste);
  if (e.guard) me.guard = e.guard;
}

function useItemInBattle(b, key, index) {
  const it = ITEMS[key];
  if (!it || !(b.bag[key] > 0)) return false;
  const e = it.eff;
  const h = b.heroes[index];
  if (e.bomb) {
    b.foes.forEach((f, i) => {
      if (f.hp <= 0) return;
      const dmg = f.hard ? 1 : e.bomb;
      f.hp = Math.max(0, f.hp - dmg);
      b.events.push({ kind: "hit", side: "foe", index: i, amount: dmg });
    });
  } else if (e.smoke) {
    for (const f of b.foes) f.miss = true;
  } else if (e.power) {
    if (b.power >= e.power) return false;
    b.power = e.power;
  } else if (e.haste) {
    if (b.haste >= e.haste) return false;
    b.haste = e.haste;
  } else if (e.allHp) {
    b.heroes.forEach((u, i) => {
      if (u.hp <= 0) return;
      const amount = Math.min(u.maxHp - u.hp, e.allHp);
      u.hp += amount;
      b.events.push({ kind: "heal", side: "hero", index: i, amount });
    });
  } else if (!h) return false;
  else if (e.revive) {
    if (h.hp > 0) return false;
    h.hp = Math.max(1, Math.round(h.maxHp * e.revive));
    b.events.push({ kind: "heal", side: "hero", index, amount: h.hp });
  } else if (e.hp) {
    if (h.hp <= 0) return false;
    const amount = Math.min(h.maxHp - h.hp, e.hp);
    h.hp += amount;
    b.events.push({ kind: "heal", side: "hero", index, amount });
  } else if (e.tp) {
    if (h.hp <= 0) return false;
    const amount = Math.min(h.maxTp - h.tp, e.tp);
    h.tp += amount;
    b.events.push({ kind: "heal", side: "hero", index, amount });
  } else return false;
  b.bag[key] -= 1;
  b.events.push({ kind: "name", text: it.name });
  return true;
}

export function act(b, cmd) {
  const me = b.heroes.find((h) => h.id === b.active);
  if (!me || b.result) return false;
  const c = commands(b);
  const firstFoe = b.foes.findIndex((f) => f.hp > 0);
  if (cmd.type === "wait") {
    // 手を出さずに仲間のゲージを待つ。そのあいだ、敵は動く
    if (!c.wait) return false;
    me.hold = true;
    b.active = null;
    return true;
  }
  for (const h of b.heroes) h.hold = false;
  if (cmd.type === "trio" && c.trio) {
    const power = b.heroes.reduce((n, h) => n + h.atk, 0) * 1.5;
    b.events.push({ kind: "name", text: TRIO_NAME });
    hitAllFoes(b, power, "all");
    for (const f of b.foes) f.gauge = 0;
    for (const h of b.heroes) h.gauge = 0;
    b.tide = 0;
  } else if (
    cmd.type === "duo" &&
    c.duo.some((d) => d.partner === cmd.partner)
  ) {
    const mate = b.heroes.find((h) => h.id === cmd.partner);
    const key = duoKey(me.id, mate.id);
    const sum = me.atk + mate.atk;
    b.events.push({ kind: "name", text: DUO[key].name });
    if (key === "hiki+michi") {
      hitAllFoes(b, sum * 0.9, "all");
      healAll(b, 0.2);
    } else if (key === "hiki+shibuki") {
      hitAllFoes(b, sum * 1.2, "all");
      for (const f of b.foes) f.gauge = 0;
    } else {
      hitAllFoes(b, sum * 0.8, "all");
      for (const f of b.foes) f.miss = true;
    }
    mate.gauge = 0;
    b.tide = Math.min(100, b.tide + TIDE.duo);
  } else if (cmd.type === "tech") {
    const t = me.techs.find((x) => x.id === cmd.id) || me.techs[0];
    if (!t || me.tp < t.tp) return false;
    useTech(b, me, t, cmd.target);
    b.tide = Math.min(100, b.tide + TIDE.tech);
  } else if (cmd.type === "item") {
    if (!useItemInBattle(b, cmd.key, cmd.target)) return false;
  } else {
    const t =
      b.foes[cmd.target] && b.foes[cmd.target].hp > 0 ? cmd.target : firstFoe;
    hitFoe(b, t, me.atk, "plain");
    b.tide = Math.min(100, b.tide + TIDE.attack);
  }
  me.gauge = 0;
  b.active = null;
  judge(b);
  return true;
}

// 勝ったあと：体力・わざの力・持ち物・お金・経験を記録へ書き戻す。上がった Lv と覚えたわざを返す
export function settle(b, s) {
  if (b.result !== "win") return [];
  s.gold = (s.gold || 0) + b.reward.gold;
  for (const k of Object.keys(ITEMS))
    if (k in s.items || k in b.bag) s.items[k] = b.bag[k] || 0;
  const report = [];
  for (const h of b.heroes) {
    const st = s.heroes[h.id];
    if (!st) continue;
    st.hp = h.hp;
    st.tp = h.tp;
    const up = gainExp(h.id, st, b.reward.exp);
    report.push({ id: h.id, name: h.name, lv: st.lv, ...up });
  }
  // ひかえの仲間にも同じだけ経験が入る（入れ替えたときに置いていかれないように）
  for (const id of s.party || []) {
    if (b.heroes.some((h) => h.id === id) || !s.heroes[id] || !HEROES[id]) continue;
    const up = gainExp(id, s.heroes[id], b.reward.exp);
    if (up.levels) report.push({ id, name: HEROES[id].name, lv: s.heroes[id].lv, ...up });
  }
  return report;
}
