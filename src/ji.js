import { wrapText } from "./wrap.js";

// 字の書き方。スマホの画面は 1280×720 が 844×390 まで縮むので、20 の字が、目で見て 11 くらいになる。
// 幅に入るいちばん大きい字で書く。size から min まで下げ、それでも入らなければ、横に詰める
const HABA = new Map(); // 字の幅（大きさ 100 のとき）は、1回だけ測る
export function ookisa(ctx, text, maxW, size, min = 15, futo = "") {
  const key = futo + text;
  let w = HABA.get(key);
  if (w === undefined) {
    const f = ctx.font;
    ctx.font = (futo ? futo + " " : "") + "100px sans-serif";
    w = ctx.measureText(text).width / 100;
    ctx.font = f;
    if (HABA.size > 800) HABA.clear();
    HABA.set(key, w);
  }
  return Math.max(min, Math.min(size, w > 0 ? Math.floor((maxW / w) * 2) / 2 : size));
}
export function kaku(ctx, text, x, y, maxW, size, min = 15, futo = "") {
  if (!text) return;
  ctx.font = (futo ? futo + " " : "") + ookisa(ctx, text, maxW, size, min, futo) + "px sans-serif";
  ctx.fillText(text, x, y, maxW);
}
// 1行に入らない時は、意味の切れ目で2行に折る。かえり値＝行の数
const ORI = new Map();
export function ori(ctx, text, x, y, maxW, size, lh = size * 1.25) {
  if (!text) return 0;
  ctx.font = size + "px sans-serif";
  const key = size + "/" + Math.round(maxW) + text;
  let ls = ORI.get(key);
  if (!ls) {
    ls = wrapText(text, (v) => ctx.measureText(v).width, maxW, 2);
    if (ORI.size > 200) ORI.clear();
    ORI.set(key, ls);
  }
  ls.forEach((l, i) => ctx.fillText(l, x, y + i * lh, maxW + 24));
  return ls.length;
}
