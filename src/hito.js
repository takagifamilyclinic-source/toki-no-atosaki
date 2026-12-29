// 会話で身ぶりをしている人の体を置く。動きは miburi.js、曲げて描くのは karada.js。
// drawCel・drawArt（仲間と町の人の絵を置く所）から呼ばれる。1つ前のコマで描いた人を、次のコマの初めに敵とまとめて作っておく（hitoMai）。
// WebGL が使えない端末では、跳ねる・かたむく・のびちぢみだけを、1枚の絵のまま描く。
import { setHito, shadeNow } from "./art.js";
import { junbi, motoOf, oku, ten } from "./karada.js";
import { honeAru } from "./data/hone_hito.js";
import { NA } from "./data/kao_na.js";
import { hitoNa, ima1, koma, kotsu, miburiOf, newHone } from "./miburi.js";
import { dekitaHito } from "./higoro.js";
import { yoriS } from "./relief.js";

const E = new Map(); // 絵の名・影か・高さ → { b 体, h, sh 光, puff, k さいごに描いたコマ, mae まとめて作ったコマ }
let nama = false; // もとの描き方で描いているあいだ
const MAE = new Set(); // この話で、これから話す人の名
const MACHI = new Map(); // 絵の名 → 画面での高さ（点）。話しだす前に、体の絵を少しずつ用意しておく
const YOUI_MS = 4; // そのために、1コマに使ってよい時間
// 話が始まる時に呼ぶ（話しだした瞬間に、大きい絵をまとめて渡して、画面が引っかからないように）
export function yoyaku(cmds) {
  MAE.clear();
  MACHI.clear();
  const f = (c) => { if (!Array.isArray(c)) return; if (c[0] === "say" && typeof c[2] === "string") { const s = (c[3] || "").split(":")[1] || NA[c[1]]; if (s) MAE.add(s); } else for (const v of c) f(v); };
  f(cmds);
}

const bai = (ctx) => { const q = ctx.getTransform(); return Math.hypot(q.a, q.b) / yoriS(); }; // 話の山場で寄っている分は、数えない（寄るたびに、絵を渡しなおさない）
export const mazu = (ctx, name, h) => void MACHI.set(name, h * bai(ctx)); // 手のあいた時に、体の絵を用意しておく

// put(x, footY)＝もとの描き方
export function hito(ctx, name, i, x, footY, h, flip, puff, put) {
  if (nama || !honeAru(name)) return false;
  const v = miburiOf(name), sh = shadeNow(), kage = !!(sh && sh.kage);
  // 仲間の紙は大きいので、歩いているうちから用意しておく。町の人は、話が始まってから
  if (!v && !kage && h > 90 && (name.startsWith("pc_") || MAE.has(hitoNa(name)))) MACHI.set(name, h * bai(ctx));
  const m = v && motoOf(name);
  if (!m || (m.cols > 1 && i < 8)) return false; // 仲間の0〜7コマ目は歩き。身ぶりは、立っている時だけ
  const kore = ima1(), key = `${name}|${kore}|${kage ? 1 : 0}|${Math.round(h)}`;
  let e = E.get(key);
  if (!e) E.set(key, (e = { b: { name, g: newHone(m.r), s: 1, cel: null, cel0: i }, kore, mae: -1 }));
  const dekita = e.mae === koma();
  Object.assign(e, { h, ten: h * bai(ctx), sh, puff, k: koma() });
  e.b.cel0 = i;
  if (!dekita) return false; // はじめの1コマは、もとの絵のまま
  const z = e.b.g.zen, Y = footY + (kage ? 0 : z.dy); // 影は地面に付けたまま
  const migi = m.r.migi ? !flip : flip;
  if (e.b.cel) {
    const r = oku(ctx, e.b, x, Y, migi);
    if (m.r.ito && !kage && (Math.abs(v.ta) > 1 || Math.abs(v.tx) > 0.004)) ito(ctx, e.b, m.r.ito, x, Y, migi, sh);
    return r;
  }
  nama = true;
  ctx.save();
  ctx.translate(x, Y);
  ctx.transform(z.sx, 0, (migi ? 1 : -1) * z.lean, 1 + v.sy, 0, 0);
  const ok = put(0, 0);
  ctx.restore();
  nama = false;
  return ok;
}
// 手から体へのびる糸。ぴんと張っていない時は、少したるむ
function ito(ctx, b, q, x, y, migi, sh) {
  const k = migi ? -1 : 1, [ax, ay] = ten(b, q.a[0], q.a[1], q.so), [bx, by] = ten(b, q.b[0], q.b[1]), l = Math.hypot(ax - bx, ay - by), a = sh ? sh.rgb.map((c) => c + (1 - c) * Math.min(1, sh.near)) : [1, 1, 1];
  ctx.save();
  ctx.strokeStyle = q.iro;
  ctx.globalAlpha *= 0.85 * Math.min(1, (a[0] + a[1] + a[2]) / 3 + 0.1);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(x + k * ax, y + ay);
  ctx.quadraticCurveTo(x + (k * (ax + bx)) / 2, y + (ay + by) / 2 + Math.max(0, 26 - l) * 0.5, x + k * bx, y + by);
  ctx.stroke();
  ctx.restore();
}
setHito(hito);

// 場面を描く初めに呼ぶ。返した並びを、敵といっしょに karada.js の yoi へ渡す
export function hitoMai() {
  const L = [], made = performance.now() + YOUI_MS;
  for (const [n, h] of MACHI) {
    if (!junbi(n, h, made)) break;
    MACHI.delete(n);
    MAE.delete(hitoNa(n));
  }
  for (const [key, e] of E) {
    const v = koma() - e.k <= 1 && miburiOf(e.b.name, e.kore), m = v && motoOf(e.b.name);
    if (!m) { E.delete(key); continue; }
    if (!junbi(e.b.name, e.ten, made + 3)) continue; // 用意が間に合わない時は、できるまで、もとの絵のまま待つ
    kotsu(e.b.g, m.r, v, m.H, e.h, e.puff);
    e.mae = koma();
    dekitaHito(e.kore);
    L.push({ b: e.b, h: e.h, sh: e.sh });
  }
  return L;
}
