// 戦いの迫力：合体技の決めと、とどめの一撃の時だけ、一瞬止めて、ゆっくりにして、画面を寄せる。
// 戦いが間延びしないように、次の番までの待ち・勝ったあとの待ちは、本当の時間のまま進める（battleui.js）。
import { OX } from "./haba.js";

const W = 1280;
const H = 720;
// tome 止める・yukkuri ゆっくり・modosu もどす（ミリ秒）、hayasa ゆっくりの時の速さ、yori どれだけ寄るか、kurai まわりの暗さ、hika 白く光る強さ
export const KATA = {
  waza: { tome: 60, yukkuri: 0, modosu: 200, hayasa: 1, yori: 1.05, kurai: 0, hika: 0 }, // 大きなわざ
  uke: { tome: 70, yukkuri: 0, modosu: 300, hayasa: 1, yori: 1.13, kurai: 0.2, hika: 0 }, // 主の大技を受けた時
  futari: { tome: 90, yukkuri: 240, modosu: 260, hayasa: 0.35, yori: 1.16, kurai: 0.35, hika: 0 }, // 2人技（白い光は、合体技の絵のほうにある）
  sannin: { tome: 120, yukkuri: 340, modosu: 320, hayasa: 0.3, yori: 1.24, kurai: 0.5, hika: 0 }, // 3人技
  todome: { tome: 110, yukkuri: 380, modosu: 320, hayasa: 0.28, yori: 1.2, kurai: 0.42, hika: 0.35 }, // とどめ
  nushi: { tome: 150, yukkuri: 700, modosu: 440, hayasa: 0.2, yori: 1.34, kurai: 0.6, hika: 0.55 }, // 主へのとどめ
};
const YORU = 95; // 寄りきるまで（止まっているあいだに寄る）
const nameraka = (v) => { const u = Math.max(0, Math.min(1, v)); return u * u * (3 - 2 * u); };
const nagasa = (k) => k.tome + k.yukkuri + k.modosu;

// 始まりから t ミリ秒の時の、時間の進む速さ（0〜1）
export function hayasa(k, t) {
  if (t < k.tome) return 0;
  if (t < k.tome + k.yukkuri) return k.hayasa;
  return k.hayasa + (1 - k.hayasa) * nameraka((t - k.tome - k.yukkuri) / k.modosu);
}
// 寄りぐあい（0＝ふだん、1＝いちばん寄った所）
export function yoriOf(k, t) {
  if (t < YORU) return 1 - (1 - Math.max(0, t) / YORU) ** 3;
  return 1 - nameraka((t - k.tome - k.yukkuri) / k.modosu);
}
// 相手（x, y）を、できるだけ画面のまんなかへ寄せる時の、動かない点。画面の中に置くので、はしが空くことは無い
export function jiku(x, y, yori, saki = { x: 640, y: 300 }) {
  const f = (p, q, lo, hi) => Math.max(lo, Math.min(hi, (q - yori * p) / (1 - yori)));
  return { x: f(x, saki.x, -OX, W + OX), y: f(y, saki.y, 0, H) };
}

export function newHaku() {
  const h = {
    k: null, // いまの型
    t: 0, // 始まってからの、本当の時間
    x: 640,
    y: 300, // 相手のいる所
    c: { x: 640, y: 300 }, // 動かない点
    kamae: 0, // 大技の構えで、少しずつ寄る分（0〜1）
    moto: 0, // 当たった時に、もう寄っていた分
    okure: 0, // これまでに遅らせた時間（ミリ秒）
  };
  // 当たった。type＝KATA の名、x, y＝相手のいる所
  h.utsu = (type, x, y) => {
    h.moto = h.bai() - 1;
    h.k = KATA[type];
    h.t = 0;
    h.kamae = 0;
    h.x = x;
    h.y = y;
    h.c = jiku(x, y, h.k.yori);
  };
  // 相手が大技を構えているあいだ、少しずつ寄る
  h.kamaeru = (rate, x, y) => {
    if (h.k) return;
    h.kamae = nameraka(rate);
    h.c = jiku(x, y, KATA.uke.yori);
  };
  h.yameru = () => { h.k = null; h.kamae = 0; };
  // 本当の時間 dt だけ進める。かえり値＝戦いの中で進める時間
  h.susumu = (dt) => {
    if (!h.k) return dt;
    let v = 0;
    for (let nokori = dt; nokori > 0; ) {
      const d = Math.min(4, nokori);
      v += d * hayasa(h.k, h.t + d / 2);
      h.t += d;
      nokori -= d;
    }
    if (h.t >= nagasa(h.k)) h.k = null;
    h.okure += dt - v;
    return v;
  };
  // いまの大きさ（1＝ふだん）
  h.bai = () => (h.k ? 1 + (h.k.yori - 1) * yoriOf(h.k, h.t) + h.moto * Math.max(0, 1 - h.t / YORU) ** 3 : 1 + (KATA.uke.yori - 1) * 0.75 * h.kamae);
  // 寄った画面で描く（呼ぶ側が save・restore する）
  h.yoru = (ctx) => {
    const z = h.bai();
    if (z <= 1.0005) return false;
    ctx.translate(h.c.x, h.c.y);
    ctx.scale(z, z);
    ctx.translate(-h.c.x, -h.c.y);
    return true;
  };
  // 寄った画面で、相手がどこに見えるか
  h.doko = () => { const z = h.bai(); return { x: h.c.x + z * (h.x - h.c.x), y: h.c.y + z * (h.y - h.c.y) }; };
  return h;
}
export const enshutsu = (type) => nagasa(KATA[type]);

// ---- 描く ----
// 寄っているあいだ、相手のまわりを残して暗くし、当たった瞬間だけ白く光らせる（下の窓の前に呼ぶ）
export function drawMaku(ctx, h, nuru) {
  if (!h.k) return;
  const { kurai, hika } = h.k, a = kurai * yoriOf(h.k, h.t), b = hika * Math.max(0, 1 - h.t / 110) ** 1.5;
  if (a > 0.01) {
    const p = h.doko(), g = ctx.createRadialGradient(p.x, p.y, 170, p.x, p.y, 780);
    g.addColorStop(0, "rgba(5,8,22,0)");
    g.addColorStop(0.45, `rgba(5,8,22,${a * 0.45})`);
    g.addColorStop(1, `rgba(5,8,22,${a})`);
    ctx.fillStyle = g;
    nuru(ctx);
  }
  if (b > 0.01) {
    ctx.fillStyle = `rgba(255,250,236,${b})`;
    nuru(ctx);
  }
}
// とどめの光：十字の光・足もとに広がる輪・飛び散る火花。k＝0→1、big＝主、ashi＝足もとまでの長さ
export function drawTodome(ctx, x, y, k, big = false, ashi = 70) {
  const S = big ? 1.5 : 1, out = 1 - (1 - k) ** 3;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(x, y);
  // まんなかの光
  const n = Math.max(0, 1 - k / 0.5), R = 130 * S * (0.6 + 0.4 * n);
  if (n > 0) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, `rgba(255,252,240,${0.85 * n})`);
    g.addColorStop(0.3, `rgba(255,226,150,${0.42 * n})`);
    g.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-R, -R, R * 2, R * 2);
    // 十字の光（横に長く、たては短く）
    for (const [L, w, kaku] of [[300 * S, 9 * S, -0.16], [150 * S, 7 * S, Math.PI / 2 - 0.16]]) {
      ctx.save();
      ctx.rotate(kaku);
      ctx.fillStyle = `rgba(255,248,222,${0.9 * n})`;
      ctx.beginPath();
      ctx.moveTo(-L * (0.7 + 0.3 * n), 0);
      ctx.lineTo(0, -w * n);
      ctx.lineTo(L * (0.7 + 0.3 * n), 0);
      ctx.lineTo(0, w * n);
      ctx.fill();
      ctx.restore();
    }
  }
  // 地面に沿って広がる輪
  ctx.strokeStyle = `rgba(255,236,186,${0.7 * (1 - k) ** 1.6})`;
  ctx.lineWidth = 1 + 9 * S * (1 - k);
  ctx.beginPath();
  ctx.ellipse(0, ashi - 4, 40 + 250 * S * out, 12 + 74 * S * out, 0, 0, Math.PI * 2);
  ctx.stroke();
  // 火花
  ctx.lineCap = "round";
  const N = big ? 26 : 16;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + ((i * 37) % 11) * 0.05, v = (0.55 + ((i * 53) % 17) / 26) * 235 * S, d = 22 + v * out, l = (16 + ((i * 29) % 13)) * S * (1 - k);
    const px = Math.cos(a) * d, py = Math.sin(a) * d * 0.78 + 90 * k * k;
    ctx.strokeStyle = i % 3 ? `rgba(255,214,120,${1 - k})` : `rgba(255,255,255,${1 - k})`;
    ctx.lineWidth = (i % 3 ? 3.4 : 2.4) * S * (1 - k * 0.6);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l * 0.78 + 26 * k * (1 - k));
    ctx.stroke();
  }
  ctx.restore();
}
