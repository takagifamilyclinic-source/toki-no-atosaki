// 敵のしぐさ：待つ・構える・打つ・ためる・打たれる を、骨の向きに直す。描くのは karada.js、骨の表は data/hone.js。
// 角度は度。＋が時計まわり（敵はみな左を向いているので、頭の＋は「のけぞる」、−は「うつむく・前へ出る」）
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
export const yuru = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)); // なめらかな 0→1

// 役ごとの決まり。i＝待つ時 [ゆれの度, 1秒に何回, ふだんの傾き]、K＝構え、S＝打つ、C＝ため、H＝打たれた、U＝唱える
// b＝ばね [速さHz, 収まり]（無ければ遅れない）、f＝体が動いた時に後ろへなびく強さ
const YAKU = {
  ago: { i: [1.5, 0.34, -1.5], K: -17, S: 3, C: -15, H: -9, U: -12 }, // 下あご：−で開く
  uwa: { i: [0.6, 0.34, 0.6], K: 8, S: -3, C: 8, H: 5, U: 6 }, // 上あご：＋で開く
  atama: { i: [1.3, 0.27, 0], K: 7, S: -9, C: 6, H: 9, U: 6, b: [7, 0.62] },
  hi: { i: [4.5, 0.42, 0], K: 9, S: -12, C: 5, H: 9, U: 10, b: [2.3, 0.24], f: 0.055 }, // 提灯の竿
  o: { i: [7, 0.55, 0], K: 8, S: -11, C: 6, H: -9, U: 8, b: [2.8, 0.3], f: -0.02 }, // 尾
  ude: { i: [2.4, 0.31, 0], K: 26, S: -20, C: 14, H: 8, U: 20, b: [9, 0.6] }, // 腕：＋で上げる
  hire: { i: [7, 1.3, 0], K: 9, S: -9, C: 8, H: 10, U: 9, b: [5, 0.4], f: 0.02 },
  hane: { i: [22, 1.5, 0], K: 18, S: -16, C: 20, H: 12, U: 24 },
  ashi: { i: [0, 0, 0], K: 0, S: 0, C: 0, H: 0, U: 0 },
  nuno: { i: [3, 0.45, 0], K: 5, S: -8, C: 4, H: 8, U: 8, b: [2.6, 0.3], f: 0.04 }, // 布・髪・糸
  mune: { i: [0, 0, 0], K: 0, S: 0, C: 0, H: 0, U: 0 }, // 息（大きさだけ変える）
};

// 1つの手の長さ。at＝当たる時（ミリ秒）、end＝元の姿に戻る時
export const TE = {
  hit: { at: 120, tome: 90, end: 520 },
  big: { at: 170, tome: 150, end: 760 },
  all: { at: 280, tome: 140, end: 820 },
  ya: { at: 210, tome: 170, end: 760 }, // 矢を放つ。at は、矢が届く時
  cast: { at: 180, tome: 300, end: 860 },
  drum: { at: 130, tome: 260, end: 760 },
};

// 手の進み：K（構え）・S（打つ）・U（唱える）の強さ
export function susumi(kind, t) {
  const e = TE[kind] || TE.hit;
  if (kind === "cast" || kind === "drum") {
    const U = t < e.at ? yuru(t / e.at) : t < e.at + e.tome ? 1 : 1 - yuru((t - e.at - e.tome) / (e.end - e.at - e.tome));
    return { K: 0, S: 0, U };
  }
  if (kind === "ya") {
    const S = t < e.at + e.tome ? yuru(t / 55) : 1 - yuru((t - e.at - e.tome) / (e.end - e.at - e.tome));
    return { K: 1 - yuru(t / 55), S, U: 0 };
  }
  const p = Math.min(1, Math.max(0, t / e.at));
  const S = t < e.at ? p ** 2.4 : t < e.at + e.tome ? 1 : 1 - yuru((t - e.at - e.tome) / (e.end - e.at - e.tome));
  const K = t < e.at ? (1 - p ** 2.4) : 0;
  return { K, S: S * (kind === "big" ? 1.3 : 1), U: 0 };
}

export function newShigusa(rig, tane = 0) {
  return {
    rig,
    t: 0,
    ph: tane * 1.7 + 0.3, // 体ごとのずれ（みんなが同じ拍で動かないように）
    K: 0, C: 0, H: 0, Hv: 0, Y: 0,
    x: 0, vx: 0,
    s: rig.hone.map(() => [0, 0]), // ばねの [向き, 速さ]
    pose: rig.hone.map(() => ({ a: 0, dx: 0, dy: 0, sx: 1, sy: 1 })),
    zen: { dx: 0, dy: 0, lean: 0, sx: 1, sy: 1 },
    me: 0, hi: 0, furue: 0,
  };
}

// q：いまの様子
//  kamae 0〜1（もうすぐ打つ）／te {kind, t} いまの手／tame ためている／yowa 弱っている／aruku 歩いている
//  hiku ひざをついた度合い／toki 時の速さ（止め=0・遅れ=0.45）／reach 踏みこむ長さ（画面の単位）／high 絵の高さ（画面の単位）
export function susumeru(g, q, dt) {
  const r = g.rig;
  const n = Math.max(1, Math.ceil(dt / 0.009));
  for (let i = 0; i < n; i++) hito(g, r, q, dt / n);
}

// 打たれた：後ろへはじかれる。強いほど大きく
export function utareru(g, k = 1) {
  g.Hv = 26 * k;
}

// 骨の、ずらす量・大きさ・うねり
function osu(p, h, { K, S, C, U, H, t, ph, shizuka, iki }) {
  const d = h.d; // ずらす量 { K:[x,y], S:[x,y], C:…, i:[x,y,回数] }
  p.dx = p.dy = 0;
  if (d) {
    for (const [k, v] of [["K", K], ["S", S], ["C", C], ["U", U], ["H", H]]) if (d[k]) { p.dx += d[k][0] * v; p.dy += d[k][1] * v; }
    if (d.i) { const q = Math.sin(t * TAU * d.i[2] + ph) * shizuka; p.dx += d.i[0] * q; p.dy += d.i[1] * q; }
  }
  const z = h.z; // 大きさ { i:[割合, 回数], K, S, C, U }
  let k = 0;
  if (z) {
    if (z.i) k += z.i[0] * Math.sin(t * TAU * (z.i[1] || iki) + ph) * shizuka;
    k += (z.K || 0) * K + (z.S || 0) * S + (z.C || 0) * C + (z.U || 0) * U;
  }
  p.sx = 1 + k * (h.zx ?? 1);
  p.sy = 1 + k * (h.zy ?? 1);
  p.nami = h.nami ? h.nami.w * (1 + (h.nami.K || 0) * K + (h.nami.S || 0) * S + 0.5 * Math.abs(H)) : 0;
  p.nt = t;
}

function hito(g, r, q, dt) {
  const toki = q.toki ?? 1;
  g.t += dt * toki;
  const t = g.t;
  const near = (v, to, tau) => v + (to - v) * (1 - Math.exp(-dt / tau));
  g.K = near(g.K, q.te ? 0 : q.kamae || 0, 0.07);
  g.C = near(g.C, q.tame ? 1 : 0, q.tame ? 0.22 : 0.05);
  g.Y = near(g.Y, q.yowa ? 1 : 0, 0.5);
  // 打たれたはずみ（ばねで戻る）
  g.Hv += (-g.H * 420 - g.Hv * 17) * dt;
  g.H += g.Hv * dt;
  const w = q.te ? susumi(q.te.kind, q.te.t) : { K: 0, S: 0, U: 0 };
  const K = Math.max(g.K, w.K), S = w.S, U = w.U, C = g.C * (q.te ? 0.3 : 1), H = g.H;
  const kind = q.te ? q.te.kind : "";
  const shizuka = 1 - 0.75 * Math.min(1, Math.max(K, S, U)); // 打つ時は、待つゆれを小さく
  const iki = (r.iki || 0.3) * (1 + 0.6 * g.Y); // 息の速さ
  const furue = C * Math.sin(t * 61 + g.ph) * 0.8 + (K > 0.8 && !q.te ? Math.sin(t * 47) * 0.25 : 0);
  const aruku = q.aruku || 0;

  // 体ぜんたい
  const high = q.high || 150;
  const deka = high > 215;
  const yarikata = r.deru || "tobu"; // tobu＝とびかかる／fumu＝踏みこむ／ne＝その場で倒れこむ／oyogu＝泳ぐ
  const te = TE[kind] || TE.hit;
  const reach = (q.reach ?? (deka ? 46 : 84)) * (yarikata === "ne" ? 0.25 : 1);
  let x = -reach * S + (yarikata === "ne" ? 4 : deka ? 12 : 16) * K;
  let y = 0;
  if (kind === "ya") x = 7 * S + 5 * K; // その場で放つ
  else if (kind === "all") {
    // みんなを打つ：伸び上がって、たたきつける
    y = yarikata === "ne" ? 0 : -(deka ? 16 : 24) * Math.sin(Math.PI * Math.min(1, q.te.t / te.at));
    x = -reach * 0.45 * S;
  } else if (S > 0 && yarikata === "tobu" && q.te.t < te.end) {
    const p = q.te.t;
    y = -(deka ? 9 : 24) * Math.sin(Math.PI * Math.min(1, p / (te.at + 40))) - (deka ? 5 : 12) * Math.sin(Math.PI * Math.min(1, Math.max(0, (p - te.at - te.tome) / (te.end - te.at - te.tome))));
  }
  const uku = r.uku ? Math.sin(t * TAU * (r.uku[1] || 0.4) + g.ph) * r.uku[0] : 0; // 浮いている相手は、上下にただよう
  y += uku * (1 - 0.6 * Math.max(K, S)) - (r.uku ? 6 : 0) * U;
  if (aruku && !r.uku) y -= Math.abs(Math.sin(t * 7 + g.ph)) * (r.hop ?? 3);
  const vx = (x - g.x) / Math.max(dt, 0.001);
  g.vx = near(g.vx, vx, 0.03);
  g.x = x;
  const z = g.zen;
  z.dx = x + H * (deka ? 5 : 9) + furue * (deka ? 1.4 : 1.1);
  z.dy = y;
  // かたむき（足もとを留めて、頭のほうを動かす。絵の高さとの割合）
  const katamuki = r.katamuki ?? (yarikata === "ne" ? 0.2 : 0.12);
  z.lean = katamuki * (0.75 * K + 0.35 * C - (kind === "all" ? 0.7 : 1) * S) + H * 0.045 + 0.25 * katamuki * U + (r.yure || 0) * Math.sin(t * TAU * 0.21 + g.ph) * shizuka;
  // のびちぢみ。横と縦を逆にして、かさを変えない
  const breath = (r.mune ?? 0.016) * Math.sin(t * TAU * iki + g.ph) * shizuka;
  const yawa = r.yawa ?? 1; // 体のやわらかさ（石は小さく）
  let sy = breath + yawa * (-0.075 * K + 0.05 * C - 0.09 * Math.abs(H) * 0.6 - 0.02 * g.Y);
  if (kind === "all") sy += yawa * (q.te.t < te.at ? 0.1 * Math.sin(Math.PI * Math.min(1, q.te.t / te.at)) : -0.12 * S);
  else sy += yawa * (S > 0 && q.te.t < te.at ? 0.06 * S : -0.035 * S);
  sy += yawa * 0.05 * U;
  if (aruku) sy += 0.03 * yawa * Math.sin(t * 14 + g.ph);
  const hiku = q.hiku || 0; // ひざをつく
  z.lean -= 0.07 * hiku;
  z.sy = 1 + sy - 0.17 * hiku;
  z.sx = 1 - sy * (r.kasa ?? 0.75) + 0.05 * hiku;
  if (r.fukura) { const f = r.fukura * (0.6 * K + C + 0.8 * S + 0.6 * Math.max(0, H)); z.sx += f; z.sy += f; } // ふくらむ相手

  // 骨
  for (let i = 0; i < r.hone.length; i++) {
    const h = r.hone[i], y0 = YAKU[h.r] || YAKU.mune, p = g.pose[i];
    const I = h.i || y0.i, m = h.m ?? 1;
    const ph = g.ph + (h.ph ?? i * 0.9);
    // 回るまんなか（c）が無い骨は、うねりと大きさだけ。向きは変えない
    if (!h.c) { p.a = 0; osu(p, h, { K, S, C, U, H, t, ph, shizuka, iki }); continue; }
    let a = (I[2] || 0) + I[0] * Math.sin(t * TAU * I[1] + ph) * shizuka * (1 + 0.4 * g.Y);
    const v = (k) => (h[k] !== undefined ? h[k] : y0[k] * m);
    a += v("K") * K + v("S") * S + v("C") * C + v("H") * H + v("U") * U;
    if (kind === "drum" && h.tataku) a += h.tataku * Math.max(0, Math.sin((q.te.t / 1000) * TAU * 4.2 + (h.ph || 0))) * U;
    if (aruku && h.aruku) a += h.aruku * Math.sin(t * TAU * (r.ho || 1.7) + (h.ph || 0));
    if (h.r === "ago" || h.furue) a += furue * 1.6;
    const b = h.b === undefined ? y0.b : h.b;
    if (b) {
      const s = g.s[i], om = b[0] * TAU;
      const naka = a - (h.f ?? y0.f ?? 0) * g.vx; // 体が左へ動くと、先は右へ遅れる
      s[1] += (om * om * (naka - s[0]) - 2 * b[1] * om * s[1]) * dt;
      s[0] += s[1] * dt;
      if (Math.abs(s[0]) > 75) { s[0] = 75 * Math.sign(s[0]); s[1] = 0; }
      a = s[0];
    }
    p.a = a * RAD;
    osu(p, h, { K, S, C, U, H, t, ph, shizuka, iki });
  }
  // まばたき：4秒に1度ほど。打たれた時は目をつぶる
  const u = (t + g.ph * 1.3) % (r.mabataki || 4.3);
  g.me = Math.max(u < 0.15 ? Math.sin((u / 0.15) * Math.PI) : 0, H > 0.35 ? 1 : 0);
  // 提灯の明るさ
  g.hi = 0.42 + 0.1 * Math.sin(t * 2.3 + g.ph) + 0.05 * Math.sin(t * 7.1) + 0.5 * K + 0.7 * C + 0.75 * U - 0.2 * S - 0.12 * g.Y;
  g.furue = furue;
  g.KK = K; // 構えの深さ（弓を引く長さなどに使う）
}
