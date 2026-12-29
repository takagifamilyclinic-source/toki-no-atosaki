// 戦いの外にいる敵の体（町・野・海を歩く敵、場面に立つ主）。1コマの初めに soroeru でまとめて作り、奥から順に置く。
// 骨の無い絵や、使えない端末では何もしない（呼んだ側が、1枚の絵のまま描く）
import { HONE } from "./data/hone.js";
import { junbi, karada, oku, tomosu, tsuru, yoi } from "./karada.js";
import { susumeru, yuru } from "./shigusa.js";
import { shadeNow, KAGE_IRO } from "./art.js";
import { yoriS } from "./relief.js";

const mochi = new Map(); // 名 → { b 体, k 影の体, t }
const tane = (k) => [...k].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 97, 7) * 0.37;
const KURO = { rgb: KAGE_IRO.split(",").map((v) => v / 255), near: 0 };

// list＝[{ key, art:"foe_…", h, q しぐさ, sh その場の光, naga 長い影も要るか }]、hoka＝いっしょに作っておく人の体（hito.js）。返すのは 名→体
export function soroeru(ctx, list, t, hoka = []) {
  const on = new Map(), mai = [...hoka], q = ctx.getTransform(), ten1 = Math.hypot(q.a, q.b) / yoriS() || 1, made = performance.now() + 4;
  for (const o of list) {
    const foe = (o.art || "").slice(4);
    if (!HONE[foe] || !o.art.startsWith("foe_")) continue;
    if (!junbi(foe, o.h * ten1, made)) continue; // 絵が届いたばかりの時は、少しずつ用意する（できるまでは、1枚の絵のまま）
    const key = o.key + "/" + foe;
    let e = mochi.get(key);
    if (!e) {
      if (mochi.size > 40) mochi.clear();
      const b = karada(foe, tane(key));
      mochi.set(key, (e = { b, k: { ...b, cel: null }, t }));
    }
    const dt = t - e.t;
    e.t = t;
    if (dt > 0) susumeru(e.b.g, { ...o.q, high: o.h }, Math.min(0.05, dt));
    e.k.g = e.b.g;
    on.set(o.key, e);
    mai.push({ b: e.b, h: o.h, sh: o.sh });
    if (o.naga) mai.push({ b: e.k, h: o.h, sh: KURO });
  }
  return mai.length && yoi(ctx, mai, 1, yoriS()) ? on : null;
}
// 1体を置く。描けたら true
export function okuNo(ctx, on, key, x, y, flip) {
  const e = on && on.get(key);
  if (!e) return false;
  const kage = shadeNow() && shadeNow().kage, b = kage ? e.k : e.b, z = b.g.zen, X = x + (flip ? -z.dx : z.dx), Y = y + (kage ? 0 : z.dy); // 影は地面に付けたまま（跳ねた分は、ずらさない）
  if (!oku(ctx, b, X, Y, flip)) return false;
  if (!kage) {
    tsuru(ctx, b, X, Y, 1, flip);
    tomosu(ctx, b, X, Y, 1, flip);
  }
  return true;
}
// 右向きに描いてある絵か（1枚の絵のまま描く時に、向きを合わせる）
export const migiE = (foe) => !!(HONE[foe] || {}).migi;
// 歩く敵のしぐさ：近づくと、口をあけて構える（kyori＝相手との間）
export const arukiKata = (kyori) => ({ aruku: 1, kamae: 0.8 * yuru((190 - kyori) / 110) });
