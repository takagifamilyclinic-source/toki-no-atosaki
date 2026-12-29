// 話の中で動く人影と仕掛け。背景のすぐ上、人の後ろに描く。drawScene から呼ぶ（戦いのあいだも描く）。
//   火口の向こう岸の5人とたいまつ（4章）／塔を寝かせる人影と、倒れる塔（5章）／うろの火を囲む5人と村の者（7章）
//   海に背を向けて座る人たち（7章）／ナギの家の柱の傷（序章から）／一番杭、砦の井戸のまわり、井戸の鈴
// 部品は tools/butai.py と tools/awase.py が作る。x, y は絵（1600×900）の上の場所
import { ART, drawArt, want } from "./art.js";
import { breath } from "./motion.js";
import { awase, ichi } from "./relief.js";
import { OX, sen } from "./haba.js";

const PI2 = Math.PI * 2;
const TOP = 100; // 絵の y − 100 ＝ 画面の y
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (x) => {
  const v = cl(x);
  return v * v * (3 - 2 * v);
};
const mix = (a, b, k) => a + (b - a) * k;
const rnd = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// ---- 旗が立ってからの秒 ----
// 場面に入った時にもう立っていた旗は、ずっと前のこととして扱う（済んだ場面をやり直さない）
const MEM = {};
function clock(id, flags, t) {
  let m = MEM[id];
  if (!m || t - m.last > 0.8 || t < m.last - 0.01) m = MEM[id] = { t0: t, last: t, at: {}, had: new Set(Object.keys(flags).filter((f) => flags[f])), fired: new Set() };
  m.dt = Math.min(0.1, Math.max(0, t - m.last));
  m.last = t;
  m.S = (f) => {
    if (!flags[f]) {
      delete m.at[f];
      m.had.delete(f);
      return -1;
    }
    if (m.at[f] === undefined) m.at[f] = m.had.has(f) ? t - 1e6 : t;
    return t - m.at[f];
  };
  return m;
}
// 動きに合わせて鳴らす音。main が毎コマ受け取って鳴らす
let que = [];
export const takeSnd = () => (que.length ? que.splice(0) : que);
function snd(m, key, age, at, name) {
  if (age < at || m.fired.has(key)) return;
  m.fired.add(key);
  if (age < at + 0.4) que.push(name);
}

// ---- 描く道具 ----
const GL = {};
function glow(ctx, x, y, r, col, a) {
  if (a <= 0.004 || r <= 1) return;
  let c = GL[col];
  if (!c) {
    c = GL[col] = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    q.addColorStop(0, `rgba(${col},1)`);
    q.addColorStop(0.3, `rgba(${col},0.45)`);
    q.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = q;
    g.fillRect(0, 0, 128, 128);
  }
  const p = ctx.globalAlpha;
  const o = ctx.globalCompositeOperation;
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = p * Math.min(1, a);
  ctx.drawImage(c, x - r, y - r, 2 * r, 2 * r);
  ctx.globalAlpha = p;
  ctx.globalCompositeOperation = o;
}
// 土けむりのひとかたまり
const PF = {};
function puff(ctx, x, y, r, col, a) {
  if (a <= 0.004) return;
  let c = PF[col];
  if (!c) {
    // 角の取れたドットのかたまり。ふちほど、まばらに
    c = PF[col] = document.createElement("canvas");
    c.width = c.height = 96;
    const g = c.getContext("2d");
    g.fillStyle = `rgb(${col})`;
    for (let i = 0; i < 24; i++)
      for (let j = 0; j < 24; j++) {
        const d = Math.hypot(i - 11.5, j - 11.5) / 12 + 0.22 * (rnd(i * 31 + j * 7) - 0.5);
        const v = cl((1 - d) * 1.7);
        if (v <= 0) continue;
        g.globalAlpha = Math.round(v * 5) / 5;
        g.fillRect(i * 4, j * 4, 4, 4);
      }
  }
  const p = ctx.globalAlpha;
  ctx.globalAlpha = p * Math.min(1, a);
  ctx.drawImage(c, x - r, y - r * 0.66, 2 * r, 1.32 * r);
  ctx.globalAlpha = p;
}
// 水の輪。横に長いドットをならべる
function wa(ctx, x, y, rx, ry, col, a) {
  const n = Math.max(14, Math.round(rx / 7));
  for (let i = 0; i < n; i++) {
    const q = (i / n) * PI2;
    const w = 5 + 9 * Math.abs(Math.sin(q));
    ctx.fillStyle = `rgba(${col},${a * (0.55 + 0.45 * rnd(i + 11))})`;
    ctx.fillRect(Math.round(x + rx * Math.cos(q) - w / 2), Math.round((y + ry * Math.sin(q)) / 2) * 2, w, 2);
  }
}
// n マスの絵の i 番めを、足もと (x, y) に置く
function cel(ctx, name, n, i, x, y, k = 1, a = 1, flip = false, turn = 0) {
  const im = ART[name];
  if (!im) return void want(name);
  if (a <= 0.004) return;
  const w = im.width / n;
  const h = im.height;
  ctx.save();
  ctx.globalAlpha *= a;
  ctx.translate(Math.round(x), Math.round(y));
  if (turn) ctx.rotate(turn);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, i * w, 0, w, h, (-w / 2) * k, (4 - h) * k, w * k, h * k);
  ctx.restore();
}
// 曲がった細い光。u0〜u1 の間だけ見える
function suji(ctx, P, u0, u1, col, core, a, w = 1) {
  if (u1 - u0 < 0.004 || a <= 0) return;
  const at = (u) => {
    const v = 1 - u;
    const [p, q, r, s] = P;
    return [0, 1].map((i) => v * v * v * p[i] + 3 * v * v * u * q[i] + 3 * v * u * u * r[i] + u * u * u * s[i]);
  };
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [lw, c, k] of [[11, col, 0.14], [5, col, 0.34], [2, core, 0.95]]) {
    ctx.strokeStyle = `rgba(${c},${k * a})`;
    ctx.lineWidth = lw * w;
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const [x, y] = at(mix(u0, u1, i / 26));
      if (i) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  return at(u1);
}
// たいまつ。y＝竿の下、h＝竿の長さ、k＝炎の大きさ
function taimatsu(ctx, x, y, h, t, i, k = 1, a = 1, pole = true) {
  ctx.save();
  ctx.globalAlpha *= a;
  const top = y - h;
  if (pole) {
    ctx.fillStyle = "#0b0a0f";
    ctx.fillRect(x - 1.5, top, 3, h);
    ctx.fillRect(x - 4, y - 2, 8, 3);
  }
  const f = 0.84 + 0.1 * Math.sin(t * 9.1 + i * 2.1) + 0.06 * Math.sin(t * 17 + i * 5);
  glow(ctx, x, top - 5 * k, 52 * k, "255,138,52", 0.55 * f);
  const W = [6, 8, 8, 6, 5, 4, 2];
  for (let j = 0; j < 7; j++) {
    const w = Math.max(2, W[j] * k * (0.9 + 0.2 * Math.sin(t * 13 + j * 1.7 + i)));
    const dx = Math.sin(t * 7.3 + i * 1.3 + j * 0.55) * j * 0.42 * k;
    ctx.fillStyle = j < 2 ? "#fff0be" : j < 4 ? "#ffc164" : j < 6 ? "#f58a3a" : "#d95a2a";
    ctx.fillRect(x + dx - w / 2, top - (j + 1) * 2.3 * k * f - 1, w, 2.3 * k * f + 0.6);
  }
  ctx.restore();
}
// 道すじの上の点。pts＝[[x, y], …]、d＝はじめからの長さ
function along(pts, d) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= L || i + 2 === pts.length) {
      const k = cl(d / L);
      return [mix(a[0], b[0], k), mix(a[1], b[1], k), d > L ? d - L : 0];
    }
    d -= L;
  }
  return [...pts[0], 0];
}
const lineY = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 0; i + 1 < pts.length; i++) if (x <= pts[i + 1][0]) return mix(pts[i][1], pts[i + 1][1], (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]));
  return pts[pts.length - 1][1];
};

// ================================================================ 火口の向こう岸（4章）
// 旗：k_ojigi 頭を下げる → k_unazuku 年寄りがうなずく → k_hiku 光を引き上げる → k_hinuke 光が抜ける（湯気が止まる）→ k_mori 湖面が盛り上がる → k_night 山を下りる → k_ring いない
const RED = "255,92,48";
const MUKO = [
  // [マス, x, y]。左から ガンジ（3歩うしろ）・ミサゴ・ホムラ・セリ・トウマ・島の年寄り
  [0, 968, 377],
  [1, 1004, 379],
  [2, 1026, 381],
  [3, 1045, 381],
  [4, 1064, 383],
  [7, 1094, 385],
];
const TATE = [[948, 374], [986, 375], [1016, 376], [1080, 379], [1112, 386]]; // 立ててあるたいまつ
const NOBORI = [[1096, 384], [1134, 374], [1172, 357], [1212, 336], [1250, 312], [1286, 286]]; // 岩場を登って、外がわへ下りる道
const DAI = [1134, 548]; // 湖の底の台座

function kako(ctx, cam, flags, t, m) {
  if (flags.k_ring) return;
  const S = m.S;
  const oji = S("k_ojigi");
  const una = S("k_unazuku");
  const hiku = S("k_hiku");
  const nuke = S("k_hinuke");
  const mori = S("k_mori");
  const yoru = S("k_night");
  const at = (x, y) => ichi(x, y, cam);
  const [bx] = at(1040, 380);
  // 火の抜けたあとは、背景に岩の照りが無い。たいまつの明かりをここで足す
  if (nuke >= 0 && yoru < 0) glow(ctx, bx - 8, 252, 170, "214,104,44", 0.34 * ease(nuke / 1.8));
  if (yoru < 0) {
    TATE.forEach(([x, y], i) => {
      const [sx, sy] = at(x, y), dy = sy - y + TOP;
      taimatsu(ctx, sx, sy, 40, t, i, 0.9);
      // 水に映る火
      ctx.fillStyle = `rgba(255,170,92,${0.34 + 0.16 * Math.sin(t * 8 + i * 2)})`;
      for (let j = 0; j < 3; j++) ctx.fillRect(sx - 3 + 2 * Math.sin(t * 3 + j * 2 + i), 291 + dy + j * 5 + (i > 3 ? 8 : 0), 7 - j * 2, 2);
    });
  }
  let hand = null; // ホムラの灯
  MUKO.forEach(([c, x, y], i) => {
    let k = 1;
    let a = 1;
    let bob = 0;
    if (yoru >= 0) {
      const d = Math.max(0, yoru + 1.5) * 17; // 戦いのあいだに、もう歩きはじめている
      const [px, py, over] = along([[x, y], ...NOBORI], d);
      k = 1 - 0.42 * cl((px - 1096) / 190);
      a = 1 - cl(over / 14);
      bob = Math.abs(Math.sin(t * 5 + i * 1.7)) * 1.6;
      [x, y] = [px, py];
      if (a <= 0) return;
    }
    if (c === 4 && yoru < 0 && oji >= 0 && !(una >= 2)) c = oji < 0.3 || una > 1.6 ? 5 : 6;
    if (c === 7 && una >= 0 && ((una > 0.2 && una < 0.9) || (una > 1.2 && una < 1.7))) c = 8;
    const [sx, sy] = at(x, y);
    cel(ctx, "bu_kako", 9, c, sx, sy - bob, k, a, false);
    if (c === 2) hand = [sx + (hiku >= 0 && yoru < 0 ? 5 : 8) * k, sy - bob - (hiku >= 0 && yoru < 0 ? 32 : 11) * k, k, a];
    if (yoru >= 0 && c !== 7) taimatsu(ctx, sx + 8 * k, sy - bob - 10 * k, 16 * k, t, i, 0.72 * k, a);
  });
  // 湖の底の光が、細い筋になって、灯の中へ
  if (hand && hiku >= 0) {
    const [hx, hy, k, a] = hand;
    const got = nuke >= 0 ? ease(nuke / 0.7) : 0.35 * ease((hiku - 1.6) / 1.2);
    if (yoru < 0 && nuke < 1.1) {
      const [dx, dy] = at(...DAI);
      const P = [[dx, dy], [dx + 34, dy - 116], [hx + 84, hy - 34], [hx, hy]];
      const q = nuke >= 0 ? ease(nuke / 1.0) : 0;
      const head = suji(ctx, P, q, ease(hiku / 1.9), RED, "255,232,204", 0.92 + 0.08 * Math.sin(t * 23), 1);
      if (head && hiku < 1.9) glow(ctx, head[0], head[1], 26, "255,170,120", 0.8);
      if (nuke < 0) glow(ctx, dx, dy, 54 + 6 * Math.sin(t * 6), RED, 0.5 * ease(hiku / 0.8));
    }
    glow(ctx, hx, hy + 3, (26 + 40 * got * (nuke >= 0 && nuke < 1.4 ? 1.5 - nuke / 2.8 : 1)) * k, RED, (0.4 + 0.5 * got) * a);
    ctx.fillStyle = `rgba(255,206,160,${a})`;
    ctx.fillRect(hx - 1.5, hy, 3, 4);
  }
  // 冷えた水と灰が、盛り上がる
  if (mori >= 0 && yoru < 0) {
    const [x, y] = at(930, 566);
    const k = ease(mori / 2.2);
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const u = (mori * 0.5 + i / 4) % 1;
      wa(ctx, x, y, 34 + 190 * u, 9 + 34 * u, "186,202,226", 0.6 * k * (1 - u));
    }
    // 灰を巻きこんで、盛り上がる水
    const h = 78 * k * (1 + 0.06 * Math.sin(t * 7));
    const at3 = sen(ctx);
    const obi = (x0, y0, w0) => ctx.fillRect(x0, at3(y0), w0, at3(y0 + 3) - at3(y0));
    for (let yy = 0; yy < h; yy += 3) {
      const v = yy / h;
      const w = 96 * Math.sqrt(1 - v * v) + 22 * Math.pow(1 - v, 6) + 3 * Math.sin(t * 5 + v * 9);
      const l = 26 + 34 * v;
      ctx.fillStyle = `rgba(${l},${l + 9},${l + 30},${0.96 * k})`;
      obi(Math.round((x - w) / 3) * 3, Math.round(y + 6 - yy), Math.round((2 * w) / 3) * 3);
      ctx.fillStyle = `rgba(150,166,196,${(0.25 + 0.5 * v) * k})`; // ふちの照り
      obi(Math.round((x - w) / 3) * 3, Math.round(y + 6 - yy), 6);
      obi(Math.round((x + w) / 3) * 3 - 3, Math.round(y + 6 - yy), 3);
    }
    // すその丸み
    for (let q = 1; q < 5; q++) {
      const w = 118 * Math.sqrt(1 - (q / 5) ** 2);
      ctx.fillStyle = `rgba(26,35,56,${0.96 * k})`;
      obi(Math.round((x - w) / 3) * 3, Math.round(y + 6 + q * 3), Math.round((2 * w) / 3) * 3);
    }
    // 流れ落ちる水のすじと、灰のかたまり
    for (let i = 0; i < 44; i++) {
      const v = 1 - ((mori * (0.35 + 0.3 * rnd(i + 3)) + rnd(i + 6)) % 1);
      const w = 92 * Math.sqrt(1 - v * v);
      const dx = (rnd(i + 200 + Math.floor(mori * (0.35 + 0.3 * rnd(i + 3)) + rnd(i + 6)) * 7) - 0.5) * 1.9 * w;
      const hai = i % 3 === 0;
      ctx.fillStyle = hai ? `rgba(14,14,20,${0.8 * k})` : `rgba(${i % 2 ? "150,166,196" : "88,104,138"},${0.6 * k})`;
      ctx.fillRect(Math.round((x + dx) / 3) * 3, Math.round((y + 4 - h * v) / 3) * 3, hai ? 9 : 3, hai ? 6 : 9);
    }
    for (let i = 0; i < 46; i++) {
      const u = (mori * 0.55 + rnd(i)) % 1;
      const r = (1 - u) * (90 + 190 * rnd(i + 50));
      const q = rnd(i + 90) * PI2;
      ctx.fillStyle = `rgba(${i % 3 ? "156,158,168" : "24,24,32"},${0.85 * k * Math.sin(Math.PI * u)})`;
      ctx.fillRect(x + r * Math.cos(q), y - h * 0.8 * u - r * 0.42 * Math.abs(Math.sin(q)), 3, 3);
    }
    ctx.restore();
  }
}

// ================================================================ 塔を寝かせる夜（5章）
// 旗：i_tatsu 立って、つるはしを入れる → i_nuke 青白い光が抜ける → i_tao 塔が傾く → i_kuzu 崩れて谷へ → i_night 谷を見下ろす → i_ojigi 頭を下げて、下りていく → i_ring いない
const AO = "120,190,255";
const KABE = [[430, 562], [560, 590], [720, 602], [880, 594], [1060, 594], [1320, 598], [1420, 612], [1520, 604]]; // 歩く所（石積みの上）
const KUDARI = [[322, 494], [288, 480], [254, 468], [226, 452], [206, 436], [194, 420]]; // ふもとへ下りる道
const DAN = [0, 34, 76, 116, 152, 190, 226, 268, 312, 352, 392, 430, 480, 536, 600]; // 石の段のさかい目
// 石のかたまり [段, 左, 幅, 離れる時, 横の速さ, 回る速さ]。上の段から順に離れて落ちる
const ISHI = [];
for (let i = 0; i < DAN.length - 1; i++) {
  const up = 1 - (i + 0.5) / (DAN.length - 1);
  const L = 110 - 100 * (1 - up);
  const R = 582 + 50 * (1 - up);
  let x = L;
  for (let j = 0; x < R - 20; j++) {
    const w = Math.min(R - x, (j ? 74 : i % 2 ? 44 : 78) + 34 * rnd(i * 13 + j));
    const v = rnd(i * 7 + j * 3);
    ISHI.push([i, x, w, 0.5 + 1.15 * (1 - up) + 0.3 * v, (rnd(i * 5 + j * 11) - 0.62) * 150, (rnd(i * 3 + j * 17) - 0.55) * 2.6]);
    x += w;
  }
}
const HARI = [404, 572]; // 傾く時の支え（塔の左の根もと）
// 手前の石積みと地面より上。ここから下は、倒れる塔を描かない
const MAE = [[0, 0], [1600, 0], [1600, 560], [1048, 588], [880, 596], [860, 640], [742, 640], [716, 602], [600, 594], [520, 580], [430, 552], [340, 548], [322, 566], [160, 592], [0, 640]];

function touDaoreru(ctx, cam, t, nuke, tao, kuzu) {
  const im = ART.bu_tou;
  if (!im) return void want("bu_tou");
  if (kuzu > 9) return;
  const sh = ichi(1120, 560, cam)[0] - 1120;
  ctx.save();
  ctx.translate(sh, -TOP);
  ctx.beginPath();
  MAE.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.clip();
  const lean = tao < 0 ? 0 : -0.092 * (1 - Math.exp(-tao / 2.3)) - 0.004 * Math.max(0, tao);
  const tremble = tao >= 0 ? Math.sin(t * 41) * 1.3 * Math.exp(-tao / 5) : nuke >= 0 ? Math.sin(t * 47) * 1.1 * cl(1.6 - nuke) : 0;
  if (kuzu < 0) {
    ctx.translate(HARI[0] + tremble, HARI[1]);
    ctx.rotate(Math.max(-0.16, lean));
    ctx.drawImage(im, 380 - HARI[0], -HARI[1]);
  } else {
    // 支えの石を軸に、ゆっくり倒れこみながら、上から石のかたまりに砕けていく
    const base = Math.max(-0.16, lean);
    const kata = (v) => base - 0.15 * Math.pow(v, 1.7);
    const s = kuzu * 0.78;
    let first = DAN.length - 1; // この段から下は、まだ1つのかたまり
    for (const b of ISHI) if (b[3] > s) first = Math.min(first, b[0]);
    for (const b of ISHI) if (b[3] <= s) first = Math.max(first, b[0] + 1);
    const th = kata(s);
    ctx.save();
    ctx.translate(HARI[0] + tremble, HARI[1]);
    ctx.rotate(th);
    if (first < DAN.length - 1) ctx.drawImage(im, 0, DAN[first], im.width, im.height - DAN[first], 380 - HARI[0], DAN[first] - HARI[1], im.width, im.height - DAN[first]);
    for (const [i, x, w, at] of ISHI) if (i < first && at > s) ctx.drawImage(im, x, DAN[i], w + 1, DAN[i + 1] - DAN[i] + 1, x + 380 - HARI[0], DAN[i] - HARI[1], w + 1, DAN[i + 1] - DAN[i] + 1);
    ctx.restore();
    for (const [i, x, w, at, vx, vr] of ISHI) {
      const v = s - at;
      if (v < 0 || v > 2.2) continue;
      const h = DAN[i + 1] - DAN[i];
      const q = kata(at);
      const cx = x + w / 2 + 380 - HARI[0];
      const cy = DAN[i] + h / 2 - HARI[1];
      const om = 0.255 * Math.pow(at, 0.7); // 離れる時の、倒れる速さ
      const px = HARI[0] + cx * Math.cos(q) - cy * Math.sin(q) + (cy * om + vx) * v;
      const py = HARI[1] + cx * Math.sin(q) + cy * Math.cos(q) - cx * om * 0.4 * v + 430 * v * v;
      if (py > 760) continue;
      const k = 0.95 - 0.12 * cl(v / 1.4);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(q + vr * v);
      ctx.scale(k, k);
      ctx.drawImage(im, x, DAN[i], w, h, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  ctx.restore();
  if (kuzu < 0) return;
  // 土けむりと、とび散る石
  ctx.save();
  ctx.translate(sh, -TOP);
  for (let i = 0; i < 58; i++) {
    const s = kuzu - 0.9 - 2.4 * rnd(i);
    if (s < 0) continue;
    const u = s / (2.4 + 1.8 * rnd(i + 30));
    if (u >= 1) continue;
    const x = 330 + 690 * rnd(i + 60) - 110 * u;
    const y = 596 - 60 * rnd(i + 90) - (40 + 170 * rnd(i + 120)) * ease(u);
    puff(ctx, x, y, (34 + 104 * ease(u)) * (0.7 + 0.6 * rnd(i + 150)), i % 3 ? "88,102,140" : "126,138,170", 0.5 * Math.sin(Math.PI * Math.min(1, u * 1.12 + 0.08)));
  }
  for (let i = 0; i < 64; i++) {
    const s = kuzu - 0.8 - 2.1 * rnd(i + 7);
    if (s < 0 || s > 1.7) continue;
    const x = 420 + 520 * rnd(i + 17) + (rnd(i + 27) - 0.62) * 330 * s;
    const y = 540 - 200 * rnd(i + 37) - (170 + 160 * rnd(i + 47)) * s + 430 * s * s;
    if (y > 640) continue;
    const z = 3 + 7 * rnd(i + 57);
    ctx.fillStyle = i % 2 ? "#3a4766" : "#55648a";
    ctx.fillRect(x, y, z, z * 0.8);
  }
  ctx.restore();
}

function tou(ctx, cam, flags, t, m) {
  const S = m.S;
  const tatsu = S("i_tatsu");
  const nuke = S("i_nuke");
  const tao = S("i_tao");
  const kuzu = S("i_kuzu");
  const yoru = S("i_night");
  const oji = S("i_ojigi");
  const at = (x, y) => ichi(x, y, cam);
  if (flags.i_ring) return;
  if (nuke >= 0 && yoru < 0) {
    awase(ctx, 1120, 560, cam, () => touDaoreru(ctx, cam, t, nuke, tao, kuzu));
    snd(m, "nuke", nuke, 0.05, "swirl");
    if (tao >= 0) snd(m, "tao", tao, 0.05, "quake");
    if (kuzu >= 0) {
      snd(m, "kuzu", kuzu, 0.5, "quake");
      snd(m, "kuzu2", kuzu, 1.6, "smash2");
      snd(m, "kuzu3", kuzu, 2.5, "boom");
    }
  }
  // たいまつが4つ、ふもとへ小さくなっていく
  if (tao < 0 && yoru < 0) {
    const go = 0.1 + 0.42 * (1 - Math.exp(-(t - m.t0) / 45)) + (tatsu >= 0 ? 0.5 * ease(tatsu / 16) : 0);
    for (let i = 0; i < 4; i++) {
      const d = go * 172 - i * 15 + 16;
      if (d < 0) continue;
      const [x, y, over] = along(KUDARI, d);
      const k = mix(0.8, 0.34, cl(d / 172));
      const [sx, sy] = at(x, y);
      taimatsu(ctx, sx, sy, 15 * k, t, i, k, 1 - cl(over / 10), false);
    }
  }
  // 塔の根もとの人影
  if (yoru >= 0 && yoru < 0.2) m.x = 430; // 戦いのあいだに、谷の見える所へ
  if (m.x === undefined) m.x = yoru >= 0 ? 430 : tao >= 0 ? 1024 : 1160;
  const goal = oji >= 2.5 ? 1520 : yoru >= 0 ? 430 : nuke >= 1.35 || tao >= 0 ? 1024 : tatsu >= 0.4 ? 905 : 1160;
  const step = (oji >= 0 ? 150 : 128) * m.dt;
  const moving = Math.abs(goal - m.x) > 1;
  const right = goal > m.x;
  m.x = moving ? m.x + cl(goal - m.x, -step, step) : goal;
  let c = 3;
  if (moving) c = Math.floor(t * 5) % 2 ? 4 : 5;
  else if (tatsu < 0 && yoru < 0) c = [0, 1, 2, 2, 2, 1][Math.floor(((t * 1.6) % 3) * 2)]; // 石の面を、ゆっくりなぞる
  else if (oji >= 0) c = oji < 0.3 ? 10 : oji < 1.8 ? 9 : oji < 2.1 ? 10 : 3;
  else if (yoru < 0 && nuke < 0 && tatsu >= 0.4) {
    if (m.hit === undefined) m.hit = tatsu; // 着いた時から数える
    const v = tatsu - m.hit - 0.2;
    c = v < 0 ? 3 : v < 0.55 ? 6 : v < 0.63 ? 7 : v < 1.15 ? 8 : v < 1.65 ? 6 : v < 1.73 ? 7 : v < 2.5 ? 8 : 3;
    for (const [k, w] of [["h1", 0.63], ["h2", 1.73]]) {
      snd(m, k, v, w, "ishi");
      const u = (v - w) / 0.4;
      if (u < 0 || u > 1) continue;
      const [sx, sy] = at(905, 594);
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = `rgba(214,232,255,${1 - u})`;
        ctx.fillRect(sx + 66 - 40 * u * rnd(i + 3) + 10 * (rnd(i) - 0.5), sy - 50 - 46 * u * (rnd(i + 9) - 0.25) + 50 * u * u, 3, 3);
      }
    }
  }
  const y = lineY(KABE, m.x);
  const [sx, sy] = at(m.x, y);
  const a = 1 - cl((m.x - 1360) / 110);
  if (a > 0) {
    ctx.fillStyle = `rgba(4,6,16,${0.34 * a})`;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 28, 6, 0, 0, PI2);
    ctx.fill();
    cel(ctx, "bu_touma", 11, c, sx, sy + 8, 1, a, moving && right);
  }
  // 石と石のあいだから、青白い光が1本
  if (nuke >= 0 && nuke < 3.4 && yoru < 0) {
    const [ax, ay] = at(938, 500);
    const [ex, ey] = at(200, 430);
    const P = [[ax, ay], [ax - 40, ay - 360], [ex + 330, ey - 390], [ex, ey]];
    const head = suji(ctx, P, ease((nuke - 1.0) / 1.7), ease(nuke / 1.8), AO, "240,250,255", 1, 0.9);
    if (head && nuke < 1.9) glow(ctx, head[0], head[1], 34, "190,226,255", 0.85);
    glow(ctx, ax, ay, 90, AO, 0.7 * cl(1 - nuke / 1.3));
    if (nuke > 1.7) glow(ctx, ex, ey, 30, AO, 0.7 * cl(1 - (nuke - 1.7) / 1.6));
  }
}

// ================================================================ 大樹のうろ（7章）
// 旗：w_sui 火が筋になって灯へ → w_hinuke 火が抜ける（実が落ちる）→ w_katsugu 若い男がホムラを担ぐ → w_ring 村の者だけが残る
const FIVE = [
  // [マス, x, y, 大きさ]。ミサゴ・ガンジ・（火）・ホムラ・トウマ・セリ
  [0, 634, 652, 0.92],
  [1, 592, 672, 0.95],
  [4, 1046, 656, 0.92],
  [3, 972, 650, 0.92],
  [2, 906, 640, 0.92],
];
const MURA = [
  // [マス, x, y, 大きさ]。うろの口のあたり
  [15, 112, 602, 0.77],
  [13, 154, 606, 0.79],
  [12, 198, 613, 0.81],
  [10, 242, 622, 0.84],
  [11, 288, 629, 0.86],
  [14, 330, 635, 0.87],
];
const KUCHI = [[96, 90], [300, 84], [262, 300], [262, 470], [210, 560], [130, 604], [100, 520], [92, 320]]; // うろの口の外

function uro(ctx, cam, flags, t, m) {
  const S = m.S;
  const sui = S("w_sui");
  const nuke = S("w_hinuke");
  const katsu = S("w_katsugu");
  const ring = !!flags.w_ring;
  if (flags.w_end1) return;
  const at = (x, y) => ichi(x, y, cam);
  const sh = ichi(180, 300, cam)[0] - 180;
  // 外で、実が落ちる
  if (nuke >= 0 && nuke < 40 && !ring) awase(ctx, 180, 300, cam, () => {
    ctx.save();
    ctx.translate(sh, -TOP);
    ctx.beginPath();
    KUCHI.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.clip();
    for (let i = 0; i < 22; i++) {
      const s = i === 0 ? nuke - 0.5 : nuke - 2.0 - 1.9 * rnd(i + 5);
      if (s < 0) continue;
      const u = i === 0 ? s : s % (1.7 + 1.5 * rnd(i + 70));
      const x = 104 + 172 * rnd(i + 21);
      const y = 96 + 90 * rnd(i + 33) + 300 * u * u;
      if (y > 610) continue;
      const z = 4 + 2 * rnd(i + 44);
      ctx.fillStyle = i % 3 ? "#a8683c" : "#c98a4a";
      ctx.fillRect(x, y, z, z);
      ctx.fillStyle = "rgba(255,236,190,0.6)";
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.restore();
  });
  const list = [];
  const joy = nuke >= 1.6; // 実が落ちはじめた
  MURA.forEach(([c, x, y, k], i) => {
    if (ring && i !== 1 && i !== 2 && i !== 5) return;
    const dx = joy && c !== 11 ? 12 * Math.sin(t * 0.8 + i * 2) : 0;
    const low = joy && (c === 13 || c === 12) ? 0.86 + 0.06 * Math.sin(t * 1.7 + i) : 1; // かがんで拾う
    list.push([y, () => {
      const [sx, sy] = at(x + dx, y);
      cel(ctx, "bu_uro", 16, c, sx, sy - (joy && c !== 11 ? Math.abs(Math.sin(t * 3 + i)) * 2.5 : c === 11 && katsu >= 0.9 ? Math.abs(Math.sin(t * 4)) * 4 : 0), k * low, 1, joy && i % 2 === 1);
    }]);
  });
  let lamp = null;
  if (!ring)
    FIVE.forEach(([c, x, y, k], i) => {
      let a = 1;
      let bob = 0;
      let flip = false;
      if (nuke >= 2.2) {
        // 外の声のほうへ歩いていく。ホムラは、若い男の所まで
        const d = (nuke - 2.2 - 0.35 * i) * 118;
        const goal = c === 2 ? 336 : 168;
        const nx = Math.max(goal, x - Math.max(0, d));
        bob = nx > goal && d > 0 ? Math.abs(Math.sin(t * 9 + i)) * 4 : 0;
        y = mix(y, c === 2 ? 634 : 616, cl((x - nx) / 220));
        flip = nx < x && c < 2;
        a = c === 2 ? 1 : cl((nx - 168) / 70);
        x = nx;
      }
      if (a <= 0) return;
      const up = c === 2 && katsu >= 0 ? ease(katsu / 0.8) : 0;
      if (up > 0) {
        x = mix(x, 296, up);
        y = mix(y, 629, up);
      }
      const lit = nuke < 0 ? 1 : 1 - ease(nuke / 0.9);
      list.push([up > 0 ? 628.5 : y, () => {
        const [sx, sy] = at(x, y);
        const hop = up > 0 ? 62 * up + (katsu >= 0.9 ? Math.abs(Math.sin(t * 4)) * 4 : 0) : bob;
        if (lit < 1) cel(ctx, "bu_uro", 16, c + 5, sx, sy - hop, k, a, flip);
        if (lit > 0) cel(ctx, "bu_uro", 16, c, sx, sy - hop, k, a * lit, flip);
      }]);
      if (c === 3) {
        const [sx, sy] = at(x, y);
        lamp = [sx - 45 * k, sy - bob - 33 * k, a];
      }
    });
  list.sort((p, q) => p[0] - q[0]).forEach((v) => v[1]());
  // 火が細い筋になって、灯の中へ
  if (lamp && sui >= 0) {
    const [hx, hy, a] = lamp;
    if (nuke < 1) {
      const [fx, fy] = at(806, 560);
      const P = [[fx, fy], [fx + 60, fy - 96], [hx - 46, hy - 84], [hx, hy]];
      const head = suji(ctx, P, nuke >= 0 ? ease(nuke / 0.9) : 0, ease(sui / 1.5), AO, "244,252,255", 1, 1.3);
      if (head && sui < 1.6) glow(ctx, head[0], head[1], 30, "200,232,255", 0.8);
    }
    const got = nuke >= 0 ? 1 : 0.4 * ease((sui - 1.3) / 1);
    glow(ctx, hx, hy, 40 + 34 * got, AO, (0.35 + 0.5 * got) * a);
    snd(m, "sui", sui, 0.05, "swirl");
  }
}

// ================================================================ はじまりの渚（7章）
// 旗：q_kure 日が落ちて、みんなが座る → q_hi 沖が明るくなる → q_uta 歌う → q_yoru（前からある旗） → q_kuchi 朝
const HI = [482, 322]; // 沖の灯
const SUWARU = [
  // [人, x, y, 大きさ, 向き]。奥の列から
  [2, 706, 602, 0.72, 0],
  [3, 768, 598, 0.72, 1],
  [6, 832, 603, 0.73, 0],
  [4, 890, 600, 0.72, 1],
  [7, 952, 603, 0.74, 0],
  [5, 546, 656, 0.87, 0],
  [1, 676, 654, 0.86, 1],
  [0, 742, 656, 0.86, 1],
  [2, 812, 652, 0.87, 1],
  [3, 986, 654, 0.86, 0],
  [7, 1054, 656, 0.88, 1],
  [4, 1122, 652, 0.86, 0],
  [6, 474, 676, 0.94, 1],
  [3, 548, 680, 0.93, 0],
  [7, 740, 678, 0.95, 0],
  [5, 816, 680, 0.94, 1],
  [1, 1012, 678, 0.94, 0],
  [2, 1086, 680, 0.95, 0],
  [6, 1160, 676, 0.94, 0],
  [4, 1232, 680, 0.93, 1],
  // 話のできる2人
  [1, 620, 708, 1.0, 0],
  [0, 900, 710, 1.0, 0],
];
function nagaiKage(ctx, x, y, h, lx, a) {
  // 沖の灯から見て、足もとの向こうへ伸びる影
  const dx = x - lx;
  const dy = y + TOP - 60 - HI[1] + TOP;
  const L = Math.hypot(dx, dy);
  const ex = x + (dx / L) * h * 1.35;
  const ey = y + Math.max(0.35, dy / L) * h * 0.95;
  const w = h * 0.2;
  const g = ctx.createLinearGradient(x, y, ex, ey);
  g.addColorStop(0, `rgba(5,8,20,${0.52 * a})`);
  g.addColorStop(1, "rgba(5,8,20,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x - w, y - 3);
  ctx.lineTo(x + w, y - 3);
  ctx.lineTo(ex + w * 1.5, ey);
  ctx.quadraticCurveTo(ex, ey + 10, ex - w * 1.5, ey);
  ctx.fill();
}
// うねる一拍だけ、海の底が白くなる。灯から下りた糸が、渚の下をくぐって、沖の口へ続いている
function soko(ctx, at, t, ima, owari) {
  if (ima < 0 || owari > 0.8) return;
  const k = ease(ima / 0.22) * (owari >= 0 ? 1 - ease(owari / 0.7) : 1);
  const P = (x, y) => at(x, y);
  const [lx, ly] = P(484, 446);
  const [mx, my] = P(872, 474);
  ctx.save();
  // 海だけ（白い岩の後ろは描かない）
  ctx.save();
  ctx.beginPath();
  ctx.rect(-OX - 60, 346, P(1272, 480)[0] - 9 + OX + 60, 58);
  ctx.rect(P(1484, 480)[0] + 3, 346, 600, 58);
  ctx.clip();
  const g = ctx.createLinearGradient(0, 346, 0, 404);
  g.addColorStop(0, `rgba(170,206,230,${0.5 * k})`);
  g.addColorStop(0.3, `rgba(232,246,255,${0.94 * k})`);
  g.addColorStop(0.72, `rgba(214,238,250,${0.86 * k})`);
  g.addColorStop(1, "rgba(180,214,236,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-OX - 60, 346, 1500 + 2 * OX, 58);
  // うねりのすじ
  for (let i = 0; i < 70; i++) {
    const w = 26 + 90 * rnd(i + 5);
    ctx.fillStyle = `rgba(${i % 2 ? "120,164,196" : "255,255,255"},${0.5 * k * (0.4 + 0.6 * rnd(i + 9))})`;
    ctx.fillRect((1500 + 2 * OX) * rnd(i) - OX - 80 + 14 * Math.sin(t * 1.4 + i), 350 + Math.round(24 * rnd(i + 31)) * 2, w, 2);
  }
  // 口。ふちは、ぎざぎざ
  for (let dy = -20; dy <= 20; dy += 2) {
    const w = 288 * Math.sqrt(Math.max(0, 1 - (dy / 20.5) ** 2));
    const e = (q) => 10 * (rnd(dy * 3 + q) - 0.5) + (Math.abs(dy) % 6 < 2 ? 7 : 0);
    ctx.fillStyle = `rgba(96,132,166,${0.75 * k})`;
    ctx.fillRect(mx - w - e(1) - 5, my + dy, 2 * w + e(1) + e(2) + 10, 2);
    ctx.fillStyle = `rgba(4,7,18,${0.97 * k})`;
    if (Math.abs(dy) < 20) ctx.fillRect(mx - w - e(1), my + dy, 2 * w + e(1) + e(2), 2);
    // 奥へ落ちこむ、のどの暗がり
    const v = 226 * Math.sqrt(Math.max(0, 1 - ((dy - 3) / 13) ** 2));
    ctx.fillStyle = `rgba(0,0,3,${0.9 * k})`;
    if (v) ctx.fillRect(mx - v, my + dy, 2 * v, 2);
  }
  ctx.restore();
  // 水たまりと、ぬれた砂も、底から明るむ
  glow(ctx, lx, ly + 40, 420, "150,196,226", 0.34 * k);
  glow(ctx, mx, my, 520, "150,196,226", 0.26 * k);
  // 糸
  const [ax, ay] = P(486, 336);
  suji(ctx, [[ax, ay], [ax, ay + 40], [lx, ly - 40], [lx, ly]], 0, 1, "220,240,255", "255,255,255", k, 1.2);
  const q = ease(ima / 0.9);
  suji(ctx, [[lx, ly], [lx - 30, ly + 96], [lx + 250, ly + 168], [mx - 40, my + 4]], 0, q, "210,236,255", "255,255,255", k * (0.9 + 0.1 * Math.sin(t * 9)), 1.4);
  ctx.restore();
}
function nagisa(ctx, cam, flags, t, m, actors) {
  const S = m.S;
  const kure = S("q_kure");
  const hi = S("q_hi");
  const old = S("q_yoru");
  if (flags.q_kuchi || (kure < 0 && old < 0)) return;
  const L = hi >= 0 ? ease(hi / 1.8) : old >= 0 ? 1 : 0;
  const uta = Math.max(S("q_uta"), old) >= 0;
  const at = (x, y) => ichi(x, y, cam);
  const [lx] = at(HI[0], HI[1]);
  const age = kure >= 0 ? kure : 1e6;
  const P = SUWARU.map(([c, x, y, k, f], i) => {
    // 右の大岩のかげから出てきて、座る
    const from = [1290 + 60 * rnd(i + 3), 640 + 24 * rnd(i + 8)];
    const wait = i < 20 ? 0.5 + 1.9 * rnd(i + 13) : 0;
    const D = Math.hypot(from[0] - x, from[1] - y);
    const u = i < 20 ? cl((age - wait) / (D / 250)) : 1;
    return { c, x: mix(from[0], x, u), y: mix(from[1], y, u), k, f, i, u, a: i < 20 ? cl((age - wait) / 0.5) : 1 };
  });
  soko(ctx, at, t, S("q_ima"), S("q_owari"));
  if (L > 0) {
    for (const p of P) {
      const [sx, sy] = at(p.x, p.y);
      nagaiKage(ctx, sx, sy - 2, 92 * p.k, lx, L);
    }
    for (const a of actors || []) nagaiKage(ctx, a.x - cam, a.y + 6, a.id === "tsugumi" ? 104 : 130, lx, L * 0.9);
  }
  P.sort((p, q) => p.y - q.y);
  for (const p of P) {
    if (p.a <= 0) continue;
    const [sx, sy] = at(p.x, p.y);
    if (p.u < 1) {
      cel(ctx, "bu_nagisa", 24, 16 + p.c, sx, sy - Math.abs(Math.sin(t * 8 + p.i)) * 4 * p.k, p.k, p.a, p.f === 1);
      continue;
    }
    const turn = uta ? 0.028 * Math.sin(t * 1.55 + p.i * 0.35) : 0; // 歌に合わせて、ゆっくり揺れる
    cel(ctx, "bu_nagisa", 24, p.c, sx, sy, p.k, 1, p.f === 1, turn);
    if (L > 0) cel(ctx, "bu_nagisa", 24, 8 + p.c, sx, sy, p.k, L * (0.94 + 0.06 * Math.sin(t * 2.3)), p.f === 1, turn);
  }
}

// ================================================================ ナギの家の柱（背くらべの傷）
// [絵の y, 深さ]。父・ナギ・3つのとき。消えていくほど浅い
const CHICHI = 640;
const NAGI = 656;
const MITTSU = 716;
function kizu(id, f) {
  if (id === "home_now") {
    if (!f.gone) return [[CHICHI, 1], [NAGI, 1], [MITTSU, 0.8]];
    return f.end ? [[NAGI, 0.24]] : f.uro ? [[NAGI, 0.42]] : [[NAGI, 1], [MITTSU, 0.3]];
  }
  if (id === "home_yoru") return [[NAGI, 0.22]];
  if (id === "kuchi") return [[CHICHI, 1.2], [NAGI, 1.2], [MITTSU, 1.2]];
  return [[CHICHI, 1], [f.x_tsugi ? CHICHI + 6 : NAGI, 1]]; // home_asa
}
// 結末のあとの昼：父が、寝床で眠っている（tools/minato8.py の father_ne）。奥行きのずれに合わせて、細い帯に分けて貼る
function neteru(ctx, cam) {
  const im = ART.mu_father_ne;
  if (!im) return void want("mu_father_ne");
  const at = (i) => ichi(60 + i * 41, 650, cam);
  for (let i = 0; i < 10; i++) {
    const [x, y, m] = at(i);
    ctx.drawImage(im, i * 41, 0, 41, im.height, x, y - 90 * m, at(i + 1)[0] - x + 0.6, im.height * m);
  }
}
function hashira(ctx, cam, id, flags) {
  if (id === "home_asa" && flags.x_end) neteru(ctx, cam);
  const x = Math.round(ichi(936, 690, cam)[0] - 14);
  awase(ctx, 936, 690, cam, () => {
  for (const [y, s] of kizu(id, flags)) {
    const sy = y - TOP;
    for (const [c, a, dx, dy, w] of [["10,7,6", 0.8, 0, 0, 26], ["10,7,6", 0.42, 2, 2, 22], ["226,204,170", 0.34, 2, 4, 22], ["10,7,6", 0.12, 4, -2, 18]]) {
      ctx.fillStyle = `rgba(${c},${Math.min(1, a * s)})`;
      ctx.fillRect(x + dx, sy + dy, w, 2);
    }
  }
  });
}

// ================================================================ 一番杭と、井戸の鈴
let rin = -99; // 鈴が鳴った時刻
export const rinNaru = (t) => (rin = t);
const yure = (t) => (t < rin ? 0 : 0.55 * Math.exp(-(t - rin) / 1.2) * Math.sin((t - rin) * 10));
// (x, y) につるした鈴
function suzu(ctx, x, y, t, k) {
  const im = ART.obj_suzu;
  if (!im) return void want("obj_suzu");
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(yure(t) + 0.03 * Math.sin(t * 1.3));
  ctx.drawImage(im, -11 * k, 0, im.width * k, im.height * k);
  ctx.restore();
}
// 点をつないだ、ドットの紐
function himo(ctx, P, col, w = 2) {
  ctx.fillStyle = col;
  for (let i = 1; i < P.length; i++) {
    const [[a, b], [c, d]] = [P[i - 1], P[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(c - a, d - b) / 2));
    for (let j = 0; j <= n; j++) ctx.fillRect(Math.round(mix(a, c, j / n) / 2) * 2, Math.round(mix(b, d, j / n) / 2) * 2, w, 2);
  }
}
// いまの港（20年前も）の井戸
function minato(ctx, cam, flags, t) {
  if (!flags.u_suzu) return;
  const x = ichi(726, 580, cam)[0];
  const f = yure(t) * 10;
  awase(ctx, 726, 580, cam, () => {
    himo(ctx, [[x, 482], [x + f * 0.4, 500], [x + f, 520]], "#c9b9a4");
    suzu(ctx, x, 466, t, 0.6);
  });
}
// 夕方の港：岸壁の上のやぐらから、乾いた白い紐が海の底まで下がっている
function kishi(ctx, cam, flags, t) {
  if (!flags.u_suzu) return;
  const at = (x, y) => ichi(x, y, cam);
  const [x, y, m] = at(470, 386);
  drawArt(ctx, "obj_yagura", x, y, 100 * m);
  const f = yure(t) * 7;
  const ue = [x - 24 * m, y - 60 * m];
  const P = [ue, at(428, 384), at(419, 398), ...[440, 500, 560, 610, 652].map((v, i) => {
    const [a, b] = at(418 + 3 * Math.sin(i * 1.9), v);
    return [a + f * Math.sin((i / 4) * Math.PI * 0.8), b];
  })];
  himo(ctx, P.map(([a, b]) => [a + 2, b + 2]), "rgba(30,16,30,0.7)");
  himo(ctx, P, flags.u_dusk ? "#f0d8c4" : "#d8bfb0");
  const [a, b] = P[P.length - 1];
  ctx.fillStyle = "#c99a86"; // 引く所の結び目
  ctx.fillRect(Math.round(a / 2) * 2 - 2, Math.round(b / 2) * 2, 6, 6);
  suzu(ctx, x - 8 * m, y - 56 * m, t, 0.5 * m);
}
// 岩の絵の帆の舟（逆潮の島の舟）を、水に浮かべる。X・Y＝背景の絵の座標（Y＝水ぎわ）、w＝長さ
function ukabu(ctx, cam, X, Y, w, t, art, a = 1) {
  const im = ART[art];
  if (!im) return void want(art);
  const [x, y0, m] = ichi(X, Y, cam), y = y0 + Math.sin(t * 1.1) * 1.6;
  w *= m;
  const h = (w * im.height) / im.width;
  ctx.save();
  ctx.globalAlpha *= a;
  for (let i = 0; i < 6; i++) { // 水に映る影
    const v = w * (0.84 - i * 0.07) + 4 * Math.sin(t * 1.5 + i);
    ctx.fillStyle = `rgba(22,26,34,${0.4 - i * 0.055})`;
    ctx.fillRect(Math.round((x - v / 2 + 2 * Math.sin(t * 1.2 + i * 1.3)) / 2) * 2, Math.round(y) - 1 + i * 3, Math.round(v / 2) * 2, 3);
  }
  ctx.translate(x, y);
  ctx.rotate(Math.sin(t * 0.9) * 0.012);
  ctx.drawImage(im, -w / 2, -h * 0.97, w, h);
  ctx.restore();
  wa(ctx, x, y, w * 0.47, 5, "170,186,196", 0.32 * a);
  return [x, y];
}
// 陸へ引き上げてある、岩の絵の帆の舟。x・y＝画面の、船底の所
export function ageta(ctx, x, y, h) {
  const im = ART.mu_iwabune2;
  if (!im) return void want("mu_iwabune2");
  const w = (h * im.width) / im.height;
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "rgba(12,14,30,0.34)";
  ctx.beginPath();
  ctx.ellipse(6, -3, w * 0.42, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(-0.05); // 船底が丸いので、少しかたむく
  ctx.drawImage(im, -w / 2, -h + 2, w, h);
  ctx.restore();
}
// 常磐の森：根のあいだに、ハカリたちの舟がつないである
function mori(ctx, cam, flags, t) {
  if (flags.w_end1) return; // このあと、先に沖へ出ている
  const p = ukabu(ctx, cam, 806, 646, 222, t, "mu_iwabune2");
  if (!p) return;
  const [a, b] = ichi(662, 610, cam); // 左の樹の、根の先
  ctx.strokeStyle = "#4a3a2c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p[0] - 104, p[1] - 36);
  ctx.quadraticCurveTo((p[0] - 104 + a) / 2, Math.max(p[1] - 36, b) + 14, a, b);
  ctx.stroke();
}
// 昔の港：岩の絵の帆の舟。着いているあいだは石を積んでいて、下ろしたあと北西（左の沖）へ帰っていく
function iwabune(ctx, cam, flags, t, S) {
  if (!flags.k_dan || !flags.kept_hammer) return;
  const r = S("h_ishi") - 3.4; // 乗りこむのを待ってから出る
  if (r > 16) return;
  const u = Math.max(0, r / 16);
  const e = u * u * (3 - 2 * u);
  ukabu(ctx, cam, 2138 - 520 * e, 450 - 170 * Math.pow(e, 0.8), 214 * (1 - 0.62 * e), t, flags._h_oroshi || flags.h_ishi ? "mu_iwabune2" : "mu_iwabune", Math.min(1, Math.max(0, (1 - u) * 5)));
}
// 昔の港：入り江に立った、一番杭
function ichiban(ctx, cam, flags, t, { S }) {
  iwabune(ctx, cam, flags, t, S);
  if (!flags.pile) return;
  const [x, y, m] = ichi(2380, 432, cam);
  if (x < -OX - 80 || x > 1360 + OX) return;
  const im = ART.obj_kui1;
  if (!im) return void want("obj_kui1");
  for (let i = 0; i < 9; i++) { // 水に映る影
    const w = 24 - i * 1.6 + 3 * Math.sin(t * 1.7 + i);
    ctx.fillStyle = `rgba(20,24,34,${0.42 - i * 0.04})`;
    ctx.fillRect(Math.round((x - w / 2 + 2 * Math.sin(t * 1.3 + i * 1.4)) / 2) * 2, y + 2 + i * 5, Math.round(w / 2) * 2, 3);
  }
  const h = 118 * m;
  ctx.drawImage(im, 0, 0, im.width, 158, Math.round(x - (im.width * h) / 316), y - h, (im.width * h) / 158, h);
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.3 + i / 2) % 1;
    wa(ctx, x, y, 18 + 26 * u, 4 + 6 * u, "150,170,182", 0.34 * (1 - u));
  }
  wa(ctx, x, y, 17, 4, "160,180,190", 0.4);
}

// ================================================================ 砦の井戸のまわりの人と物（人の列に入れて描く）
export function butaiPeople(ctx, cam, scene, flags, t, playerX) {
  const out = [];
  if (scene.id !== "hill_past") return out;
  const S = clock("hill_past", flags, t).S;
  const hito = (name, x, h) => out.push({ x, y: 560, h, draw: () => drawArt(ctx, name, x - cam, 568, h, playerX < x, breath(t, x)) });
  const mono = (name, x, h, y = 572) => out.push({ x, y: 557, h, bare: true, draw: () => drawArt(ctx, name, x - cam, y, h) });
  if (!flags.well) {
    // 埋めるための土嚢
    mono(flags.note ? "obj_donou2" : "obj_donou1", 2806, 82);
    if (flags.note) {
      mono("obj_donou1", 2440, 82);
      hito("npc_guard_suki", 2900, 132);
    }
    return out;
  }
  hito("npc_guard_suwari", flags.u_start ? 2836 : 2784, 132); // 蓋の番
  if (S("u_tsurusu") >= 0 || flags.u_suzu) out.push({ x: 2660, y: 557, h: 0, bare: true, draw: () => suzu(ctx, 2684 - cam, 459, t, 0.62) });
  if (!flags.u_start) return out;
  // 水を待つ子。約束の鈴を鳴らして、門のほうへ走っていく。桶は置いたまま
  const r = S("u_hashiru");
  const nobi = t - rin < 0.9 && t >= rin ? 7 * Math.sin((Math.PI * (t - rin)) / 0.9) : 0; // 背のび
  if (r < 0 && !flags.u_suzu) hito("npc_mizuko", 2746, 100 + nobi);
  else if (r < 9) {
    mono("obj_oke", 2762, 23, 570);
    const x = 2746 - 250 * r;
    if (r < 6) out.push({ x, y: 570, h: 100, draw: () => drawArt(ctx, "npc_mizuko_te", x - cam, 578 - Math.abs(Math.sin(r * 11)) * 8, 100, true) });
  }
  return out;
}

// ================================================================ 霧の晩（心残り「誰も歌えない3番」と、弓師の火矢）
// たき火。薪3本と、ゆれる炎
const TAKIBI = [[1150, 592], [1220, 584], [1288, 592]]; // 浜に焚いた3つの火（場面のx, 画面のy）
function takibi(ctx, x, y, t, i, k = 1) {
  const d = 3;
  const box = (a, b, w, h) => ctx.fillRect(Math.round((x + a * k) / d) * d, Math.round((y + b * k) / d) * d, Math.max(d, Math.round((w * k) / d) * d), Math.max(d, Math.round((h * k) / d) * d));
  for (const [a, b, w, c] of [[-26, -6, 34, "#2e1d1c"], [-6, -8, 32, "#3c2620"], [-18, -12, 36, "#4a2e24"]]) {
    ctx.fillStyle = c;
    box(a, b, w, 7);
  }
  for (const [r, haba, col] of [[40, 17, "#d8502a"], [31, 12, "#f58a3a"], [20, 7, "#ffd272"], [10, 4, "#fff2c4"]])
    for (let j = 0; j < r; j += d) {
      const u = j / r;
      const w = haba * Math.pow(1 - u, 0.7) * (0.82 + 0.26 * Math.sin(t * 9 + i * 2 + j * 0.21));
      ctx.fillStyle = col;
      box(-w + 4 * u * Math.sin(t * 6.3 + i * 1.7 + j * 0.16), -12 - j, 2 * w, d);
    }
}
const kiribi = (flags) => flags.kokoro && flags.i_end && !flags.n_ban && !flags.n_hare;
function minatoNow(ctx, cam, flags, t) {
  minato(ctx, cam, flags, t);
}
// 白い霧ににじむ火の色（足し算の明かりだと、白く飛ぶ）
function nijimi(ctx, x, y, r, rgb, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${a})`);
  g.addColorStop(0.4, `rgba(${rgb},${a * 0.45})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
}
// 影の舟を1そう。x, y＝画面の水ぎわ、w＝長さ、flip＝右へ進む
function kage1(ctx, art, x, y, w, a, t, flip = false) {
  const im = ART[art];
  if (!im) return void want(art);
  if (a <= 0.01) return;
  const h = (w * im.height) / im.width;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, a);
  ctx.translate(x, y + Math.sin(t * 1.5 + w) * 1.8);
  ctx.rotate(Math.sin(t * 1.1 + w) * 0.014);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -h * 0.94, w, h);
  ctx.restore();
}
// 離れ岩：青白く光る水と、霧の中を抜ける荷舟
const SAKANA = [[250, 590, 0], [430, 604, 1.1], [520, 612, 2.3], [1012, 640, 0.6], [1078, 672, 1.7], [1140, 652, 2.9], [1204, 690, 0.2], [80, 668, 2.0], [1290, 664, 1.4]];
function hanare(ctx, cam, flags, t, m) {
  const e = m.S("n_hikari");
  const o = m.S("n_chiru");
  if (e >= 0 && e < 1e5) {
    const a = ease(e / 1.8) * (o >= 0 ? 1 - ease(o / 1.5) : 1);
    SAKANA.forEach(([X, Y, z], i) => {
      const yoru = 1 - ease((e - z * 0.4) / 5); // 遠くから、岩へ寄ってくる
      const x = X + (X > 640 ? 90 : -90) * (yoru + (o >= 0 ? ease(o / 1.5) * 1.5 : 0)) + 9 * Math.sin(t * 0.9 + z * 3) - X + ichi(X, Y, cam)[0];
      const y = ichi(X, Y, cam)[1] + 4 * Math.sin(t * 1.3 + z);
      const k = a * (0.62 + 0.3 * Math.sin(t * 2.1 + z * 2.4));
      glow(ctx, x, y, 78, AO, 0.5 * k);
      glow(ctx, x, y, 30, "214,240,255", 0.6 * k);
      for (let j = 0; j < 3; j++) { // 水の下の、細長い影光り
        const s = Math.sin(t * 2.6 + z * 5 + j * 2.1);
        ctx.fillStyle = `rgba(206,238,255,${0.8 * k})`;
        ctx.fillRect(Math.round((x - 22 + j * 17 + 5 * s) / 2) * 2, Math.round((y - 4 + j * 5 + 2 * s) / 2) * 2, 12, 2);
      }
      wa(ctx, x, y, 34 + 5 * Math.sin(t * 1.7 + z), 7, "160,206,240", 0.26 * k);
    });
  }
  const f = m.S("n_fune");
  if (f >= 0 && f < 40) {
    const x = 1370 - 66 * f;
    const a = 0.86 * cl((1330 - x) / 280) * cl((x + 190) / 330);
    const w = 300;
    kage1(ctx, f > 5 && f < 9.6 ? "mu_nibune2" : "mu_nibune1", x - cam, 470, w, a, t);
    wa(ctx, x - cam + 16, 468, w * 0.5, 4, "150,170,204", 0.3 * a);
  }
}
// 霧の中に見える、火と舟の影。drawScene が、奥の霧を重ねたあと（mae=false）と、人の手前の霧のあと（mae=true）に呼ぶ
export function drawKiri(ctx, cam, scene, flags, t, mae) {
  if (mae) {
    if (scene.id !== "mio_sail") return;
    ctx.save();
    hiya(ctx, cam, flags, t, clock("kiri_mio", flags, t));
    return void ctx.restore();
  }
  ctx.save();
  if (scene.id === "port_now" && kiribi(flags)) {
    const m = clock("kiri_port", flags, t);
    TAKIBI.forEach(([x0, y0], i) => {
      const [x, y] = ichi(x0, y0 + 100, cam);
      nijimi(ctx, x, y - 26, 150 + 8 * Math.sin(t * 9 + i * 2), "255,146,70", 0.5 + 0.05 * Math.sin(t * 13 + i));
      takibi(ctx, x, y, t, i, 1.15);
    });
    // 手こぎの舟が出ていき、2そうを引いて戻ってくる（船着き場の石積みの向こう）
    const L = [[1826, 374, 186], [1890, 340, 140], [1956, 306, 92]];
    const at = (u) => {
      const v = cl(u) * 2, i = Math.min(1, Math.floor(v)), k = v - i;
      return [0, 1, 2].map((j) => mix(L[i][j], L[i + 1][j], k));
    };
    const deru = m.S("_n_deru"), kaeru = m.S("_n_modoru");
    if (deru >= 0 && kaeru < 0) {
      const [x, y, w] = at(deru / 6);
      kage1(ctx, "mu_tebune2", x - cam, y, w, 0.74 * (1 - ease((deru - 3.6) / 2.4)), t, true);
    }
    if (kaeru >= 0) {
      const P = [["mu_tebune2", 0], ["mu_nibune1", 1.7], ["mu_yabure", 3.5]].map(([art, z]) => {
        const u = 1 - (kaeru - z) / 6.4;
        const [x, y, w] = at(Math.max(u, 0.04 + z * 0.13));
        return [art, x + z * 84 - cam, y, w * (art === "mu_nibune1" ? 1.12 : 1), 0.8 * ease((kaeru - z) / 2.6) * (1 - ease((kaeru - 22) / 4))];
      });
      ctx.lineWidth = 2;
      for (let i = 2; i > 0; i--) {
        const [a, b] = [P[i - 1], P[i]];
        ctx.strokeStyle = `rgba(30,38,60,${0.7 * b[4]})`;
        ctx.beginPath();
        ctx.moveTo(a[1] + a[3] * 0.44, a[2] - a[3] * 0.12);
        ctx.quadraticCurveTo((a[1] + b[1]) / 2, Math.max(a[2], b[2]) + 4, b[1] - b[3] * 0.42, b[2] - b[3] * 0.12);
        ctx.stroke();
      }
      for (const [art, x, y, w, a] of [...P].reverse()) kage1(ctx, art, x, y, w, a, t);
    }
  }
  ctx.restore();
}
// 火矢。桟橋の先から霧の上へ抜けると、沖の灯がこちらへ向きを変える（弓師の話）
function hiya(ctx, cam, flags, t, m) {
  const tobu = (e, x0, x1) => {
    if (e < 0 || e > 3) return;
    const u = e / 1.5;
    const x = mix(x0, x1, u) - cam, y = 470 - 640 * u + 60 * u * u;
    if (u < 1.05)
      for (let i = 0; i < 9; i++) {
        const v = Math.max(0, u - i * 0.022);
        ctx.fillStyle = `rgba(255,${200 - i * 14},${120 - i * 11},${0.9 - i * 0.095})`;
        ctx.fillRect(Math.round((mix(x0, x1, v) - cam) / 3) * 3, Math.round((470 - 640 * v + 60 * v * v) / 3) * 3, i ? 4 : 7, i ? 6 : 9);
      }
    glow(ctx, x, Math.max(-30, y), 150, "255,160,84", 0.8 * (1 - ease((u - 0.9) / 1)));
    glow(ctx, x, -20, 520, "255,170,100", 0.5 * ease((u - 0.72) / 0.22) * (1 - ease((u - 1) / 1)));
  };
  const y0 = m.S("y_yoru");
  if (y0 < 1e5 && m.S("y_hiya") < 0) for (const [z, x] of [[1.2, 1352], [4.6, 1330]]) {
    tobu(y0 - z, 1300, x);
    snd(m, "ya" + z, y0, z, "arrow");
  }
  const e = m.S("y_hiya");
  if (e < 0 || e > 1e5) return;
  tobu(e - 0.5, 1300, 1344);
  snd(m, "ya3", e, 0.5, "arrow");
  // 沖の灯。はじめは横へ流れていて、向きを変えて、こちらへ来る
  const k = ease((e - 2.2) / 1);
  const u = ease((e - 3.6) / 9);
  const x = 1178 + 34 * Math.min(1, e / 3.6) - 12 * u + 3 * Math.sin(t * 1.3) - cam;
  const y = 236 + 86 * u + 2 * Math.sin(t * 1.7);
  glow(ctx, x, y, 26 + 34 * u, "255,190,110", (0.8 + 0.12 * Math.sin(t * 5)) * k);
  ctx.fillStyle = `rgba(255,236,190,${k})`;
  ctx.fillRect(Math.round(x / 2) * 2 - 2, Math.round(y / 2) * 2 - 2, 4 + 2 * Math.round(u), 4 + 2 * Math.round(u));
}

// ================================================================ 20年前の灯台の丘
// 夜明け前：手首を紐でつないだ5人が、灯をさげて、遠くの道をのぼってくる（[絵のx, 絵のy, 大きさ]、奥から手前へ）
const MICHI = [[1172, 296, 0.34], [1069, 317, 0.4], [961, 359, 0.52], [1011, 401, 0.64], [835, 454, 0.84], [568, 498, 1.05]];
const MICHI_L = MICHI.slice(1).map((p, i) => Math.hypot(p[0] - MICHI[i][0], p[1] - MICHI[i][1]));
function michiAt(d) {
  let i = 0;
  while (i < MICHI_L.length - 1 && d > MICHI_L[i]) d -= MICHI_L[i++];
  const u = cl(d / MICHI_L[i]);
  return [0, 1, 2].map((j) => mix(MICHI[i][j], MICHI[i + 1][j], u));
}
const NAGASA = MICHI_L.reduce((a, b) => a + b, 0);
const TOMOSHI = []; // いま見えている灯 [x, y, 大きさ, 濃さ]。時刻の色をかけたあとで、drawTomoshi が描く
export function drawTomoshi(ctx, t) {
  TOMOSHI.forEach(([x, y, k, a, mado], i) => {
    const f = 0.86 + 0.14 * Math.sin(t * 7 + i * 2.1);
    glow(ctx, x, y, 40 * k, "255,160,76", 0.5 * a * f);
    if (mado) return; // 窓からもれる灯は、まわりが明るむだけ
    glow(ctx, x, y, 13 * k, "255,214,140", 0.9 * a);
    ctx.fillStyle = `rgba(255,244,210,${a})`;
    ctx.fillRect(x - 2 * k, y - 2.5 * k, 4 * k, 5 * k);
  });
  TOMOSHI.length = 0;
}
function okaOya(ctx, cam, flags, t, m) {
  if (!flags.z_utsushi) {
    const d0 = 250 + (t - m.t0) * 15 + (flags.z_oka && m.S("z_oka") > 1e5 ? 250 : 0);
    const P = [];
    for (let i = 0; i < 5; i++) {
      const d = d0 - i * 34;
      if (d < 0 || d > NAGASA) continue;
      const [X, Y, k] = michiAt(d);
      const [x, y, m] = ichi(X, Y, cam);
      P.push([x, y, m * k * (i === 2 ? 0.8 : 1), cl(d / 20) * cl((NAGASA - d) / 40), i]);
    }
    for (const [x, y, k, a, i] of P) {
      const bob = Math.abs(Math.sin(t * 5 + i * 1.3)) * 1.4 * k;
      ctx.globalAlpha = a;
      ctx.fillStyle = "#10131f"; // 人の影
      ctx.fillRect(x - 5 * k, y - 25 * k - bob, 10 * k, 25 * k);
      ctx.fillRect(x - 4 * k, y - 34 * k - bob, 8 * k, 9 * k);
      const n = P.find((q) => q[4] === i + 1);
      if (n) himo(ctx, [[x + 5 * k, y - 14 * k - bob], [(x + n[0]) / 2, (y + n[1]) / 2 - 8 * k], [n[0] - 5 * n[2], n[1] - 14 * n[2]]], "rgba(190,190,200,0.55)");
      ctx.globalAlpha = 1;
      TOMOSHI.push([x - 7 * k, y - 11 * k - bob, k, a]);
    }
  }
  // 朝：ホムラを里へ送る小舟が、沖へ出ていく
  const f = m.S("z_kobune");
  if (f >= 0 && f < 60) {
    const u = cl(f / 34);
    const X = mix(1850, 2300, u);
    const Y = mix(372, 288, u);
    const w = mix(104, 46, u);
    const a = 0.9 * ease(f / 1.4) * (1 - ease((f - 28) / 6));
    wa(ctx, X - cam - w * 0.6, Y - TOP + 1, w * 0.7, 2.4, "232,244,255", 0.4 * a);
    kage1(ctx, "mu_tebune3", X - cam, Y - TOP, w, a, t, true);
  }
}
// 前の晩の港：ミサゴの七輪から、煙がまっすぐ上がる
// 20年前の港の、板と灯（tools/minato8.py）。bg_port_oya と同じ位置の絵を、窓ごとに、奥行きのずれに合わせて貼る
const MADO8 = [[54, 214, 104, 291], [178, 214, 234, 291], [402, 204, 433, 243], [394, 289, 437, 350], [547, 500, 577, 528], [755, 332, 780, 364], [834, 327, 874, 380], [1002, 336, 1035, 383], [761, 482, 792, 521], [1118, 338, 1142, 384]];
const MISE8 = [28, 68, 108, 148, 188, 228].map((x) => [x, 460, x + (x === 228 ? 54 : 41), 570]); // よろず屋の店先
function haru(ctx, cam, name, R, soto) {
  const im = ART[name];
  if (!im) return void want(name);
  for (const [x0, y0, x1, y1] of R) {
    const w = x1 - x0 + 2 * soto, h = y1 - y0 + 2 * soto, [cx, cy, m] = ichi((x0 + x1) / 2, (y0 + y1) / 2, cam), x = cx - (w * m) / 2; // まん中を合わせて置く
    if (x < 1280 + OX && x + w > -OX) ctx.drawImage(im, x0 - soto, y0 - soto, w, h, x, cy - (h * m) / 2, w * m, h * m);
  }
}
function minatoOya(ctx, cam, flags, t) {
  minato(ctx, cam, flags, t);
  haru(ctx, cam, "mu_ita_mise", MISE8, 0); // よろず屋は、日が高くなっても寝ている
  if (!flags.z_utsushi) haru(ctx, cam, "mu_ita_mado", MADO8, 16);
  if (!flags.z_meshi) return;
  haru(ctx, cam, "mu_akari8", MADO8, 2);
  for (const [x0, y0, x1, y1] of MADO8) {
    const X = (x0 + x1) / 2, Y = (y0 + y1) / 2;
    TOMOSHI.push([...ichi(X, Y, cam).slice(0, 2), (x1 - x0) / 17, 0.62, 1]);
  }
}
// 朝の港：母の釜の湯気と、ホムラの釣り糸
const YUGE = (ctx, x, y, t) => {
  for (let i = 0; i < 12; i++) {
    const u = (t * 0.22 + i / 12) % 1;
    nijimi(ctx, x + Math.sin(i * 2.4) * 26 + Math.sin(t * 0.8 + u * 4) * 6 * u, y - u * 74, 10 + u * 18, "255,255,255", 0.34 * Math.min(1, u * 6) * (1 - u));
  }
};
const TSURI = [2042, 480, 124]; // ホムラの座る所（場面のx, 足もとのy, 絵の高さ）。ch9b.js の置き場と同じ
function minatoAsa(ctx, cam, flags, t) {
  minato(ctx, cam, flags, t);
  if (!flags.x_tsugi) YUGE(ctx, 1764 - cam, 492, t);
  if (!flags.a_wabi || flags.x_end) return;
  const k = TSURI[2] / 420, x = TSURI[0] - cam + 285 * k, y0 = TSURI[1] - 249 * k, y = 488 + Math.sin(t * 1.7) * 1.6;
  wa(ctx, x, y + 2, 9 + 5 * ((t * 0.5) % 1), 2.6 + 1.4 * ((t * 0.5) % 1), "236,246,255", 0.5 * (1 - ((t * 0.5) % 1)));
  himo(ctx, [[x, y0], [x + 2.5 * Math.sin(t * 0.9), (y0 + y) / 2], [x, y - 4]], "rgba(240,246,250,0.75)", 1.2);
  ctx.fillStyle = "#d8432e";
  ctx.fillRect(x - 2.5, y - 7, 5, 5);
  ctx.fillStyle = "#f6f0e2";
  ctx.fillRect(x - 2.5, y - 2, 5, 4);
}
function minatoYoru(ctx, cam, flags, t) {
  minato(ctx, cam, flags, t);
  glow(ctx, 1216 - cam, 556, 84, "255,170,84", 0.42 + 0.04 * Math.sin(t * 6.3)); // ミギワが足もとに置いた灯
  if (!flags.tie_misago) return;
  for (let i = 0; i < 30; i++) {
    const u = (t * 0.1 + i / 30) % 1;
    const x = 1650 - cam + Math.sin(t * 0.6 + u * 5) * 7 * u;
    nijimi(ctx, x, 530 - u * 260, 13 + u * 26, "176,188,218", 0.2 * Math.min(1, u * 8) * (1 - u));
  }
  glow(ctx, 1650 - cam, 560, 60, "255,150,70", 0.3 + 0.05 * Math.sin(t * 8));
}

const IE = new Set(["home_now", "home_yoru", "home_asa", "kuchi"]);
const DRAW = { kako_oya: kako, tou_oya: tou, uro_oya: uro, nagisa_taiko: nagisa, port_past: ichiban, port_dusk: kishi, toki_now: mori, hanare, port_now: minatoNow, hill_oya: okaOya, port_yoru: minatoYoru, port_oya: minatoOya, port_asa: minatoAsa };
export function drawButai(ctx, cam, scene, flags, t, actors) {
  if (IE.has(scene.id)) return hashira(ctx, cam, scene.id, flags);
  const fn = DRAW[scene.id] || (scene.place === "port" && scene.width === 3080 ? minato : null);
  if (!fn) return;
  ctx.save();
  fn(ctx, cam, flags, t, clock(scene.id, flags, t), actors);
  ctx.restore();
}
