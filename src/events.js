import { test } from "./cond.js";
import { giveBead, putBead, setFuta } from "./data/rpg.js";
import { setFlag, visit, join, addItem } from "./state.js";
import { SCENES } from "./data/scenes.js";
import { switchEra } from "./era.js";
import { restAll, equipBest, gainExp, expNeed } from "./data/rpg.js";
import { SEA_DEST as DEST2, SEA_PORTS as PORTS2 } from "./data/ch2.js";
import { CH3_SEA_DEST, CH3_SEA_PORTS } from "./data/ch3.js";
import { CH4_SEA_DEST, CH4_SEA_PORTS } from "./data/ch4.js";
import { CH5_SEA_DEST, CH5_SEA_PORTS } from "./data/ch5.js";
import { CH6_SEA_DEST, CH6_SEA_PORTS } from "./data/ch6.js";
import { CH7_SEA_DEST, CH7_SEA_PORTS } from "./data/ch7.js";
import { CH7B_SEA_DEST, CH7B_SEA_PORTS } from "./data/ch7b.js";

const SEA_DEST = { ...DEST2, ...CH3_SEA_DEST, ...CH4_SEA_DEST, ...CH5_SEA_DEST, ...CH6_SEA_DEST, ...CH7_SEA_DEST, ...CH7B_SEA_DEST };
const NO_LAND = PORTS2.concat(CH3_SEA_PORTS, CH4_SEA_PORTS, CH5_SEA_PORTS, CH6_SEA_PORTS, CH7_SEA_PORTS, CH7B_SEA_PORTS).filter((p) => p.land === false).map((p) => p.id);

// セリフを1字ずつ出す。句読点で息をつぐ
const CHAR_MS = 42;
const PAUSE = { "。": 300, "、": 150, "…": 170, "！": 260, "？": 260, "—": 120 };
// age（ミリ秒）までに出ている字数
export function sayShown(text, age) {
  let t = 0;
  let n = 0;
  for (const ch of text) {
    t += CHAR_MS;
    if (t > age) break;
    n += 1;
    t += PAUSE[ch] || 0;
  }
  return n;
}

export const KNOWN = [
  "say",
  "flag",
  "join",
  "item",
  "visit",
  "goto",
  "map",
  "era",
  "flash", // ほかの時代が、一瞬見える（時代、ミリ秒）。いまの時代を書けば、ただの光。すぐあとにその時代へ渡る時は、書かない（渡る時の歪みだけでよい）
  "if",
  "battle",
  "shop",
  "rest",
  "gold",
  "give",
  "bead",
  "futa",
  "pic",
  "choice",
  "sea",
  "seago",
  "snd",
  "bgm",
  "beat", // 一拍を待って押す（beat.js）
  "roll", // 名前の流れ（roll.js）
  "ma", // 間。せりふの窓を消して、場面だけを見せる（ミリ秒、場面を上へずらす量）。0.6秒たてば、押して飛ばせる
  "come", // 町の人が歩いて来る・場所を移る（ugoki.js）。待たずに次へ進む
  "leave", // 町の人が歩いて去る。着いたら姿が消える
  "hide", // 旗が立っても、@come で来るまでは姿を見せない
  "yori", // カメラがゆっくり寄る（だれ、倍、秒、見る高さ）。待たずに次へ進む（yori.js）
  "hiku", // 寄ったカメラが、元へ引く（秒）。話が終われば、書かなくても引く。だれ・倍も書けば、はじめから寄った所に置いて、そこから引く
  "walk", // 話の中で、先頭の人が歩く（行き先の x、1秒に進む長さ）。待たずに次へ進む
  "keep", // 「前の日」の控えを取る
  "clear", // 結末まで見た印を残す
];

// 止まる所（せりふ・戦いなど）までのあいだに、時代が替わるか、ほかの時代が見えるか。途中で立つ旗も考える
const TOMARU = new Set(["say", "choice", "battle", "shop", "sea", "beat", "roll", "ma"]);
export function kawaru(queue, s) {
  const f = { ...s.flags };
  // true＝替わる／false＝その前に止まる／null＝まだ分からない
  const miru = (L) => {
    for (const c of L) {
      if (c[0] === "flag") f[c[1]] = true;
      else if (c[0] === "goto" && SCENES[c[1]]) { if (SCENES[c[1]].era !== s.era) return true; }
      else if (c[0] === "era" || c[0] === "flash") return c[1] !== s.era;
      else if (TOMARU.has(c[0])) return false;
      else if (c[0] === "if") {
        const q = miru((test(c[1], f) ? c[2] : c[3]) || []);
        if (q !== null) return q;
      }
    }
    return null;
  };
  return miru(queue) === true;
}

// 出来事を1つずつ進める。say は tap で次へ。flash は時間で戻る。
export function createRunner(s, opts = {}) {
  const typing = !!opts.typing; // 1字ずつ出す（試験では切っておく）
  let lastWho = null;
  const guardMs = opts.guardMs || 0; // say が出てからこの時間は送らない（歩く連打での読み飛ばし防止）
  let queue = [];
  let get = []; // いま手に入れた物の絵。すぐあとの地の文（「〜を手に入れた。」）といっしょに見せる
  const ring = (name) => opts.snd && opts.snd(name, false);
  const r = {
    busy: false,
    view: null,
    bgm: undefined, // 話の中で決めた曲。undefined＝場面の曲のまま、null＝無音
    yori: null, // カメラの寄り（["yori"]・["hiku"]）。無ければ、いつもの画面
    pic: null, // 画面いっぱいの一枚絵（導入など）。["pic", 名前] で出し、["pic", null] で消す
    start(cmds) {
      if (r.busy || !Array.isArray(cmds) || cmds.length === 0) return false;
      queue = cmds.slice();
      get = [];
      s.seaAt = null; // 海の上の居場所は、1つの出来事の中だけで持つ
      r.bgm = undefined;
      r.yori = null;
      r.busy = true;
      if (opts.begin) opts.begin(cmds);
      advance();
      return true;
    },
    tap() {
      if (r.busy && r.view && r.view.kind === "ma" && r.view.t > 600) return void advance();
      if (!r.busy || !r.view || r.view.kind !== "say") return;
      if (r.view.age < guardMs) return;
      // 出しきる前に押したら、まず全文を出す。もう一度押すと次へ
      if (typing && !r.view.full) {
        r.view.full = true;
        return;
      }
      advance();
    },
    // 出来事を途中でやめる（負けて引き返したとき）。この先の旗は立たない
    abort() {
      queue = [];
      r.view = null;
      r.busy = false;
      r.pic = null;
      r.yori = null;
      r.bgm = undefined;
    },
    // 選択肢を選ぶ。選んだ側の出来事を、続きの前に差しこむ
    choose(i) {
      if (!r.busy || !r.view || r.view.kind !== "choice") return;
      const o = r.view.opts[i];
      if (!o) return;
      queue = (o[1] || []).concat(queue);
      advance();
    },
    // 戦闘の結果を受け取る。勝ったら先へ。負けたら同じ戦闘のまま（絵の側がやり直す）
    resolve(result) {
      if (!r.busy || !r.view) return;
      if (r.view.kind === "battle") {
        if (result === "win") advance();
      } else if (["shop", "sea", "beat", "roll"].includes(r.view.kind)) advance(); // 店・内海の図・一拍・名前の流れは、すんだら先へ
    },
    tick(dt) {
      if (r.view && r.view.kind === "flash") {
        r.view.t += dt;
      } else if (r.view && r.view.kind === "say") {
        r.view.age += dt;
        if (typing && !r.view.full) {
          const n = sayShown(r.view.text, r.view.age);
          if (n > r.view.shown) r.view.typed = true; // 字が進んだコマ（音を鳴らす合図）
          r.view.shown = n;
          if (n >= r.view.len) r.view.full = true;
        }
      }
      if (r.view && r.view.kind === "flash") {
        if (r.view.t >= r.view.ms) advance();
      } else if (r.view && r.view.kind === "ma") {
        r.view.t += dt;
        if (r.view.t >= r.view.ms) advance();
      }
    },
  };

  function advance() {
    r.view = null;
    if (opts.mae && kawaru(queue, s)) opts.mae(); // 時代が替わる前に、いまの景色を控えてもらう（watari.js）
    while (queue.length) {
      const c = queue.shift();
      switch (c[0]) {
        case "say":
          r.view = { kind: "say", who: c[1], text: c[2], age: 0, shown: 0, len: [...c[2]].length, full: !typing, same: lastWho === c[1], iro: c[3] }; // iro＝会話の顔の表情（src/kao.js）
          if (get.length && !c[1]) r.view.shina = get;
          get = [];
          lastWho = c[1];
          return;
        case "choice":
          r.view = { kind: "choice", prompt: c[1], opts: c[2] || [] };
          return;
        case "battle":
          r.yori = null;
          r.view = { kind: "battle", id: c[1] };
          return;
        case "shop":
          r.view = { kind: "shop", id: c[1] };
          return;
        case "sea": // 内海の図を開く。着いた港は s.seaDest に入る
          r.view = { kind: "sea" };
          return;
        case "beat":
        case "roll":
          r.view = { kind: c[0], id: c[1] };
          return;
        case "ma":
          if (!typing) break; // 画面の無い試験では、待たない
          r.view = { kind: "ma", ms: c[1] || 1500, up: c[2] || 0, t: 0 };
          return;
        case "keep":
        case "clear":
          if (opts[c[0]]) opts[c[0]]();
          break;
        case "seago": {
          const dest = s.seaDest;
          s.seaAt = NO_LAND.includes(dest) ? dest : null;
          s.seaDest = null;
          queue = (SEA_DEST[dest] || []).concat(queue);
          break;
        }
        case "give": // 最初の武器を過去に預ける（手もとから無くなる）
          setFlag(s, "gave_" + c[1]);
          for (const id of s.party) if (s.heroes[id] && s.heroes[id].weapon === c[1]) equipBest(s);
          break;
        case "yori":
          r.yori = { who: c[1] ?? null, bai: c[2] || 1.2, sec: c[3] || 6, y: c[4] ?? null };
          break;
        case "hiku":
          r.yori = c[2] === undefined ? { hiku: true, sec: c[1] || 1.6 } : { hiku: true, sec: c[1] || 6, who: c[2], bai: c[3] || 1.3 };
          break;
        case "walk":
          if (typing) r.walk = { x: c[1], v: c[2] || 260 };
          else s.x = c[1];
          break;
        case "come":
        case "leave":
        case "hide":
          if (opts.hito) opts.hito(c);
          break;
        case "pic":
          r.pic = c[1] || null;
          if (r.pic && r.pic.startsWith("bk_")) ring("page"); // 絵本をめくる
          break;
        case "bgm":
          r.bgm = c.length > 1 ? c[1] : undefined;
          break;
        case "snd": // 話の中で鳴る音（鐘など）
          if (opts.snd) opts.snd(c[1], true, c[2]);
          break;
        case "rest":
          restAll(s);
          ring("heal");
          break;
        case "gold":
          s.gold = Math.max(0, (s.gold || 0) + (c[1] || 0));
          break;
        case "flash":
          r.view = { kind: "flash", era: c[1], ms: c[2] || 1800, t: 0 };
          ring("era");
          return;
        case "flag":
          setFlag(s, c[1]);
          break;
        case "join": {
          join(s, c[1]);
          // c[2]＝加わるときの最低Lv。ナギより1つ下までは追いつかせる
          const st = s.heroes[c[1]];
          const want = c[2] ? Math.max(c[2], ((s.heroes.nagi && s.heroes.nagi.lv) || 1) - 1) : 0;
          while (st && st.lv < want) gainExp(c[1], st, expNeed(st.lv) - st.exp);
          ring("level");
          break;
        }
        case "bead": // 結び玉を手に入れる
          if (giveBead(s, c[1]) && c[2] && s.heroes[c[2]]) putBead(s, c[2], c[1]);
          get.push("tama_" + c[1]);
          ring("get");
          break;
        case "futa": // 二つ名を付ける
          setFuta(s, c[1], c[2]);
          ring("level");
          break;
        case "item":
          addItem(s, c[1], c[2] || 1);
          if ((c[2] || 1) > 0) get.push(c[1] === "cord" ? "himo" : c[1]);
          ring("get");
          break;
        case "visit":
          visit(s, c[1]);
          break;
        case "goto": {
          r.walk = null;
          r.yori = null;
          const sc = SCENES[c[1]];
          if (sc) {
            s.mode = "scene";
            s.sceneId = sc.id;
            s.era = sc.era;
            s.x = c[2] ?? sc.entryX ?? 200;
            s.y = Math.max(600, sc.band[0]);
          }
          break;
        }
        case "map":
          s.mode = "map";
          s.sceneId = null;
          s.x = c[1];
          s.y = c[2];
          break;
        case "era":
          switchEra(s, c[1]); // 音は、画面の歪み（main.js）といっしょに鳴る
          break;
        case "if":
          queue = (test(c[1], s.flags) ? c[2] || [] : c[3] || []).concat(queue);
          break;
        default:
          break;
      }
    }
    r.busy = false;
    r.pic = null;
    r.yori = null;
    r.bgm = undefined;
  }

  return r;
}
