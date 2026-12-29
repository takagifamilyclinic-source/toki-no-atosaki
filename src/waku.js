// 画面の窓・札・ボタンの、共通の形。濃い藍の地に、金のふち（会話の窓と同じ）。
import { W, H } from "./data/world.js";
import { HL, nuru } from "./haba.js";
import { kaku } from "./ji.js";
import { drawShina } from "./shina.js";
import { MONEY, RANK_NAME } from "./data/rpg.js";

export const KIN = "#e8c56a";
export const SHIRO = "#f4f1e6";
export const USU = "#b4c6d8";
// 画面の左はしと右はし。広い画面では、切り欠きの内がわいっぱいまで使う
export const LX = () => 36 - HL;
export const RX = () => 1244 + HL;
export const CLOSE = { get x() { return W - 190 + HL; }, y: 22, w: 166, h: 56 };
export const shinaDe = (r) => ({ ...r, shina: true }); // 押すと選ぶだけの品。コントローラでは、選ぶと金のボタンへ移る（pad.js の atoFocus）
export const inRect = (r, px, py) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

const kakumaru = (ctx, r, d = 12, sukima = 0) => {
  ctx.beginPath();
  ctx.roundRect(r.x + sukima, r.y + sukima, r.w - 2 * sukima, r.h - 2 * sukima, Math.max(2, d - sukima));
};

// うしろの景色に、暗い幕をかける
export function maku(ctx, koi = 0.8) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(12,18,32,${koi})`);
  g.addColorStop(1, `rgba(6,9,17,${Math.min(1, koi + 0.08)})`);
  ctx.fillStyle = g;
  nuru(ctx);
}

// 窓。usui＝中を少し透かす
export function mado(ctx, r, { d = 14, koi = 0.94, fuchi = 0.85 } = {}) {
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, `rgba(24,35,57,${koi})`);
  g.addColorStop(1, `rgba(11,16,28,${Math.min(1, koi + 0.02)})`);
  ctx.fillStyle = g;
  kakumaru(ctx, r, d);
  ctx.fill();
  ctx.strokeStyle = `rgba(232,197,106,${fuchi})`;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = `rgba(232,197,106,${fuchi * 0.33})`;
  ctx.lineWidth = 1;
  kakumaru(ctx, r, d, 6);
  ctx.stroke();
}

// 中の、1つずつの枠。on＝選んでいる
export function masu(ctx, r, on = false, t = 0) {
  ctx.fillStyle = on ? "rgba(92,72,28,0.62)" : "rgba(255,255,255,0.07)";
  kakumaru(ctx, r, 10);
  ctx.fill();
  ctx.strokeStyle = on ? `rgba(246,214,128,${0.8 + 0.2 * Math.sin(t * 5)})` : "rgba(180,198,216,0.2)";
  ctx.lineWidth = on ? 2.5 : 1.2;
  ctx.stroke();
}

// 品物を置く、くぼんだ台
export function dai(ctx, r) {
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  g.addColorStop(0, "rgba(6,9,17,0.85)");
  g.addColorStop(1, "rgba(38,54,84,0.85)");
  ctx.fillStyle = g;
  kakumaru(ctx, r, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(232,197,106,0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

// 押せるボタン。nashi＝いまは押しても何も起きない
export function botan(ctx, r, label, { nashi = false, sub = "", kin = true, size = 28 } = {}) {
  const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  if (nashi) {
    g.addColorStop(0, "rgba(70,78,92,0.9)");
    g.addColorStop(1, "rgba(48,55,68,0.9)");
  } else if (kin) {
    g.addColorStop(0, "#f6da8c");
    g.addColorStop(0.5, "#e3b755");
    g.addColorStop(1, "#b98634");
  } else {
    g.addColorStop(0, "rgba(66,88,128,0.95)");
    g.addColorStop(1, "rgba(38,54,84,0.95)");
  }
  ctx.fillStyle = "rgba(0,0,0,0.4)";
  kakumaru(ctx, { ...r, y: r.y + 4 }, 12);
  ctx.fill();
  ctx.fillStyle = g;
  kakumaru(ctx, r, 12);
  ctx.fill();
  ctx.strokeStyle = nashi ? "rgba(255,255,255,0.18)" : kin ? "rgba(255,244,200,0.9)" : "rgba(232,197,106,0.6)";
  ctx.lineWidth = 1.5;
  kakumaru(ctx, r, 12, 1.5);
  ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = nashi ? "#a7b0be" : kin ? "#33230b" : "#fff";
  const y = r.y + r.h / 2 + size * 0.36;
  kaku(ctx, label, r.x + r.w / 2, sub ? y - 14 : y, r.w - 20, size, 16, "bold");
  if (sub) kaku(ctx, sub, r.x + r.w / 2, y + 18, r.w - 20, 21, 15, kin && !nashi ? "bold" : "");
  ctx.textAlign = "left";
}

// いちばん上の、題と「とじる」。右に銭
export function dai1(ctx, title) {
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.font = "bold 34px serif";
  ctx.fillStyle = "rgba(0,0,0,0.6)";
  ctx.fillText(title, LX() + 2, 64);
  ctx.fillStyle = KIN;
  ctx.fillText(title, LX(), 62);
  const w = ctx.measureText(title).width;
  // 題の下から右へ、うすれていく金の線
  const g = ctx.createLinearGradient(LX(), 0, LX() + w + 260, 0);
  g.addColorStop(0, "rgba(232,197,106,0.8)");
  g.addColorStop(1, "rgba(232,197,106,0)");
  ctx.fillStyle = g;
  ctx.fillRect(LX(), 76, w + 260, 2);
  botan(ctx, CLOSE, "とじる", { kin: false, size: 24 });
  return LX() + w;
}

// 名札（窓の左上にのせる）
export function nafuda(ctx, who, x, y, iro = "#8a7a5a", size = 24) {
  ctx.font = `bold ${size}px sans-serif`;
  const w = Math.max(110, ctx.measureText(who).width + 48);
  const h = size + 18;
  ctx.fillStyle = "rgba(10,14,24,0.97)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = "rgba(232,197,106,0.85)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = iro;
  ctx.beginPath();
  ctx.roundRect(x + 10, y + 9, 8, h - 18, 3);
  ctx.fill();
  ctx.fillStyle = "#f3e2ad";
  ctx.textAlign = "left";
  ctx.fillText(who, x + 28, y + h / 2 + size * 0.36);
  return w;
}

// 右はしを x にそろえて、持っている銭を出す
export function zeni(ctx, n, x) {
  ctx.font = "bold 28px sans-serif";
  const w = ctx.measureText(String(n)).width;
  ctx.fillStyle = "rgba(8,12,22,0.72)";
  ctx.beginPath();
  ctx.roundRect(x - w - 108, 26, w + 108, 48, 24);
  ctx.fill();
  ctx.strokeStyle = "rgba(232,197,106,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  drawShina(ctx, "zeni", x - w - 80, 50, 40);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffe9a8";
  ctx.fillText(String(n), x - w - 50, 60);
  ctx.fillStyle = KIN;
  ctx.font = "20px sans-serif";
  ctx.fillText(MONEY, x - 38, 59);
}

// 位（並・上・特・極・秘）の、小さなしるし
const KURAI = { 1: "#6f7d8f", 2: "#4d8f6a", 3: "#4a7fc0", 4: "#a06ac0", 5: "#d0922c" };
export function kurai(ctx, rank, x, y, o = 30) {
  ctx.fillStyle = KURAI[rank] || KURAI[1];
  ctx.beginPath();
  ctx.roundRect(x, y, o, o, 6);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `bold ${Math.round(o * 0.68)}px sans-serif`;
  ctx.textAlign = "center";
  ctx.fillText(RANK_NAME[rank] || "並", x + o / 2, y + o * 0.75);
  ctx.textAlign = "left";
}
// 数の札（右はしを x、下を y に）
export function kazu(ctx, text, x, y, o = 20) {
  ctx.font = `bold ${o}px sans-serif`;
  const w = ctx.measureText(text).width + 14;
  ctx.fillStyle = "rgba(10,14,24,0.86)";
  ctx.beginPath();
  ctx.roundRect(x - w, y - o - 6, w, o + 8, 8);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "left";
  ctx.fillText(text, x - w + 7, y - 5);
}
