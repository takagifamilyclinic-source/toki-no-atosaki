// 場面や海の上を歩いている敵。見えていて、触れると戦いになる。
import { test } from "./cond.js";

// 歩いているときの絵の高さ（画面の単位）
export const FIELD_H = {
  harihami: 104,
  ushiobi: 76,
  dorohami: 92,
  sokobi: 78,
  nagarezu: 96,
  tsubute: 64,
  kagerou: 66,
  koriba: 92,
  shimohami: 100,
  shiohami: 82,
  nekui: 100,
  yugehami: 100,
  hieiwa: 96,
  sunahami: 64,
  kagehami: 84,
  fujihami: 88,
  yuhami: 118,
  yobihami: 84,
  tsubohami: 124,
  scout: 132,
  yumimochi: 132,
  tatemochi: 138,
  kosyu: 132,
  isogani: 92,
  arashidori: 104,
  togeuo: 70,
  yodomi: 112,
};

// 置き方の表から、歩く敵をつくる
export function spawn(defs) {
  return (defs || []).map((d, i) => ({
    ...d,
    home: d.x,
    homeY: d.y ?? 610,
    y: d.y ?? 610,
    dir: i % 2 ? 1 : -1,
    ang: i * 2.1,
    dead: false,
  }));
}

// いまの場面の、敵の一覧。話の中で場面が替わった時は、話が終わるまで敵を出さない（前の場面の敵を連れていかない）。終わったら、すっと出す
// moto(s)＝その場面の置き方の表。mieru＝描く敵、hanashi＝話の中のコマで呼ぶ、awaseru＝いまの場面に合わせて置き直す（置き直したら true）
export function createMure(moto) {
  let key = "", list = [], misete = ""; // misete＝話の中で、敵を出さないまま見せている場面
  const kagi = (s) => s.mode + "/" + s.sceneId + "/" + s.era;
  return {
    mieru: (s) => (kagi(s) === key ? list : []),
    hanashi(s) {
      const k = kagi(s);
      misete = k === key ? "" : k;
    },
    awaseru(s) {
      const k = kagi(s);
      if (k === key) return false;
      list = spawn(moto(s));
      if (misete === k && s.mode === "scene") for (const r of list) r.a = 0;
      key = k;
      misete = "";
      return true;
    },
    // 入り直した時は、倒した敵も、元の所から
    wasureru() {
      key = "";
    },
  };
}

export const alive = (list, flags) =>
  list.filter((r) => !r.dead && test(r.when, flags));

// 横から見た場面。行ったり来たりし、近づくと寄ってくる。奥行きでよけられる。
// 触れた敵を返す（safe のあいだは寄らず、触れもしない）
export function stepScene(list, flags, px, py, dt, safe) {
  let hit = null;
  for (const r of alive(list, flags)) {
    const range = r.range ?? 220;
    const sp = r.speed ?? 60;
    const dx = px - r.x;
    const dy = py - r.y;
    const chase =
      !safe && Math.abs(dx) < 300 && Math.abs(px - r.home) < range + 220;
    if (chase) {
      if (Math.abs(dx) > 4) r.dir = Math.sign(dx);
      r.x += r.dir * Math.min(Math.abs(dx), sp * 1.7 * dt);
      r.y += Math.sign(dy) * Math.min(Math.abs(dy), sp * 0.7 * dt);
    } else {
      r.x += r.dir * sp * dt;
      if (r.x > r.home + range) r.dir = -1;
      if (r.x < r.home - range) r.dir = 1;
      r.y +=
        Math.sign(r.homeY - r.y) *
        Math.min(Math.abs(r.homeY - r.y), sp * 0.4 * dt);
    }
    if (!safe && !hit && Math.abs(px - r.x) < 46 && Math.abs(py - r.y) < 42)
      hit = r;
  }
  return hit;
}

// 話のあいだ見えなくしていた敵を、先頭の人（px）から kyori だけ離す。歩きまわる範囲の中で、いまいる側から探す。足りなければ、遠いほうの端
export function hanareru(r, px, kyori) {
  if (Math.abs(r.x - px) >= kyori) return;
  const lo = r.home - (r.range ?? 220), hi = r.home + (r.range ?? 220);
  const K = (r.x < px ? [px - kyori, px + kyori] : [px + kyori, px - kyori]).filter((x) => x >= lo && x <= hi);
  r.x = K.length ? K[0] : hi - px > px - lo ? hi : lo;
  r.y = r.homeY;
}

// 上から見た全体図（海の上）。ゆっくり回り、舟が近づくと寄ってくる。
export function stepMap(list, flags, px, py, dt, safe, afloat) {
  let hit = null;
  for (const r of alive(list, flags)) {
    const sp = r.speed ?? 34;
    const d = Math.hypot(px - r.x, py - r.y);
    if (afloat && !safe && d < 120 && d > 0.5) {
      r.x += ((px - r.x) / d) * sp * 1.5 * dt;
      r.y += ((py - r.y) / d) * sp * 1.5 * dt;
      r.dir = px > r.x ? 1 : -1;
    } else {
      r.ang += dt * 0.7;
      const tx = r.home + Math.cos(r.ang) * (r.range ?? 34);
      const ty = r.homeY + Math.sin(r.ang) * 14;
      r.dir = tx > r.x ? 1 : -1;
      r.x += (tx - r.x) * Math.min(1, dt * 2);
      r.y += (ty - r.y) * Math.min(1, dt * 2);
    }
    if (afloat && !safe && !hit && d < 24) hit = r;
  }
  return hit;
}
