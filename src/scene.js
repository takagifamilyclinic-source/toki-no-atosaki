import { test } from "./cond.js";
import { KNOWN_AS } from "./data/known.js";

// 走り回る子など、いまの居場所が表とちがう人（higoro.js）。f(場面, 人) → x か null
let ibasho = null;
export const setIbasho = (f) => (ibasho = f);
// いま見えている人と物。動いている人は写しで、x0 が表の居場所
export function visibleObjs(scene, flags) {
  const L = (scene.objs || []).filter((o) => test(o.when, flags));
  if (ibasho) for (let i = 0; i < L.length; i++) {
    const x = L[i].kind === "person" ? ibasho(scene, L[i]) : null;
    if (x !== null && x !== L[i].x) L[i] = { ...L[i], x, x0: L[i].x };
  }
  return L;
}

// 話しかけない町の人（集まった人、遠くで働く人）。{id, x, y, art, h, when, muki}。印は出ない
export function visibleHito(scene, flags) {
  return (scene.hito || []).filter((o) => test(o.when, flags));
}

export function visibleExits(scene, flags) {
  return (scene.exits || []).filter((e) => test(e.when, flags));
}

export function nearObj(scene, flags, x, range = 60) {
  let best = null;
  for (const o of visibleObjs(scene, flags)) {
    const d = Math.abs(o.x - x);
    if (d <= range && (!best || d < Math.abs(best.x - x))) best = o;
  }
  return best;
}

export function nearExit(scene, flags, x, range = 60) {
  let best = null;
  for (const e of visibleExits(scene, flags)) {
    const d = Math.abs(e.x - x);
    if (d <= range && (!best || d < Math.abs(best.x - x))) best = e;
  }
  return best;
}

// limits＝ここより先へ歩けない所。max＝右の端（水に沈んだ洞の奥など。旗しだい）、min＝左の端（足もとが水や崖になる所）。
// y があれば、それより手前（下）を歩く時だけ（岸壁の角など）
export function clampToBand(scene, x, y, flags) {
  let lo = 40, hi = scene.width - 40;
  if (flags)
    for (const l of scene.limits || [])
      if (test(l.when, flags) && (l.y == null || y > l.y)) {
        if (l.max) hi = Math.min(hi, l.max);
        if (l.min) lo = Math.max(lo, l.min);
      }
  return {
    x: Math.max(lo, Math.min(hi, x)),
    y: Math.max(scene.band[0], Math.min(scene.band[1], y)),
  };
}

// 戦いのあいだ、場面を上へずらす量。床の低い場面（帯の上が560より下）は、そのぶん多くずらして、並んだ人と敵を床に乗せる
export const fightUp = (scene) => 100 + (scene && scene.band && scene.band[0] > 560 && scene.band[0] < 640 ? scene.band[0] - 546 : 0);

export function enterEvent(scene, flags) {
  for (const e of scene.enter || []) if (test(e.when, flags)) return e.event;
  return null;
}

// 頭の上に出す名前。名のる前は見たままの呼び方、名のったあとは名前
export function labelOf(o, flags) {
  const k = o.kind === "person" && KNOWN_AS[o.id];
  return k && test(k[0], flags) ? k[1] : o.label;
}

// いま、この場面で姿を見せていない仲間（昔の自分がいる港では、隠れて動く）
export function hiddenIds(scene, flags) {
  return (scene.hide || []).filter((h) => test(h.when, flags)).flatMap((h) => h.ids);
}
// 決まった顔ぶれで歩く場面（終章）。cast＝id の並び（空ならだれも出さない）、または [{when, ids}]。無ければ null（連れている組のまま）
export function castOf(scene, flags) {
  const c = scene.cast;
  if (!c) return null;
  if (!c.length || typeof c[0] === "string") return c;
  const hit = c.find((q) => test(q.when, flags));
  return hit ? hit.ids : null;
}
// 仲間ではないが、一緒に歩いてくる人。tsure＝[{id, when}]。もう列にいれば足さない
export function tsureOf(scene, flags, walk) {
  return (scene.tsure || []).filter((q) => test(q.when, flags) && !walk.includes(q.id)).map((q) => q.id);
}
// 時代の呼び名。場面が決めていれば、そちら（しまいの浜は「時の果て」）
export const eraNameOf = (scene, name) => (scene && scene.eraName) || name;
// 歩かずに、その場に立っている仲間。stand＝[{when, at: [[id, x, 向き(1/-1), y]]}]
export function standOf(scene, flags) {
  return (scene.stand || []).filter((q) => test(q.when, flags)).flatMap((q) => q.at);
}
// 音の消えた場面か。hush＝何も聞こえない／quiet＝曲だけが止まる
export function isHush(scene, flags) {
  return !!scene.hush && test(scene.hush, flags);
}
export function isQuiet(scene, flags) {
  return isHush(scene, flags) || (!!scene.quiet && test(scene.quiet, flags));
}
