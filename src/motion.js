// 人物のコマ。絵は tools/motion.py が1枚絵から作った assets/pc_*（歩き・待ち）、st_*（戦いの待ち）、at_*（攻撃）。
import { ART, layLit, miburiDe } from "./art.js";
import { SHEETS } from "./data/sheets.js";

// 1コマを、足もと (x, footY)・高さ h で描く。描けたら true（絵がまだなら false。呼んだ側が前の描き方に落とす）
export function drawCel(ctx, name, i, x, footY, h, flip = false) {
  const m = SHEETS[name];
  const im = ART[name];
  if (!m || !im) return false;
  if (miburiDe(ctx, name, i, x, footY, h, flip, 0, (X, Y) => drawCel(ctx, name, i, X, Y, h, flip))) return true;
  const k = h / m.h;
  const cx = (m.cx ?? m.cw / 2) * k;
  const y = footY - (m.ch - m.foot) * k;
  const sx = (i % m.cols) * m.cw;
  const sy = Math.floor(i / m.cols) * m.ch;
  if (flip) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    layLit(ctx, name, im, (q) => ctx.drawImage(q, sx, sy, m.cw, m.ch, -cx, y, m.cw * k, m.ch * k));
    ctx.restore();
  } else layLit(ctx, name, im, (q) => ctx.drawImage(q, sx, sy, m.cw, m.ch, x - cx, y, m.cw * k, m.ch * k));
  return true;
}

// 人ごとのずれ（全員が同じ拍で動かないように）
const seedOf = (id) => ((id.charCodeAt(0) * 7 + id.charCodeAt(id.length - 1) * 13) % 97) / 9.7;

// 立っているときのコマ：息をして、4秒に1度まばたきする
export function idleCel(id, t) {
  const s = seedOf(id);
  const i = Math.floor(t * 5.2 + s) % 8;
  if ((t + s) % 4.1 < 0.13) return i > 2 && i < 7 ? 17 : 16;
  return 8 + i;
}

// 足が地面に着いた時に知らせる先（足音）。f(人, x, y, 足 0・1, 人の高さ, 立ち止まって足をそろえたか, 時刻, 水の中か)
let fumu = null;
export const setFumu = (f) => (fumu = f);

// 絵が1枚だけの人の足の運び。上下に揺れる拍 ph が、いちばん低くなる所（πごと）で、足が着く
const ippo = new Map();
export function ashidori(id, ph, x, y, t, size, mizu = false) {
  const n = Math.floor(ph / Math.PI), mae = ippo.get(id);
  ippo.set(id, n);
  if (fumu && n - mae === 1) fumu(id, x, y, n % 2, size, false, t, mizu);
}

// 歩くコマ：時間ではなく、進んだ距離で足を運ぶ（すべって見えない）。size は人の高さ（場面=128）
// 8コマのうち、0 と 4 が、足の着くコマ
const gait = new Map();
export function walkCel(id, x, y, moving, t, size = 128) {
  let g = gait.get(id);
  if (!g) gait.set(id, (g = { x, y, ph: 0 }));
  const d = Math.hypot(x - g.x, y - g.y);
  g.x = x;
  g.y = y;
  const mae = Math.floor(g.ph / 4);
  if (!moving) {
    if (fumu && g.ph % 4 > 1.6) fumu(id, x, y, (mae + 1) % 2, size, true, t); // 浮いていた足を、おろす
    g.ph = 0;
    return idleCel(id, t);
  }
  if (d < 90) g.ph += (d * 128) / (19 * size); // 場面が変わって飛んだときは進めない
  const ima = Math.floor(g.ph / 4);
  if (fumu && ima > mae) fumu(id, x, y, ima % 2, size, false, t);
  return Math.floor(g.ph) % 8;
}

// 絵が1枚だけの人や敵の息づかい（drawArt の puff に渡す）
export const breath = (t, seed, amp = 0.012) => amp * (0.5 + 0.5 * Math.sin(t * 2.1 + seed * 1.7));

// 攻撃のコマ：0〜5で振りかぶり、6で当たり、7・8で振りぬき、9で戻る。at＝当たる時刻
export function blowCel(t, at) {
  if (t < at) return Math.max(0, Math.min(5, Math.floor((t / at) * 6)));
  const u = t - at;
  return u < 60 ? 6 : u < 150 ? 7 : u < 270 ? 8 : 9;
}
