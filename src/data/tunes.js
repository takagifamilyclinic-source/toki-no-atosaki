// どの場面で、どの曲・どの環境音を鳴らすか。曲そのものは tools/music/ の楽譜にある。
// 話の途中で曲を変えるときは cues.js に書く（出来事の中に ["bgm", "名前"] と書いてもよい。["bgm", null] は無音、["bgm"] はもとの曲）。
// その出来事が終わると、場面の曲へ戻る。
import { test } from "../cond.js";

// 場面ごとの曲
const SCENE = {
  lhtop_now: "title",
  shrine_now: "forest",
  toki_now: "forest",
  toki_sail: "forest",
  uro_now: "forest",
  hillcellar_now: "cellar",
  cellar2_now: "cellar",
  cellar3_now: "cellar",
  chika_now: "cellar",
  isodo_past: "cellar",
  dock_under: "cellar",
  hillcellar_oya: "cellar",
  seto_now: "cellar",
  mio_now: "machi",
  shiro_now: "machi",
  iwa_now: "machi",
  saka_now: "isle",
  kako_now: "isle",
  kako_oya: "isle",
  tou_now: "peak",
  tou_oya: "peak",
  kare_now: "dry",
  chinto_now: "deep",
  shin_now: "deep",
  kane_dusk: "kane",
  kane_oya: "kane",
  // 終章。null は曲なし（波の音や、静けさだけにする所）
  lhtop_yoru: "omoi",
  hill_yoru: "omoi",
  cellar_yoru: "omoi",
  port_yoru: "omoi",
  home_yoru: "omoi",
  port_yu: "kage",
  kane_x: "kane",
  port_kiku: null,
  cellar_x: "kage",
  port_x: "oya",
  shimai: null,
  kuchi: "usoasa",
  hama_yoake: null,
  hama_asa: "kane",
  port_saigo: "wakare",
  // 後日談は、もういない人の曲（橋＝ハヤセ、船渠＝ミギワ、岩＝ミサゴ）。結びの歌は、名前の流れ（roll.js）で頭から鳴らす
  ato_hashi: "past",
  ato_mio: "sail",
  ato_iwa: "nagisa",
  ato_akari: null,
};
// 旗しだいで曲が変わる場面（上から見て、合ったもの）
const WHEN = [
  ["home_now", { all: ["gone", { not: "cord" }] }, null], // 父が消えた家。波の音だけ
];
// 書いていない場面は、時代の曲
const ERA = { now: "port", oya: "oya", sail: "sail", past: "past", kodai: "hinowa", taiko: "nagisa", dusk: "dusk" };
// 全体図と、内海の図
const MAP = { now: "sea", past: "past", dusk: "dusk", sail: "sail" };

// 場面ごとの環境音
const AIR = {
  home_now: "nami",
  port_now: "nami",
  port_past: "nami",
  port_oya: "nami",
  mio_past: "nami",
  iso_past: "nami",
  sea_past: "umi",
  hill_now: "kaze",
  hill_past: "kaze",
  hill_oya: "kaze",
  lhtop_now: "kaze",
  hillcellar_now: "chika",
  cellar2_now: "chika",
  cellar3_now: "chika",
  hillcellar_oya: "chika",
  isodo_past: "chika",
  seto_now: "chika",
  chika_now: "chika",
  dock_under: "chika",
  shin_now: "fukami",
  shrine_now: "mori",
  toki_now: "mori",
  toki_sail: "mori",
  uro_now: "mori",
  uro_oya: "mori",
  port_dusk: "yube",
  hill_dusk: "yube",
  shrine_dusk: "yube",
  kane_dusk: "yube",
  kane_oya: "nami",
  mio_now: "machi",
  mio_sail: "machi",
  dock_sail: "machi",
  shiro_now: "machi",
  saka_now: "nami",
  saka_past: "nami",
  kako_now: "kaze",
  kako_oya: "kaze",
  iwa_now: "yama",
  iwa_sail: "yama",
  tou_now: "kaze",
  tou_oya: "kaze",
  kare_now: "kaze",
  kare_kodai: "nami",
  hinowa: "hi",
  chinto_now: "umi",
  nagisa_taiko: "nami",
  // 終章
  lhtop_yoru: "kaze",
  hill_yoru: "kaze",
  hanare: "nami",
  cellar_yoru: "chika",
  port_yoru: "nami",
  home_yoru: "nami",
  port_yu: "nami",
  kane_x: "yube",
  port_kiku: "nami",
  cellar_x: "chika",
  port_x: "nami",
  kuchi: "nami",
  hama_yoake: "nami",
  home_asa: "nami",
  port_asa: "nami",
  hama_asa: "nami",
  port_saigo: "nami",
  ato_hashi: "nami",
  ato_mio: "machi",
  ato_iwa: "umi",
  ato_akari: "kaze",
};
// 旗しだいで環境音が変わる場面。海が戻った所と、作りものの朝から波が消える所
const AIR_WHEN = [
  ["kane_x", "x_kane", "nami"],
  ["shimai", "x_nekiri", "nami"],
  ["kuchi", "k_1", null],
];
// 終章の一枚絵の環境音（書いていない絵は、何も鳴らさない。行きの海には、波の音が無い）
const PIC_AIR = { x_nami: "nami", x_umi_kaeri: "umi", x_umi_asa: "umi", x_todai: "umi", x_ji: "nami", x_iwa: "umi", x_ehon: "nami" };
for (let i = 1; i <= 9; i++) PIC_AIR["x_sora" + i] = "nami";

// 主（ぬし）の戦い
export const BOSS = new Set(["kogashira", "nushi", "kure", "kagiban", "funakui", "kagenui", "hainushi", "kuzurenushi", "izuminushi", "uronushi", "tsuribikui", "hari_nushi"]);
// 4章からの戦いは、潮の変わり目の曲
const LATE = 14;
export const battleTune = (id, rec) => (id === "isari" ? "isari" : BOSS.has(id) ? "boss" : (rec || 0) >= LATE ? "battle2" : "battle");

// q：title 題の画面／battleId・rec・win・lose 戦い／over 話の中で決めた曲／pic 一枚絵／quiet 曲の無い場面／sceneId・era・map・sea
export function bgmFor(q) {
  if (q.title) return "title";
  if (q.battleId) return q.lose ? null : q.win ? "win" : battleTune(q.battleId, q.rec);
  if (q.over !== undefined) return q.over;
  if (q.pic && !q.pic.startsWith("x_")) return "title"; // 終章の絵（x_）は、場面の曲のまま見せる
  if (q.quiet) return null;
  if (q.map || q.sea) return MAP[q.era] || "sea";
  for (const [id, when, name] of WHEN) if (id === q.sceneId && test(when, q.flags || {})) return name;
  if (q.sceneId in SCENE) return SCENE[q.sceneId];
  return ERA[q.era] || "port";
}
export function ambFor(q) {
  if (q.title) return "nami";
  if (q.battleId) return null;
  if (q.pic) return PIC_AIR[q.pic] || null;
  if (q.map || q.sea) return q.era === "dusk" ? "yube" : "umi";
  for (const [id, when, name] of AIR_WHEN) if (id === q.sceneId && test(when, q.flags || {})) return name;
  return AIR[q.sceneId] || null;
}

// この出来事で鳴る曲の名（はじめの3つまで）。始まったときに先に読んでおくため
// sceneSong(場面の名, 旗)＝話の中で移る先（記録の場面など）の曲
export function songsIn(cmds, flags, recOf, sceneSong) {
  const L = [];
  let over; // 話の中で決めた曲。決まっているあいだは、場面が替わっても曲は替わらない
  const now = { ...flags };
  const walk = (q) => {
    for (const c of q || []) {
      if (c[0] === "bgm") {
        over = c.length > 1 ? c[1] : undefined;
        if (c[1]) L.push(c[1]);
      } else if (c[0] === "flag") now[c[1]] = true;
      else if (c[0] === "goto") {
        const n = over === undefined && sceneSong ? sceneSong(c[1], now) : null;
        if (n) L.push(n);
      }
      else if (c[0] === "roll") L.push("owari");
      else if (c[0] === "battle") L.push(battleTune(c[1], recOf ? recOf(c[1]) : 0));
      else if (c[0] === "if") walk(test(c[1], now) ? c[2] : c[3]);
      else if (c[0] === "choice") for (const o of c[2]) walk(o[1]);
    }
  };
  walk(cmds);
  return [...new Set(L)].slice(0, 3);
}

// せりふの字送りの音の高さ。声の感じに合わせる
const VOICE = { ナギ: 1, サヨ: 1.2, ハヤセ: 0.86, ガンジ: 0.7, ミギワ: 1.1, ツグミ: 1.5, ホムラ: 1.4, ハカリ: 1.28, トウマ: 0.76, 若いトウマ: 0.82, 母: 1.16, セリ: 1.16, 父: 0.76, ウロ: 0.9, ミサゴ: 0.94, 昔のツグミ: 1.5, ヒワ: 1.46, 若者: 0.98, 検め役: 1.04, オモリ: 0.8, 渡りの年寄り: 0.78, てびき: 1.1 };
export function voiceOf(who) {
  if (!who) return { rate: 0.9, vol: 0.5 };
  if (VOICE[who]) return { rate: VOICE[who], vol: 1 };
  if (/子$|子（|子ども|ナズナ|赤ん坊|娘/.test(who)) return { rate: 1.42, vol: 1 };
  if (/女|おかみ|王妃|母|ばあ|おばば/.test(who)) return { rate: 1.12, vol: 1 };
  if (/年寄り|長|頭|棟梁|じい|じじ|おやじ/.test(who)) return { rate: 0.74, vol: 1 };
  return { rate: 0.92, vol: 1 };
}

// 戦いの音。たたかう：人ごと／わざ：演出ごと（null は、その人の「たたかう」と同じ音）
export const HIT_SE = { nagi: "slash", sayo: "arrow", hayase: "smash", ganji: "smash", migiwa: "ono", tsugumi: "suzu", homura: "yari", touma: "sao" };
export const KIND_SE = { wave: "wave", swirl: "swirl", quake: "quake", rain: "rain", smoke: "smoke", buff: "buff", guard: "guard", fire: "fire", boom: "boom", bolt: "bolt", smash: "smash", smash2: "smash2", slash2: null, claw: null, heal: null, trio: null };
// 音の出だしから、当たる瞬間までの秒数。踏みこみに合わせて、この分だけ先に鳴らす
export const LEAD = { slash: 0.085, arrow: 0.15, smash: 0.07, smash2: 0.09, ono: 0.09, yari: 0.09, sao: 0.13, wave: 0.12, swirl: 0.2, rain: 0.17, fire: 0.03, bolt: 0, quake: 0, boom: 0, suzu: 0 };
