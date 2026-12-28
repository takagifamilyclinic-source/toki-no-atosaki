// 戦闘の絵と操作。計算は battle.js。場面の絵の上に重ねて描く。
import { HONE } from "./data/hone.js";
import { newTeki, susumuTeki, utareTeki, tsuyosa, teOf, hazu, eOf, takasa, sorou, okuTeki, sugata, kietaka } from "./teki.js";
import { MINNA, miOf, drawTekiFx } from "./tekifx.js";
import { sfx, duck } from "./sound.js";
import { HIT_SE, KIND_SE, LEAD } from "./data/tunes.js";
// 画面の下に窓を置く：左が命令、右が仲間の体力・わざの力・ゲージ。
import {
  createBattle,
  tick,
  commands,
  act,
  settle,
  TRIO_NAME,
  TRIO_NOTE,
  TRIOS,
  trioInfo,
  duoNote,
  HEROES,
  formOf,
  reach,
  teamFor,
  nokori,
} from "./battle.js";
import { BATTLES } from "./battle.js";
import { drawMaku, drawTodome, newHaku } from "./hakuryoku.js";
import { MONEY, TECHS } from "./data/rpg.js";
import { person, CHARA, inWater } from "./render.js";
import { SCENES } from "./data/scenes.js";
import { drawArt, drawWhite, coming } from "./art.js";
import { drawCel, blowCel } from "./motion.js";
import { TINT, linkPlan, runRate, runCel, crescent, drawMotif } from "./linkfx.js";
import { W, H } from "./data/world.js";
import { OX, HL, nuru } from "./haba.js";
import { kaku } from "./ji.js";
import { drawShina } from "./shina.js";
import { newIsari, stepIsari, drawIsari, drawLamp, drawTide, drawFather, wade, hear } from "./isari.js";

const heroPos = (i) => ({ x: 380 - i * 125, y: 452 + i * 36 });
let form = [];
const foePos = (j) => form[j] || { x: 800 + j * 150, y: 452 + (j % 2) * 34 };
const PANEL_Y = 548;
// 下の窓。広い画面では、左右へ HL ずつ広げる
const CMD = { get x() { return 16 - HL; }, y: PANEL_Y, w: 424, h: 164 };
const STAT = { get x() { return 450 - HL; }, y: PANEL_Y, get w() { return 814 + 2 * HL; }, h: 164 };

// わざ・道具の名前 → 演出の種類
const FX = {
  引き波: "wave",
  底引き: "wave",
  渦巻き: "swirl",
  一閃: "slash2",
  通し突き: "slash2",
  散らし矢: "fire",
  凪払い: "slash2",
  満ち笛: "heal",
  大満ち: "heal",
  火矢: "fire",
  矢の雨: "rain",
  追い潮: "buff",
  しぶき打ち: "smash",
  杭打ち: "smash",
  地ならし: "quake",
  岩砕き: "smash2",
  かばう: "guard",
  大潮: "wave",
  返し波: "wave",
  潮けむり: "smoke",
  火薬玉: "boom",
  大火薬玉: "boom",
  煙玉: "smoke",
  力水: "buff",
  早潮の薬: "buff",
  なぎ払い: "claw",
  大口: "claw",
  潮あかり: "wave",
  引っ掛け: "slash2",
  竿払い: "swirl",
  残りの1つ: "heal",
  番: "guard",
  芯の雷: "bolt",
  稲光: "bolt",
};
FX[TRIO_NAME] = "trio";
for (const k of Object.keys(TRIOS)) FX[TRIOS[k].name] = "trio";
FX["届け先"] = "trio";
FX["二枚潮"] = "wave";
const YA_MS = 150; // 矢が飛んでいる時間。当たる瞬間に着くように、先に放つ
const OOWAZA = { smash2: 1, quake: 1, bolt: 1, boom: 1, trio: 1 }; // 当たった時に、画面が少しだけ寄るわざ
for (const n of ["凪待ち", "夕映え", "鐘割り"]) FX[n] = "wave";
const ISA_SE = { glow: ["akari", { rate: 0.8 }], open: ["nawa"], close: ["door", { rate: 0.6 }], lure: ["swirl", { rate: 0.7 }], water: ["wave", { rate: 0.8 }] };
// 子どもは小さく描く
const HERO_H = { tsugumi: 138 };
// 絵の高さ（画面の単位）
const PLAIN = { touma: "slash", homura: "slash", tsugumi: "smash", migiwa: "slash", nagi: "slash", sayo: "arrow", hayase: "smash", ganji: "smash" };

function win(ctx, r) {
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, "rgba(28,40,72,0.96)");
  g.addColorStop(1, "rgba(12,18,36,0.96)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 12);
  ctx.fill();
  ctx.strokeStyle = "#d9e2f2";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = "rgba(90,110,160,0.9)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10, 8);
  ctx.stroke();
}

// s: 記録。勝ったときだけ、体力・経験・お金・持ち物を書き戻す
export function createSession(s, battleId, canLeave = false) {
  const team = teamFor(s, battleId);
  const def = BATTLES[battleId] || {};
  let tries = 0; // この戦いで負けた回数（終章では、そのぶん相手が弱る）
  const fresh = () =>
    createBattle(team, battleId, Math.random, s.heroes, s.items, { light: s.light, tries });
  let b = fresh();
  let isa = b.foes[0].isari ? newIsari() : null; // 最後の相手だけ、絵も動きも別に作ってある
  let lock = 0; // 打った・打たれた直後の短い間
  let pops = []; // 浮かぶ数字
  let fx = []; // 演出
  let flash = {}; // 打たれた直後の白い点滅 { "foe0": ms }
  let shake = 0;
  let uke = {}; // 打たれた人の、のけぞり { 番号: { t, k } }
  form = formOf(battleId);
  let banner = null; // わざの名前
  const rec = (BATTLES[battleId] && BATTLES[battleId].rec) || 0;
  if (rec) banner = { text: "推奨Lv " + rec, t: 1600 };
  let page = "root"; // root | tech | link | item
  let pick = null; // {side:"foe"|"hero", cmd}
  let endT = 0;
  let report = null; // 勝ったあとの知らせ
  let actor = null; // いま動いた人（演出の出どころ）
  // 打つ前の間（踏みこみ・合体技の割りこみ）。at で数字と当たりの演出を出す
  let stage = null;
  let held = null; // 技が当たるまで画面に出しておく、打つ前の様子
  let teki = newTeki(b.foes); // 敵の体（骨で動く）
  const haku = newHaku(); // 合体技の決めと、とどめの時だけ、画面を寄せて、少しゆっくりにする
  let swung = false; // 打つ音を、踏みこみに合わせて先に鳴らした
  let told = false; // わざの名の音も、もう鳴らした
  let turnOf = null; // いま番が来ている人（番が来た音を1度だけ鳴らす）
  const standing = () => ({ f: b.foes.map((f) => f.hp > 0), h: b.heroes.map((h) => h.hp > 0) });
  let live = standing(); // さっきまで立っていた人・敵（倒れた音のため）
  const ses = {
    done: null,
    get battle() {
      return b;
    },
    get page() {
      return page;
    },
    get pick() {
      return pick;
    },
    canLeave,
    get report() {
      return report;
    },
    buttons,
    heroPos,
    foePos,
  };

  function buttons() {
    if (!b.active || lock > 0 || b.result || pick) return [];
    const c = commands(b);
    if (page === "root") {
      const link = c.duo.length > 0 || c.trio;
      const list = [
        { cmd: { type: "attack" }, label: "たたかう", needsFoe: true },
        { go: "tech", label: "わざ" },
        {
          go: "link",
          label: c.trio ? "れんけい★" : "れんけい",
          off: !link,
          big: c.trio,
        },
        { go: "item", label: "どうぐ", off: !c.items.length },
        c.back
          ? { cmd: { type: "back" }, label: "背を向ける", big: true }
          : {
              cmd: { type: "wait" },
              label: "まつ",
              off: !(c.wait && b.heroes.length > 1),
            },
      ];
      return list.map((it, i) => ({
        ...it,
        x: CMD.x + 14 + (i % 2) * 202,
        y: CMD.y + 12 + Math.floor(i / 2) * 48,
        w: 194,
        h: 44,
      }));
    }
    let list = [];
    if (page === "tech")
      list = c.techs.map((t) => ({
        cmd: { type: "tech", id: t.id },
        label: t.name,
        right: "力 " + t.tp,
        note: t.ok ? t.note : "わざの力が足りない",
        off: !t.ok,
        needsFoe: t.needsTarget,
      }));
    else if (page === "link") {
      for (const d of c.duo)
        list.push({
          cmd: { type: "duo", partner: d.partner, key: d.key },
          label: "2人技　" + d.name,
          right: HEROES[d.partner].name + "と",
          note: d.note,
        });
      if (c.trio)
        list.push({
          cmd: { type: "trio" },
          label: "3人技　" + trioInfo(b.heroes.map((h) => h.id), b.bag).name,
          right: "潮位",
          note: trioInfo(b.heroes.map((h) => h.id), b.bag).note,
          big: true,
        });
    } else if (page === "item")
      list = c.items.map((it) => ({
        cmd: { type: "item", key: it.key },
        label: it.name,
        shina: it.key,
        right: "×" + it.count,
        note: it.note,
        needsHero: it.needsHero,
      }));
    list.push({ back: true, label: "もどる" });
    // どうぐは数が多いので3列。ほかは1列。下の窓のすぐ上に、下から積む
    const cols = page === "item" && list.length > 6 ? 3 : 1;
    const cw = cols === 3 ? 410 + Math.floor((2 * HL) / 3) : 700;
    const rows = Math.ceil(list.length / cols);
    const top = PANEL_Y - 10 - rows * 58;
    return list.map((it, i) => ({
      ...it,
      x: CMD.x + (i % cols) * (cw + 9),
      y: top + Math.floor(i / cols) * 58,
      w: cw,
      h: 52,
      row: true,
    }));
  }

  function spawn(kind, x, y, extra) {
    fx.push({ kind, x, y, t: 0, dur: 520, ...extra });
  }

  function drain() {
    if (!b.events.length) return void (b.acts.length = 0);
    const named = b.events.find((e) => e.kind === "name");
    const kind = named ? FX[named.text] : null;
    const from = actor
      ? heroPos(b.heroes.findIndex((h) => h.id === actor))
      : null;
    // 画面ぜんたいの演出は1回だけ（合体技は、一人ずつの演出を重ねてあるので出さない）
    const linked = stage && stage.type === "link";
    if (linked) {
      // 出さない
    } else if (
      kind === "wave" ||
      kind === "trio" ||
      kind === "quake" ||
      kind === "rain" ||
      kind === "swirl"
    ) {
      spawn(kind, 0, 0, { dur: kind === "trio" ? 900 : 650 });
      if (kind === "trio" || kind === "quake")
        shake = kind === "trio" ? 500 : 300;
    }
    if (kind === "smoke") spawn("smoke", 960, 420, { dur: 800 });
    if (kind === "buff" || kind === "guard")
      b.heroes.forEach(
        (h, i) =>
          h.hp > 0 &&
          (kind === "buff" || h.id === actor) &&
          spawn(kind, heroPos(i).x, heroPos(i).y, { dur: 700 }),
      );
    if (isa && !actor && b.events.some((e) => e.side === "hero" && (e.kind === "hit" || e.kind === "miss"))) isa.bite = 1;
    b.acts.length = 0;
    for (const e of b.events) {
      if (e.kind === "name") {
        banner = { text: e.text, t: 1100 };
        // こちらのわざは明るく、相手のわざは低く。力をためる手は、うなる
        if (/溜め|ため|構え|息を|吸いこ|力をた/.test(e.text) && !actor) sfx("tame");
        else if (!told && !linked) sfx("tech", { rate: actor ? 1 : 0.62 });
        told = false;
        continue;
      }
      // イサリ：灯・口・戻ってくる海
      if (ISA_SE[e.kind]) {
        if (isa) hear(isa, e);
        sfx(...ISA_SE[e.kind]);
        if (e.kind === "open") shake = 480;
        if (e.kind === "water") shake = 260;
        continue;
      }
      // 硝子の殻が割れる／閉じる
      if (e.kind === "shell") {
        const q = foePos(e.index);
        spawn(e.up ? "glassup" : "shatter", q.x, q.y - 150, { dur: e.up ? 620 : 1000 });
        sfx(e.up ? "glassup" : "glass");
        if (!e.up) shake = 320;
        continue;
      }
      if (e.kind === "heal") sfx("heal");
      else if (e.kind === "miss") sfx("miss");
      else if (e.kind === "hit" && e.side === "hero") sfx(e.covered ? "guard" : "hurt");
      else if (e.kind === "hit") {
        if (!swung && !linked) sfx(hitSound(actor, kind));
        if (e.weak) sfx("weak");
      }
      const p = e.side === "foe" ? foePos(e.index) : heroPos(e.index);
      if (e.kind === "heal") spawn("heal", p.x, p.y, { dur: 700 });
      else if (e.kind === "hit") {
        flash[e.side + e.index] = 220;
        if (e.side === "hero") uke[e.index] = { t: 0, k: Math.min(1.5, 0.7 + (3 * e.amount) / b.heroes[e.index].maxHp) };
        const by = !isa && !actor && b.foes[e.by]; // 打ってきた相手（体の作りに合わせた跡を出す）
        if (e.side === "foe") utareTeki(teki, e.index, tsuyosa(b.foes[e.index], e.amount));
        if (by && by.te === "all") {
          spawn("spark", p.x, p.y - 60);
          shake = 260;
        } else if (by) {
          const big = by.te === "big";
          spawn(miOf(HONE[eOf(by)])[0], p.x, p.y - 62, { big, iro: (HONE[eOf(by)] || {}).miIro, dur: big ? 640 : 480 });
          if (big) shake = 300;
        } else if (e.side === "hero") spawn("claw", p.x, p.y - 60);
        else if (kind === "boom" || kind === "fire" || kind === "bolt") {
          spawn(kind, p.x, p.y - 50, kind === "bolt" ? { dur: 420 } : undefined);
        }
        else if (kind === "slash2" || kind === "smash" || kind === "smash2")
          spawn(kind, p.x, p.y - 50);
        else if (!kind) PLAIN[actor] === "arrow" && stage || spawn(PLAIN[actor] || "slash", p.x, p.y - 50, { from }); // 矢は、もう放してある
        else spawn("spark", p.x, p.y - 50);
        if (kind === "smash2") shake = 260;
      }
      const text =
        e.kind === "miss"
          ? "はずれ"
          : (e.covered ? "盾 " : e.thorn ? e.thorn + " " : e.shell ? "殻 " : "") + (e.kind === "heal" ? "+" : "") + e.amount + (e.weak ? "！" : "");
      const color =
        e.kind === "heal"
          ? "#8fe3a0"
          : e.kind === "miss"
            ? "#cfd8e3"
            : e.side === "foe"
              ? "#ffe08a"
              : "#ff8f8f";
      pops.push({
        x: p.x + (pops.length % 3) * 14 - 14,
        y: p.y - 110,
        text,
        color,
        t: 0,
      });
    }
    // 演出だけのわざ（潮けむり・追い潮など）
    if (actor && kind && KIND_SE[kind] && !swung && !linked && !b.events.some((e) => e.kind === "hit" && e.side === "foe")) sfx(KIND_SE[kind]);
    b.events.length = 0;
    actor = null;
    swung = false;
    lock = 560;
    fell();
  }

  // 打つ音。わざの演出に決まった音があればそれ、無ければその人の打ちかた
  function hitSound(id, kind) {
    return (kind && KIND_SE[kind]) || HIT_SE[id] || "slash";
  }
  // 踏みこみに合わせて、当たる瞬間に音の山が来るように鳴らす
  function swing(kind, hits, named) {
    if (named) sfx("tech");
    told = named;
    if (hits.every((e) => e.kind === "miss")) return; // 空振りは、当たる瞬間に「はずれ」の音だけ
    const name = hitSound(actor, kind);
    const delay = stage.at / 1000 - (LEAD[name] || 0);
    sfx(name, { delay });
    if (kind === "slash2") sfx(name, { delay: delay + 0.13, rate: 1.14, vol: 0.85 });
    swung = true;
  }
  // 倒れた相手・仲間がいたら、その音
  function fell() {
    const on = standing();
    if (live.f.length === on.f.length) {
      if (on.f.some((v, i) => !v && live.f[i])) sfx("down", { delay: 0.16 });
      if (on.h.some((v, i) => !v && live.h[i])) sfx("fall", { delay: 0.12 });
    }
    live = on;
  }

  // 相手の体のすぐ前まで、どれだけ離れて立つか
  function reachOf(j) {
    return takasa(b.foes[j]) * 0.38 + 60;
  }

  // 近くで打つ人は、相手の前まで踏みこむ。合体技は、打つ前に割りこみの絵を出す
  function setStage(cmd) {
    const named = b.events.find((e) => e.kind === "name");
    const kind = named ? FX[named.text] : null;
    const ai = b.heroes.findIndex((h) => h.id === actor);
    const hits = b.events.filter(
      (e) => e.side === "foe" && (e.kind === "hit" || e.kind === "miss"),
    );
    if (cmd.type === "duo" || cmd.type === "trio") {
      const trio = cmd.type === "trio";
      const ids = trio ? b.heroes.map((h) => h.id) : [actor, cmd.partner];
      let cx = 960;
      let cy = 400;
      let aim = null;
      if (hits.length) {
        cx = hits.reduce((n, e) => n + foePos(e.index).x, 0) / hits.length;
        cy = hits.reduce((n, e) => n + foePos(e.index).y, 0) / hits.length - 60;
        const near = hits.reduce((a, e) => (foePos(e.index).x < foePos(a.index).x ? e : a));
        aim = { x: foePos(near.index).x - reachOf(near.index), y: foePos(near.index).y };
      } else {
        cx = ids.reduce((n, id) => n + heroPos(b.heroes.findIndex((h) => h.id === id)).x, 0) / ids.length;
        cy = 400;
      }
      // 帯のあと、顔ぶれが順に打ちこみ、最後に全員で決める（数字が出るのは最後の一打）
      stage = { type: "link", trio, ids, name: named ? named.text : "", t: 0, ...linkPlan(ids, aim), cx, cy, foes: [...new Set(hits.map((e) => e.index))] };
      lock = stage.dur;
      sfx("link");
      duck(0.45, stage.dur / 1000 + 0.9);
      return true;
    }
    const melee =
      cmd.type === "attack"
        ? (PLAIN[actor] || "slash") !== "arrow"
        : kind === "slash2" || kind === "smash" || kind === "smash2";
    if (ai < 0 || !hits.length) return false;
    if (!melee) {
      // 弓・鐘・大きなわざ：その場で構えてから放つ
      const ya = !kind && PLAIN[actor] === "arrow", at = ya ? 340 : 300;
      stage = { type: "act", i: ai, t: 0, at, hanasu: ya ? at - YA_MS : at, dur: 640, kind, mato: hits.filter((e) => e.kind === "hit").map((e) => e.index) };
      lock = stage.dur;
      if (ya) for (const j of stage.mato) spawn("arrow", foePos(j).x, foePos(j).y - 50, { from: heroPos(ai), t: -stage.hanasu });
      swing(kind, hits, !!named);
      if (named) banner = { text: named.text, t: 1100 };
      return true;
    }
    // いちばん手前の相手の、すぐ前まで
    const near = hits.reduce((a, e) => (foePos(e.index).x < foePos(a.index).x ? e : a));
    const p = foePos(near.index);
    stage = { type: "dash", i: ai, tx: p.x - reachOf(near.index), ty: p.y, t: 0, at: 300, dur: 760, kind, mato: hits.filter((e) => e.kind === "hit").map((e) => e.index) };
    lock = stage.dur;
    swing(kind, hits, !!named);
    if (named) banner = { text: named.text, t: 1100 };
    return true;
  }

  // 相手の手：体が動きはじめてから、当たる時に数字を出す。mae＝手を出す前の様子
  function foeStage(mae) {
    const acts = b.acts.filter((j) => b.foes[j].te !== "tame" && b.foes[j].te !== "nige");
    if (!acts.length || isa) return false;
    const { at, dur } = hazu(acts.map((j) => b.foes[j]));
    stage = { type: "foe", acts, te: Object.fromEntries(acts.map((j) => [j, teOf(b.foes[j])])), t: 0, at, dur, nushi: acts.find((j) => b.foes[j].big && ["big", "all"].includes(b.foes[j].te)) };
    held = mae;
    lock = dur;
    const named = b.events.find((e) => e.kind === "name");
    if (named) {
      banner = { text: named.text, t: 1100 };
      sfx("tech", { rate: 0.62 });
      told = true;
    }
    const oto = (name, rate, vol) => sfx(name, { delay: Math.max(0, at / 1000 - (LEAD[name] || 0)), rate, vol });
    for (const j of acts) {
      const f = b.foes[j], p = foePos(j), high = takasa(f), te = teOf(f);
      const kuchi = { x0: p.x - high * 0.3, y0: p.y - high * 0.46 };
      const mato = b.events.filter((e) => e.by === j && e.side === "hero");
      if (te === "all") {
        const m = MINNA[f.all] || MINNA["なぎ払い"];
        spawn(m[0], 0, 0, { iro: m[1], kata: m[4], at, dur: at + 440, ...kuchi, ashi: p.y + 4, mato: mato.map((e) => heroPos(e.index)) });
        oto(m[2], m[3], 0.8);
      } else if (te === "ya") {
        const r = HONE[eOf(f)], ya = r.mi === "ya";
        for (const e of mato) spawn(ya ? "t_tobu" : "t_tama", heroPos(e.index).x, heroPos(e.index).y - 62, { ...kuchi, t: -40, dur: at - 40, iro: r.miIro, moe: r.mi === "hi" });
        if (mato.some((e) => e.kind === "hit") || ya) oto(miOf(r)[1], miOf(r)[2], miOf(r)[3]);
      } else if (te === "hit" || te === "big") {
        const m = miOf(HONE[eOf(f)]);
        if (mato.some((e) => e.kind === "hit")) oto(m[1], m[2] * (te === "big" ? 0.82 : 1), m[3] * (te === "big" ? 1.5 : 1));
      } else if (te === "drum") {
        spawn("t_taiko", p.x - 28, p.y - high * 0.36, { dur: 950 });
        for (const d of [0.06, 0.3, 0.54]) sfx("smash", { delay: d, rate: 0.62, vol: 0.5 });
      } else if (named && named.text === "よどみ") spawn("t_moya", 0, 0, { dur: 1200 });
      else if (named && named.text === "引き戻し") {
        spawn("t_hiku", 0, 0, { dur: 900 });
        oto("wave", 1.3, 0.5);
      } else if (named && named.text === "影縫い") {
        const i = b.heroes.findIndex((h, n) => h.pinT > 0 && !(mae.heroes[n].pinT > 0));
        if (i >= 0) spawn("t_nuu", heroPos(i).x, heroPos(i).y - 62, { t: -60, dur: 900 });
      } else {
        const e = b.events.find((x) => x.by === j && x.kind === "heal");
        if (e) spawn("t_watasu", foePos(e.index).x, foePos(e.index).y - takasa(b.foes[e.index]) * 0.5, { ...kuchi, dur: 620 });
      }
    }
    return true;
  }

  // 踏みこんでいる人の、いまのずれ
  function dashOff(i) {
    if (!stage) return null;
    const p = heroPos(i);
    if (stage.type === "link") {
      const run = stage.runs.find((r) => r.id === b.heroes[i].id);
      if (!run || run.tx === null) return null;
      const q = runRate(run, stage);
      return { x: (run.tx - p.x) * q, y: (run.ty - p.y) * q - Math.sin(q * Math.PI) * 46 };
    }
    if (stage.type !== "dash" || stage.i !== i) return null;
    const t = stage.t;
    let q;
    if (t < stage.at) q = 1 - (1 - Math.min(1, t / (stage.at * 0.72))) ** 2;
    else if (t < stage.at + 200) q = 1;
    else q = Math.max(0, 1 - (t - stage.at - 200) / 250);
    return { x: (stage.tx - p.x) * q, y: (stage.ty - p.y) * q - Math.sin(q * Math.PI) * 20 };
  }

  // いま出すコマ：打っている人は攻撃、ほかは息をして待つ
  function drawHero(ctx, h, i, x, y, t) {
    const u = uke[i];
    if (!u || h.hp <= 0) return hitori(ctx, h, i, x, y, t);
    // 打たれた：うしろへのけぞって、もどる
    const v = u.t / 380, k = u.k * (v < 0.16 ? v / 0.16 : (1 - (v - 0.16) / 0.84) ** 2);
    ctx.save();
    ctx.translate(x - 15 * k, y);
    ctx.rotate(-0.115 * k);
    hitori(ctx, h, i, 0, 0, t);
    ctx.restore();
  }
  function hitori(ctx, h, i, x, y, t) {
    const back = !!h.back && h.hp > 0; // 灯に背を向けている
    const high = HERO_H[h.id] || 172;
    let c = -1;
    if (stage && stage.type === "link") {
      const run = stage.runs.find((r) => r.id === h.id);
      if (run) c = runCel(run, stage);
    } else if (stage && stage.i === i) c = blowCel(stage.t, stage.hanasu ?? stage.at);
    if (c >= 0 && drawCel(ctx, "at_" + h.id, c, x, y, high)) return;
    if (drawCel(ctx, "st_" + h.id, h.hp > 0 ? Math.floor(t * 6 + i * 3) % 8 : 0, x, y, high, back)) return;
    if (coming("st_" + h.id)) return;
    if (!drawArt(ctx, "hero_" + h.id, x, y, high, back)) person(ctx, x, y - 10, CHARA[h.id] || "#888", t, false, 1);
  }

  // 数字の計算は技を選んだ時に済んでいる。画面では、当たる瞬間まで打つ前の様子で描く
  // （そうしないと、打つ前に敵が消えたり、体力の棒や「止め」の札が先に変わったりする）
  const lookNow = () => ({ foes: b.foes.map((f) => ({ ...f })), heroes: b.heroes.map((h) => ({ ...h, gauge: null })), tide: b.tide, result: b.result });
  const lookSet = (o, v) => {
    for (const k of Object.keys(o)) if (!(k in v)) delete o[k]; // 打つ前には無かった印（遅れ・止め）も外す
    Object.assign(o, v);
  };
  function lookPut(v) {
    v.foes.forEach((f, i) => lookSet(b.foes[i], f));
    v.heroes.forEach((h, i) => lookSet(b.heroes[i], { ...h, gauge: b.heroes[i].gauge })); // ゲージだけは、選んだ時に空になる
    b.tide = v.tide;
    b.result = v.result;
  }

  // 当たった時に、画面を寄せるか。合体技・とどめ・主の大技・大きなわざだけ。mae＝打つ前の様子
  // 最後の相手（isa）には、とどめの光を出さない
  function semeru(st, mae) {
    const mannaka = (L) => ({ x: L.reduce((n, j) => n + foePos(j).x, 0) / L.length, y: L.reduce((n, j) => n + foePos(j).y - takasa(b.foes[j]) * 0.5, 0) / L.length });
    if (st.type === "foe") {
      if (st.nushi === undefined) return;
      const p = mannaka([st.nushi]);
      return haku.utsu("uke", p.x, p.y);
    }
    const taore = mae ? b.foes.map((f, j) => j).filter((j) => mae.foes[j].hp > 0 && b.foes[j].hp <= 0) : [];
    if (b.result === "win" && !isa && taore.length) {
      const nushi = taore.filter((j) => b.foes[j].big), L = nushi.length ? nushi : taore, p = mannaka(L);
      haku.utsu(nushi.length ? "nushi" : st.trio ? "sannin" : "todome", p.x, p.y);
      if (st.type !== "link") spawn("todome", p.x, p.y, { dur: nushi.length ? 560 : 420, big: !!nushi.length, ashi: Math.max(...L.map((j) => foePos(j).y)) - p.y });
      if (nushi.length) {
        shake = Math.max(shake, 520);
        sfx("linkhit", { rate: 0.8, vol: 0.7 });
        duck(0.3, 1.5);
      }
    } else if (st.type === "link") haku.utsu(st.trio ? "sannin" : "futari", st.cx, st.cy);
    else if (OOWAZA[st.kind] && st.mato && st.mato.length) {
      const p = mannaka(st.mato);
      haku.utsu("waza", p.x, p.y);
    }
  }

  function strike() {
    const st = stage, mae = held;
    held = null;
    drain();
    semeru(st, mae);
    if (st.type !== "link") lock = Math.max(lock, st.dur - st.at);
    else {
      spawn("linkhit", st.cx, st.cy, { dur: 1000, trio: st.trio, tint: st.ids.map((id) => TINT[id]) });
      shake = st.trio ? 650 : 420;
      lock = 1050;
      banner = null; // 名前は帯に出した
      sfx("linkhit");
    }
  }

  function doAct(cmd) {
    actor = b.active;
    const before = lookNow();
    if (act(b, cmd)) {
      page = "root";
      // 使った物を、使った人の頭の上に見せる
      const q = cmd.type === "item" && heroPos(b.heroes.findIndex((h) => h.id === actor));
      if (q) spawn("shina", q.x, q.y - 178, { key: cmd.key, dur: 1000 });
      if (setStage(cmd)) held = before;
      else drain();
    }
    pick = null;
  }

  // honto＝本当の時間。体・技・数字は dtMs（とどめなどの時は、ゆっくり）で、待ち時間とゆれは honto で進める（戦いが延びないように）
  ses.update = (honto) => {
    const dtMs = haku.susumu(honto);
    if (stage && stage.type === "foe" && stage.nushi !== undefined && stage.t < stage.at) haku.kamaeru(stage.t / stage.at, foePos(stage.nushi).x, foePos(stage.nushi).y - takasa(b.foes[stage.nushi]) * 0.5);
    if (isa) stepIsari(isa, dtMs, b);
    else susumuTeki(teki, held ? held.foes : b.foes, stage && stage.type === "foe" ? stage : null, (j) => nokori(b, b.foes[j]), dtMs);
    for (const p of pops) p.t += dtMs;
    pops = pops.filter((p) => p.t < 900);
    for (const f of fx) {
      f.t += dtMs;
      f.h = (f.h || 0) + honto; // 白く光る所は、ゆっくりにしない（長く白むと、見えなくなる）
    }
    fx = fx.filter((f) => f.t < f.dur);
    for (const k of Object.keys(flash))
      if ((flash[k] -= honto) <= 0) delete flash[k];
    if (shake > 0) shake -= honto;
    for (const i of Object.keys(uke)) if ((uke[i].t += dtMs) >= 380) delete uke[i];
    if (banner && (banner.t -= honto) <= 0) banner = null;
    if (stage) {
      const was = stage.t;
      stage.t += stage.fast ? dtMs * 4 : dtMs;
      const st = stage;
      // 連携：一人ずつの当たり
      for (const r of st.runs || [])
        if (was < r.hit && st.t >= r.hit) {
          const i = b.heroes.findIndex((h) => h.id === r.id);
          const own = !st.foes.length; // 相手を打たない技は、自分の足もとで
          const x = own ? heroPos(i).x : st.cx;
          const y = own ? heroPos(i).y - 70 : st.cy;
          spawn("motif", x, y, { id: r.id, dur: 760, gy: y + (own ? 74 : 66), from: heroPos(i) });
          for (const j of st.foes) {
            flash["foe" + j] = 130;
            utareTeki(teki, j, 0.6);
          }
          if (!own) shake = 150;
        }
      // 音は、当たる瞬間に山が来るように、少し早く鳴らす
      for (const r of st.runs || []) {
        const own = !st.foes.length;
        const name = own ? (r.id === "tsugumi" ? "bell" : "buff") : HIT_SE[r.id] || "slash";
        const at = r.hit - (LEAD[name] || 0) * 1000;
        if (was < at && st.t >= at) sfx(name, { vol: 0.8 });
      }
      if (was < st.at && st.t >= st.at) strike();
      if (st.t >= st.dur) stage = null;
      if (st.t < st.at) return; // 打つまでは、勝ち負けの知らせも待つ
    }
    if (b.result) {
      if (!endT && b.result === "lose") sfx("lose");
      endT += honto;
      // 知らせは、最後の相手が消えてから
      if (b.result === "win" && !report && endT > 700 && (isa || endT > 2000 || teki.every((k) => k.owari < 0 || kietaka(k))))
        report = { exp: b.reward.exp, gold: b.reward.gold, rows: settle(b, s) };
      return;
    }
    if (lock > 0) {
      lock = Math.max(lock - honto, stage ? 1 : 0); // 打った人がもどりきるまでは、次へ行かない
      return;
    }
    const mae = !isa && b.foes.some((f) => f.hp > 0 && nokori(b, f) <= dtMs + 1) ? lookNow() : null;
    tick(b, dtMs);
    if (mae && b.acts.length && foeStage(mae)) return;
    drain();
    // 番が来た人がいたら、小さく知らせる
    if (b.active !== turnOf) {
      turnOf = b.active;
      if (turnOf) sfx("ready");
    }
  };

  ses.tap = (px, py) => {
    if (stage && stage.type === "link" && stage.t < stage.at) {
      stage.fast = true; // 合体技の途中で押すと早送り
      return;
    }
    if (b.result === "win") {
      if (report && endT > 1300) ses.done = "win";
      return;
    }
    if (b.result === "lose") {
      if (endT > 700 && canLeave && px > W / 2 && py > 300 && py < 400) {
        ses.done = "leave";
        return;
      }
      if (endT > 700) {
        tries += 1;
        b = fresh();
        if (isa) isa = newIsari();
        pops = [];
        fx = [];
        stage = null;
        held = null;
        teki = newTeki(b.foes);
        haku.yameru();
        uke = {};
        banner = null;
        pick = null;
        page = "root";
        lock = 0;
        endT = 0;
        swung = false;
        told = false;
        turnOf = null;
        live = standing();
      }
      return;
    }
    if (lock > 0 || !b.active) return;
    if (pick) {
      if (pick.side === "foe") {
        const j = b.foes.findIndex(
          (f, i) =>
            f.hp > 0 &&
            Math.hypot(foePos(i).x - px, foePos(i).y - 50 - py) <= 85,
        );
        if (j >= 0) doAct({ ...pick.cmd, target: j });
        else pick = null;
      } else {
        // 仲間は、立っている所か、右下の欄の行を押す
        let i = b.heroes.findIndex(
          (h, k) => Math.hypot(heroPos(k).x - px, heroPos(k).y - 60 - py) <= 80,
        );
        if (i < 0 && px >= STAT.x && py >= STAT.y + 10)
          i = Math.min(
            b.heroes.length - 1,
            Math.floor((py - STAT.y - 10) / 48),
          );
        if (i >= 0) doAct({ ...pick.cmd, target: i });
        else pick = null;
      }
      return;
    }
    const hit = buttons().find(
      (k) => px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h,
    );
    if (!hit) {
      if (page !== "root") page = "root"; // 窓の外を押すと、もどる
      return;
    }
    if (hit.off) {
      sfx("no");
      return;
    }
    sfx(hit.cmd && hit.cmd.type === "wait" ? "matsu" : hit.back ? "close" : "next");
    if (hit.back) page = "root";
    else if (hit.go) page = hit.go;
    else if (hit.needsFoe && b.foes.filter((f) => f.hp > 0).length > 1)
      pick = { side: "foe", cmd: hit.cmd };
    else if (hit.needsHero) pick = { side: "hero", cmd: hit.cmd };
    else doAct(hit.cmd);
  };

  function bar(ctx, x, y, w, h, rate, color) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, rate)) * w, h);
  }

  function ring(ctx, x, y, t) {
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 70 + Math.sin(t * 6) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawFx(ctx, f) {
    if (drawTekiFx(ctx, f) || f.t < 0) return; // 0より前は、まだ出番ではない
    const k = f.t / f.dur; // 0→1
    if (f.kind === "shina") {
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 7, (1 - k) * 3.4);
      drawShina(ctx, f.key, f.x, f.y - 20 * (1 - (1 - Math.min(1, k * 2.4)) ** 3), 84);
      return void ctx.restore();
    }
    if (f.kind === "todome") return void drawTodome(ctx, f.x, f.y, k, f.big, f.ashi);
    const fade = 1 - k;
    ctx.save();
    ctx.globalAlpha = Math.max(0, fade);
    ctx.lineCap = "round";
    if (f.kind === "slash" || f.kind === "slash2") {
      const n = f.kind === "slash2" ? 2 : 1;
      for (let i = 0; i < n; i++) {
        // 三日月の太刀筋（2度斬るわざは、返す刀が少し遅れる）
        const q = Math.min(1, Math.max(0, k * 3.4 - i * 0.6));
        if (q <= 0) continue;
        const r = f.kind === "slash2" ? 122 : 94;
        const a0 = i ? 1.5 : -1.5;
        const a1 = a0 + (i ? -2.7 : 2.7) * q;
        crescent(ctx, f.x - 40, f.y, r, a0, a1, r * 0.3 * (1 - k * 0.6), i ? "#8fd3ff" : "#bfe9ff");
        crescent(ctx, f.x - 40, f.y, r - 4, a0, a1, r * 0.13 * (1 - k * 0.6), "#ffffff");
      }
    } else if (f.kind === "arrow") {
      const sx = f.from ? f.from.x + 30 : f.x - 400;
      const sy = f.from ? f.from.y - 70 : f.y;
      const q = Math.min(1, f.t / YA_MS);
      const hx = sx + (f.x - sx) * q;
      const hy = sy + (f.y - sy) * q - Math.sin(q * Math.PI) * 40;
      ctx.strokeStyle = "#fff2c0";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(hx - 46, hy + (q < 1 ? 8 : 0));
      ctx.lineTo(hx, hy);
      ctx.stroke();
      if (q >= 1) burst(ctx, f.x, f.y, k, "#fff2c0", 6, 40);
    } else if (f.kind === "smash" || f.kind === "smash2") {
      const big = f.kind === "smash2" ? 1.6 : 1;
      ctx.strokeStyle = "#ffd9a0";
      ctx.lineWidth = 8 * fade + 1;
      ctx.beginPath();
      ctx.ellipse(f.x, f.y + 40, 90 * k * big, 28 * k * big, 0, 0, Math.PI * 2);
      ctx.stroke();
      burst(ctx, f.x, f.y + 20, k, "#e8c9a0", 9, 80 * big);
    } else if (f.kind === "fire" || f.kind === "boom") {
      const r = (f.kind === "boom" ? 90 : 60) * Math.sqrt(k);
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, r + 1);
      g.addColorStop(0, "rgba(255,250,200,0.95)");
      g.addColorStop(0.5, "rgba(255,150,40,0.8)");
      g.addColorStop(1, "rgba(200,40,20,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, r + 1, 0, Math.PI * 2);
      ctx.fill();
      burst(ctx, f.x, f.y, k, "#ffb060", 8, 110);
    } else if (f.kind === "bolt") {
      // 雷：上から相手へ、折れながら落ちる。2度またたく
      const on = k < 0.28 || (k > 0.36 && k < 0.62);
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(214,232,255,${0.34 * Math.max(0, 1 - k * 2.4)})`;
      nuru(ctx);
      if (on) {
        const seed = k < 0.3 ? 1 : 2;
        for (const [w, c] of [[17, "rgba(140,190,255,0.5)"], [6, "rgba(255,255,255,0.95)"]]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(f.x + 60 * seed - 90, -20);
          for (let i = 1; i <= 7; i++) ctx.lineTo(f.x + Math.sin(i * 12.9 * seed) * 46 * (1 - i / 8), -20 + ((f.y + 60) * i) / 7);
          ctx.stroke();
        }
      }
      burst(ctx, f.x, f.y + 20, k, "#dcebff", 9, 100);
    } else if (f.kind === "shatter") {
      // 硝子の波が割れて、かけらが飛び、きらめきながら落ちる
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(224,244,255,${0.5 * Math.max(0, 1 - k * 4)})`;
      nuru(ctx);
      for (let i = 0; i < 34; i++) {
        const an = (i / 34) * Math.PI * 2 + (i % 5) * 0.21;
        const v = 150 + ((i * 67) % 210);
        const x = f.x + Math.cos(an) * v * k * 1.35;
        const y = f.y + Math.sin(an) * v * k * 1.1 + 420 * k * k;
        const r = 9 + ((i * 13) % 20);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i * 1.7 + k * (6 + (i % 4)));
        ctx.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${0.95 * fade})` : i % 3 === 1 ? `rgba(168,220,242,${0.8 * fade})` : `rgba(120,190,220,${0.7 * fade})`;
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, -r);
        ctx.lineTo(r * 0.7, -r * 0.1);
        ctx.lineTo(-r * 0.2, r);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else if (f.kind === "glassup") {
      // 波がせり上がって、また閉じる
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 7; i++) {
        const up = Math.min(1, Math.max(0, k * 2.2 - i * 0.1));
        const x = f.x - 150 + i * 50;
        ctx.fillStyle = `rgba(178,226,244,${0.55 * fade})`;
        ctx.beginPath();
        ctx.moveTo(x - 24, f.y + 156);
        ctx.lineTo(x + (i % 2 ? 12 : -8), f.y + 156 - (190 + (i % 3) * 46) * up);
        ctx.lineTo(x + 24, f.y + 156);
        ctx.closePath();
        ctx.fill();
      }
    } else if (f.kind === "spark") burst(ctx, f.x, f.y, k, "#ffffff", 7, 60);
    else if (f.kind === "claw") {
      ctx.strokeStyle = "#ff6a6a";
      ctx.lineWidth = 6 * fade + 1;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(f.x + 34 + i * 16, f.y - 44);
        ctx.lineTo(
          f.x + 34 + i * 16 - 70 * Math.min(1, k * 3),
          f.y - 44 + 90 * Math.min(1, k * 3),
        );
        ctx.stroke();
      }
    } else if (f.kind === "heal" || f.kind === "buff") {
      ctx.fillStyle = f.kind === "heal" ? "#9ff0b0" : "#ffe08a";
      for (let i = 0; i < 8; i++) {
        const a = i * 0.8;
        const x = f.x + Math.sin(a * 3 + k * 4) * 40;
        const y = f.y - 10 - ((k * 150 + i * 22) % 150);
        ctx.beginPath();
        if (f.kind === "heal") ctx.arc(x, y, 5, 0, Math.PI * 2);
        else {
          ctx.moveTo(x, y - 10);
          ctx.lineTo(x + 8, y + 4);
          ctx.lineTo(x - 8, y + 4);
        }
        ctx.fill();
      }
    } else if (f.kind === "guard") {
      ctx.strokeStyle = "#cfd8e3";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(f.x + 30, f.y - 60, 40 + 30 * k, -1.2, 1.2);
      ctx.stroke();
    } else if (f.kind === "smoke") {
      ctx.fillStyle = "#c9ced6";
      for (let i = 0; i < 9; i++) {
        ctx.globalAlpha = Math.max(0, 0.5 * fade);
        ctx.beginPath();
        ctx.arc(
          f.x - 190 + i * 48,
          f.y - Math.sin(i * 1.7) * 30 - k * 30,
          50 + k * 40,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    } else if (f.kind === "wave" || f.kind === "trio") {
      // 左から右へ走る波
      const trio = f.kind === "trio";
      const front = 300 + k * 1100;
      // 奥・中・手前の3枚。先が前へ巻いて、泡としぶきが付く
      for (let n = 2; n >= 0; n--) {
        const x0 = front - n * 70;
        const base = 536 - n * 16;
        const high = (trio ? 235 : 175) - n * 34;
        const len = 430 - n * 40;
        const lip = high * 0.34;
        const g = ctx.createLinearGradient(0, base - high, 0, base);
        g.addColorStop(0, ["rgba(196,240,255,0.95)", "rgba(120,200,235,0.8)", "rgba(80,160,210,0.6)"][n]);
        g.addColorStop(1, ["rgba(40,120,180,0.55)", "rgba(30,96,156,0.5)", "rgba(24,72,130,0.4)"][n]);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(x0 - len, base);
        ctx.bezierCurveTo(x0 - len * 0.5, base - high * 0.12, x0 - len * 0.34, base - high, x0 - 10, base - high);
        ctx.bezierCurveTo(x0 + 46, base - high, x0 + 74, base - high + lip * 0.7, x0 + 52, base - high + lip * 1.5);
        ctx.bezierCurveTo(x0 + 40, base - high + lip * 0.8, x0 - 6, base - high + lip * 0.9, x0 - 12, base - high * 0.42);
        ctx.quadraticCurveTo(x0 - 8, base - 12, x0 + 44, base);
        ctx.closePath();
        ctx.fill();
        // 波がしらの泡
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        for (let i = 0; i < 13; i++) {
          const u = i / 12;
          const bx = x0 - len * 0.36 + (len * 0.36 + 56) * u;
          const by = base - high * (0.74 + 0.27 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5)) + Math.max(0, u - 0.82) * lip * 5;
          ctx.beginPath();
          ctx.arc(bx, by + Math.sin(i * 2.3 + k * 26) * 5, 5 + ((i * 7) % 6) - n, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.fillStyle = "rgba(225,246,255,0.85)";
      for (let i = 0; i < 20; i++) {
        const u = (k * 3 + i * 0.137) % 1;
        ctx.beginPath();
        ctx.arc(front + 20 + ((i * 41) % 110) * u, 536 - (trio ? 210 : 150) * (1 - u * u) - ((i * 23) % 60), 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
      if (trio) {
        ctx.fillStyle = `rgba(255,255,255,${0.5 * Math.max(0, 1 - k * 3)})`;
        nuru(ctx);
      }
    } else if (f.kind === "motif") drawMotif(ctx, f, k);
    else if (f.kind === "linkhit") {
      // 合体技が当たった所：白い光、交わる2本の太刀筋、広がる輪、光の筋
      const gold = f.trio;
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(255,255,255,${0.72 * Math.max(0, 1 - (f.h || 0) / 150)})`;
      nuru(ctx, -20, H + 40);
      ctx.globalCompositeOperation = "lighter";
      const tint = f.tint || [];
      const c1 = gold ? "255,214,120" : tint[0] || "150,220,255";
      const c2 = tint[1] || c1;
      const grow = Math.min(1, k * 5 + (f.h || 0) / 130);
      for (let i = 0; i < 2; i++) {
        const dir = i ? -1 : 1;
        const len = 330 * grow;
        ctx.strokeStyle = `rgba(${i ? c2 : c1},${Math.max(0, 1 - k * 1.6)})`;
        ctx.lineWidth = 26 * Math.max(0, 1 - k * 1.4) + 2;
        ctx.beginPath();
        ctx.moveTo(f.x - 165 * dir, f.y - 150);
        ctx.lineTo(f.x - 165 * dir + len * dir, f.y - 150 + len * 0.9);
        ctx.stroke();
      }
      for (let i = 0; i < (gold ? 3 : 2); i++) {
        const kk = Math.max(0, k - i * 0.13);
        if (kk <= 0) continue;
        ctx.strokeStyle = `rgba(${i === 1 ? "255,255,255" : c1},${Math.max(0, 1 - kk * 1.3)})`;
        ctx.lineWidth = 12 * Math.max(0, 1 - kk) + 1;
        ctx.beginPath();
        ctx.ellipse(f.x, f.y + 50, 420 * Math.sqrt(kk), 130 * Math.sqrt(kk), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      const rays = gold ? 22 : 14;
      for (let i = 0; i < rays; i++) {
        const ang = (i / rays) * Math.PI * 2 + 0.3;
        const r0 = 60 + 500 * k;
        const r1 = r0 + 120 * (1 - k) + ((i * 37) % 60);
        ctx.strokeStyle = `rgba(${i % 3 === 0 ? "255,255,255" : i % 3 === 1 ? c1 : c2},${Math.max(0, 0.9 - k)})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(ang) * r0, f.y + Math.sin(ang) * r0 * 0.7);
        ctx.lineTo(f.x + Math.cos(ang) * r1, f.y + Math.sin(ang) * r1 * 0.7);
        ctx.stroke();
      }
      // 光のかけらが降る
      ctx.fillStyle = `rgba(${c1},${Math.max(0, 1 - k)})`;
      for (let i = 0; i < 26; i++) {
        const x = f.x - 380 + ((i * 97) % 760);
        const y = f.y - 260 + ((k * 520 + i * 61) % 420);
        ctx.fillRect(x, y, 5, 14);
      }
      ctx.globalCompositeOperation = "source-over";
    } else if (f.kind === "swirl") {
      ctx.strokeStyle = "#a8dcf2";
      ctx.lineWidth = 7;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(
          960,
          440,
          60 + i * 70 + k * 40,
          20 + i * 22,
          0,
          k * 9 + i,
          k * 9 + i + 4.4,
        );
        ctx.stroke();
      }
    } else if (f.kind === "quake") {
      ctx.strokeStyle = "#e8c9a0";
      ctx.lineWidth = 6;
      for (let i = 0; i < 6; i++) {
        const x = 760 + i * 80;
        ctx.beginPath();
        ctx.moveTo(x, 520);
        ctx.lineTo(x + 14, 520 - 90 * Math.sin(k * Math.PI));
        ctx.lineTo(x + 30, 520);
        ctx.stroke();
      }
    } else if (f.kind === "rain") {
      ctx.strokeStyle = "#fff2c0";
      ctx.lineWidth = 3;
      for (let i = 0; i < 16; i++) {
        const x = 740 + ((i * 53) % 480);
        const y = -60 + ((k * 900 + i * 71) % 560);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 14, y - 46);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 合体技の割りこみ：場を暗くして、顔ぶれと技の名前を帯に出す
  function drawLink(ctx, st) {
    const t = st.t;
    const gold = st.trio;
    const a = t < st.band ? Math.min(1, t / 140) : Math.max(0, 1 - (t - st.band) / 180);
    if (a <= 0) return;
    ctx.save();
    ctx.fillStyle = `rgba(4,8,20,${0.62 * a})`;
    nuru(ctx);
    // 技に入る人の足もとから、光が立つ
    ctx.globalCompositeOperation = "lighter";
    st.ids.forEach((id, n) => {
      const i = b.heroes.findIndex((h) => h.id === id);
      if (i < 0) return;
      const p = heroPos(i);
      const up = Math.min(1, Math.max(0, (t - n * 110) / 260));
      const g = ctx.createLinearGradient(0, p.y + 10, 0, p.y - 260 * up);
      g.addColorStop(0, gold ? `rgba(255,214,120,${0.42 * a})` : `rgba(150,220,255,${0.42 * a})`);
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(p.x - 44, p.y + 10 - 270 * up, 88, 270 * up);
      ctx.fillStyle = `rgba(255,255,255,${0.28 * a})`;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y + 6, 58 * up, 16 * up, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = "source-over";
    // 帯
    const open = 1 - (1 - Math.min(1, t / 170)) ** 3;
    const mid = 196;
    const half = 108 * open * (t < st.band ? 1 : a);
    const y0 = mid - half;
    const y1 = mid + half;
    // 帯は、画面の左右のはしまで（傾きは、枠の中と同じ）
    const kata = (26 * (W + 2 * OX)) / W;
    ctx.beginPath();
    ctx.moveTo(-OX, y0 + kata);
    ctx.lineTo(W + OX, y0 - kata);
    ctx.lineTo(W + OX, y1 - kata);
    ctx.lineTo(-OX, y1 + kata);
    ctx.closePath();
    ctx.save();
    ctx.clip();
    const g = ctx.createLinearGradient(-OX, 0, W + OX, 0);
    if (gold) {
      g.addColorStop(0, "#3a2408");
      g.addColorStop(0.45, "#b8821e");
      g.addColorStop(1, "#14254a");
    } else {
      g.addColorStop(0, "#0c2444");
      g.addColorStop(0.5, "#2a78b8");
      g.addColorStop(1, "#0c1a36");
    }
    ctx.fillStyle = g;
    nuru(ctx, 0, 420);
    // 流れる線
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const x = W + OX + 300 - ((t * 2.6 + i * 137) % (W + 2 * OX + 600));
      const y = mid - 120 + ((i * 53) % 240);
      const len = 140 + ((i * 71) % 180);
      ctx.beginPath();
      ctx.moveTo(x, y - x * 0.04 + 26);
      ctx.lineTo(x + len, y - (x + len) * 0.04 + 26);
      ctx.stroke();
    }
    // 顔ぶれ（大きく、左から順にすべりこむ）
    st.ids.forEach((id, n) => {
      const q = 1 - (1 - Math.min(1, Math.max(0, (t - 60 - n * 100) / 260))) ** 3;
      const x = 150 + n * 215 - (1 - q) * 520;
      const big = HERO_H[id] ? 330 : 410;
      ctx.globalAlpha = q;
      // 帯の中でも、少しずつ構える
      const c = Math.max(0, Math.min(4, Math.floor((t - 330 - n * 90) / 105)));
      if (!drawCel(ctx, "at_" + id, c, x, mid - 104 + big + (HERO_H[id] ? 40 : 0), big) && !drawArt(ctx, "hero_" + id, x, mid - 104 + big + (HERO_H[id] ? 40 : 0), big) && !coming("at_" + id))
        person(ctx, x, mid + 100, CHARA[id] || "#888", 0, false, 2.2);
    });
    ctx.globalAlpha = 1;
    // 技の名前（右からすべりこむ）
    const q = 1 - (1 - Math.min(1, Math.max(0, (t - 220) / 240))) ** 3;
    const tx = W - 56 + (1 - q) * 420;
    ctx.textAlign = "right";
    ctx.globalAlpha = q;
    ctx.font = "bold 24px sans-serif";
    ctx.fillStyle = gold ? "#fff0c0" : "#d6efff";
    ctx.fillText(gold ? "３人技" : "２人技", tx, mid - 58);
    let size = 68;
    ctx.font = `bold ${size}px sans-serif`;
    const room = W - 110 - st.ids.length * 215;
    const wide = ctx.measureText(st.name).width;
    if (wide > room) size = Math.max(36, Math.floor((size * room) / wide));
    ctx.font = `bold ${size}px sans-serif`;
    ctx.lineJoin = "round";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "rgba(6,10,24,0.9)";
    ctx.strokeText(st.name, tx, mid + 22);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(st.name, tx, mid + 22);
    ctx.globalAlpha = 1;
    ctx.restore();
    // 帯のふち
    ctx.strokeStyle = gold ? "#ffd978" : "#a8dcf2";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-OX, y0 + kata);
    ctx.lineTo(W + OX, y0 - kata);
    ctx.moveTo(-OX, y1 + kata);
    ctx.lineTo(W + OX, y1 - kata);
    ctx.stroke();
    ctx.restore();
  }

  function burst(ctx, x, y, k, color, n, r) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * k * 0.5, y + Math.sin(a) * r * k * 0.5);
      ctx.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
      ctx.stroke();
    }
  }

  // 硝子の殻：弓なりの面を重ね、光がゆっくり渡る
  // 硝子の波の、またたき（割れていない印）。場所は絵の中の割合
  const GLINT = [[-0.06, 0.94, 0], [0.33, 0.74, 1.7], [-0.36, 0.82, 3.1], [0.16, 0.6, 4.4], [0.42, 0.5, 5.3]];
  function drawShell(ctx, x, y, h, t) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const [u, v, ph] of GLINT) {
      const k = Math.max(0, Math.sin(t * 1.5 + ph)) ** 6;
      if (k < 0.03) continue;
      const cx = x + u * h;
      const cy = y - v * h;
      const r = 26 * k;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(236,250,255,${0.85 * k})`);
      g.addColorStop(1, "rgba(160,220,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = `rgba(255,255,255,${0.9 * k})`;
      ctx.fillRect(cx - r, cy - 1, r * 2, 2);
      ctx.fillRect(cx - 1, cy - r, 2, r * 2);
    }
    ctx.restore();
  }

  // 最後の相手：体は isari.js。名前と体力は、窓のすぐ上に長く出す
  function drawBoss(ctx, f, j) {
    drawIsari(ctx, isa, flash["foe" + j] > 0 ? Math.min(0.8, flash["foe" + j] / 170) : 0);
  }
  function drawBossBar(ctx, f) {
    const x = 716;
    const y = 530;
    ctx.fillStyle = "rgba(6,10,22,0.62)";
    ctx.beginPath();
    ctx.roundRect(x - 14, y - 28, 554, 42, 10);
    ctx.fill();
    bar(ctx, x, y, 526, 8, f.hp / f.maxHp, f.openT > 0 ? "#ffb04a" : "#e0603a");
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 21px sans-serif";
    ctx.fillText(f.name, x, y - 8);
    const marks = [];
    if (f.glow) marks.push(["灯が明るい", "#ffd27a"]);
    if (f.openT > 0) marks.push(["口が開いている！", "#ffb04a"]);
    if (f.stopT > 0) marks.push(["止め", "#a8c4ff"]);
    else if (f.slowT > 0) marks.push(["遅れ", "#a8c4ff"]);
    if (f.atkMul > 1.01) marks.push(["攻↑", "#ff8a6a"]);
    if (f.atkMul < 0.99) marks.push(["攻↓", "#8fd0ff"]);
    if (f.hurtMul > 1.01) marks.push(["守↓", "#8fd0ff"]);
    ctx.font = "bold 19px sans-serif";
    let mx = x + 84;
    for (const [m, c] of marks) {
      ctx.fillStyle = c;
      ctx.fillText(m, mx, y - 9);
      mx += ctx.measureText(m).width + 18;
    }
  }

  // 足もとの影。跳んでいる間は、小さくうすくなる
  function foeKage(ctx, x, y, high, up, alpha) {
    const q = Math.max(0.45, 1 - Math.max(0, up) / (high * 0.9));
    ctx.fillStyle = `rgba(10,12,28,${0.3 * alpha * q})`;
    ctx.beginPath();
    ctx.ellipse(x, y, high * 0.36 * q, high * 0.075 * q, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 倒れた相手：粒になって消える。人は、走って逃げるか、ひざをつく
  function drawOwari(ctx, f, j) {
    const k = teki[j];
    if (!k.b || kietaka(k)) return;
    const p = foePos(j), g = sugata(k), x = p.x + k.b.g.zen.dx + g.dx, dy = k.b.g.zen.dy;
    if (!f.fly) foeKage(ctx, x, p.y + 4, takasa(f), -dy, g.alpha * (1 - g.kie));
    if (okuTeki(ctx, k, x, p.y + 6 + dy)) return;
    // 骨で動かせない端末では、うすくなって消える
    ctx.save();
    ctx.globalAlpha *= g.alpha * (1 - g.kie);
    drawArt(ctx, "foe_" + eOf(f), x, p.y + 6 + dy, takasa(f), !!(HONE[eOf(f)] || {}).migi !== g.flip);
    ctx.restore();
  }

  function drawFoe(ctx, f, j, t) {
    if (isa) return drawBoss(ctx, f, j);
    const p = foePos(j);
    const k = teki[j];
    const hitNow = flash["foe" + j] > 0;
    const artH = takasa(f);
    const z = k.b ? k.b.g.zen : { dx: 0, dy: 0 };
    const dx = (hitNow ? Math.sin(t * 90) * 3 : 0) + z.dx;
    const dy = z.dy;
    // 止まっている・遅れている敵には、頭の上に印を出す
    if (f.hp > 0 && (f.stopT > 0 || f.slowT > 0)) {
      ctx.fillStyle = f.stopT > 0 ? "rgba(120,150,220,0.92)" : "rgba(90,110,140,0.9)";
      ctx.beginPath();
      ctx.roundRect(p.x - 36, p.y - artH - 42, 72, 32, 8);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 22px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(f.stopT > 0 ? "止め" : "遅れ", p.x, p.y - artH - 19);
    }
    if (!f.fly) foeKage(ctx, p.x + dx, p.y + 4, artH, -dy, 1);
    const art = "foe_" + eOf(f);
    const ugoku = okuTeki(ctx, k, p.x + dx, p.y + 6 + dy); // 骨で動く体。使えない端末では、1枚の絵のまま
    const ura = !!(HONE[eOf(f)] || {}).migi; // 右向きに描いてある絵
    if (!ugoku && !drawArt(ctx, art, p.x + dx, p.y + 6 + dy, artH, ura, z.sy ? z.sy - 1 : 0)) {
      if (coming(art)) return;
      if (f.kind === "human")
        person(ctx, p.x + dx, p.y, f.color, t, false, f.big ? 1.35 : 1.05);
      else if (f.kind === "spark") {
        // コボレビ：小さな火のかけら
        const y = p.y - 40 + Math.sin(t * 9 + j) * 8;
        const g = ctx.createRadialGradient(p.x + dx, y, 2, p.x + dx, y, 34);
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.4, f.color);
        g.addColorStop(1, "rgba(246,231,160,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x + dx, y, 34, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const big = f.big ? 1.9 : f.maxHp > 100 ? 1.35 : 1;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.ellipse(
          p.x + dx,
          p.y - 34 * big + Math.sin(t * 3 + j) * 4,
          46 * big,
          34 * big,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.fillStyle = "#f3e9a8";
        ctx.beginPath();
        ctx.arc(
          p.x + dx - 14,
          p.y - 40 * big + Math.sin(t * 3 + j) * 4,
          6,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
    }
    // 当たったとき：その姿のまま白く光る（絵の無い敵だけ、丸で光らせる）
    if (hitNow && !ugoku && !drawWhite(ctx, art, p.x + dx, p.y + 6 + dy, artH, Math.min(0.8, flash["foe" + j] / 160))) {
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc(p.x, p.y - 50, 60, 0, Math.PI * 2);
      ctx.fill();
    }
    if (f.shellOn) drawShell(ctx, p.x + dx, p.y + 6 + dy, artH, t);
  }
  // 相手の状態（溜め・盾・太鼓で上がった分・弱らせ）
  function shirushi(f) {
    const marks = [];
    if (!f || f.hp <= 0) return marks;
    if (f.shellOn) marks.push(["殻", "#c4ecff"]);
    if (f.charging) marks.push(["溜め！", "#ff6b5a"]);
    if (f.cover) marks.push(["かばう", "#d8c08a"]);
    if (f.atkMul > 1.01) marks.push(["攻↑", "#ffb04a"]);
    if (f.spdMul > 1.01) marks.push(["速↑", "#ffb04a"]);
    if (f.atkMul < 0.99) marks.push(["攻↓", "#8fd0ff"]);
    return marks;
  }
  // 相手の名・体力・様子の印。前に立つ相手の体に隠れないように、体をぜんぶ描いたあとに出す
  function drawNafuda(ctx, f, j, t) {
    const p = foePos(j);
    bar(ctx, p.x - 50, p.y + 14, 100, 8, f.hp / f.maxHp, "#e0603a");
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.font = "bold 21px sans-serif";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(8,12,24,0.72)"; // 石だたみや砂の上でも読めるように、ふちを付ける
    const marks = shirushi(f);
    const fuda = (text, x, y, iro) => {
      ctx.strokeText(text, x, y);
      ctx.fillStyle = iro;
      ctx.fillText(text, x, y);
    };
    // 印は名の下。手前に立つ相手は、下が窓に隠れるので、名の右にならべる
    const yoko = marks.length > 0 && p.y + 66 > PANEL_Y;
    const naHaba = ctx.measureText(f.name).width;
    ctx.font = "bold 19px sans-serif";
    const haba = marks.map((m) => ctx.measureText(m[0]).width + 9);
    const zen = haba.reduce((v, w) => v + w, 0);
    // 右どなりの相手にも印があれば、ぶつからないよう左へ寄せる（左どなりに印が無い時だけ）
    const tonari = yoko && b.foes[j + 1] ? shirushi(b.foes[j + 1]) : [];
    const yose = tonari.length && !shirushi(b.foes[j - 1]).length ? Math.max(0, p.x + (naHaba + zen) / 2 + 12 - (foePos(j + 1).x - tonari.reduce((v, m) => v + ctx.measureText(m[0]).width + 9, -9) / 2)) : 0;
    let mx = (yoko ? p.x + (naHaba - zen) / 2 + 9 : p.x - (zen - 9) / 2) - yose;
    marks.forEach((m, i) => {
      fuda(m[0], mx + (haba[i] - 9) / 2, p.y + (yoko ? 41 : 62), m[1]);
      mx += haba[i];
    });
    ctx.font = "bold 21px sans-serif";
    fuda(f.name, (yoko ? p.x - zen / 2 : p.x) - yose, p.y + 42, "#fff");
    if (pick && pick.side === "foe") ring(ctx, p.x, p.y - 50, t);
    // 線・輪のわざ：この相手をねらうと何体に当たるか
    if (pick && pick.side === "foe" && pick.cmd.type === "tech") {
      const me = b.heroes.findIndex((h) => h.id === b.active);
      const tech = Object.values(TECHS).flat().find((x) => x.id === pick.cmd.id);
      if (tech && (tech.eff.line || tech.eff.area) && me >= 0) {
        const n = reach(b, me, j, tech.eff).length;
        ctx.fillStyle = n > 1 ? "#ffd24a" : "rgba(255,255,255,0.75)";
        ctx.font = "bold 24px sans-serif";
        ctx.fillText(n + "体", p.x, p.y - 150);
      }
    }
  }

  ses.yoru = (ctx) => haku.yoru(ctx); // 背景も、いっしょに寄せる（main.js）
  ses.draw = (ctx, t) => {
    ctx.fillStyle = "rgba(10,14,24,0.22)";
    nuru(ctx);
    ctx.save();
    // 連携のあいだは、まわりを少し暗くする
    if (stage && stage.type === "link" && stage.t > stage.band) {
      ctx.fillStyle = `rgba(4,8,20,${0.4 * Math.min(1, (stage.t - stage.band) / 160) * Math.max(0, Math.min(1, (stage.at + 250 - stage.t) / 250))})`;
      nuru(ctx);
    }
    if (shake > 0) ctx.translate(Math.sin(t * 80) * 7, Math.cos(t * 67) * 5);
    haku.yoru(ctx);
    if (!isa) sorou(ctx, teki, b.foes, flash, haku.bai()); // この画面の敵を、まとめて作っておく
    b.foes.forEach((f, j) => (f.hp > 0 || isa ? drawFoe(ctx, f, j, t) : drawOwari(ctx, f, j)));
    if (!isa) b.foes.forEach((f, j) => f.hp > 0 && !coming("foe_" + eOf(f)) && drawNafuda(ctx, f, j, t));
    if (isa) {
      drawTide(ctx, isa, false);
      drawFather(ctx, isa);
    }
    // 味方
    const order = b.heroes.map((h, i) => i);
    if (stage && stage.type === "dash") order.push(...order.splice(stage.i, 1));
    if (stage && stage.type === "link") order.sort((x, y) => (heroPos(x).y + (dashOff(x)?.y || 0)) - (heroPos(y).y + (dashOff(y)?.y || 0)));
    order.forEach((i) => {
      const h = b.heroes[i];
      const off = dashOff(i);
      const p = heroPos(i);
      if (off) {
        p.x += off.x;
        p.y += off.y;
      }
      const hitNow = flash["hero" + i] > 0;
      if (h.id === b.active) {
        ctx.fillStyle = "rgba(143,211,238,0.55)";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 4, 46, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = h.hp > 0 ? 1 : 0.35;
      const dx = hitNow ? Math.sin(t * 90) * 3 : h.id === b.active ? 16 : 0;
      const wet = !isa && s.mode === "scene" && SCENES[s.sceneId] && SCENES[s.sceneId].wade; // 床に水のある所では、足首までつかる
      if (wet) inWater(ctx, p.x + dx, p.y + 10, 170, wet * 1.3, t, () => drawHero(ctx, h, i, p.x + dx, p.y + 10, t));
      else {
        ctx.fillStyle = "rgba(10,12,28,0.3)";
        ctx.beginPath();
        ctx.ellipse(p.x + dx, p.y + 8, 44, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        drawHero(ctx, h, i, p.x + dx, p.y + 10, t);
      }
      ctx.globalAlpha = 1;
      if (isa) wade(ctx, isa, p.x + dx, p.y + 10);
      if (h.back && h.hp > 0) {
        ctx.fillStyle = "rgba(14,20,38,0.86)";
        ctx.beginPath();
        ctx.roundRect(p.x - 66, p.y - 209, 132, 32, 8);
        ctx.fill();
        ctx.fillStyle = "#bfe0ff";
        ctx.font = "bold 22px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("背を向けた", p.x, p.y - 186);
      }
      if (h.hp > 0 && h.pinT > 0) {
        ctx.fillStyle = "rgba(60,40,90,0.92)";
        ctx.beginPath();
        ctx.roundRect(p.x - 44, p.y - 214, 88, 30, 8);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 22px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("影縫い", p.x, p.y - 191);
      }
      if (h.guard > 0) {
        ctx.strokeStyle = "#cfd8e3";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.x + 34, p.y - 60, 44, -1.1, 1.1);
        ctx.stroke();
      }
      if (h.hold) {
        ctx.font = "bold 21px sans-serif";
        ctx.textAlign = "center";
        ctx.lineJoin = "round";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(8,12,24,0.72)";
        ctx.strokeText("まつ", p.x, p.y - 128);
        ctx.fillStyle = "#e6edf5";
        ctx.fillText("まつ", p.x, p.y - 128);
      }
      if (pick && pick.side === "hero") ring(ctx, p.x, p.y - 60, t);
    });
    if (isa) {
      drawTide(ctx, isa, true);
      drawLamp(ctx, isa);
    }
    for (const f of fx) drawFx(ctx, f);
    if (isa && !b.result) drawBossBar(ctx, b.foes[0]);
    ctx.restore();
    drawMaku(ctx, haku, nuru);
    if (stage && stage.type === "link") drawLink(ctx, stage);

    // 下の窓。左：命令
    win(ctx, CMD);
    const me = b.heroes.find((h) => h.id === b.active);
    const root = page === "root" ? buttons() : [];
    if (!root.length && page === "root") {
      ctx.fillStyle = "#93a1c4";
      ctx.font = "23px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        b.result ? "" : me ? "" : "ゲージをためている…",
        CMD.x + CMD.w / 2,
        CMD.y + 88,
      );
    }
    // 右：仲間
    win(ctx, STAT);
    // 左から：名・レベル・体力・わざの力・ゲージ・潮位。広がった分は、ゲージと潮位に回す
    const yoyu = STAT.w - 814;
    const G = { x: STAT.x + 510, w: 106 + Math.round(yoyu * 0.55) };
    const S = { x: G.x + G.w + 24, w: 152 + Math.round(yoyu * 0.45) };
    b.heroes.forEach((h, i) => {
      const y = STAT.y + 40 + i * 48;
      const on = h.id === b.active;
      if (on) {
        ctx.fillStyle = "rgba(143,211,238,0.16)";
        ctx.fillRect(STAT.x + 8, y - 30, STAT.w - 16, 44);
      }
      ctx.textAlign = "left";
      ctx.fillStyle = h.hp <= 0 ? "#ff8f8f" : on ? "#8fd3ee" : "#fff";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText(h.name, STAT.x + 18, y);
      ctx.font = "20px sans-serif";
      ctx.fillStyle = "#b4c6d8";
      ctx.fillText("Lv" + h.lv, STAT.x + 106, y);
      if (h.atkDown > 0 || h.slowT > 0) {
        ctx.fillStyle = "#ff9a7a";
        ctx.font = "bold 16px sans-serif";
        ctx.fillText((h.atkDown > 0 ? "攻↓" : "") + (h.slowT > 0 ? "遅" : ""), STAT.x + 102, y - 17);
      }
      ctx.font = "24px sans-serif";
      ctx.fillStyle =
        h.hp <= 0 ? "#ff8f8f" : h.hp < h.maxHp * 0.3 ? "#ffd27a" : "#fff";
      ctx.textAlign = "right";
      ctx.fillText(
        h.hp > 0 ? h.hp + " / " + h.maxHp : "たおれた",
        STAT.x + 328,
        y,
        136,
      );
      ctx.fillStyle = "#b9c8ff";
      ctx.fillText(h.tp + " / " + h.maxTp, STAT.x + 492, y, 124);
      ctx.textAlign = "left";
      ctx.font = "19px sans-serif";
      ctx.fillStyle = "#b4c6d8";
      ctx.fillText("体", STAT.x + 168, y - 1);
      ctx.fillText("力", STAT.x + 344, y - 1);
      bar(ctx, STAT.x + 168, y + 6, 160, 6, h.hp / h.maxHp, "#6fcf7f");
      bar(
        ctx,
        STAT.x + 344,
        y + 6,
        148,
        6,
        h.maxTp ? h.tp / h.maxTp : 0,
        "#8f9cf0",
      );
      bar(
        ctx,
        G.x,
        y - 16,
        G.w,
        18,
        h.gauge / 100,
        h.gauge >= 100 ? "#8fd3ee" : "#4d7fa8",
      );
    });
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c56a";
    ctx.font = "22px sans-serif";
    ctx.fillText("潮位", S.x, STAT.y + 35);
    kaku(ctx, b.tide >= 100 ? "満ちた！" : "満タンで奥義", S.x, STAT.y + 140, S.w, 21, 17);
    // 潮位は、たてに満ちる
    const tx = S.x;
    const ty = STAT.y + 47;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(tx - 1, ty - 1, S.w + 2, 66);
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(tx, ty, S.w, 64);
    const th = (64 * Math.min(100, b.tide)) / 100;
    ctx.fillStyle = b.tide >= 100 ? "#e8c56a" : "#5d9fc4";
    ctx.fillRect(tx, ty + 64 - th, S.w, th);

    // 命令の札
    for (const k of buttons()) {
      if (k.row) continue;
      ctx.fillStyle = k.big
        ? "rgba(150,110,20,0.95)"
        : "rgba(255,255,255,0.09)";
      ctx.beginPath();
      ctx.roundRect(k.x, k.y, k.w, k.h, 8);
      ctx.fill();
      ctx.textAlign = "left";
      ctx.fillStyle = k.off ? "#5f6b85" : k.big ? "#fff3c4" : "#fff";
      ctx.font = "24px sans-serif";
      ctx.fillText(k.label, k.x + 16, k.y + 31);
    }
    const rows = buttons().filter((k) => k.row);
    if (rows.length) {
      const x0 = Math.min(...rows.map((k) => k.x));
      const y0 = Math.min(...rows.map((k) => k.y));
      const x1 = Math.max(...rows.map((k) => k.x + k.w));
      const y1 = Math.max(...rows.map((k) => k.y + k.h));
      win(ctx, { x: x0 - 8, y: y0 - 8, w: x1 - x0 + 16, h: y1 - y0 + 16 });
      for (const k of rows) {
        ctx.fillStyle = k.big
          ? "rgba(150,110,20,0.95)"
          : "rgba(255,255,255,0.08)";
        ctx.beginPath();
        ctx.roundRect(k.x, k.y, k.w, k.h, 8);
        ctx.fill();
        const e = k.shina ? 50 : 0; // 品の絵の分、字を右へ寄せる
        if (e) drawShina(ctx, k.shina, k.x + 29, k.y + 26, 46);
        ctx.textAlign = "left";
        ctx.fillStyle = k.off ? "#5f6b85" : "#fff";
        ctx.font = "24px sans-serif";
        ctx.fillText(k.label, k.x + 14 + e, k.y + (k.note ? 24 : 35));
        if (k.right) {
          ctx.textAlign = "right";
          ctx.fillStyle = k.off ? "#5f6b85" : "#b9c8ff";
          ctx.font = "22px sans-serif";
          ctx.fillText(k.right, k.x + k.w - 14, k.y + 24);
          ctx.textAlign = "left";
        }
        if (k.note) {
          ctx.fillStyle = k.off ? "#d99a9a" : "#b4c6d8";
          kaku(ctx, k.note, k.x + 14 + e, k.y + 46, k.w - 28 - e, 19, e ? 14 : 16);
        }
      }
    }
    ctx.textAlign = "center";
    if (pick) {
      ctx.fillStyle = "rgba(16,22,34,0.8)";
      ctx.beginPath();
      ctx.roundRect(W / 2 - 330, 84, 660, 48, 12);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "24px sans-serif";
      ctx.fillText(
        pick.side === "foe"
          ? "どの敵に？（敵を押す。ほかを押すとやめる）"
          : "だれに使う？（仲間を押す。ほかを押すとやめる）",
        W / 2,
        116,
      );
    }
    if (banner) {
      win(ctx, { x: W / 2 - 210, y: 8, w: 420, h: 56 });
      ctx.fillStyle = "#e8c56a";
      ctx.font = "bold 30px serif";
      ctx.fillText(banner.text, W / 2, 47);
    }
    // 父のせりふ：わざの名の下に、短く
    if (isa && isa.tell && !b.result && !(stage && stage.type === "link")) {
      const q = isa.tell;
      ctx.globalAlpha = Math.max(0, Math.min(1, q.t / 160) * Math.min(1, (q.dur - q.t) / 300));
      ctx.font = "bold 24px sans-serif";
      const w = ctx.measureText(q.text).width + 48;
      ctx.fillStyle = "rgba(10,16,32,0.88)";
      ctx.beginPath();
      ctx.roundRect(W / 2 - w / 2, 72, w, 44, 12);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.fillText(q.text, W / 2, 102);
      ctx.globalAlpha = 1;
    }
    ctx.save();
    haku.yoru(ctx);
    for (const p of pops) {
      ctx.globalAlpha = 1 - p.t / 900;
      ctx.strokeStyle = "rgba(0,0,0,0.7)";
      ctx.lineWidth = 5;
      ctx.font = "bold 36px sans-serif";
      ctx.strokeText(p.text, p.x, p.y - p.t * 0.05);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - p.t * 0.05);
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (b.result === "lose") {
      const hint = BATTLES[battleId] && BATTLES[battleId].hint;
      win(ctx, { x: W / 2 - 320, y: 220, w: 640, h: (canLeave ? 190 : 120) + (hint ? 40 : 0) });
      if (hint) {
        ctx.fillStyle = "#ffe08a";
        kaku(ctx, hint, W / 2, canLeave ? 428 : 354, 604, 23, 18);
      }
      if (canLeave) {
        ctx.fillStyle = "#2a3a5c";
        ctx.beginPath();
        ctx.roundRect(W / 2 - 290, 336, 270, 56, 10);
        ctx.roundRect(W / 2 + 20, 336, 270, 56, 10);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "24px sans-serif";
        ctx.fillText("もう一度", W / 2 - 155, 373);
        ctx.fillText("引き返す", W / 2 + 155, 373);
      }
      ctx.fillStyle = "#fff";
      ctx.font = "bold 40px serif";
      ctx.fillText("全滅……", W / 2, 272);
      ctx.font = "22px sans-serif";
      ctx.fillText(
        canLeave ? "何も失わない。相手はその場で待っている" : def.mercy ? "画面を押すと再挑戦（相手は、少し疲れている）" : "画面を押すと再挑戦（何も失わない）",
        W / 2,
        316,
      );
    }
    if (b.result === "win" && (report || isa)) {
      const rows2 = report ? report.rows.filter((r) => r.levels) : [];
      const lines = [];
      for (const r of rows2) {
        const g = r.gain || {};
        const ups = [
          g.hp ? "体力+" + g.hp : "",
          g.tp ? "わざの力+" + g.tp : "",
          g.atk ? "攻め+" + g.atk : "",
          g.def ? "守り+" + g.def : "",
          g.agi ? "素早さ+" + g.agi : "",
        ].filter(Boolean);
        lines.push({
          text: "レベルアップ！　" + r.name + "　Lv " + r.lv,
          color: "#8fe3a0",
          size: 24,
        });
        if (ups.length)
          lines.push({ text: ups.join("　"), color: "#cfd8e3", size: 21 });
        for (const name of r.learned)
          lines.push({
            text: "新しいわざ「" + name + "」を覚えた！",
            color: "#ffe08a",
            size: 22,
          });
      }
      const h = 150 + lines.length * 30;
      const y0 = Math.max(20, 250 - h / 2);
      win(ctx, { x: W / 2 - 360, y: y0, w: 720, h });
      ctx.fillStyle = "#fff";
      ctx.font = "bold 38px serif";
      ctx.fillText(
        b.foes.every((f) => f.fled) ? "逃げられた……" : def.won || "勝利！",
        W / 2,
        y0 + 52,
      );
      if (report) {
        ctx.font = "24px sans-serif";
        ctx.fillStyle = "#e8c56a";
        ctx.fillText(
          "経験値 +" + report.exp + "　　" + MONEY + " +" + report.gold,
          W / 2,
          y0 + 92,
        );
        lines.forEach((ln, i) => {
          ctx.fillStyle = ln.color;
          ctx.font = ln.size + "px sans-serif";
          ctx.fillText(ln.text, W / 2, y0 + 128 + i * 30);
        });
        ctx.fillStyle = "#9fb4c8";
        ctx.font = "20px sans-serif";
        ctx.fillText("画面を押すと進む", W / 2, y0 + h - 14);
      }
    }
  };

  const paint = ses.draw;
  ses.draw = (ctx, t) => {
    if (!held) return paint(ctx, t);
    const now = lookNow();
    lookPut(held);
    try {
      paint(ctx, t);
    } finally {
      lookPut(now);
    }
  };
  return ses;
}
