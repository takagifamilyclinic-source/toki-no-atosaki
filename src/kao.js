// 会話の窓に出す顔。土台の上に、目・眉・口の部品を重ねる（絵と部品の表は tools/kao.py が作る。AIの絵ではない）。
// まばたきをし、字が出ているあいだは口が動く。絵は1点＝1ピクセルなので、画面の点の整数倍で描いて、にじませない。
import { ART, coming, want } from "./art.js";
import { COLS, HITO, KAO } from "./data/kao.js";
import { NA, kaoIro } from "./data/kao_iro.js";

export const KAO_W = 196; // 顔のために空ける幅
const TEN = 2.6; // 1点を、画面の単位でいくつに描くか
const BAI = 4; // いちど4倍の大きな点にしてから、画面の大きさに合わせる（点の大きさがそろい、にじまない）
const MABA = new Set(["me_futsu", "me_niramu", "me_sageru"]); // まばたきをする目

// この行に出す顔。無ければ null（名の無い文・顔の絵が無い人・絵がまだ届いていない時）
export function kaoOf(view) {
  const id = view && view.who && NA[view.who];
  if (!id || !HITO[id]) return null;
  const art = "kao_" + id;
  if (!ART[art]) {
    if (!coming(art)) want(art);
    return null;
  }
  return { id, art, q: HITO[id], iro: kaoIro(view.who, view.text) };
}

// いま出ている字に合わせて、口を開けるか。「、。…」では閉じる。（ ）の中は心の声なので、動かさない
export function hanasu(view) {
  if (view.full || view.text[0] === "（") return false;
  const c = [...view.text][(view.shown || 0) - 1]; // いちばん新しく出た字
  if (!c || /[、。…—？！「」　]/.test(c)) return false;
  return Math.floor(view.age / 95) % 2 === 0;
}
// まばたき。人ごとに間をずらす。0＝開いている 1＝半分 2＝閉じている
export function mabataki(t, id) {
  const ma = 3.1 + (id.length % 3) * 0.5;
  const u = (t + id.length * 0.7) % (ma * 2); // 長い間と短い間が、交互に来る
  const v = u < ma * 1.35 ? u : u - ma * 1.35;
  return v < 0.05 || (v > 0.13 && v < 0.18) ? 1 : v >= 0.05 && v <= 0.13 ? 2 : 0;
}

const kami = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
// 絵のまわりに付ける、1点ぶんの明るいふち（暗い髪が、暗い窓や夜の景色にまぎれないように）
function fuchi(k) {
  const { w, h } = k.q;
  const c = kami(w + 2, h + 2);
  const g = c.getContext("2d");
  for (const dx of [0, 1, 2]) for (const dy of [0, 1, 2]) g.drawImage(ART[k.art], 0, 0, w, h, dx, dy, w, h);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "rgba(243,226,173,0.62)";
  g.fillRect(0, 0, w + 2, h + 2);
  return c;
}
// 部品を重ねた、1枚の絵。組み合わせが変わった時だけ作り直す
const e = new Map();
function kumu(k, parts) {
  const { q, id } = k;
  let o = e.get(id);
  if (!o) {
    const c = kami((q.w + 2) * BAI, (q.h + 2) * BAI);
    e.set(id, (o = { c, g: c.getContext("2d"), f: fuchi(k), key: "" }));
  }
  const key = parts.join();
  if (o.key === key) return o.c;
  o.key = key;
  const g = o.g;
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, o.c.width, o.c.height);
  g.drawImage(o.f, 0, 0, o.c.width, o.c.height);
  for (const n of parts) {
    const i = q.bu[n];
    g.drawImage(ART[k.art], (i % COLS) * q.w, Math.floor(i / COLS) * q.h, q.w, q.h, BAI, BAI, q.w * BAI, q.h * BAI);
  }
  return o.c;
}

// x＝左のはし、soko＝下のはし（ここで切る）。view.age＝この行が出てからの時間（ミリ秒）
export function drawKao(ctx, k, view, x, soko, t) {
  const { q, id } = k;
  const [me, ma, ku, ku2] = KAO[k.iro] || KAO.futsu;
  const m = MABA.has(me) ? mabataki(t, id) : 0;
  const c = kumu(k, ["dai", m === 2 ? "me_tojiru" : m === 1 ? "me_han" : me, ma, hanasu(view) ? ku2 : ku]);
  const age = view.age || 0;
  const iki = Math.sin(t * 1.9) > 0.35 ? 1 : 0; // 息：1点だけ沈む
  const hane = view.same && age < 120 ? 1 : 0; // 続けて話す時は、軽くうなずく
  const yure = k.iro === "sakebu" && age < 260 ? (Math.floor(age / 45) % 2 ? 1 : -1) : 0;
  const deru = view.same ? 0 : (1 - Math.min(1, age / 200)) ** 2 * -26; // 話し手が替わったら、左からすっと出る
  const X = x + (q.yoru + yure - 1) * TEN + deru;
  const Y = soko - (q.h - iki - hane + 1) * TEN;
  ctx.save();
  ctx.beginPath();
  ctx.rect(X - 40, Y - 40, q.w * TEN + 80, soko - Y + 40);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c, X, Y, (q.w + 2) * TEN, (q.h + 2) * TEN);
  ctx.restore();
}
