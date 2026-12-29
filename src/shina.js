// 品物の絵（武器・よろい・かざり・どうぐ・結び玉）。絵と番号の表は tools/shina.py が作る（AIの絵ではない）。
import { ART } from "./art.js";
import { RETSU, SHINA, TEN } from "./data/shina.js";

const BAI = 4; // いちど4倍の大きな点にしてから、画面の大きさに合わせる（点の大きさがそろい、にじまない）
const e = new Map();
export function ookii(key) {
  let c = e.get(key);
  if (c) return c;
  const im = ART.shina;
  if (!im || !(key in SHINA)) return null;
  if (e.size > 39) e.delete(e.keys().next().value); // ため過ぎない
  c = Object.assign(document.createElement("canvas"), { width: TEN * BAI, height: TEN * BAI });
  const g = c.getContext("2d");
  g.imageSmoothingEnabled = false;
  const i = SHINA[key];
  g.drawImage(im, (i % RETSU) * TEN, Math.floor(i / RETSU) * TEN, TEN, TEN, 0, 0, TEN * BAI, TEN * BAI);
  e.set(key, c);
  return c;
}

// まんなか (cx, cy) に、size の大きさで描く。kage＝下に落とす影の濃さ、usui＝うすさ（持っている物など）
export function drawShina(ctx, key, cx, cy, size, { kage = 0, usui = 1 } = {}) {
  const c = ookii(key);
  if (!c) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  if (kage) {
    ctx.fillStyle = `rgba(0,0,0,${kage * usui})`;
    ctx.beginPath();
    ctx.ellipse(cx, cy + size * 0.47, size * 0.4, size * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha *= usui;
  ctx.drawImage(c, cx - size / 2, cy - size / 2, size, size);
  ctx.restore();
  return true;
}
