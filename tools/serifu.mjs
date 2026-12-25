// 台本を読み物の形で書き出す（総点検用）。使い方: node tools/serifu.mjs 出力フォルダ
import { writeFileSync } from "node:fs";
import { EVENTS, book } from "../src/data/script.js";
import { CH1_EVENTS } from "../src/data/ch1.js";
import { CH2_EVENTS } from "../src/data/ch2.js";
import { CH3_EVENTS } from "../src/data/ch3.js";
import { CH4_EVENTS } from "../src/data/ch4.js";
import { CH5_EVENTS } from "../src/data/ch5.js";
import { CH6_EVENTS } from "../src/data/ch6.js";
import { FINALE_EVENTS } from "../src/data/finale.js";
import { SIDE_EVENTS } from "../src/data/side.js";
import { CH7_EVENTS } from "../src/data/ch7.js";
import { CH9_EVENTS } from "../src/data/ch9.js";
import { CH9B_EVENTS } from "../src/data/ch9b.js";
import { CH7B_EVENTS } from "../src/data/ch7b.js";
import { KOKORO_EVENTS } from "../src/data/kokoro.js";
import { TSUTSUMI_EVENTS } from "../src/data/tsutsumi.js";
import { CH8_EVENTS } from "../src/data/ch8.js";

const out = process.argv[2] || ".";
const cond = (c) => (typeof c === "string" ? c : JSON.stringify(c));
function flat(cmds, d, L) {
  const pad = "  ".repeat(d);
  for (const c of cmds || []) {
    if (c[0] === "say") L.push(pad + (c[1] ? c[1] + "「" + c[2] + "」" : "（" + c[2] + "）"));
    else if (c[0] === "if") {
      L.push(pad + "〔もし " + cond(c[1]) + "〕");
      flat(c[2], d + 1, L);
      if (c[3] && c[3].length) {
        L.push(pad + "〔でなければ〕");
        flat(c[3], d + 1, L);
      }
    } else if (c[0] === "choice") {
      L.push(pad + "〔選ぶ：" + c[1] + "〕");
      for (const o of c[2] || []) {
        L.push(pad + "  ▶" + o[0]);
        flat(o[1], d + 2, L);
      }
    } else if (["battle", "goto", "join", "pic", "era", "snd", "bgm", "flash", "bead", "flag"].includes(c[0])) L.push(pad + "〔" + c[0] + " " + c[1] + "〕");
  }
}
function dump(name, evs) {
  const L = [];
  for (const [id, cmds] of Object.entries(evs)) {
    L.push("", "■ " + id);
    flat(cmds, 0, L);
  }
  writeFileSync(out + "/" + name + ".txt", L.join("\n"), "utf8");
  console.log(name, L.length);
}
const known = new Set([CH1_EVENTS, CH2_EVENTS, CH3_EVENTS, CH4_EVENTS, CH5_EVENTS, CH6_EVENTS, FINALE_EVENTS, SIDE_EVENTS, CH7_EVENTS, CH7B_EVENTS, KOKORO_EVENTS, TSUTSUMI_EVENTS, CH8_EVENTS, CH9_EVENTS, CH9B_EVENTS].flatMap((e) => Object.keys(e)));
const base = Object.fromEntries(Object.entries(EVENTS).filter(([k]) => !known.has(k)));
dump("s0_jo", { ...base, book5: book(false), book4: book(true) });
dump("s1", Object.fromEntries(Object.keys(CH1_EVENTS).map((k) => [k, EVENTS[k]])));
dump("s2", Object.fromEntries(Object.keys(CH2_EVENTS).map((k) => [k, EVENTS[k]])));
dump("s3", Object.fromEntries(Object.keys(CH3_EVENTS).map((k) => [k, EVENTS[k]])));
dump("s4", CH4_EVENTS);
dump("s5", CH5_EVENTS);
dump("s6", CH6_EVENTS);
dump("s7_fin", FINALE_EVENTS);
dump("s8_side", SIDE_EVENTS);
dump("s7a", CH7_EVENTS);
dump("s7b", CH7B_EVENTS);
dump("s9_tsutsumi", TSUTSUMI_EVENTS);
// 心残り：新しい出来事と、心残りが足された既存の出来事（足された分も含めて全部出る）
const KOKORO_KEYS = ["n_kiri", "n_board", "guard", "kid", "n_hiwa", "fisher", "tg_ko", "ido", "u_dusk", "u_hiwa", "tg_nazuna", "mk_daiku", "k_toumoku", "s_aratame", "i_tagane", "i_sumi", "futa_shrine", "tz_tana", "tz_hako", "m_pilot", "s_ninai"];
dump("s9_kokoro", Object.fromEntries(KOKORO_KEYS.map((k) => [k, EVENTS[k]])));
// 8章：新しい出来事と、8章が前に足された既存の出来事
const CH8_WRAP = ["kid", "granny", "note", "mother", "isu", "father_top", "uro", "q_misago"];
dump("s8a", CH8_EVENTS);
dump("s9a", CH9_EVENTS);
dump("s9b", CH9B_EVENTS);
dump("s8b", Object.fromEntries(CH8_WRAP.map((k) => [k, EVENTS[k]])));
