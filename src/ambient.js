// 背景に重ねる小さな動き（水のきらめき・鳥・ちり・雪・火の粉・しずく・灯のゆらぎ）。
// 絵は描き直さない。1コマに足すのは、小さな四角と線が数十個、ぼかしの絵が数枚まで。
// 置き場所は絵の名前ごとに下の表で決める。x は場面の中の位置、y は画面の高さ。

import { awase, hidden, shiftAt, tateAt } from "./relief.js";
import { OX } from "./haba.js";

const W = 1280;
const TAU = Math.PI * 2;

// 決まった数をいつも返す、ばらつきの元（同じ i と s なら同じ値）
function rnd(i, s) {
  const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
function wrap(v, span) {
  return ((v % span) + span) % span;
}

// ---- 表を書くための短い形 ----
const glint = (x0, x1, y0, y1, n, o = {}) => ({
  k: "glint",
  x0,
  x1,
  y0,
  y1,
  n,
  ...o,
});
const stars = (x0, x1, y0, y1, n) => ({
  k: "glint",
  x0,
  x1,
  y0,
  y1,
  n,
  fixed: true,
  a: 0.9,
});
const birds = (y0, y1, n = 4, col = "rgba(40,48,58,0.7)") => ({
  k: "birds",
  y0,
  y1,
  n,
  col,
});
const glow = (x, y, r, col, a = 0.5) => ({ k: "glow", x, y, r, col, a });
const ember = (x, y, n = 8, h = 170, sp = 60, col = ["#ffd27a", "#ff8a3c"]) => ({
  k: "ember",
  x,
  y,
  n,
  h,
  sp,
  col,
});
const AOI = ["#e6f6ff", "#6fb6ff"]; // 青白い火
const drip = (x, y1, y0 = 0, per = 3.4) => ({ k: "drip", x, y0, y1, per });
// 水ぎわの、そこだけの小さなゆれ（soko＝岸の線。ここより下には描かない）
const yura = (x, y, w, h, soko, col = "150,190,186") => ({ k: "yura", x, y, w, h, soko, col });
const rays = (x, y, len, ang, n = 3) => ({ k: "rays", x, y, len, ang, n });
// 煙突のけむり
const smoke = (x, y, n = 6, h = 150, col = "226,226,232", a = 1) => ({ k: "smoke", x, y, n, h, col, a });
// 灯台の灯が回ってくるたびに、ふっと明るむ所
const sweep = (x, y, r, col, a = 0.5) => ({ k: "sweep", x, y, r, col, a });
// 漂うもの。front は人より手前に描く
const DRIFT = {
  dust: {
    n: 14,
    col: "255,244,220",
    size: 2,
    vx: 5,
    vy: -4,
    sway: 10,
    a: 0.4,
    blink: 1,
  },
  pollen: {
    n: 10,
    col: "255,255,232",
    size: 2,
    vx: 14,
    vy: -3,
    sway: 14,
    a: 0.55,
    blink: 1,
  },
  snow: {
    n: 34,
    col: "255,255,255",
    size: 3,
    vx: -14,
    vy: 46,
    sway: 12,
    a: 0.85,
  },
  ash: { n: 20, col: "58,30,26", size: 2, vx: 46, vy: 9, sway: 8, a: 0.55 },
  spray: {
    n: 16,
    col: "236,244,246",
    size: 2,
    vx: -120,
    vy: 14,
    sway: 4,
    a: 0.5,
  },
  leaf: { n: 6, col: "150,170,84", size: 3, vx: 16, vy: 26, sway: 22, a: 0.8 },
};
const drift = (kind, o = {}) => ({
  k: "drift",
  ...DRIFT[kind],
  front: true,
  ...o,
});

const WARM = "255,170,80";
const RED = "255,80,50";

const NIGHT = "196,216,255";
// 夜の港の窓あかり
const MADO = [
  glow(75, 145, 70, WARM, 0.3),
  glow(210, 130, 76, WARM, 0.3),
  glow(415, 90, 44, WARM, 0.3),
  glow(415, 222, 58, WARM, 0.3),
  glow(558, 406, 40, WARM, 0.35),
  glow(770, 250, 44, WARM, 0.3),
  glow(842, 250, 62, WARM, 0.3),
  glow(1013, 250, 52, WARM, 0.3),
  glow(150, 480, 170, WARM, 0.24),
  smoke(884, 58, 5, 120, "120,130,160"),
  glint(1240, 2040, 292, 360, 9, { a: 0.5, col: NIGHT }),
];

const AMB = {
  // 序章の岬と港
  home_now: [drift("dust", { x0: 1040, x1: 1560, y0: 240, y1: 620, n: 12 })],
  home_now_gone: [drift("dust", { x0: 1040, x1: 1560, y0: 240, y1: 620, n: 12 })],
  home_now_taken: [
    drift("dust", { x0: 1040, x1: 1480, y0: 240, y1: 620, n: 12 }),
  ],
  home_asa: [drift("dust", { x0: 1040, x1: 1480, y0: 240, y1: 620, n: 12 })],
  port_now: [
    glint(1300, 2740, 290, 360, 12),
    glint(2060, 2740, 360, 468, 10),
    birds(30, 200, 4),
  ],
  port_now_pile: [glint(1300, 2000, 290, 360, 10), birds(30, 180, 4)],
  // 20年前（8章）
  port_oya: [glint(1300, 2000, 290, 360, 10), glint(2110, 2260, 400, 520, 6), birds(30, 180, 5)],
  port_now_dawn: [
    glint(1640, 1800, 292, 362, 12, { col: "255,226,170" }),
    birds(40, 170, 3),
  ],
  hill_now: [
    glint(0, 470, 135, 330, 12),
    glint(470, 1150, 135, 175, 6),
    glint(1750, 2020, 140, 270, 6),
    glint(2020, 2560, 135, 170, 4),
    glint(2560, 2840, 150, 370, 8),
    birds(20, 110, 4),
    drift("pollen"),
  ],
  hillcellar_now: [
    glow(512, 382, 150, RED, 0.45),
    glow(737, 232, 90, WARM, 0.4),
    glow(1162, 232, 90, WARM, 0.4),
    drift("dust", { n: 10 }),
  ],
  hillcellar_oya: [
    glow(737, 232, 90, WARM, 0.4),
    glow(1162, 232, 90, WARM, 0.4),
    drift("dust", { n: 8 }),
  ],
  hillcellar_yu: [
    glow(150, 200, 170, WARM, 0.35),
    glow(512, 382, 150, RED, 0.45),
    glow(737, 232, 90, WARM, 0.4),
    glow(1162, 232, 90, WARM, 0.4),
    drift("dust", { n: 12 }),
  ],
  cellar2_now: [
    drip(880, 646),
    drip(1900, 648, 0, 4.3),
    drip(2650, 644, 0, 5.1),
    drift("dust", { col: "200,240,232" }),
  ],
  cellar3_now: [
    drip(1010, 506, 300, 2.9),
    drip(1312, 352, 0, 4.1),
    drift("dust", { col: "200,240,232", n: 10 }),
  ],
  lhtop_now: [drift("dust", { x0: 80, x1: 700, y0: 60, y1: 500, n: 10 })],
  shrine_now: [glint(400, 700, 285, 368, 8), drift("leaf")],
  // 300年前
  hill_past: [
    glint(0, 540, 135, 320, 10, { a: 0.6 }),
    glint(1980, 2680, 135, 300, 10, { a: 0.6 }),
    glint(1480, 1780, 130, 180, 4, { a: 0.6 }),
    glow(225, 505, 110, WARM, 0.5),
    ember(225, 495, 5, 110, 26),
    birds(20, 110, 3),
  ],
  port_past: [
    glint(600, 930, 170, 290, 7, { a: 0.6 }),
    glint(1000, 1450, 150, 188, 5, { a: 0.6 }),
    glint(1520, 2900, 200, 290, 14, { a: 0.6 }),
    birds(20, 90, 3),
  ],
  iso_past: [drift("spray", { y0: 150, y1: 520 }), birds(20, 130, 5)],
  isodo_past: [
    glow(412, 220, 120, WARM, 0.5),
    glow(1100, 220, 120, WARM, 0.5),
    drip(637, 512, 0, 3.1),
    drift("dust", { n: 8 }),
  ],
  sea_past: [glint(0, 1600, 380, 700, 20, { a: 0.6 })],
  // 暮れ残り（海が干上がった先の時代）
  port_dusk: [drift("ash")],
  hill_dusk: [drift("ash")],
  shrine_dusk: [drift("ash", { n: 14 })],
  kane_dusk: [drift("ash", { n: 14 })],
  // 20年前の夕方。夕飯の煙が、まっすぐ上がる
  kane_oya: [
    glint(800, 1000, 352, 490, 12, { col: "255,222,170" }),
    glint(0, 150, 360, 490, 4, { col: "255,222,170" }),
    glint(1370, 1600, 352, 490, 5, { col: "255,222,170" }),
    smoke(366, 306, 7, 210, "236,214,206"),
    smoke(646, 288, 7, 200, "236,214,206"),
    smoke(742, 294, 6, 190, "236,214,206"),
    birds(40, 200, 4),
  ],
  kane_oya_ato: [glint(0, 1600, 352, 490, 14, { col: "255,214,170", a: 0.7 })],
  // 2章から先
  seto_now: [
    glint(84, 210, 474, 590, 6, { col: "220,255,250" }),
    glint(1130, 1330, 638, 672, 5, { col: "170,230,240" }),
    drip(672, 516, 0, 3.7),
    drift("dust", { col: "220,255,250", n: 10 }),
  ],
  seto_mizu: [
    glint(84, 210, 474, 590, 6, { col: "220,255,250" }),
    glint(720, 1180, 516, 712, 14, { col: "170,214,214", a: 0.7 }),
    drip(960, 560, 0, 3.7),
    drift("dust", { col: "220,255,250", n: 10, x1: 760 }),
  ],
  mio_now: [glint(560, 1600, 400, 505, 10, { a: 0.6 }), birds(20, 120, 3)],
  mio_past: [glint(960, 1540, 200, 430, 9, { a: 0.5 }), birds(30, 150, 4)],
  mio_sail: [glint(1040, 1280, 200, 470, 8, { a: 0.7 }), birds(20, 200, 5)],
  dock_sail: [
    glint(1130, 1600, 470, 556, 8),
    glint(1200, 1500, 110, 230, 5, { a: 0.6 }),
    birds(10, 110, 4),
  ],
  dock_under: [
    drip(1050, 606, 400),
    drip(1700, 604, 420, 4.4),
    drift("dust", { col: "200,240,232", n: 10 }),
  ],
  shiro_now: [
    glint(180, 1150, 474, 520, 8, { a: 0.6, col: "226,250,220" }),
    glow(1555, 470, 90, WARM, 0.45),
    birds(10, 90, 3),
  ],
  shiro_now_ok: [
    glint(180, 1150, 474, 520, 8, { a: 0.6, col: "226,250,220" }),
    glow(1555, 470, 90, WARM, 0.45),
    birds(10, 90, 3),
  ],
  chika_now: [
    rays(800, 0, 330, 0, 2),
    drift("dust", { x0: 640, x1: 960, y0: 20, y1: 420, n: 10 }),
  ],
  saka_now: [glint(0, 400, 330, 440, 7, { a: 0.5 })],
  saka_now_dan: [glint(0, 400, 330, 440, 7, { a: 0.5 })],
  saka_now_asa: [glint(40, 380, 330, 520, 16, { a: 0.8 })],
  saka_past: [
    glint(0, 250, 330, 420, 4, { a: 0.5 }),
    glow(1275, 400, 120, RED, 0.5),
    ember(1270, 410, 8, 190, 70),
  ],
  kako_now: [glint(120, 1380, 290, 470, 9, { a: 0.4 }), yura(1136, 526, 44, 13, 542)], // ひびの所だけ、水がゆれる
  kako_oya: [
    glow(1125, 457, 190, RED, 0.5),
    ember(1125, 450, 12, 220, 150),
  ],
  kako_oya_ato: [stars(430, 1160, 0, 40, 9), glint(200, 1000, 290, 470, 6, { a: 0.3, col: "190,206,236" })],
  iwa_now: [birds(30, 130, 3)],
  iwa_now_ok: [birds(30, 130, 3)],
  iwa_sail: [birds(30, 130, 4)],
  tou_now: [
    glint(200, 1000, 200, 318, 9, { a: 0.6 }),
    birds(20, 180, 4),
    drift("pollen", { n: 8 }),
  ],
  tou_oya: [
    stars(0, 440, 0, 150, 9),
    glint(300, 400, 222, 268, 5, { col: "200,220,255" }),
    ember(840, 440, 7, 230, 110, AOI),
  ],
  tou_oya_ato: [stars(0, 1420, 0, 140, 13), glint(300, 760, 196, 268, 6, { col: "200,220,255", a: 0.6 })],
  kare_now: [drift("snow", { n: 26 })],
  kare_now_ok: [drift("snow", { n: 20 }), glow(475, 427, 60, WARM, 0.5)],
  kare_kodai: [
    glint(0, 980, 250, 312, 8),
    glint(0, 1050, 520, 580, 8),
    glint(1465, 1560, 330, 450, 9, { col: "255,244,190" }),
    birds(30, 200, 5),
  ],
  hinowa: [glint(520, 1340, 245, 385, 14), birds(20, 150, 4)],
  toki_now: [drift("snow", { n: 24 })],
  toki_now_ok: [drift("snow", { n: 16 })],
  toki_sail: [
    glint(0, 450, 420, 540, 7, { col: "230,255,250" }),
    glint(1100, 1600, 420, 540, 7, { col: "230,255,250" }),
    drift("leaf", { n: 7 }),
  ],
  uro_now: [drift("snow", { x0: 0, x1: 560, y0: 0, y1: 550, n: 14 })],
  uro_oya: [
    glow(800, 450, 260, "90,166,255", 0.4),
    ember(800, 400, 10, 300, 70, AOI),
    stars(150, 380, 110, 260, 5),
  ],
  uro_oya_ato: [stars(150, 380, 110, 260, 5)],
  // 7章後半
  chinto_now: [glint(0, 1600, 425, 515, 16, { a: 0.7 }), birds(60, 300, 4)],
  shin_now: [
    rays(130, 42, 512, 0.5, 3),
    glint(200, 1000, 566, 690, 12, { col: "226,246,255" }),
    drift("dust", {
      x0: 40,
      x1: 620,
      y0: 100,
      y1: 560,
      n: 12,
      col: "230,246,255",
    }),
  ],
  nagisa_taiko: [
    glint(0, 1600, 360, 440, 14),
    glint(200, 1250, 470, 590, 7, { a: 0.5 }),
    birds(60, 280, 4),
  ],
  nagisa_taiko_yami: [stars(0, 1250, 0, 320, 16), glint(0, 1600, 360, 440, 5, { a: 0.3, col: "170,190,226" })],
  nagisa_taiko_yoru: [
    stars(0, 1250, 0, 320, 16),
    glint(430, 545, 345, 450, 10, { col: "214,232,255" }),
    glint(0, 1600, 360, 440, 6, { a: 0.4, col: "214,232,255" }),
  ],
  // 終章。前の晩
  hill_yoru: [
    stars(0, 1120, 0, 118, 11),
    stars(1740, 2840, 0, 118, 11),
    glint(0, 470, 140, 330, 9, { a: 0.5, col: NIGHT }),
    glint(1780, 2520, 140, 190, 7, { a: 0.5, col: NIGHT }),
    glow(1843, 505, 150, RED, 0.45),
    ember(1843, 520, 4, 110, 40),
  ],
  port_yoru: [...MADO, glow(2800, 430, 130, WARM, 0.45), glow(3043, 262, 96, WARM, 0.5), stars(1180, 3060, 0, 150, 15)],
  port_x: [...MADO, stars(1180, 2480, 0, 150, 11), glint(2580, 2740, 350, 500, 5, { col: "255,222,160", a: 0.7 })],
  hillcellar_yoru: [
    glow(512, 382, 150, RED, 0.45),
    glow(737, 232, 90, WARM, 0.4),
    glow(1162, 232, 90, WARM, 0.4),
    drift("dust", { n: 10 }),
  ],
  home_yoru: [
    glow(740, 482, 190, WARM, 0.42),
    stars(6, 96, 205, 320, 3),
    stars(1204, 1296, 205, 320, 3),
    glint(1200, 1296, 336, 396, 3, { a: 0.5, col: NIGHT }),
    glint(0, 96, 336, 396, 3, { a: 0.5, col: NIGHT }),
  ],
  lhtop_yoru: [
    glow(1000, 346, 170, WARM, 0.45),
    stars(150, 450, 10, 122, 4),
    glint(230, 440, 212, 292, 4, { a: 0.5, col: NIGHT }),
    drift("dust", { x0: 640, x1: 1120, y0: 170, y1: 520, n: 8 }),
  ],
  // しまいの浜（shimai）には、風も、波も、星も無い。何も動かさない
  shimai_umi: [glint(0, 1600, 372, 650, 18, { a: 0.55, col: NIGHT }), stars(0, 1600, 0, 320, 9)],
  kuchi_naka: [drift("dust", { x0: 40, x1: 1560, y0: 200, y1: 620, n: 12, col: "255,250,228" })],
  // 海の戻った鐘の浜（夕方・夜明け前・朝）
  kane_x_umi: [glint(800, 1000, 352, 490, 12, { col: "255,220,160" }), glint(0, 150, 360, 490, 4, { col: "255,220,160" }), glint(1370, 1600, 352, 490, 5, { col: "255,220,160" }), birds(40, 220, 4)],
  wakare: [glint(560, 1500, 352, 490, 16, { col: "255,222,164", a: 0.75 }), birds(40, 230, 4)],
  wakare_yoru: [stars(0, 1600, 0, 250, 18), glint(560, 1500, 352, 490, 14, { a: 0.55, col: NIGHT })],
  kane_x_yoru: [stars(0, 1040, 0, 270, 16), stars(1310, 1600, 0, 230, 5), glint(40, 1040, 350, 490, 14, { a: 0.55, col: NIGHT })],
  kane_x_asa: [
    glint(440, 1040, 350, 490, 14, { col: "255,250,222" }),
    glint(1330, 1600, 350, 490, 4, { col: "255,250,222" }),
    smoke(366, 306, 16, 230, "92,96,120", 2.4), // 朝の明るい空では、暗い色のほうが見える
    birds(40, 220, 5),
    drift("leaf", { x0: 1330, x1: 1600, y0: 380, y1: 620, n: 7, col: "250,186,200", vx: 24, vy: 20, size: 3 }),
  ],
  // 灯のともった夜。灯が回ってくるたびに、窓が明るむ
  lhtop_akari: [sweep(290, 142, 330, "255,240,200", 0.5), drift("dust", { x0: 80, x1: 700, y0: 60, y1: 500, n: 10 })],
  // 全体図と内海の図（画面にそのまま置く）
  map_now: [
    glint(540, 700, 0, 300, 8, { a: 0.6 }),
    glint(560, 760, 410, 720, 9, { a: 0.6 }),
  ],
  map_past: [
    glint(540, 700, 0, 300, 8, { a: 0.6 }),
    glint(560, 760, 410, 720, 9, { a: 0.6 }),
  ],
  sea_map: [glint(330, 980, 180, 500, 22, { a: 0.6 })],
};

// ---- 重さの見張り。コマが落ちているあいだは、数を半分にする ----
let last = 0;
let slow = 0; // コマの間隔のならし（ミリ秒）
let q = 1;
function watch() {
  const now = typeof performance !== "undefined" ? performance.now() : 0;
  const d = now - last;
  last = now;
  if (d <= 0 || d > 200) return; // 画面を離れていたあいだは数えない
  slow = slow ? slow * 0.97 + d * 0.03 : d;
  if (q === 1 && slow > 30) q = 0.5;
  else if (q < 1 && slow < 19) q = 1;
}
export function ambientLoad() {
  return { ms: slow, q };
}

// ---- ぼかしの絵（最初に1回だけ作る） ----
const sprites = {};
function glowSprite(col) {
  if (sprites[col]) return sprites[col];
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  gr.addColorStop(0, `rgba(${col},0.9)`);
  gr.addColorStop(0.4, `rgba(${col},0.32)`);
  gr.addColorStop(1, `rgba(${col},0)`);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return (sprites[col] = c);
}
function raySprite() {
  if (sprites.ray) return sprites.ray;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 256;
  const g = c.getContext("2d");
  const v = g.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, "rgba(255,255,255,0)");
  v.addColorStop(0.16, "rgba(255,255,255,0.85)");
  v.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = v;
  g.fillRect(0, 0, 64, 256);
  // 左右の縁をぼかす
  g.globalCompositeOperation = "destination-in";
  const h = g.createLinearGradient(0, 0, 64, 0);
  h.addColorStop(0, "rgba(0,0,0,0)");
  h.addColorStop(0.5, "rgba(0,0,0,1)");
  h.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = h;
  g.fillRect(0, 0, 64, 256);
  return (sprites.ray = c);
}

// ---- それぞれの描き方 ----
function drawGlint(ctx, e, cam, t, idx) {
  const n = Math.ceil(e.n * q);
  ctx.fillStyle = `rgb(${e.col || "255,255,255"})`;
  const amp = e.a ?? 0.85;
  for (let i = 0; i < n; i++) {
    const s = idx * 17 + i;
    const cyc = 1.6 + rnd(s, 1) * 2.6;
    const tt = t + rnd(s, 2) * cyc;
    const u = (tt % cyc) / cyc;
    const gen = e.fixed ? 0 : Math.floor(tt / cyc) % 97;
    const X = e.x0 + rnd(s, 3 + gen) * (e.x1 - e.x0);
    if (X - cam < -OX - 120 || X - cam > W + OX + 120) continue;
    const ky = rnd(s, 5 + gen);
    const Y = e.y0 + ky * (e.y1 - e.y0);
    const x = X - cam + shiftAt(X, Y + 100);
    if (hidden(X, Y + 100, x)) continue;
    const y = Y + tateAt(X, Y + 100);
    const a = Math.sin(u * Math.PI);
    ctx.globalAlpha = amp * a * a * (e.fixed ? 0.5 + 0.5 * rnd(s, 9) : 1);
    if (e.fixed) ctx.fillRect(x, y, 2, 2);
    else {
      // 遠い水（上）は細く、近い水（下）は長く
      const w = 5 + ky * Math.min(12, (e.y1 - e.y0) / 9);
      ctx.fillRect(Math.round(x - w / 2), Math.round(y), Math.round(w), 2);
    }
  }
  ctx.globalAlpha = 1;
}

function drawBirds(ctx, e, cam, t, idx, sceneW) {
  const n = Math.ceil(e.n * q);
  const span = sceneW * 0.5 + W + 2 * OX + 240;
  ctx.strokeStyle = e.col;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const s = idx * 31 + i;
    // 3羽ずつ、ゆるい群れにする（向きと速さは群れでそろえる）
    const g = idx * 31 + Math.floor(i / 3);
    const dir = rnd(g, 1) < 0.5 ? -1 : 1;
    const sp = 16 + rnd(g, 2) * 22;
    const x = wrap(rnd(g, 3) * span + (i % 3) * 34 + dir * sp * t, span) - 120 - OX - cam * 0.5;
    if (x < -OX - 20 || x > W + OX + 20) continue;
    const y = e.y0 + rnd(g, 4) * (e.y1 - e.y0) + (i % 3) * 9 + Math.sin(t * 0.5 + s) * 6;
    const size = 4 + rnd(s, 5) * 3;
    // はばたきと、すべるような間を混ぜる
    const beat = Math.sin(t * (5.5 + rnd(s, 6) * 2) + s);
    const flap = Math.sin(t * 0.6 + s * 2) > 0.2 ? beat : 0.35;
    ctx.moveTo(x - size, y - flap * size * 0.6);
    ctx.lineTo(x, y);
    ctx.lineTo(x + size, y - flap * size * 0.6);
  }
  ctx.stroke();
}

function drawDrift(ctx, e, cam, t, idx) {
  const n = Math.ceil(e.n * q);
  const area = e.x0 !== undefined;
  const xs = area ? e.x1 - e.x0 : W + 2 * OX + 80;
  const y0 = e.y0 ?? 0;
  const ys = (e.y1 ?? 700) - y0;
  ctx.fillStyle = `rgb(${e.col})`;
  for (let i = 0; i < n; i++) {
    const s = idx * 53 + i;
    const k = 0.6 + rnd(s, 1) * 0.8;
    const sway = Math.sin(t * (0.5 + rnd(s, 2)) + s) * e.sway;
    let x = wrap(
      rnd(s, 3) * xs + e.vx * k * t + sway - (area ? 0 : cam * 1.15),
      xs,
    );
    x = area ? e.x0 + x - cam : x - 40 - OX;
    if (x < -OX - 10 || x > W + OX + 10) continue;
    const y = y0 + wrap(rnd(s, 4) * ys + e.vy * k * t, ys);
    let a = e.a;
    if (e.blink)
      a *= 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (0.6 + rnd(s, 5)) + s * 3));
    // 決めた範囲の縁では、ふっと消える
    if (area)
      a *= Math.min(1, (x + cam - e.x0) / 60, (e.x0 + xs - x - cam) / 60);
    a *= Math.min(1, (y - y0) / 40, (y0 + ys - y) / 40);
    if (a <= 0.02) continue;
    ctx.globalAlpha = a;
    const size = e.size > 2 && rnd(s, 6) < 0.5 ? e.size - 1 : e.size;
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
  ctx.globalAlpha = 1;
}

function drawEmber(ctx, e, cam, t, idx) {
  const n = Math.ceil(e.n * q);
  const dx = shiftAt(e.x, e.y + 100);
  for (let i = 0; i < n; i++) {
    const s = idx * 71 + i;
    const cyc = 2.2 + rnd(s, 1) * 2.4;
    const u = ((t + rnd(s, 2) * cyc) % cyc) / cyc;
    const x =
      e.x + (rnd(s, 3) - 0.5) * e.sp + Math.sin(u * 7 + s) * 10 + u * 24 - cam + dx;
    if (x < -OX - 10 || x > W + OX + 10) continue;
    const y = e.y - u * e.h * (0.6 + rnd(s, 4) * 0.4);
    ctx.globalAlpha = (1 - u) * 0.9;
    ctx.fillStyle = e.col[u < 0.4 ? 0 : 1];
    ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawGlow(ctx, e, cam, t, idx) {
  const x = e.x - cam + shiftAt(e.x, e.y + 100);
  if (x < -OX - e.r || x > W + OX + e.r) return;
  // 火のゆらぎ：速さのちがう波を重ねる
  const f =
    0.78 + 0.12 * Math.sin(t * 9.1 + idx) + 0.1 * Math.sin(t * 14.3 + idx * 2);
  const r = e.r * (0.96 + 0.05 * Math.sin(t * 6.3 + idx));
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = e.a * f;
  ctx.drawImage(glowSprite(e.col), x - r, e.y - r, r * 2, r * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function drawRays(ctx, e, cam, t, idx) {
  const x = e.x - cam + shiftAt(e.x, e.y + 100);
  if (x < -OX - e.len || x > W + OX + e.len) return;
  const im = raySprite();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < e.n; i++) {
    const a = 0.1 + 0.07 * Math.sin(t * (0.35 + i * 0.13) + i * 2.1 + idx);
    ctx.globalAlpha = Math.max(0, a);
    ctx.save();
    ctx.translate(x + (i - (e.n - 1) / 2) * 46, e.y);
    ctx.rotate(-e.ang + (i - 1) * 0.07 + 0.02 * Math.sin(t * 0.2 + i));
    ctx.drawImage(im, -45, 0, 90 + i * 22, e.len);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

function drawDrip(ctx, e, cam, t, idx) {
  const x = e.x - cam + shiftAt(e.x, e.y1 + 100);
  if (x < -OX - 40 || x > W + OX + 40) return;
  const u = (t + rnd(idx, 1) * e.per) % e.per;
  const fall = Math.sqrt((2 * (e.y1 - e.y0)) / 1500); // 落ちきるまでの秒
  if (u < fall) {
    const y = e.y0 + 750 * u * u;
    ctx.fillStyle = "rgba(214,240,246,0.8)";
    ctx.fillRect(Math.round(x), Math.round(y - 7), 2, 7);
  } else if (u < fall + 0.8) {
    const k = (u - fall) / 0.8;
    ctx.strokeStyle = `rgba(214,240,246,${0.6 * (1 - k)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, e.y1, 4 + k * 20, 1.5 + k * 4.5, 0, 0, TAU);
    ctx.stroke();
  }
}

function drawSmoke(ctx, e, cam, t, idx) {
  const x0 = e.x - cam + shiftAt(e.x, e.y + 100);
  if (x0 < -OX - 160 || x0 > W + OX + 60) return;
  const im = glowSprite(e.col);
  const n = Math.ceil(e.n * q);
  for (let i = 0; i < n; i++) {
    const u = (t * 0.09 + i / n + rnd(idx, 1)) % 1;
    const r = 7 + u * 26;
    const x = x0 + u * u * 70 + Math.sin(u * 6 + i) * 7 * u;
    ctx.globalAlpha = Math.min(1, (e.a || 1) * (0.34 * Math.min(1, u * 6) * (1 - u)));
    ctx.drawImage(im, x - r, e.y - u * e.h - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
}
function drawYura(ctx, e, cam, t) {
  const x = e.x - cam + shiftAt(e.x, e.y + 100);
  if (x < -OX - 100 || x > W + OX + 100) return;
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.62 + i / 4) % 1;
    const n = 12;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2 + i;
      const py = e.y + e.h * (0.2 + 0.95 * u) * Math.sin(a) + 1.5 * Math.sin(t * 13 + j * 2 + i);
      if (py > e.soko) continue;
      const w = 5 + 9 * Math.abs(Math.sin(a));
      ctx.fillStyle = `rgba(${e.col},${0.75 * (1 - u) * (0.5 + 0.5 * rnd(j, i))})`;
      ctx.fillRect(Math.round((x + e.w * (0.15 + 0.95 * u) * Math.cos(a) - w / 2) / 2) * 2, Math.round(py / 2) * 2, w, 2);
    }
  }
}
// 向きは gentou.js の todai と同じ（t × 0.62。2本のすじ）
function drawSweep(ctx, e, cam, t) {
  const x = e.x - cam + shiftAt(e.x, e.y + 100);
  const f = Math.abs(Math.sin(t * 0.62)) ** 14;
  if (f < 0.02 || x < -OX - e.r || x > W + OX + e.r) return;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = e.a * f;
  ctx.drawImage(glowSprite(e.col), x - e.r, e.y - e.r, e.r * 2, e.r * 2);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
}

// 絵の1か所に付いている物。カメラが寄った時は、その所に合わせて、まとめて動かす
const TSUKU = new Set(["smoke", "sweep", "ember", "glow", "rays", "drip", "yura"]);
const DRAW = {
  smoke: drawSmoke,
  sweep: drawSweep,
  glint: drawGlint,
  birds: drawBirds,
  drift: drawDrift,
  ember: drawEmber,
  glow: drawGlow,
  rays: drawRays,
  drip: drawDrip,
  yura: drawYura,
};

// name は絵の名前から「bg_」を除いたもの。front=false は人の奥、true は人の手前
export function drawAmbient(ctx, name, cam, t, front = false, sceneW = W) {
  const list = AMB[name];
  if (!list) return;
  if (!front) watch();
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    if (!!e.front !== front) continue;
    const kaku = () => DRAW[e.k](ctx, e, cam, t, i, sceneW);
    if (TSUKU.has(e.k)) awase(ctx, e.x, (e.k === "drip" ? e.y1 : e.y) + 100, cam, kaku);
    else kaku();
  }
}
export const AMBIENT_NAMES = Object.keys(AMB);
