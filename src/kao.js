// 会話の窓に出す顔。土台の上に、目・眉・口の部品を重ねる（絵と部品の表は tools/kao.py が作る。AIの絵ではない）。
// まばたきをし、字が出ているあいだは口が動く。絵は1点＝1ピクセルなので、画面の点の整数倍で描いて、にじませない。
import { ART, todokanai, want } from "./art.js";
import { BU, COLS, HITO, KAO } from "./data/kao.js";
import { NA } from "./data/kao_na.js";
import { SHOP_TALK } from "./data/rpg.js";

export const KAO_W = 196; // 顔のために空ける幅
const OSAME = 0.7; // 窓の中に収める時の大きさ
const BAI = 4; // いちど4倍の大きな点にしてから、画面の大きさに合わせる（点の大きさがそろい、にじまない）
const MABA = new Set(["me_futsu", "me_niramu", "me_sageru"]); // まばたきをする目

const BAN = Object.fromEntries(BU.map((n, i) => [n, i]));

// 台本のせりふの4つめ（表情のしるし）から、だれの、どの顔か。「悲」＝表情、「無」＝顔を出さない（姿の見えない声）、
// 「:kane」「悲:kane」＝同じ名の人の、ほかの姿。顔の絵が無い人は null
function dare(who, shirushi) {
  const [iro, sugata] = (shirushi || "").split(":");
  const id = iro === "無" ? null : sugata || NA[who];
  return HITO[id] ? { id, iro, art: "kao_" + id } : null;
}

// この行に出す顔。無ければ null（名の無い文・顔の絵が無い人・絵がどうしても届かない時）。
// 絵がまだ届いていない時は mada＝true（場所だけ空けておく。字の始まる所が、途中で動かないように）
export function kaoOf(view) {
  const d = dare(view.who, view.iro);
  if (!d) return null;
  const { id, iro, art } = d;
  const mada = !ART[art];
  if (mada) want(art);
  if (mada && todokanai(art)) return null;
  return { id, art, q: HITO[id], iro: KAO[iro] ? iro : "", mada };
}

// これらの出来事に出てくる顔の絵の名（場面に着いた時に、先に読んでおく）
export function kaoSaki(evs) {
  const q = new Set();
  const miru = (v) => {
    if (!Array.isArray(v)) return;
    const d = v[0] === "say" && dare(v[1], v[3]);
    if (d) q.add(d.art);
    if (v[0] === "shop" && SHOP_TALK[v[1]]) q.add("kao_" + SHOP_TALK[v[1]].kao); // 店の人
    v.forEach(miru);
  };
  evs.forEach(miru);
  return [...q];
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
  const n = k.q.boka;
  if (n) {
    // 右のはしをうすくした人は、ふちも先に消えるように
    const u = g.createLinearGradient(w + 1 - n, 0, w + 1 - n * 0.4, 0);
    u.addColorStop(0, "#000");
    u.addColorStop(1, "rgba(0,0,0,0)");
    g.globalCompositeOperation = "destination-in";
    g.fillStyle = u;
    g.fillRect(0, 0, w + 2, h + 2);
  }
  return c;
}
// 部品を重ねた、1枚の絵。組み合わせが変わった時だけ作り直す
const e = new Map();
function kumu(k, parts) {
  const { q, id } = k;
  let o = e.get(id);
  if (!o) {
    if (e.size > 11) e.delete(e.keys().next().value); // 絵をため過ぎない（また話したら、作り直す）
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
    const i = BAN[n];
    g.drawImage(ART[k.art], (i % COLS) * q.w, Math.floor(i / COLS) * q.h, q.w, q.h, BAI, BAI, q.w * BAI, q.h * BAI);
  }
  return o.c;
}

// もうすぐ出る顔を、先に組んでおく（出た瞬間に、まとめて作らないように）
export function kumuSaki(id, iro) {
  const [me, ma, ku] = KAO[iro];
  kumu({ id, art: "kao_" + id, q: HITO[id] }, ["dai", me, ma, ku]);
}

// x＝左のはし、mado＝窓の上のはし、soko＝下のはし（ここで切る）。view.age＝この行が出てからの時間（ミリ秒）。
// osame＝窓の中に収まる大きさで描く（一枚絵の上では、絵にかからないように）
export function drawKao(ctx, k, view, x, mado, soko, t, osame = false) {
  if (k.mada) return;
  const { q, id } = k;
  const [me, ma, ku, ku2] = KAO[k.iro];
  const m = MABA.has(me) ? mabataki(t, id) : 0;
  const c = kumu(k, ["dai", m === 2 ? "me_tojiru" : m === 1 ? "me_han" : me, ma, hanasu(view) ? ku2 : ku]);
  const age = view.age || 0;
  const iki = Math.sin(t * 1.9) > 0.35 ? 1 : 0; // 息：1点だけ沈む
  const hane = view.same && age < 120 ? 1 : 0; // 続けて話す時は、軽くうなずく
  const yure = k.iro === "叫" && age < 260 ? (Math.floor(age / 45) % 2 ? 1 : -1) : 0;
  const deru = view.same ? 0 : (1 - Math.min(1, age / 200)) ** 2 * -26; // 話し手が替わったら、左からすっと出る
  const T = q.ten * (osame ? OSAME : 1); // 1点を、画面の単位でいくつに描くか（もとの絵の細かさに合わせて、人ごとにちがう）
  const X = x + (osame ? (KAO_W * (1 - OSAME)) / 2 : 0) + (q.yoru + yure - 1) * T + deru;
  const Y = soko - (q.h - iki - hane + 1) * T;
  ctx.save();
  // 窓の左と下のふちで切る。窓より上は、左へも少しはみ出してよい（髪など）
  ctx.beginPath();
  ctx.rect(x - 30, Y - 40, q.w * T + 90, mado - Y + 40);
  ctx.rect(x + 2, mado, q.w * T + 58, soko - mado);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(c, X, Y, (q.w + 2) * T, (q.h + 2) * T);
  ctx.restore();
}
