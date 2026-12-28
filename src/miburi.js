// 会話の時の、体の身ぶり。せりふの表情のしるし（笑・驚・悲…）と文から、話している人の体を動かす。ここは計算だけで、描くのは hito.js。
// 角度は度で、＋が後ろ（のけぞる）、−が前（うつむく）。長さは、背の高さを1とした割合。
//  y＝跳ぶ高さ x＝後ろへ下がる（−は前へ出る） lean＝体ぜんたいのかたむき mune＝腰から上のまがり kubi＝頭の向き
//  kx＝頭の横ずれ kata＝肩が落ちる ude＝腕が体から離れる sy＝のびちぢみ kami＝束ねた髪（ほかの動きに、遅れてついてくる）
//  ふだんの動き（higoro.js）で使う形：ue＝手前の腕を前へ上げる角度、ta・tx・ty＝その手（ひじから先。＋が前や上へ・後ろへ・下へ）、ua・ux・uy＝もう片方の手（腕のある人は、ux・uy で手前の腕ごと動かす）、
//  a1・a2＝絵の左の足と右の足（＋が前へふる）、n1・n2＝足をちぢめて上げる割合
import { NA } from "./data/kao_na.js";
import { honeAru, yowaOf } from "./data/hone_hito.js";
import { yuru } from "./shigusa.js";

const RAD = Math.PI / 180, TAU = Math.PI * 2;
// 時刻と値の並びを、なめらかにつなぐ。さいごの値で止まる
export function tsunagu(K, u) {
  if (u <= K[0][0]) return K[0][1];
  for (let i = 1; i < K.length; i++) if (u < K[i][0]) {
    const [a, v] = K[i - 1], [b, w] = K[i];
    return v + (w - v) * yuru((u - a) / (b - a));
  }
  return K[K.length - 1][1];
}
const T = tsunagu;
const naka = (k) => 0.5 + 0.5 * k; // 声の大きさのちがいを、半分だけ効かせる
const tobu = (u, at, sec, h) => (u > at && u < at + sec ? 4 * h * ((u - at) / sec) * (1 - (u - at) / sec) : 0); // 跳ねる
const furu = (u, at, sec, hz) => (u > at && u < at + sec ? Math.sin((u - at) * TAU * hz) * Math.sin(Math.PI * ((u - at) / sec)) ** 0.5 : 0); // ふるえる・ゆれる
const hazumu = (u, at, sec, n) => (u > at && u < at + sec ? Math.abs(Math.sin((Math.PI * n * (u - at)) / sec)) * (1 - 0.6 * ((u - at) / sec)) : 0); // 肩をゆらして笑う

// 表情ごとの身ぶり。u＝せりふが出てからの秒、k＝強さ（文から決める）
const MI = {
  "": (u) => ({ kubi: T([[0, 0], [0.12, -4], [0.36, 0]], u) }),
  笑: (u, k) => ({ kubi: T([[0, 0], [0.16, 4], [0.7, 4], [1.2, 2]], u), kata: -0.022 * naka(k) * hazumu(u, 0.06, 0.62, 3), ude: T([[0, 0], [0.2, 6 * naka(k)], [0.9, 3]], u) }),
  喜: (u, k) => ({ y: tobu(u, 0.05, 0.27, 0.08 * naka(k)) + tobu(u, 0.36, 0.23, 0.05 * naka(k)), kubi: T([[0, 0], [0.16, 7], [0.9, 4]], u), ude: T([[0, 0], [0.14, 22 * naka(k)], [0.6, 15 * naka(k)], [1, 5]], u), sy: T([[0, 0], [0.05, -0.05 * naka(k)], [0.14, 0.03], [0.33, -0.04 * naka(k)], [0.44, 0.02], [0.62, -0.03 * naka(k)], [0.76, 0]], u) }),
  怒: (u, k) => ({ x: T([[0, 0], [0.16, -0.05]], u), lean: T([[0, 0.02], [0.08, 0.03], [0.2, -0.055], [0.6, -0.035]], u), kubi: T([[0, 3], [0.2, -8], [0.6, -5]], u), ude: T([[0, 0], [0.2, 12], [1, 7]], u), sy: T([[0, 0], [0.15, 0.02], [0.21, -0.055 * k], [0.36, 0]], u), kx: 0.006 * furu(u, 0.2, 0.5, 13) }),
  叫: (u) => ({ x: T([[0, 0.015], [0.1, 0.02], [0.2, -0.05]], u), lean: T([[0, 0], [0.1, 0.05], [0.2, -0.085], [0.9, -0.05]], u), kubi: T([[0, 0], [0.1, 9], [0.2, -6], [0.9, -3]], u), ude: T([[0, 0], [0.1, 6], [0.22, 26], [1, 14]], u), sy: T([[0, 0], [0.09, -0.06], [0.2, 0.05], [0.45, 0.02], [0.8, 0]], u), y: tobu(u, 0.1, 0.2, 0.05), kx: 0.008 * furu(u, 0.2, 0.9, 15) }),
  驚: (u, k) => ({ y: tobu(u, 0.06, 0.29, 0.125 * Math.max(0, k - 0.3) / 0.7), x: T([[0, 0], [0.06, 0], [0.3, 0.05 * k]], u), lean: T([[0, 0], [0.05, -0.01], [0.17, 0.055 * k], [0.7, 0.025 * k]], u), kubi: T([[0, 0], [0.14, 5 + 8 * k], [0.6, 4 + 3 * k], [1.6, 4]], u), ude: T([[0.03, 0], [0.13, 30 * k], [0.4, 24 * k], [0.8, 9 * k]], u), sy: T([[0, 0], [0.05, -0.075 * k], [0.15, 0.05 * k], [0.34, 0], [0.39, -0.075 * k], [0.55, 0]], u) }),
  悲: (u) => ({ kubi: T([[0, 0], [0.65, -15]], u), kata: T([[0, 0], [0.6, 0.026]], u), mune: T([[0, 0], [0.7, -4]], u) }),
  伏: (u) => ({ kubi: T([[0, 0], [0.5, -12]], u), kata: T([[0, 0], [0.6, 0.014]], u), mune: T([[0, 0], [0.6, -2]], u) }),
  閉: (u) => ({ kubi: T([[0, 0], [0.55, -8]], u), kata: T([[0, 0], [0.35, -0.008], [0.9, 0.01]], u) }),
  困: (u) => ({ kubi: T([[0, 0], [0.3, -6], [0.8, 5], [1.35, -5]], u), x: T([[0, 0], [0.4, 0.012], [1, -0.006]], u), kata: T([[0, 0], [0.3, -0.01], [0.7, 0.012]], u), ude: T([[0, 0], [0.4, 7], [1.2, 3]], u) }),
  焦: (u) => ({ x: 0.022 * furu(u, 0.04, 0.6, 5.5), kubi: T([[0, 0], [0.1, 5], [0.7, -3]], u) + 5 * furu(u, 0.04, 0.6, 5.5), ude: T([[0, 0], [0.1, 22], [0.6, 16], [1, 6]], u) + 9 * furu(u, 0.04, 0.6, 7), y: tobu(u, 0.02, 0.16, 0.035), sy: T([[0, 0], [0.18, 0], [0.22, -0.03], [0.34, 0]], u) }),
  決: (u) => ({ x: T([[0, 0], [0.22, -0.03]], u), kubi: T([[0, 0], [0.14, -10], [0.32, 3], [0.8, 1]], u), lean: T([[0, 0], [0.2, -0.018]], u), sy: T([[0, 0], [0.14, -0.018], [0.32, 0.022], [0.9, 0.01]], u), ude: T([[0, 0], [0.3, 5]], u) }),
  不: (u) => ({ x: T([[0, 0], [0.25, 0.02]], u), lean: T([[0, 0], [0.25, 0.022]], u), kubi: T([[0, 0], [0.12, 5], [0.34, -6]], u), kata: T([[0, 0], [0.14, -0.016], [0.36, 0.01]], u) }),
  呆: (u) => ({ kubi: T([[0, 0], [0.3, 11], [1, 9]], u), kata: T([[0, 0], [0.2, -0.012], [0.5, 0.024]], u), lean: T([[0, 0], [0.4, 0.022]], u), ude: T([[0, 0], [0.5, 4]], u) }),
};
// 話し終えたあとも、相手が話しているあいだ残る割合（しょんぼりしたら、しばらくうつむいたまま）
const NOKORU = { 悲: 0.75, 伏: 0.7, 閉: 0.5, 怒: 0.6, 不: 0.6, 困: 0.35, 呆: 0.4, 決: 0.5, 焦: 0.3, 驚: 0.3 };
const NAGE = 9; // 残った姿が出てくる時刻（身ぶりが終わったあと）

const REI = /^…*(ありがと|ごめん|すまな|すまん|すまね|すみません|悪い[。、]|悪いな|悪かった|頼む|お願い|おねがい|申し訳|恩に着)/;
const UN = /^…*(うん|ああ[。、]|はい[。、]|ええ[。、]|おう[。、]|そうだ[なね。、]|分かった|わかった|もちろん)/;
const IYA = /^…*(いや[。、]|いいや|ううん|ちがう|違う|だめ[だ。、]|やだ)/;
// 文から決まること：しずか（……で始まる）、はじめの文の強さ（！＝1、？＝0.6、。＝0.3）、頭を下げる・うなずく・首をふる
export function yomu(text) {
  const shizuka = /^[…—（]/.test(text);
  const m = text.replace(/^[…—]+/, "").match(/[。！？…]+/);
  const k = shizuka ? 0 : !m ? 0.3 : m[0].includes("！") ? 1 : m[0].includes("？") ? 0.6 : 0.3;
  return { shizuka, k, rei: REI.test(text), un: UN.test(text), iya: IYA.test(text) };
}
export const KARA = { y: 0, x: 0, lean: 0, mune: 0, kubi: 0, kx: 0, kata: 0, ude: 0, sy: 0, kami: 0, ue: 0, ta: 0, tx: 0, ty: 0, ua: 0, ux: 0, uy: 0, a1: 0, a2: 0, n1: 0, n2: 0 };
// せりふが出て u 秒の時の、めざす形。bun＝いまの文が始まってからの秒（文の頭で、軽くうなずく）、shaberu＝字が出ているあいだ
export function katachi(iro, q, u, { bun = 9, shaberu = false, t = 0 } = {}) {
  const f = MI[iro] || MI[""];
  const o = { ...KARA, ...f(q.shizuka ? u * 0.72 : u, q.k) };
  if (q.shizuka) { o.y = 0; o.ude *= 0.35; o.x *= 0.5; }
  if (q.rei) { o.kubi += T([[0, 0], [0.22, -13], [0.75, -12], [1.15, 0]], u); o.mune += T([[0, 0], [0.24, -11], [0.75, -10], [1.15, 0]], u); }
  if (q.un) o.kubi += T([[0, 0], [0.13, -9], [0.28, 1], [0.41, -7], [0.6, 0]], u);
  if (q.iya) o.kx += 0.02 * furu(u, 0.05, 0.7, 3.2);
  if (shaberu) {
    if (bun > 0 && bun < 0.4) o.kubi += T([[0, 0], [0.1, -3.2], [0.36, 0]], bun);
    o.sy += 0.006 * Math.sin(t * TAU * 3.1);
  }
  return o;
}

// ばね：[速さHz, 収まり]。腕と頭は、少し遅れてゆれる。跳ねる高さ（y）だけは、ばねにしない（強いばねは、計算がこわれる）
const BANE = { x: [6, 0.9], lean: [7, 0.75], mune: [6, 0.8], kubi: [7.5, 0.62], kx: [12, 0.8], kata: [9, 0.7], ude: [6, 0.42], sy: [12, 0.7], kami: [2.5, 0.3], ue: [5, 0.75], ta: [5.5, 0.75], tx: [5.5, 0.8], ty: [5.5, 0.8], ua: [5, 0.7], ux: [5, 0.8], uy: [5, 0.8] };
const ASHI = ["a1", "a2", "n1", "n2"]; // 足は、ばねにしない（運びが遅れると、すべって見える）
export function newMi(v = KARA) {
  return { v: { ...v }, s: { ...KARA } };
}
export function chikazuku(m, to, dt) {
  const y0 = m.v.y;
  m.v.y += (to.y - m.v.y) * (1 - Math.exp(-dt / 0.016));
  for (const k of ASHI) m.v[k] += (to[k] - m.v[k]) * (1 - Math.exp(-dt / 0.022));
  // 髪：頭がかたむいても下へたれ、落ちる時にふわりと上がる
  const vy = dt > 0 ? (m.v.y - y0) / dt : 0;
  to = { ...to, kami: -0.8 * (m.v.kubi + m.v.mune) + Math.max(-26, Math.min(4, 15 * vy)) - 2.2 * m.v.lean * 57 * 0.3 };
  const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
  for (let i = 0; i < n; i++) for (const k in BANE) {
    const [hz, z] = BANE[k], om = hz * TAU;
    m.s[k] += (om * om * (to[k] - m.v[k]) - 2 * z * om * m.s[k]) * h;
    m.v[k] += m.s[k] * h;
  }
}
const DO = new Set(["kubi", "ude", "mune", "kami", "ue", "ta", "ua"]); // 角度の形
const ugoiteiru = (m) => { if (m.v.y > 0.0006 || ASHI.some((k) => Math.abs(m.v[k]) > (k[0] === "a" ? 0.3 : 0.006))) return true; for (const k in BANE) if (Math.abs(m.v[k]) > (DO.has(k) ? 0.06 : 0.0006) || Math.abs(m.s[k]) > 0.05) return true; return false; };
// ふだんの動きの形 f に、もう重なったか
const kasanatta = (v, f) => { for (const k in v) if (k !== "kami" && Math.abs(v[k] - f[k]) > (DO.has(k) || k === "a1" || k === "a2" ? 0.5 : 0.002)) return false; return true; };

// ---- いまの会話 ----
let koma_ = 0; // 何コマ目か
let ima = null; // いまのせりふ { view, id 人の名, mk M の見出し, iro, t0, bun0 文が始まった時 }
let hanashi = false; // 話のあいだか
let owari = 0; // 話が終わった時
let toki = 0;
const M = new Map(); // 人の名/（昔の自分は m） → { m 体, iro, q, t0, who, key 場面の中のどの1人か }
let junban = []; // 話した人（新しい順）
let fudan = null; // ふだんの動き（higoro.js）。f(どの1人か) → 体の形か null
export const setFudan = (f) => (fudan = f);
const AR = new Map(); // 話の中で歩いている人の足 どの1人か → { ph 拍, k 何コマ目 }
export const arukaseru = (key, ph) => void AR.set(key, { ph, k: koma_ });
const ARUKI = 21; // 足をふる角度
export const koma = () => koma_;

// せりふの人の名（顔の名と同じ。絵の名の、頭の部分）。姿の見えない声は null
export function dare(view) {
  const [iro, sugata] = (view.iro || "").split(":");
  return iro === "無" || !view.who ? null : sugata || NA[view.who] || null;
}
// 絵の名 → 人の名（pc_nagi・walk_nagi・npc_father_ito・mu_ishigashira_w1）
export const hitoNa = (art) => { const m = /^(?:pc|walk|npc|mu|hero)_([a-z]+[0-9]?)/.exec(art); return m ? m[1] : null; };

// ---- だれが、どこにいるか（render.js が、人を描く前に知らせる）----
const ITA = new Map(); // 人の名 → Map(どの1人か → { x・y 場面の中の居場所, k 何コマ目に描いたか, aruku 歩いているか })
let kore = null; // いま描いている1人。同じ姿の人が何人もいる時に、話している1人だけを動かすために使う
let saki = 0; // 先頭の仲間の居場所
export function koreha(art, key, x, aruku = false, y = 568) {
  kore = key;
  const id = hitoNa(art);
  if (!id) return;
  let m = ITA.get(id);
  if (!m) ITA.set(id, (m = new Map()));
  m.set(key, { x, y, k: koma_, aruku });
}
export const korede = () => { kore = null; };
export const ima1 = () => kore;
const iruHito = (id) => [...(ITA.get(id) || [])].filter(([, p]) => koma_ - p.k <= 2);
const MUKASHI = /^(昔の|若い|小さい)/;
// 話しているのは、同じ姿の人のうちのだれか。昔の自分と並んでいる時は、呼び名で分ける。あとは、主人公にいちばん近い人
function erabu(id, who) {
  let L = iruHito(id);
  const nakama = L.filter(([k]) => k.startsWith("pc_"));
  if (nakama.length && nakama.length < L.length) L = MUKASHI.test(who) ? L.filter(([k]) => !k.startsWith("pc_")) : nakama;
  L.sort((a, b) => Math.abs(a[1].x - saki) - Math.abs(b[1].x - saki));
  return L.length ? L[0][0] : null;
}

// その人は、いまどこにいるか { key どの1人か, x, y, aruku }。見えていなければ null
export function dokoni(id, who) {
  const key = erabu(id, who);
  return key ? { key, ...ITA.get(id).get(key) } : null;
}
// 画面にいる、歩いていない人みんな（並んで歩いている仲間も入る）
export const minna = () => [...ITA.keys()].flatMap((id) => iruHito(id).map(([key, p]) => ({ key, ...p }))).filter((p) => !p.aruku);
// この話の中で話す人 [{ id, who }]（姿の見えない声は、のぞく）
export function hanasuHito(cmds) {
  const m = new Map();
  const f = (c) => {
    if (!Array.isArray(c)) return;
    const id = c[0] === "say" && typeof c[2] === "string" && dare({ who: c[1], iro: c[3] });
    if (id) m.set(id + "/" + c[1], { id, who: c[1] });
    else c.forEach(f);
  };
  f(cmds);
  return [...m.values()];
}

// 毎コマ呼ぶ。view＝いま出ているせりふ（無ければ null）、busy＝話のあいだか、tatsu＝立つ所に着いたか（着くまでは、身ぶりを始めない）、x＝先頭の仲間の居場所
export function susumuMiburi(view, t, busy, tatsu = true, x = 0) {
  koma_ += 1;
  saki = x;
  const dt = Math.max(0, Math.min(0.05, t - toki));
  toki = t;
  if (busy !== hanashi) {
    hanashi = busy;
    if (busy) { junban = []; MUKI.clear(); } else owari = t;
    ima = null;
  }
  if (!busy) view = null;
  if (view && (!ima || ima.view !== view)) {
    const id = dare(view), mk = id && id + (MUKASHI.test(view.who) ? "/m" : "/"), mae = mk && M.get(mk), iro = MI[(view.iro || "").split(":")[0]] ? (view.iro || "").split(":")[0] : "";
    const tsuzuki = view.same && ima && ima.mk === mk && ima.iro === iro && iro; // 同じ人が、同じ気持ちで続けて話す時は、小さく
    ima = { view, id, mk, iro, t0: t, bun0: t, n: 0 };
    if (id) {
      const q = yomu(view.text), key = mae && iruHito(id).some(([k]) => k === mae.key) ? mae.key : erabu(id, view.who);
      if (tsuzuki) q.k *= 0.5;
      const tsugi = mae && mae.key === key, f = tsugi ? null : fudan && fudan(key);
      M.set(mk, { m: tsugi ? mae.m : newMi(f || KARA), iro, q, t0: t, who: view.who, key, de: tsugi ? mae.de : f && { v: { ...f }, t } }); // de＝ふだんの動きから出る時の形
      junban = [id, ...junban.filter((v) => v !== id)];
    }
  }
  if (!tatsu && ima && t - ima.t0 < 0.8) {
    ima.t0 = t;
    if (ima.mk && M.has(ima.mk)) M.get(ima.mk).t0 = t;
  }
  if (view && ima) {
    // 文が変わったか（「。」などのあとの字が出た時）
    const s = view.text.slice(0, view.shown || 0), n = (s.match(/[。！？]+(?=[^。！？」])/g) || []).length;
    if (n > ima.n) { ima.n = n; ima.bun0 = t; }
  }
  for (const [mk, e] of M) {
    const id = mk.split("/")[0];
    if (!e.key || !iruHito(id).some(([k]) => k === e.key)) e.key = erabu(id, e.who) || e.key; // あとから出てきた人、歩いて来て列や立つ所に入った人
    const p = e.key && ITA.get(id).get(e.key);
    const f = fudan && e.key && !(p && p.aruku) ? fudan(e.key) : null; // ふだんの動きのある人は、もとの姿ではなく、いまの動きへ戻る
    let to = f || KARA;
    const modoru = to;
    e.aruku = !!(p && p.aruku);
    if (e.aruku) { if (ima && ima.mk === mk) e.t0 = ima.t0 = t; } // 歩いているあいだは、ふつうの姿に戻す。話している人は、立ち止まってから始める
    else if (ima && ima.mk === mk) to = katachi(e.iro, e.q, t - e.t0, { bun: ima.n ? t - ima.bun0 : 9, shaberu: !!view && !view.full && !e.q.shizuka, t });
    else if (hanashi && NOKORU[e.iro]) {
      const o = katachi(e.iro, { ...e.q, rei: false, un: false, iya: false }, NAGE);
      to = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v * NOKORU[e.iro]]));
    }
    const yameta = to === modoru, u = e.de ? (t - e.de.t) / 0.34 : 1;
    if (u < 1) { const k = u * u * (3 - 2 * u), o = {}; for (const n in to) o[n] = e.de.v[n] + (to[n] - e.de.v[n]) * k; to = o; } // 上げていた手は、ゆっくり下ろす
    else e.de = null;
    chikazuku(e.m, to, dt);
    if (yameta && t - e.t0 > 0.3 && (f ? kasanatta(e.m.v, f) : !ugoiteiru(e.m))) M.delete(mk); // もとの姿に戻った人は、ふだんの描き方に返す
  }
}

// この絵の人が、いま身ぶりをしているか。していれば、体の形（KARA の並び）。していなければ null
// 話していない人は、ふだんの動き（higoro.js）。話の中で歩いている人は、足を運ぶ
export function miburiOf(art, key = kore) {
  const a = AR.size && AR.get(key);
  if (a && koma_ - a.k <= 1) {
    const s = Math.sin(a.ph), c = Math.cos(a.ph);
    return { ...(moto(art, key) || KARA), a1: ARUKI * s, a2: -ARUKI * s, n1: 0.16 * Math.max(0, c), n2: 0.16 * Math.max(0, -c) };
  }
  return moto(art, key);
}
function moto(art, key) {
  if (M.size) {
    const id = hitoNa(art);
    for (const k of [id + "/", id + "/m"]) {
      const e = M.get(k);
      if (e && e.key === key) return e.aruku && !ugoiteiru(e.m) ? null : e.m.v;
    }
  }
  return fudan && key ? fudan(key) : null;
}
// 前へ出る・下がる長さ（画面の単位）。migi＝右を向いている
export function zurashi(art, h, migi) {
  const v = honeAru(art) && miburiOf(art);
  if (!v) return 0;
  const y = yowaOf(art);
  return v.x * (y && y.x !== undefined ? y.x : 1) * h * (migi ? -1 : 1);
}

// 骨の向きに直す。r＝karada.js の骨の表（data/hone_hito.js）、H＝絵の点での背の高さ、h＝画面での高さ
export function kotsu(g, r, v, H, h, puff = 0) {
  const R = r.migi ? -1 : 1, y = r.yowa;
  if (y) { const o = {}; for (const k in v) o[k] = v[k] * (y[k] === undefined ? 1 : y[k]); v = o; } // 座っている人・長い物を持つ人は、小さく
  r.hone.forEach((b, i) => {
    const p = g.pose[i];
    p.a = p.dx = p.dy = 0;
    p.sy = 1;
    const g1 = b.gyaku ? -1 : 1;
    if (b.r === "te") { p.a = g1 * (b.n ? v.ua : v.ta) * RAD; p.dx = (b.n ? v.ux : v.tx) * H; p.dy = (b.n ? v.uy : v.ty) * H; }
    if (b.r === "tare") p.a = -((b.n ? v.ua : v.ta) + (b.ue ? v.ue : 0)) * RAD * b.k;
    if (b.r === "ashi") { p.a = (b.n ? v.a2 : v.a1) * RAD; p.sy = 1 - (b.n ? v.n2 : v.n1); }
    if (b.r === "ude") p.a = -b.muki * R * (b.moto ? Math.max(0, v.ude * 1.05 - b.moto) : v.ude) * RAD + (b.temae ? g1 * v.ue * RAD : 0); // 絵の左の腕は時計まわりで、体から離れる
    if (b.temae) { p.dx = g1 * v.ux * H; p.dy = v.uy * H; } // 短い腕でも、顔まで届くように、肩ごと上げる
    if (b.r === "kami") p.a = v.kami * RAD * (b.k ?? 1);
    if (b.r === "kubi") { p.a = v.kubi * RAD; p.dx = v.kx * H; }
    if (b.r === "mune") { p.a = v.mune * RAD; p.dy = v.kata * H; }
  });
  if (r.okuUde) { const h = v.ude > 7; g.nai = { [r.okuUde[0]]: h, [r.okuUde[1]]: !h }; }
  const z = g.zen;
  z.dx = 0;
  z.dy = -v.y * h;
  z.lean = v.lean;
  z.sy = (1 + v.sy) * (1 + puff);
  z.sx = 1 - v.sy * 0.7;
}
export const newHone = (r) => ({ pose: r.hone.map(() => ({ a: 0, dx: 0, dy: 0, sx: 1, sy: 1 })), zen: { dx: 0, dy: 0, lean: 0, sx: 1, sy: 1 }, me: 0, hi: 0 });

// ---- 向き：話している人のほうを向く ----
const MUKI = new Map(); // 仲間の id → { d いまの向き }
const iru = (id) => { // その名の人の居場所（何人もいたら、話している1人。決まっていなければ、いちばん近い人）
  const L = iruHito(id), e = M.get(id + "/") || M.get(id + "/m"), p = L.find(([k]) => e && k === e.key) || L.sort((a, b) => Math.abs(a[1].x - saki) - Math.abs(b[1].x - saki))[0];
  return p ? p[1] : null;
};
const okure = (id) => 0.12 + ((id.charCodeAt(0) * 7 + id.charCodeAt(id.length - 1) * 3) % 10) * 0.022; // みんなが同時に振り向かないように
export function mukau(id, x, moto, aruku) {
  if (aruku || (!hanashi && toki - owari > okure(id) + 0.1)) { MUKI.delete(id); return moto; }
  let e = MUKI.get(id);
  if (!e) MUKI.set(id, (e = { d: moto }));
  if (hanashi && ima && ima.id && toki - ima.t0 > (id === ima.id ? 0.02 : okure(id))) {
    const to = id === ima.id ? junban.find((v) => v !== id && iru(v)) : ima.id;
    const p = to && iru(to);
    if (p && Math.abs(p.x - x) > 14) e.d = p.x > x ? 1 : -1;
  }
  return e.d;
}
