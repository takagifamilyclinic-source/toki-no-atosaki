// 会話で身ぶりをしている人の体を置く。動きは miburi.js、曲げて描くのは karada.js。
// drawCel・drawArt（仲間と町の人の絵を置く所）から呼ばれる。1つ前のコマで描いた人を、次のコマの初めに敵とまとめて作っておく（hitoMai）。
// WebGL が使えない端末では、跳ねる・かたむく・のびちぢみだけを、1枚の絵のまま描く。
import { setHito, shadeNow } from "./art.js";
import { motoOf, oku } from "./karada.js";
import { honeAru } from "./data/hone_hito.js";
import { koma, kotsu, miburiOf, newHone } from "./miburi.js";

const E = new Map(); // 絵の名・影か・高さ → { b 体, h, sh 光, puff, k さいごに描いたコマ, mae まとめて作ったコマ }
let nama = false; // もとの描き方で描いているあいだ

// put(x, footY)＝もとの描き方
function hito(ctx, name, i, x, footY, h, flip, puff, put) {
  if (nama || !honeAru(name)) return false;
  const v = miburiOf(name);
  const m = v && motoOf(name);
  if (!m || (m.cols > 1 && i < 8)) return false; // 仲間の0〜7コマ目は歩き。身ぶりは、立っている時だけ
  const sh = shadeNow(), kage = !!(sh && sh.kage), key = `${name}|${kage ? 1 : 0}|${Math.round(h)}`;
  let e = E.get(key);
  if (!e) E.set(key, (e = { b: { name, g: newHone(m.r), s: 1, cel: null, cel0: i }, mae: -1 }));
  const dekita = e.mae === koma();
  Object.assign(e, { h, sh, puff, k: koma() });
  e.b.cel0 = i;
  if (!dekita) return false; // はじめの1コマは、もとの絵のまま
  const z = e.b.g.zen, Y = footY + (kage ? 0 : z.dy); // 影は地面に付けたまま
  if (e.b.cel) return oku(ctx, e.b, x, Y, m.r.migi ? !flip : flip);
  const migi = m.r.migi ? !flip : flip;
  nama = true;
  ctx.save();
  ctx.translate(x, Y);
  ctx.transform(z.sx, 0, (migi ? 1 : -1) * z.lean, 1 + v.sy, 0, 0);
  const ok = put(0, 0);
  ctx.restore();
  nama = false;
  return ok;
}
setHito(hito);

// 場面を描く初めに呼ぶ。返した並びを、敵といっしょに karada.js の yoi へ渡す
export function hitoMai() {
  const L = [];
  for (const [key, e] of E) {
    const v = koma() - e.k <= 1 && miburiOf(e.b.name), m = v && motoOf(e.b.name);
    if (!m) { E.delete(key); continue; }
    kotsu(e.b.g, m.r, v, m.H, e.h, e.puff);
    e.mae = koma();
    L.push({ b: e.b, h: e.h, sh: e.sh });
  }
  return L;
}
