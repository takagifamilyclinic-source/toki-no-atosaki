// 戦いの敵の体：手の進み・打たれ・倒れを、骨のしぐさ（shigusa.js）につなぐ。描くのは karada.js
import { ART_H } from "./data/takasa.js";
import { HONE } from "./data/hone.js";
import { TE, yuru, susumeru, utareru } from "./shigusa.js";
import { karada, yoi, oku, tomosu, tsuru } from "./karada.js";

export const eOf = (f) => (f.art || f.key) + (f.shell && !f.shellOn ? "_w" : ""); // 絵の名。背負った波が割れているあいだは、折れた姿
export const takasa = (f) => ART_H[f.art || f.key] || (f.big ? 230 : 150);
const KAMAE_MS = 420; // 打つ前に、どれだけ前から構えるか
// 倒れてからの姿：kie 粒になって消える／nige 走って逃げる／hiza ひざをつく
const yukue = (f) => (f.fled ? "nige" : f.kind === "human" ? (f.big ? "hiza" : "nige") : "kie");
export const KIE_MS = { kie: 640, big: 1150, nige: 760, hiza: 900 };

// 手の種類から、体の動きの種類へ（矢・火の玉・泥を飛ばす相手は、その場で放つ）
const TOBASU = { ya: 1, hi: 1, mizu: 1 };
export const teOf = (f) => ((f.te === "hit" || f.te === "big") && HONE[eOf(f)] && TOBASU[HONE[eOf(f)].mi] ? "ya" : f.te || "hit");
// その手が当たる時（ミリ秒）と、終わる時。何体かが同時に動いたら、いちばん遅い手に合わせる
export function hazu(foes) {
  const l = foes.map((f) => TE[teOf(f)] || TE.hit), at = Math.max(...l.map((e) => e.at));
  return { at, dur: Math.max(...l.map((e) => at - e.at + e.end)) };
}

export const newTeki = (foes) => foes.map((f, j) => ({ j, b: null, name: "", owari: -1, how: "" }));

// 1コマ進める。foes＝いま画面に見せる様子、st＝手の最中 { t, at, acts:[番号…], te:{番号:種類} }、left(j)＝あと何ミリ秒で手を出すか
export function susumuTeki(tk, foes, st, left, dtMs) {
  tk.forEach((k, j) => {
    const f = foes[j];
    if (!f) return;
    const name = eOf(f);
    if (k.name !== name && HONE[name]) {
      const g = k.b && k.b.g;
      k.b = karada(name, j);
      if (g && g.pose.length === HONE[name].hone.length) k.b.g = Object.assign(g, { rig: HONE[name] }); // 同じ体の、別の姿（動きは続ける）
      k.name = name;
    }
    if (f.hp <= 0 && k.owari < 0) { k.owari = 0; k.how = yukue(f); k.big = !!f.big; }
    else if (f.hp > 0) k.owari = -1;
    else if (k.owari >= 0) k.owari += dtMs;
    if (!k.b) return;
    const te = st && st.te[j];
    const mine = te ? st.t - st.at + (TE[te] || TE.hit).at : -1;
    const hayai = f.stopT > 0 ? 0 : f.slowT > 0 ? 0.45 : 1;
    const nige = k.owari >= 0 && k.how === "nige";
    susumeru(k.b.g, {
      te: te && mine >= 0 && k.owari < 0 ? { kind: te, t: mine } : null,
      kamae: k.owari >= 0 ? 0 : te && mine < 0 ? 1 : yuru(1 - left(j) / KAMAE_MS),
      tame: !!f.charging && k.owari < 0,
      yowa: f.hp < f.maxHp * 0.3,
      aruku: nige && k.owari > 120 ? 1.6 : 0,
      hiku: sugata(k).hiku,
      toki: hayai,
      high: takasa(f),
    }, Math.min(0.05, dtMs / 1000));
  });
}
// 打たれた。k＝強さ（0.4〜1.5）
export const utareTeki = (tk, j, k) => tk[j] && tk[j].b && utareru(tk[j].b.g, k);
export const tsuyosa = (f, n) => Math.max(0.5, Math.min(1.4, 0.55 + (2.4 * n) / Math.max(1, f.maxHp))) * (f.big ? 0.75 : 1);
export const kietaka = (k) => k.owari >= (k.how === "kie" && k.big ? KIE_MS.big : KIE_MS[k.how] || KIE_MS.kie);

// 倒れてからの、ずれ・うすさ・粒になる度合い
export function sugata(k) {
  if (k.owari < 0) return { dx: 0, dy: 0, alpha: 1, kie: 0, flip: false, hiku: 0 };
  const u = Math.min(1, k.owari / (k.how === "kie" && k.big ? KIE_MS.big : KIE_MS[k.how]));
  if (k.how === "nige") { const v = Math.max(0, k.owari - 120) / 1000; return { dx: 170 * v + 620 * v * v, dy: 0, alpha: 1 - yuru((u - 0.55) / 0.45), kie: 0, flip: u > 0.17, hiku: 0 }; }
  if (k.how === "hiza") return { dx: 0, dy: 0, alpha: 1 - yuru((u - 0.6) / 0.4), kie: 0, flip: false, hiku: yuru(u / 0.4) };
  return { dx: 0, dy: 0, alpha: 1, kie: Math.max(0.001, yuru(Math.max(0, k.owari - 90) / (k.big ? 1040 : 540))), flip: false, hiku: 0 };
}

// 描く前に、いる敵ぜんぶの体をまとめて作っておく。作れなければ false（1枚の絵のまま描く）
export function sorou(ctx, tk, foes, flash, bai = 1) {
  const list = [];
  for (const k of tk) {
    const f = foes[k.j];
    if (!f || !k.b || (k.owari >= 0 && kietaka(k))) continue;
    const s = sugata(k), C = k.b.g.C, fl = flash["foe" + k.j] || 0;
    list.push({ b: k.b, h: takasa(f), alpha: s.alpha, kie: s.kie, shiro: Math.min(0.8, Math.max(0, fl) / 160), tasu: C > 0.03 ? [1, 0.3, 0.1, 0.1 * C + 0.03 * C * Math.sin(k.b.g.t * 9)] : null, fuchi: f.kind === "beast" ? [1, 0.96, 0.8] : [0.75, 1, 0.95] });
  }
  return yoi(ctx, list, bai);
}
// 1体を置く（弓の弦・灯の光も）。x, y＝足もと
export function okuTeki(ctx, k, x, y) {
  const s = sugata(k);
  if (!oku(ctx, k.b, x, y, s.flip)) return false;
  if (s.kie < 0.02) { tsuru(ctx, k.b, x, y, s.alpha, s.flip); tomosu(ctx, k.b, x, y, s.alpha, s.flip); }
  return true;
}
