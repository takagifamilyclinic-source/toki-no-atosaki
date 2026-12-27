// 終章の一枚絵を、動かして見せる。
// 下絵は tools/gentou.py が今ある絵から組んだ gt_*.webp。灯・糸・波・湯気・空の色は、ここで描く。
// opening.js の drawMovie から呼ばれる。見せ場は y46〜480（その下は、せりふの窓）。
import { ART, want } from "./art.js";
import { drawNodo } from "./beat.js";
import { W, H } from "./data/world.js";
import { OX, nuru, fuchi, sen } from "./haba.js";

const PI2 = Math.PI * 2;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (x) => {
  const v = cl(x);
  return v * v * (3 - 2 * v);
};
const rnd = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const two = (v) => Math.round(v / 2) * 2; // 背景の点は2つでひと組

// ---- 文に合わせて動かすための覚え ----
const LOG = new Map(); // 一枚絵の名 → [[文, 出た時刻]]
let nowPic = null;
let FL = {};
let nowView = null;
export function tell(name, text, t, flags = {}, view = null) {
  FL = flags;
  const next = view !== nowView; // 同じ文が2回続くことがある（「もう一度。」）
  nowView = view;
  if (name !== nowPic) {
    nowPic = name;
    if (name) LOG.set(name, []);
  }
  if (!name || !text) return;
  const log = LOG.get(name);
  if (!log.length || next || log[log.length - 1][0] !== text)
    log.push([text, t]);
}
// その言葉が出てからの秒数。まだなら -1
const since = (name, word, t) => {
  const e = (LOG.get(name) || []).find((l) => l[0].includes(word));
  return e ? t - e[1] : -1;
};
// その言葉が出てから、dur 秒かけて 0→1
const after = (name, word, t, dur = 1.5, wait = 0) => {
  const v = since(name, word, t);
  return v < 0 ? 0 : ease((v - wait) / dur);
};

// ---- 部品 ----
const CV = {};
function sheet(key, w = W, h = H) {
  let c = CV[key];
  if (!c) {
    const el = document.createElement("canvas");
    c = CV[key] = { el, g: el.getContext("2d") };
  }
  if (c.el.width !== w || c.el.height !== h) {
    c.el.width = w;
    c.el.height = h;
  }
  c.g.setTransform(1, 0, 0, 1, 0, 0);
  c.g.globalAlpha = 1;
  c.g.globalCompositeOperation = "source-over";
  return c;
}
function put(g, name, x, y, w, h) {
  const im = ART[name];
  if (!im) {
    want(name);
    return false;
  }
  g.drawImage(im, x, y, w || im.width, h || im.height);
  return true;
}
// 絵の一部（行 r0〜r1）だけを、同じ所に描く
function rows(g, name, x, y, r0, r1) {
  const im = ART[name];
  if (!im) {
    want(name);
    return;
  }
  const h = Math.min(im.height, r1) - r0;
  if (h > 0) g.drawImage(im, 0, r0, im.width, h, x, y + r0, im.width, h);
}
function glow(g, x, y, r, c, a, ry = r) {
  if (a <= 0) return;
  g.save();
  g.globalCompositeOperation = "lighter";
  g.translate(x, y);
  g.scale(1, ry / r);
  const q = g.createRadialGradient(0, 0, 0, 0, 0, r);
  q.addColorStop(0, rgb(c, a));
  q.addColorStop(0.35, rgb(c, a * 0.42));
  q.addColorStop(1, rgb(c, 0));
  g.fillStyle = q;
  g.fillRect(-r, -r, r * 2, r * 2);
  g.restore();
}
const flick = (t, i = 0) =>
  0.86 + 0.09 * Math.sin(t * 7.1 + i) + 0.05 * Math.sin(t * 12.7 + i * 2);

// 夜空（星は足し算で重ねる）
function yozora(g, hy, t, { top, low, star }) {
  const q = g.createLinearGradient(0, 0, 0, hy);
  q.addColorStop(0, rgb(top));
  q.addColorStop(1, rgb(low));
  g.fillStyle = q;
  g.fillRect(0, 0, W, hy);
  if (star > 0) {
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = star;
    put(g, "gt_hoshi", 0, hy - 356);
    g.globalAlpha = 1;
    for (let i = 0; i < 26; i++) {
      const a =
        star * Math.max(0, Math.sin(t * (0.7 + rnd(i) * 1.3) + i * 2.1));
      g.fillStyle = `rgba(210,226,255,${0.7 * a})`;
      g.fillRect(two(rnd(i + 40) * W), two(20 + rnd(i + 80) * (hy - 90)), 2, 2);
    }
    g.globalCompositeOperation = "source-over";
  }
}
// 水面：水平線から上の絵（src）を、行ごとにずらして写す
function mizu(ctx, src, hy, bottom, t, { amp = 1, over = null } = {}) {
  const n = 4;
  const at = sen(ctx);
  for (let y = 0; y < bottom - hy; y += n) {
    const u = y / (bottom - hy);
    const a = (2 + 13 * u) * amp;
    const dx = two(
      Math.sin(y * 0.33 - t * (1.4 + u)) * a +
        Math.sin(y * 0.11 + t * 0.9) * a * 0.7,
    );
    const sy = Math.max(
      0,
      hy - n - two(y * (1 + 0.05 * Math.sin(y * 0.8 + t * 1.7))),
    );
    const y0 = at(hy + y);
    ctx.drawImage(src, 0, sy, W, n, dx - 24, y0, W + 48, at(hy + y + n) - y0);
  }
  if (over) {
    const q = ctx.createLinearGradient(0, hy, 0, bottom);
    q.addColorStop(0, over[0]);
    q.addColorStop(1, over[1]);
    ctx.fillStyle = q;
    ctx.fillRect(0, hy, W, bottom - hy);
  }
}
// 水の上の、横に長いきらめき。cx を渡すと、その真下に集まる
function kira(
  ctx,
  t,
  y0,
  y1,
  n,
  c,
  { cx = null, wide = 120, a = 0.5, seed = 0, run = 0 } = {},
) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < n; i++) {
    const k = i + seed * 100;
    const u = Math.pow(rnd(k), 1.4);
    const w = two(6 + rnd(k + 7) * (10 + 46 * u));
    let x =
      cx === null
        ? rnd(k + 3) * (W + 120) - 60
        : cx + (rnd(k + 3) - 0.5) * 2 * wide * (0.18 + u);
    if (run)
      x =
        ((((x - t * run * (0.4 + u)) % (W + 120)) + W + 120) % (W + 120)) - 60;
    const v = Math.max(0, Math.sin(t * (0.9 + rnd(k + 5) * 1.6) + k * 2.4));
    ctx.fillStyle = rgb(c, a * v * (1 - 0.45 * u));
    ctx.fillRect(two(x - w / 2), two(y0 + 2 + u * (y1 - y0 - 4)), w, 2);
  }
  ctx.restore();
}
function line(ctx, path, k, col = [170, 215, 255]) {
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [w, a, c] of [
    [16, 0.1, col],
    [7, 0.24, col],
    [2.4, 0.95, [255, 255, 255]],
  ]) {
    ctx.strokeStyle = rgb(c, a * k);
    ctx.lineWidth = w;
    ctx.beginPath();
    path();
    ctx.stroke();
  }
}

// ---- 暗い波（前の晩、寝る時） ----
function nami(ctx, name, local, t) {
  ctx.fillStyle = "#04060f";
  ctx.fillRect(0, 0, W, H);
  const off = after(name, "分からなくなった", t, 3.2, 0.6);
  for (let i = 0; i < 6; i++) {
    const on =
      ease((local - 0.3 - i * 0.45) / 1.6) *
      (1 - ease(off * 1.7 - (5 - i) * 0.14));
    if (on <= 0) continue;
    const base = 112 + i * 64 + Math.sin(t * 0.75 - i * 0.55) * 15;
    for (let x = -10; x < W; x += 14) {
      const y =
        base +
        Math.sin(x * 0.0085 + t * 0.55 + i * 1.3) * 11 +
        Math.sin(x * 0.031 - t * 0.8 + i) * 4;
      const v = 0.5 + 0.5 * Math.sin(x * 0.021 + i * 2.1 + t * 0.5);
      ctx.fillStyle = `rgba(168,200,248,${on * (0.16 + 0.66 * v) * (1 - i * 0.09)})`;
      ctx.fillRect(two(x), two(y), two(5 + 10 * v), 2);
      ctx.fillStyle = `rgba(90,130,210,${on * 0.2 * v * (1 - i * 0.09)})`;
      ctx.fillRect(two(x) - 4, two(y) + 2, two(10 + 14 * v), 6);
    }
  }
}

// ---- 火の中に見える日々 ----
const EM = [255, 150, 70];
// [絵, 上へずらす量, 倍率]
const MI = {
  x_mi1: ["gt_mi1", 66, 1.0],
  x_mi2: ["gt_mi2", 44, 1.0],
  x_mi3: ["gt_mi3", 218, 1.0],
  x_mi4: ["gt_mi4", 168, 1.0],
  x_mi5: ["gt_mi5a", 96, 1.1],
};
const FY = 276; // 火の窓のまんなか
function flameMask() {
  if (CV.mask) return CV.mask.el;
  const m = sheet("mask");
  const g = m.g;
  g.save();
  g.translate(W / 2, FY);
  g.scale(1, 0.375);
  const q = g.createRadialGradient(0, 0, 0, 0, 0, 640);
  q.addColorStop(0, "#fff");
  q.addColorStop(0.66, "#fff");
  q.addColorStop(0.84, "rgba(255,255,255,0.55)");
  q.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = q;
  g.fillRect(-W, -W, W * 2, W * 2);
  g.restore();
  return m.el;
}
function inFire(ctx, name, local, t) {
  const [art, up, z0] = MI[name];
  const lay = sheet("lay");
  const g = lay.g;
  const z = z0 * (1 + 0.012 * local);
  const box = (n) =>
    put(g, n, W / 2 - (W * z) / 2, -up - (H * (z - z0)) / 2, W * z, H * z);
  g.clearRect(0, 0, W, H);
  box(art);
  const sx = (x) => W / 2 + (x - W / 2) * z;
  const sy = (y) => -up - (H * (z - z0)) / 2 + y * z;
  if (name === "x_mi2") {
    // 手を振る。2つの日が、かわるがわる明るむ
    const f = Math.sin(t * 4.2) > 0 ? 0 : 1;
    put(g, "gt_te" + f, sx(538), sy(214), 210 * z, 300 * z);
    glow(
      g,
      sx(470),
      sy(236),
      210 * z,
      [255, 226, 150],
      0.3 + 0.08 * Math.sin(t * 1.3),
    );
    glow(
      g,
      sx(930),
      sy(262),
      190 * z,
      [255, 214, 140],
      0.3 + 0.08 * Math.sin(t * 1.3 + 2),
    );
    kira(g, t, sy(334), sy(560), 40, [255, 236, 180], {
      cx: sx(470),
      wide: 120,
      a: 0.7,
    });
    kira(g, t, sy(334), sy(560), 40, [255, 230, 170], {
      cx: sx(930),
      wide: 120,
      a: 0.7,
      seed: 3,
    });
  } else if (name === "x_mi4") {
    // 首をかしげて、綱を離し、帰っていく
    const go = Math.max(0, since(name, "綱を離して", t) - 0.7);
    const im = ART.gt_onna;
    const free = ease(go / 0.5);
    const sway = go > 0 ? Math.sin(go * 3.4) * 34 * Math.exp(-go * 0.8) : 0;
    const top = [sx(697), sy(534)];
    const hand = [sx(717 + 3 * Math.sin(t * 0.9)), sy(436)];
    const end = mix(hand, [sx(697 + sway), sy(626)], free);
    const dip = mix([sx(704), sy(640)], [sx(697 + sway * 0.4), sy(590)], free);
    const tsuna = () => {
      for (const [w, c] of [
        [11, "#3c281c"],
        [7, "#a8834f"],
        [3, "#e0bc88"],
      ]) {
        g.lineCap = "round";
        g.strokeStyle = c;
        g.lineWidth = w * z;
        g.beginPath();
        g.moveTo(...top);
        g.quadraticCurveTo(dip[0], dip[1], end[0], end[1]);
        g.stroke();
      }
    };
    tsuna();
    if (im) {
      const x = 700 + go * 86;
      const bob = go > 0 ? Math.abs(Math.sin(go * 5.2)) * 5 : 0;
      g.save();
      g.globalAlpha = 1 - ease((go - 2.4) / 2.6);
      g.translate(sx(x + 75), sy(640));
      if (go > 0) g.scale(-1, 1);
      else g.rotate(0.045 * Math.sin(t * 0.9));
      g.drawImage(im, -75 * z, (-330 - bob) * z, im.width * z, 330 * z);
      g.restore();
    } else want("gt_onna");
    const dark = ease((go - 1.5) / 4);
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = `rgba(30,14,34,${0.5 * dark})`;
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = "source-over";
  } else if (name === "x_mi5") {
    want("gt_mi5b");
    const k = after(name, "1枚", t, 1.4, 0.5);
    if (k > 0) {
      g.globalAlpha = k;
      box("gt_mi5b");
      g.globalAlpha = 1;
    }
  }
  g.globalCompositeOperation = "destination-in";
  const s = 1 + 0.012 * Math.sin(t * 5.3) + 0.008 * Math.sin(t * 9.1);
  g.drawImage(flameMask(), W / 2 - (W * s) / 2, FY - FY * s, W * s, H * s);
  // 火の色の輪と、ゆらぎ
  ctx.fillStyle = "#0a0305";
  ctx.fillRect(0, 0, W, H);
  const f = flick(t);
  ctx.save();
  ctx.translate(W / 2, FY);
  ctx.scale(1, 0.44);
  const q = ctx.createRadialGradient(0, 0, 380, 0, 0, 760);
  q.addColorStop(0, `rgba(255,150,60,${0.8 * f})`);
  q.addColorStop(0.42, `rgba(214,62,26,${0.44 * f})`);
  q.addColorStop(1, "rgba(120,12,10,0)");
  ctx.fillStyle = q;
  ctx.fillRect(-W, -W, W * 2, W * 2);
  ctx.restore();
  const at = sen(ctx);
  for (let y = 0; y < 560; y += 4) {
    const e = Math.pow(Math.abs(y - FY) / FY, 2);
    const dx =
      (Math.sin(y * 0.026 - t * 3.1) * 2.2 +
        Math.sin(y * 0.061 - t * 5.3) * 1.2) *
      (0.6 + 2.4 * e);
    ctx.drawImage(lay.el, 0, y, W, 4, dx, at(y), W, at(y + 4) - at(y));
  }
  glow(ctx, W / 2, 400, 700, EM, 0.12 * f, 260);
  embers(ctx, t, 30, 1);
}
function embers(ctx, t, n, k) {
  for (let i = 0; i < n; i++) {
    const life = 2.6 + rnd(i) * 2.6;
    const v = (t / life + rnd(i + 9)) % 1;
    const x =
      rnd(i + 20 + Math.floor(t / life + rnd(i + 9)) * 3) * W +
      Math.sin(t * 2 + i) * 12;
    ctx.fillStyle = rgb(
      [255, 190 - 90 * v, 90 - 60 * v],
      k * 0.85 * Math.sin(v * Math.PI),
    );
    ctx.fillRect(two(x), two(500 - v * 470), i % 3 ? 2 : 4, i % 3 ? 2 : 4);
  }
}

// ---- 航海。ぜんぶの時が、となりにある海 ----
const HY = 338; // 水平線
const SEA_B = H;
const ERA_PIC = {
  x_umi_oya: {
    art: "gt_oya",
    x: 486,
    y: -46,
    lamp: [896, 300, 150, [255, 90, 50], 0.34],
  },
  x_umi_sail: {
    art: "gt_sail",
    x: 478,
    y: -14,
    lamp: [720, 320, 120, [255, 178, 96], 0.4],
  },
  x_umi_past: { art: "gt_past", x: 480, y: 0, yuge: [1040, 190] },
  x_umi_kodai: {
    art: "gt_kodai",
    x: 520,
    y: -62,
    lamp: [1046, 24, 130, [255, 178, 96], 0.26],
  },
  x_umi_taiko: {
    art: "gt_taiko",
    x: 454,
    y: 10,
    lamp: [834, 296, 250, [255, 140, 60], 0.42],
    fire: [834, 316],
  },
};
// 昔の時代：行ごとに、かげろうのようにゆれる
function maboroshi(g, p, dx, t, k, y0, y1) {
  const im = ART[p.art];
  if (!im) {
    want(p.art);
    return;
  }
  const n = 4;
  const a = 1.3 + 22 * (1 - k) * (1 - k);
  g.globalAlpha = k;
  const at = sen(g);
  for (let y = 0; y < im.height; y += n) {
    const Y = p.y + y;
    if (Y + n <= y0 || Y >= y1) continue;
    const h = Math.min(n, im.height - y);
    g.drawImage(
      im,
      0,
      y,
      im.width,
      h,
      p.x + dx + two(Math.sin(y * 0.047 + t * 1.5) * a),
      at(Y),
      im.width,
      at(Y + h) - at(Y),
    );
  }
  g.globalAlpha = 1;
}
function lights(g, p, dx, t, k) {
  if (p.lamp) {
    const [x, y, r, c, a] = p.lamp;
    glow(g, x + dx, y, r * flick(t, r), c, a * k);
  }
  if (p.yuge) yuge(g, p.yuge[0] + dx, p.yuge[1], t, 0.5 * k, 1.1);
  if (p.fire) hinoko(g, p.fire[0] + dx, p.fire[1], t, k);
}
function yuge(g, x, y, t, k, s = 1, loop = 0) {
  // 湯気。loop を渡すと、その秒数ごとに、まったく同じ動きをくり返す
  const T = loop ? t % loop : t;
  for (let i = 0; i < 9; i++) {
    const v = loop ? (T / loop + i / 9) % 1 : (t * 0.22 + i / 9) % 1;
    const w = (10 + 34 * v) * s;
    const px = x + Math.sin(v * 5 + i * 1.7) * 16 * v * s;
    const q = g.createRadialGradient(
      px,
      y - v * 92 * s,
      0,
      px,
      y - v * 92 * s,
      w,
    );
    const a = 0.34 * k * Math.sin(Math.PI * Math.min(1, v * 1.05));
    q.addColorStop(0, `rgba(255,250,240,${Math.max(0, a)})`);
    q.addColorStop(1, "rgba(255,250,240,0)");
    g.fillStyle = q;
    g.fillRect(px - w, y - v * 92 * s - w, w * 2, w * 2);
  }
}
function hinoko(g, x, y, t, k) {
  for (let i = 0; i < 12; i++) {
    const v = (t * (0.35 + rnd(i) * 0.3) + rnd(i + 5)) % 1;
    g.fillStyle = rgb([255, 200 - 100 * v, 90], k * Math.sin(v * Math.PI));
    g.fillRect(
      two(x + (rnd(i + 8) - 0.5) * 40 + Math.sin(t * 3 + i) * 10 * v),
      two(y - 20 - v * 130),
      2,
      2,
    );
  }
}
let eraNow = null; // いま浮かんでいる時代
let eraOld = null; // 消えていく時代
function umi(ctx, name, local, t, since0) {
  const p = ERA_PIC[name] || null;
  if ((eraNow && eraNow.name) !== name) {
    eraOld = eraNow && eraNow.p ? { ...eraNow, end: t } : null;
    eraNow = { name, p, t0: t };
  }
  const yami = name === "x_umi_yami" ? ease(local / 2.6) : 0;
  const up = sheet("up", W, HY);
  const top = mix([6, 9, 26], [2, 2, 7], yami);
  const low = mix([26, 40, 82], [5, 6, 14], yami);
  yozora(up.g, HY, t, { top, low, star: 1 - yami });
  const list = [];
  if (eraOld) {
    const k = 1 - (t - eraOld.end) / 1.6;
    if (k > 0)
      list.push([eraOld.p, k, 26 - (t - eraOld.t0) * 5 - (1 - k) * 60]);
    else eraOld = null;
  }
  if (p) list.push([p, ease((local - 0.35) / 2.1), 26 - local * 5]);
  for (const [q, k, dx] of list) maboroshi(up.g, q, dx, t, k, 0, HY);
  ctx.drawImage(up.el, 0, 0);
  mizu(ctx, up.el, HY, SEA_B, t, {
    over: ["rgba(6,10,30,0.18)", "rgba(4,6,18,0.62)"],
  });
  for (const [q, k, dx] of list) {
    maboroshi(ctx, q, dx, t, k, HY, HY + 60);
    lights(ctx, q, dx, t, k);
  }
  // 1万年前の火のそばで、ひとりだけ立っている
  if (name === "x_umi_taiko" && !FL.tie_misago) {
    const k = after(name, "ひとりだけ", t, 1.4);
    const im = ART.gt_misago;
    if (!im) want("gt_misago");
    else if (k > 0) {
      ctx.globalAlpha = k;
      ctx.drawImage(im, two(930 + 26 - local * 5), 204, 60, 126);
      ctx.globalAlpha = 1;
    }
  }
  kira(ctx, t, HY, SEA_B, 60, [120, 156, 220], {
    a: 0.34 * (1 - 0.8 * yami),
    run: 34,
  });
  ito(ctx, name, t, since0, yami);
  ship(ctx, t, yami);
}
// 沖へのびる白い糸
function ito(ctx, name, t, run, yami) {
  const buzz = yami ? after(name, "ゆれてる", t, 0.6) : 0;
  const climb = yami ? cl((since(name, "ゆれてる", t) - 0.5) / 5) : 0;
  const pt = (s) => {
    const x = 424 + (W + 30 - 424) * s;
    const q = 1 - s;
    return [
      x,
      HY +
        3 +
        92 * q * q +
        (Math.sin(s * 24 + t * 1.2) * 1.4 +
          buzz * Math.sin(s * 40 + t * 21) * 7 * (1 - s)) *
          (1 - s * 0.6),
    ];
  };
  line(
    ctx,
    () => {
      for (let i = 0; i <= 60; i++) {
        const [x, y] = pt(i / 60);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
    },
    0.85 + 0.12 * Math.sin(t * 2.1),
  );
  // 糸をすべっていく、光の粒
  for (let i = 0; i < 4; i++) {
    const s = (run * 0.16 + i / 4) % 1;
    const [x, y] = pt(s);
    glow(
      ctx,
      x,
      y,
      14,
      [200, 226, 255],
      0.5 * Math.sin(s * Math.PI) * (1 - buzz),
    );
  }
  if (climb > 0) {
    const [x, y] = pt(1 - 0.86 * climb);
    glow(
      ctx,
      x,
      y - 6,
      40 + 130 * climb,
      [120, 180, 255],
      0.3 + 0.4 * climb,
      24 + 70 * climb,
    );
    glow(ctx, x, y - 6, 16 + 26 * climb, [230, 244, 255], 0.9, 8 + 14 * climb);
  }
}
const WL = 312; // 船の絵の中の、水ぎわの行
function ship(ctx, t, yami) {
  const im = ART.gt_fune;
  if (!im) {
    want("gt_fune");
    return;
  }
  const x = 48 + two(Math.sin(t * 0.5) * 3);
  const y = 424 - WL + two(Math.sin(t * 1.15) * 3);
  // 映り
  const at = sen(ctx);
  for (let r = 0; r < 76; r += 4) {
    ctx.globalAlpha = 0.34 * (1 - r / 76);
    ctx.drawImage(
      im,
      0,
      WL - 4 - r,
      im.width,
      4,
      x + two(Math.sin(r * 0.4 - t * 2) * (2 + r * 0.09)),
      at(y + WL + r),
      im.width,
      at(y + WL + r + 4) - at(y + WL + r),
    );
  }
  ctx.globalAlpha = 1;
  if (FL.tie_misago) {
    // 艫で、サヨの後ろに立って見ている
    const m = ART.gt_misago;
    if (!m) want("gt_misago");
    else ctx.drawImage(m, x + 34, y + 122, 29, 60);
  }
  rows(ctx, "gt_fune", x, y, 0, WL);
  glow(ctx, x + 13, y + 210, 96 * flick(t), [255, 176, 92], 0.5);
  kira(ctx, t, 430, 520, 26, [255, 190, 110], {
    cx: x + 16,
    wide: 40,
    a: 0.6,
    seed: 5,
  });
  // 舳先の明かりと、水ぎわの泡
  glow(ctx, x + 416, y + 190, 110, [150, 196, 255], 0.2 + 0.1 * yami);
  for (let i = 0; i < 34; i++) {
    const s = (rnd(i) - t * (0.05 + 0.05 * rnd(i + 4))) % 1;
    const u = s < 0 ? s + 1 : s;
    const v = Math.sin(u * Math.PI);
    ctx.fillStyle = `rgba(206,222,250,${0.55 * v * (0.4 + 0.6 * rnd(i + 9))})`;
    ctx.fillRect(
      two(x + 26 + u * 356),
      two(y + WL - 2 + rnd(i + 2) * 7),
      two(4 + rnd(i + 6) * 12),
      2,
    );
  }
}

// ---- 帰りの船 ----
function kaeri(ctx, name, local, t) {
  const k = after(name, "水平線", t, 5, 0.2);
  const up = sheet("up", W, HY);
  yozora(up.g, HY, t, {
    top: [6, 9, 26],
    low: mix([20, 32, 68], [38, 54, 98], k),
    star: 1 - 0.25 * k,
  });
  if (k > 0) {
    const q = up.g.createLinearGradient(0, HY - 74, 0, HY);
    q.addColorStop(0, "rgba(90,112,170,0)");
    q.addColorStop(1, `rgba(150,164,206,${0.62 * k})`);
    up.g.fillStyle = q;
    up.g.fillRect(0, HY - 74, W, 74);
    glow(up.g, 1130, HY, 420, [180, 176, 200], 0.34 * k, 90);
  }
  ctx.drawImage(up.el, 0, 0);
  mizu(ctx, up.el, HY, SEA_B, t, {
    amp: 1.5,
    over: ["rgba(8,14,38,0.14)", "rgba(4,6,18,0.6)"],
  });
  kira(ctx, t, HY, SEA_B, 90, mix([110, 146, 214], [190, 200, 232], k), {
    a: 0.5,
    run: 70,
  });
  const im = ART.gt_kaeri;
  if (!im) {
    want("gt_kaeri");
    return;
  }
  const x = 116 + two(Math.sin(t * 0.45) * 4);
  const y = -78 + two(Math.sin(t * 1.1) * 5);
  glow(ctx, x + 40, y + 452, 330 * flick(t), [255, 168, 84], 0.3);
  ctx.drawImage(im, x, y);
  glow(ctx, x + 40, y + 456, 150 * flick(t, 1), [255, 190, 110], 0.55);
}

// ---- 夜明け。9つの色 ----
export const SORA = [
  [6, 9, 26], // 夜
  [17, 38, 88], // こいあい
  [34, 78, 152], // るり
  [132, 146, 170], // ぎんねず
  [104, 190, 200], // あさぎ
  [240, 182, 194], // とき
  [242, 150, 120], // あけぼの
  [246, 146, 52], // だいだい
  [250, 204, 84], // こがね
  [255, 243, 200], // おはよういろ
];
const RISE = [0, 0.075, 0.15, 0.24, 0.34, 0.46, 0.6, 0.78, 1.0, 1.2];
export const HS = 354; // 浜の絵の水平線
// 名を呼ばれる順の、座っている場所（SUWARU の並びの番号）
const WHO = [0, 8, 5, 2, 3, 7, 4, 6, 1];
const SEAT_X = [74, 148, 224, 300, 374, 446, 516, 614, 676, 1150, 1216];
const CW = 124;
const CH = 96;
const SEAT_Y = 504;
// 高さ v（0＝水平線、1＝上のはし）の、n 段目の途中 k の色
function soraColor(v, n, k) {
  // stops：[高さ, 色]。下から順
  let below = mix(SORA[n - 1], SORA[n], k);
  let at = 0;
  for (let i = n - 1; i >= 1; i--) {
    const p = RISE[n - 1 - i] + (RISE[n - i] - RISE[n - 1 - i]) * k;
    if (v <= p) return mix(below, SORA[i], p > at ? (v - at) / (p - at) : 1);
    below = SORA[i];
    at = p;
  }
  return mix(below, SORA[0], cl((v - at) / (0.2 + 0.05 * n)));
}
const RIM = {};
function rimOf(col) {
  // 光の当たるふち（白い絵）を、その色に染めておく
  const im = ART.gt_suwaru;
  if (!im) return null;
  const c = sheet("rim", im.width, CH);
  const key = col.map((v) => v | 0).join();
  if (RIM.key !== key) {
    RIM.key = key;
    c.g.clearRect(0, 0, im.width, CH);
    c.g.drawImage(im, 0, CH, im.width, CH, 0, 0, im.width, CH);
    c.g.globalCompositeOperation = "source-in";
    c.g.fillStyle = rgb(col);
    c.g.fillRect(0, 0, im.width, CH);
  }
  return c.el;
}
const KAGE = {};
function kage(name, col) {
  // 立っている人の影
  const im = ART[name];
  if (!im) return null;
  if (!KAGE[name]) {
    const c = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext("2d");
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = rgb(col);
    g.fillRect(0, 0, c.width, c.height);
    KAGE[name] = c;
  }
  return KAGE[name];
}
// 空と海だけ。n＝何色め、k＝その色の出かた、rise＝日の出てからの秒（9色めだけ）。水平線の色を返す
export function akezora(ctx, n, k, t, rise = 0) {
  const s = n - 1 + k; // 0〜9
  const up = sheet("up2", W, HS);
  const g = up.g;
  for (let y = 0; y < HS; y += 2) {
    // 同じ色が帯に見えないよう、1行ごとにわずかにずらす
    const v = (HS - y + ((y >> 1) & 1 ? 2.2 : -2.2)) / HS;
    g.fillStyle = rgb(soraColor(cl(v), n, k));
    g.fillRect(0, y, W, 2);
  }
  const star = cl(1 - s / 4.4);
  if (star > 0) {
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = star;
    put(g, "gt_hoshi", 0, HS - 356);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }
  // 雲：すぐ下の色に照らされる
  if (ART.gt_kumo) {
    const c = sheet("kumo", W, 344);
    c.g.drawImage(ART.gt_kumo, 0, 0);
    c.g.globalCompositeOperation = "multiply";
    const q = c.g.createLinearGradient(0, 344, 0, 0);
    for (let i = 0; i <= 8; i++)
      q.addColorStop(
        i / 8,
        rgb(mix(soraColor(cl(i / 8 - 0.16), n, k), [255, 255, 255], 0.18)),
      );
    c.g.fillStyle = q;
    c.g.fillRect(0, 0, W, 344);
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = 0.16 + 0.06 * s;
    // ゆっくり行き来させる。はしに雲の切れ目が出ないよう、画面より少し広く描く
    g.drawImage(c.el, -20 + 18 * Math.sin(t * 0.09), HS - 350, W + 40, 344);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  } else want("gt_kumo");
  const hz = soraColor(0, n, k);
  glow(g, 736, HS, 620, hz, 0.12 + 0.03 * s, 120);
  // 日
  const sun = n === 9 ? ease((rise - 0.6) / 6) : 0;
  const sunY = HS + 34 - 66 * sun;
  if (n === 9) {
    glow(g, 736, sunY, 520, [255, 226, 150], 0.62 * ease(rise / 3), 330);
    g.fillStyle = "#fffbe6";
    for (let y = -30; y < 30; y += 2) {
      const w = two(Math.sqrt(900 - y * y));
      if (sunY + y < HS) g.fillRect(736 - w, two(sunY + y), w * 2, 2);
    }
  }
  ctx.drawImage(up.el, 0, 0);
  mizu(ctx, up.el, HS, 500, t, {
    over: [
      `rgba(8,16,44,${0.3 - 0.024 * s})`,
      `rgba(8,20,48,${0.52 - 0.034 * s})`,
    ],
  });
  kira(ctx, t, HS, 480, 70, mix(hz, [255, 255, 255], 0.35), {
    a: 0.18 + 0.05 * s,
  });
  if (sun > 0)
    kira(ctx, t, HS, 480, 90, [255, 246, 206], {
      cx: 736,
      wide: 110,
      a: 0.95 * sun,
      seed: 4,
    });
  return { hz, sun, sunY };
}
function sora(ctx, name, local, t) {
  const n = Number(name.slice(6));
  const k = ease(local / (n === 9 ? 5 : 3.4));
  const s = n - 1 + k; // 0〜9
  const { hz, sun, sunY } = akezora(ctx, n, k, t, local);
  // 手前の浜（夜の絵から、朝の絵へ）
  const lay = sheet("hama");
  lay.g.clearRect(0, 0, W, H);
  if (put(lay.g, "gt_hama_y", 0, 0)) {
    const a = [0, 0, 0.02, 0.05, 0.1, 0.17, 0.27, 0.4, 0.56, 1];
    lay.g.globalAlpha = a[n - 1] + (a[n] - a[n - 1]) * k;
    put(lay.g, "gt_hama_a", 0, 0);
    lay.g.globalAlpha = 1;
    lay.g.globalCompositeOperation = "source-atop";
    lay.g.fillStyle = rgb(hz, n === 9 ? 0.16 - 0.1 * k : 0.05 + 0.014 * s);
    lay.g.fillRect(0, 0, W, H);
  }
  ctx.drawImage(lay.el, 0, 0);
  // 並んで見ている人たち
  const im = ART.gt_suwaru;
  if (!im) want("gt_suwaru");
  else {
    const stand = n === 9 ? since(name, "立ち上がって", t) : -1;
    const lift = mix([12, 13, 26], [58, 40, 44], cl((s - 6) / 3));
    const rim = rimOf(mix(hz, [255, 255, 255], 0.12));
    const all = im.width / CW;
    for (let i = 0; i < all; i++) {
      const x = SEAT_X[i] - CW / 2;
      const y = SEAT_Y - CH + (i % 2) * 4;
      const mine =
        n < 9 && WHO[n] === i ? Math.sin(cl(local / 1.4) * Math.PI * 0.5) : 0;
      if (mine > 0) glow(ctx, SEAT_X[i], y + 50, 92, SORA[n], 0.5 * mine);
      if (i === 8 && stand >= 0) {
        const b = kage("npc_hakari", lift);
        if (b) {
          const h = 74 + 44 * ease(stand / 0.7);
          const w = (118 * b.width) / b.height;
          ctx.drawImage(b, SEAT_X[i] - w / 2, SEAT_Y + 2 - h, w, 118);
        }
        continue;
      }
      ctx.drawImage(im, i * CW, 0, CW, CH, x, y, CW, CH);
      if (s > 6) {
        ctx.save();
        ctx.globalAlpha = 0.5 * cl((s - 6) / 3);
        const c = seatWarm(lift);
        if (c) ctx.drawImage(c, i * CW, 0, CW, CH, x, y, CW, CH);
        ctx.restore();
      }
      if (rim) {
        ctx.globalAlpha = cl(0.1 + 0.085 * s + 0.6 * mine);
        ctx.drawImage(rim, i * CW, 0, CW, CH, x, y, CW, CH);
        ctx.globalAlpha = 1;
      }
    }
  }
  if (n === 9) {
    // 光が、浜のこちらまでとどく
    glow(ctx, 736, sunY, 900, [255, 224, 150], 0.3 * sun, 520);
    ctx.fillStyle = `rgba(255,248,224,${0.28 * Math.sin(cl(local / 4) * Math.PI)})`;
    ctx.fillRect(0, 0, W, H);
  }
}
function seatWarm(col) {
  const im = ART.gt_suwaru;
  const c = sheet("warm", im.width, CH);
  if (!CV.warm.on) {
    CV.warm.on = true;
    c.g.drawImage(im, 0, 0, im.width, CH, 0, 0, im.width, CH);
    c.g.globalCompositeOperation = "source-in";
    c.g.fillStyle = rgb([70, 48, 50]);
    c.g.fillRect(0, 0, im.width, CH);
  }
  return c.el;
}

// ---- 終わらない朝 ----
function owaranai(ctx, name, local, t) {
  const up = 62;
  const gone = after(name, "どこからも", t, 3.4, 0.4); // だれも帰ってこない
  const pulls = (LOG.get(name) || []).filter((l) =>
    /引かれた|もう一度/.test(l[0]),
  );
  put(ctx, "gt_owa", 0, -up);
  if (gone < 1) {
    ctx.globalAlpha = 1 - 0.86 * gone;
    put(ctx, "gt_mi1", 0, -up);
    ctx.globalAlpha = 1;
  }
  const last = pulls.length ? t - pulls[pulls.length - 1][1] : 99;
  const pull = pulls.length ? Math.exp(-last * 1.7) : 0;
  const cold = cl(
    pulls.length / 3 - (pulls.length ? 0.2 * Math.exp(-last * 2) : 0),
  );
  // 湯気は、2秒ごとに、まったく同じ動きをくり返す
  for (const x of [262, 372, 480])
    yuge(
      ctx,
      x,
      372 + (x === 372 ? -18 : 0),
      t,
      0.8 * (1 - 0.5 * cold),
      0.7,
      2,
    );
  glow(ctx, 1190, 150, 760, [255, 214, 130], 0.34 * (1 - 0.7 * cold), 520);
  // 光の粒は、止まったまま
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = `rgba(255,240,196,${0.6 * (0.3 + 0.7 * rnd(i + 3)) * (1 - 0.4 * cold)})`;
    ctx.fillRect(
      two(rnd(i) * W),
      two(54 + rnd(i + 60) * 420),
      i % 4 ? 2 : 4,
      i % 4 ? 2 : 4,
    );
  }
  if (cold > 0) {
    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.fillStyle = rgb(mix([255, 255, 255], [96, 104, 142], cold));
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  // 帯の赤い綱
  if (pulls.length) {
    const hum = pull * Math.sin(t * 80) * 5;
    ctx.lineCap = "round";
    for (const [w, c] of [
      [17, "#3b070a"],
      [12, "#b3202a"],
      [4, "rgba(255,170,150,0.75)"],
    ]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(560, 760);
      ctx.bezierCurveTo(
        700,
        520 - 60 * pull + hum,
        900,
        470 - 30 * pull - hum,
        1300,
        330 - 20 * pull,
      );
      ctx.stroke();
    }
  }
}

// ---- 絵本の最後の頁。浜の子が、描いていく ----
const KANA = {
  つ: [[8, 36, 50, 20, 86, 34, 84, 62, 50, 82]],
  ぎ: [
    [14, 26, 78, 18],
    [12, 46, 82, 38],
    [38, 4, 52, 36, 70, 62],
    [26, 66, 24, 84, 44, 94, 70, 90],
    [84, 0, 90, 12],
    [97, -3, 103, 9],
  ],
  の: [
    [54, 20, 46, 58, 28, 82, 12, 66, 22, 34, 54, 18, 86, 36, 86, 66, 62, 90],
  ],
  日: [
    [22, 8, 22, 94],
    [22, 10, 78, 8, 78, 94],
    [24, 50, 76, 48],
    [24, 90, 76, 88],
  ],
  お: [
    [10, 32, 58, 26],
    [34, 6, 34, 84, 18, 88, 10, 74, 30, 58, 64, 50, 84, 66, 76, 88, 56, 92],
    [70, 16, 88, 32],
  ],
  し: [[32, 6, 30, 60, 42, 88, 64, 88, 82, 66]],
  ま: [
    [16, 24, 82, 20],
    [20, 46, 78, 42],
    [50, 4, 50, 76, 34, 90, 18, 80, 30, 68, 56, 74, 84, 92],
  ],
  い: [
    [18, 20, 18, 60, 30, 82, 40, 68],
    [72, 22, 84, 46, 86, 64],
  ],
};
const EH = [];
{
  const INK = {
    r: [214, 58, 44],
    b: [44, 98, 190],
    y: [246, 190, 36],
    g: [66, 150, 78],
    k: [62, 54, 66],
    o: [240, 132, 40],
    p: [236, 130, 160],
    n: [142, 92, 54],
    c: [70, 176, 196],
  };
  const st = (c, w, ...p) => ({ c: INK[c] || c, w, p });
  const rings = (c, w, x, y, r, turn = 1.06) => {
    const p = [];
    for (let i = 0; i <= 18; i++) {
      const a = -1.2 + (i / 18) * PI2 * turn;
      p.push(
        x + Math.cos(a) * r * (1 + 0.05 * Math.sin(i * 2.1 + x)),
        y + Math.sin(a) * r * (1 + 0.05 * Math.cos(i * 1.7 + y)),
      );
    }
    return st(c, w, ...p);
  };
  const zig = (c, w, x0, x1, y, h, n) => {
    const p = [];
    for (let i = 0; i <= n; i++)
      p.push(
        x0 + ((x1 - x0) * i) / n,
        y + (i % 2 ? h : 0) + (rnd(i + y) - 0.5) * h * 0.3,
      );
    return st(c, w, ...p);
  };
  const word = (txt, c, x, y, z, gap) =>
    [...txt].flatMap((ch, i) =>
      (KANA[ch] || []).map((q) => {
        const up = (rnd(i + y) - 0.5) * z * 0.14;
        return st(
          c,
          8,
          ...q.map((v, j) =>
            j % 2 ? y + up + (v * z) / 100 : x + i * gap + (v * z) / 100,
          ),
        );
      }),
    );
  // 1. 題と、日と、海と、灯台
  const one = [...word("つぎの日", "b", 96, 74, 74, 84)];
  one.push(
    rings("o", 9, 1096, 146, 52),
    rings("y", 13, 1096, 146, 34),
    rings("y", 13, 1096, 146, 14),
  );
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * PI2 + 0.2;
    one.push(
      st(
        "o",
        7,
        1096 + Math.cos(a) * 70,
        146 + Math.sin(a) * 70,
        1096 + Math.cos(a) * 98,
        146 + Math.sin(a) * 98,
      ),
    );
  }
  one.push(
    zig("b", 7, 70, 900, 236, 12, 40),
    zig("c", 7, 90, 880, 258, 12, 36),
  );
  one.push(
    st("k", 6, 790, 226, 806, 112, 846, 112, 862, 226),
    st("r", 9, 800, 112, 826, 78, 852, 112),
    st("k", 6, 818, 150, 836, 150),
    st("k", 6, 814, 186, 838, 186),
  );
  EH.push({ word: "つぎの日", s: one });
  // 2. みんな（ひとりずつ、ちがう色）と、長い卓
  const two_ = [
    st("n", 11, 96, 414, 1170, 408),
    st("n", 11, 100, 426, 1166, 421),
  ];
  const cols = ["b", "k", "g", "o", "r", "p", "y", "c", "n", "b"];
  cols.forEach((c, i) => {
    const x = 146 + i * 108;
    const big = [0, 1, 2, 7, 8].includes(i) ? 1.12 : 0.92;
    const y = 342 - 14 * big;
    two_.push(rings("k", 5, x, y, 19 * big));
    two_.push(
      st("k", 5, x - 7, y - 3, x - 6, y),
      st("k", 5, x + 6, y - 3, x + 7, y),
      st("r", 5, x - 7, y + 7, x, y + 12, x + 8, y + 6),
    );
    two_.push(zig(c, 8, x - 15 * big, x + 15 * big, y + 26 * big, 26, 9));
    if (i % 3 === 0)
      two_.push(
        st(
          "k",
          6,
          x - 18 * big,
          y - 8,
          x - 6,
          y - 22 * big,
          x + 8,
          y - 21 * big,
          x + 19 * big,
          y - 7,
        ),
      );
    // 握り飯
    const q = x + 40;
    two_.push(st("k", 5, q - 15, 404, q, 378, q + 16, 404, q - 15, 404));
  });
  EH.push({ word: "朝ごはん", s: two_ });
  // 3. かたい おにぎり
  const three = [];
  for (let i = 0; i < 10; i++) {
    const x = 186 + i * 108;
    three.push(
      st("r", 5, x - 20, 372, x - 28, 362),
      st("r", 5, x + 1, 368, x + 2, 356),
      st("r", 5, x + 20, 374, x + 29, 364),
    );
  }
  EH.push({ word: "かたい", s: three });
  EH.push({
    word: "おしまい",
    s: word("おしまい", "r", 850, 444, 40, 46).concat(
      rings("r", 5, 1042, 480, 5),
    ),
  });
}
// 点の並び（x,y,x,y,…）を、なめらかな線の点に
function smooth(p, step) {
  const q = [];
  for (let i = 0; i < p.length; i += 2) q.push([p[i], p[i + 1]]);
  if (q.length < 3) {
    const [a, b] = q;
    const n = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    return Array.from({ length: Math.ceil(n) + 1 }, (_, i) =>
      mix(a, b, Math.min(1, i / n)),
    );
  }
  const out = [];
  for (let i = 0; i < q.length - 1; i++) {
    const [a, b, c, d] = [
      q[Math.max(0, i - 1)],
      q[i],
      q[i + 1],
      q[Math.min(q.length - 1, i + 2)],
    ];
    const n = Math.max(
      1,
      Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / step),
    );
    for (let j = 0; j < n; j++) {
      const u = j / n;
      out.push(
        [0, 1].map(
          (m) =>
            0.5 *
            (2 * b[m] +
              (c[m] - a[m]) * u +
              (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u * u +
              (3 * b[m] - a[m] - 3 * c[m] + d[m]) * u * u * u),
        ),
      );
    }
  }
  return out;
}
let pen = null;
function ehon(ctx, name, local, t) {
  const c = sheet("ehon");
  if (!pen || local < pen.local) {
    // 新しい頁
    c.g.fillStyle = "#f7f0dd";
    c.g.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      c.g.fillStyle = `rgba(150,120,80,${0.03 + 0.05 * rnd(i)})`;
      c.g.fillRect(
        two(rnd(i + 1000) * W),
        two(rnd(i + 2000) * H),
        2 + ((rnd(i + 3000) * 8) | 0),
        2,
      );
    }
    const q = c.g.createLinearGradient(0, 0, 150, 0);
    q.addColorStop(0, "rgba(110,80,50,0.42)");
    q.addColorStop(1, "rgba(110,80,50,0)");
    c.g.fillStyle = q;
    c.g.fillRect(0, 0, 150, H);
    pen = {
      at: EH.map(() => ({ i: 0, j: 0, len: 0, pts: null })),
      seed: 1,
      local: 0,
    };
  }
  pen.local = local;
  EH.forEach((e, n) => {
    const s = since(name, e.word, t);
    if (s < 0) return;
    const q = pen.at[n];
    // 急いで送っても、描きかけのまま終わらない：次の文が出たら、残りを一気に描く
    const past = EH[n + 1] ? since(name, EH[n + 1].word, t) : -1;
    const goal =
      Math.max(0, s - (n ? 0.2 : 0.9)) * (n === 1 ? 1500 : n === 3 ? 2400 : 1050) +
      Math.max(0, past) * 14000;
    while (q.i < e.s.length && q.len < goal) {
      const o = e.s[q.i];
      if (!q.pts) q.pts = smooth(o.p, 3);
      const [x, y] = q.pts[q.j];
      // 蝋の線：小さな粒を、少しずつ欠けさせて並べる
      for (let m = 0; m < o.w * 1.5; m++) {
        const r1 = rnd(pen.seed++);
        const r2 = rnd(pen.seed++);
        if (r1 * r2 > 0.8) continue;
        const a = r1 * PI2;
        const r = Math.sqrt(r2) * o.w * 0.56;
        c.g.fillStyle = rgb(o.c, 0.5 + 0.4 * rnd(pen.seed));
        c.g.fillRect(two(x + Math.cos(a) * r), two(y + Math.sin(a) * r), 2, 2);
      }
      q.len += 3;
      if (++q.j >= q.pts.length) {
        q.j = 0;
        q.i++;
        q.pts = null;
        q.len += 26; // 描き始めるまでの、ひと呼吸
      }
    }
  });
  ctx.drawImage(c.el, 0, 0);
}

// ---- ひと月。昼と夜が、いくつも過ぎる ----
function hitotsuki(ctx, name, local, t) {
  const u = cl(local / 7.5);
  const ph = (1 - Math.pow(1 - u, 2)) * 6; // 6日ぶん回って、昼で止まる
  const night = Math.pow(0.5 - 0.5 * Math.cos(ph * PI2), 1.3);
  put(ctx, "gt_hiru", 0, 0);
  // 沖を行き来する、小さな帆
  for (let i = 0; i < 6; i++) {
    const y = 336 + i * 11;
    const s = 0.7 + i * 0.13;
    const v = (i % 2 ? 1 : -1) * (5 + i * 1.5) * (1 + 14 * (1 - u));
    const x = ((((rnd(i + 3) * 760 + t * v) % 800) + 800) % 800) - 40;
    ho(ctx, x, y, s, v < 0);
  }
  if (night > 0.01) {
    ctx.globalAlpha = night;
    put(ctx, "gt_todai", 0, 0);
    ctx.globalAlpha = 1;
  }
  // 朝と夕の色
  const edge =
    Math.max(0, Math.sin(ph * PI2)) ** 2 +
    Math.max(0, -Math.sin(ph * PI2)) ** 2;
  const warm = u < 1 ? edge * 0.3 * (1 - Math.abs(night - 0.5)) : 0;
  if (warm > 0.01) {
    ctx.save();
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = `rgba(255,150,70,${warm})`;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
  const day = 1 - night;
  kira(ctx, t, 322, 430, 60, [255, 255, 255], { a: 0.6 * day });
  for (let i = 0; i < 4; i++)
    tori(
      ctx,
      ((t * (34 + i * 7) + i * 190) % 1500) - 100,
      118 + i * 34 + Math.sin(t * 0.8 + i) * 12,
      t * 7 + i * 2,
      day,
    );
}
function ho(ctx, x, y, s, flip) {
  // 沖の小舟（2点ひと組）
  const m = flip ? -1 : 1;
  ctx.fillStyle = "#3a2c30";
  ctx.fillRect(two(x - 10 * s), two(y), two(20 * s), 4);
  ctx.fillRect(two(x), two(y - 20 * s), 2, two(20 * s));
  ctx.fillStyle = "#f7f1e2";
  for (let i = 0; i < 9 * s; i++) {
    const w = two((i + 1) * 1.3);
    ctx.fillRect(two(x + (m > 0 ? 2 : -w)), two(y - 20 * s + i * 2), w, 2);
  }
}
function tori(ctx, x, y, p, a) {
  if (a <= 0.02) return;
  const w = Math.sin(p) * 5;
  ctx.strokeStyle = `rgba(250,252,255,${0.95 * a})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 13, y - w);
  ctx.quadraticCurveTo(x - 5, y - 3 - w * 0.2, x, y);
  ctx.quadraticCurveTo(x + 5, y - 3 - w * 0.2, x + 13, y - w);
  ctx.stroke();
}

// ---- 石に彫った字 ----
const JI_X = [214, 402, 580, 770];
const JI_Y = [78, 90, 74, 84];
function ji(ctx, name, local, t) {
  const z = 1 + 0.014 * Math.min(10, local);
  ctx.save();
  ctx.translate(W / 2, 250);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -250);
  put(ctx, "gt_ji", 0, 0);
  // 指でなぞった字が、順に明るむ
  const s = since(name, "なぞった", t);
  const im = ART.gt_ji_h;
  if (!im) want("gt_ji_h");
  else if (s >= 0) {
    const at = [1.6, 2.2, 2.8, 3.4];
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 4; i++) {
      const v = s - at[i];
      if (v < 0) continue;
      ctx.globalAlpha =
        (i === 3 ? 0.42 + 0.1 * Math.sin(t * 2) : 0.16) * ease(v / 0.4) +
        0.3 * Math.max(0, 1 - v / 0.7);
      ctx.drawImage(
        im,
        i * 200,
        0,
        200,
        190,
        JI_X[i] - 20,
        JI_Y[i] - 14,
        200,
        190,
      );
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.restore();
  // ぬれた石に、水の照り返しがゆれる
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = `rgba(206,232,240,${0.05 + 0.03 * Math.sin(t * 0.8 + i)})`;
    ctx.lineWidth = 7 + (i % 3) * 5;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 40) {
      const y =
        30 +
        i * 56 +
        Math.sin(x * 0.008 + t * 0.7 + i * 1.9) * 22 +
        Math.sin(x * 0.021 - t * 0.9 + i) * 9;
      x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
  // しずく
  for (let i = 0; i < 7; i++) {
    const v = (t * (0.16 + rnd(i) * 0.1) + rnd(i + 4)) % 1;
    ctx.fillStyle = `rgba(220,238,246,${0.55 * Math.sin(v * Math.PI)})`;
    ctx.fillRect(two(90 + rnd(i + 11) * 1100), two(60 + v * 430), 2, 8);
  }
}

// ---- 沖の岩に、貝がらで引っかいた字。読んだ行が、順に明るむ ----
function iwa(ctx, name, local, t) {
  const z = 1 + 0.012 * Math.min(12, local);
  ctx.save();
  ctx.translate(W / 2, 250);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -250);
  put(ctx, "gt_iwa", 0, 0);
  ctx.restore();
  // 読んでいる行に、日が当たる（まわりは、少し陰る）
  const lit = ["ふねは", "さかなが", "1かいしか"].map((w) =>
    after(name, w, t, 1.3),
  );
  const g = ctx.createLinearGradient(0, 40, 0, 500);
  for (let i = 0; i <= 23; i++) {
    const y = 40 + i * 20;
    let k = 0;
    lit.forEach((v, n) => {
      const d = (y - (122 + n * 126)) / 74;
      const old = lit[n + 1] || 0; // 次の行へ移ると、少し陰る
      k = Math.max(k, v * (1 - 0.5 * old) * Math.exp(-d * d));
    });
    g.addColorStop(i / 23, `rgba(16,28,54,${0.44 * (1 - k)})`);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // 水の照り返し
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 8; i++) {
    ctx.strokeStyle = `rgba(196,226,240,${0.045 + 0.03 * Math.sin(t * 0.7 + i)})`;
    ctx.lineWidth = 8 + (i % 3) * 6;
    ctx.beginPath();
    for (let x = -20; x <= W + 20; x += 40) {
      const y = 40 + i * 62 + Math.sin(x * 0.007 + t * 0.6 + i * 2.1) * 24 + Math.sin(x * 0.019 - t * 0.8 + i) * 8;
      x < 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

// ---- 夜の丘と灯台（最後の一枚。名前の流れでも使う） ----
export const LAMP = [973, 221];
const HT = 316; // 水平線
// 灯のすじ。a＝向き（0 右、π/2 沖、π 左、3π/2 手前）
export function beams(ctx, x, y, a, k, { hy = HT, far = 1180 } = {}) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const d of [a, a + Math.PI]) {
    const c = Math.cos(d);
    const s = Math.sin(d); // ＋＝沖、−＝手前
    const x1 = x + c * far;
    const y1 = y + (hy - 8 - y) * Math.max(0, s) * 0.9 - Math.max(0, -s) * 90;
    const w1 = 26 + 74 * (1 - Math.abs(s)) + 90 * Math.max(0, -s);
    const g = ctx.createLinearGradient(x, y, x1, y1);
    g.addColorStop(0, `rgba(255,240,196,${0.78 * k})`);
    g.addColorStop(0.2, `rgba(255,232,176,${0.4 * k})`);
    g.addColorStop(0.62, `rgba(255,228,166,${0.14 * k})`);
    g.addColorStop(1, "rgba(255,226,160,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x1, y1 - w1 / 2);
    ctx.lineTo(x1, y1 + w1 / 2);
    ctx.lineTo(x, y + 5);
    ctx.fill();
    // 沖の水が、灯のとどいた所だけ明るむ
    if (s > 0.05)
      glow(
        ctx,
        x + c * far * 0.86,
        hy + 8,
        230,
        [255, 228, 160],
        0.5 * k * s,
        26,
      );
    // 手前へ向いた時、レンズが光る
    if (s < 0)
      glow(
        ctx,
        x,
        y,
        60 + 260 * Math.pow(-s, 5),
        [255, 244, 206],
        k * (0.35 + 0.55 * Math.pow(-s, 5)),
      );
  }
  glow(ctx, x, y, 90, [255, 232, 176], 0.85 * k);
  ctx.fillStyle = `rgba(255,252,236,${0.95 * k})`;
  ctx.fillRect(two(x) - 6, two(y) - 9, 12, 18);
  ctx.restore();
}
export function todai(ctx, t, k = 1, art = "gt_todai") {
  put(ctx, art, 0, 0);
  for (let i = 0; i < 20; i++) {
    ctx.fillStyle = `rgba(214,228,255,${0.7 * Math.max(0, Math.sin(t * (0.6 + rnd(i)) + i * 2.3))})`;
    ctx.fillRect(two(rnd(i + 31) * W), two(50 + rnd(i + 62) * 210), 2, 2);
  }
  kira(ctx, t, HT + 4, 420, 40, [120, 156, 220], { a: 0.4 });
  beams(ctx, LAMP[0], LAMP[1], t * 0.62, k);
}

// ---- 名の表 ----
// group＝同じ組のあいだは、溶け替えをせずに続けて動かす
// のどの奥。糸の根を断つと、糸は引っこみ、町の灯がほどけて舞い上がり、ぜんぶ潮になる
function nodo(ctx, name, local, t) {
  const kiru = since(name, "——いま", t);
  const oto = since(name, "いっぺんに", t);
  const shio = since(name, "潮になった", t);
  drawNodo(ctx, t, {
    cut: kiru >= 0,
    up: after(name, "断った", t, 0.7),
    dim: 0.42 * after(name, "いっぺんに", t, 2.2),
  });
  ctx.save();
  if (oto >= 0) {
    // 戻ってきた音が、輪になってひろがる
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const u = (oto * 0.42 + i / 6) % 1;
      if (oto * 0.42 + i / 6 < 1) continue;
      ctx.strokeStyle = `rgba(206,226,255,${0.34 * (1 - u) * Math.min(1, u * 5)})`;
      ctx.beginPath();
      ctx.ellipse(640, 340, 60 + 720 * u, 46 + 540 * u, 0, 0, PI2);
      ctx.stroke();
    }
    // 町の灯が、1つずつ離れて、上がっていく
    const blue = after(name, "潮になった", t, 1.4);
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 130; i++) {
      const born = rnd(i) * 3.2;
      const age = (oto - born) * (0.7 + 0.6 * rnd(i + 200));
      if (age <= 0) continue;
      const u = (age * 0.17) % 1;
      const a0 = rnd(i + 400) * PI2;
      const r0 = 110 + 500 * rnd(i + 600);
      const a = a0 + u * 1.5 * (rnd(i + 800) - 0.3);
      const r = r0 * (1 - 0.35 * u);
      const x = 640 + Math.cos(a) * r * 1.15;
      const y = 350 + Math.sin(a) * r * 0.72 - u * u * 560;
      const k = Math.min(1, u * 9) * Math.min(1, (1 - u) * 3);
      const c = mix([255, 204, 118], [178, 222, 255], blue);
      const s = 3 + 3 * rnd(i + 900);
      ctx.fillStyle = rgb(c, 0.9 * k);
      ctx.fillRect(two(x), two(y), s, s);
      ctx.fillStyle = rgb(c, 0.13 * k);
      ctx.beginPath();
      ctx.arc(x + s / 2, y + s / 2, 13, 0, PI2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  if (shio >= 0) {
    // 潮。下から満ちて、のどを洗い流す
    const y0 = 700 - 790 * ease(shio / 2.6);
    const top = (x) => y0 + Math.sin(x * 0.011 + t * 2.6) * 13 + Math.sin(x * 0.027 - t * 3.4) * 6;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + 620);
    g.addColorStop(0, "rgba(132,190,236,0.95)");
    g.addColorStop(0.12, "rgba(62,124,196,0.95)");
    g.addColorStop(1, "rgba(14,38,88,0.98)");
    ctx.fillStyle = g;
    ctx.beginPath();
    const [x0, x1] = [-OX - 10, W + OX + 20]; // 画面のはしから、はしまで
    ctx.moveTo(x0, H + 100);
    for (let x = x0; x <= x1; x += 20) ctx.lineTo(x, top(x));
    ctx.lineTo(x1, top(x1));
    ctx.lineTo(x1, H + 100);
    ctx.fill();
    ctx.strokeStyle = "rgba(236,248,255,0.9)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let x = x0; x <= x1 + 20; x += 20) ctx.lineTo(x, top(x));
    ctx.stroke();
    ctx.fillStyle = "rgba(226,244,255,0.75)";
    for (let i = 0; i < 60; i++) {
      const u = (t * (0.24 + 0.3 * rnd(i + 30)) + rnd(i)) % 1;
      const x = rnd(i + 60) * (W + 2 * OX) - OX;
      const y = top(x) + 10 + (1 - u) * 420 * rnd(i + 90);
      ctx.fillRect(two(x + Math.sin(t * 2 + i) * 6), two(y), 2 + 2 * (i % 2), 2 + 2 * (i % 2));
    }
  }
  if (kiru >= 0 && kiru < 1.1) {
    ctx.fillStyle = `rgba(255,255,255,${0.95 * (1 - ease(kiru / 1.1))})`;
    nuru(ctx, -20, H + 140);
  }
  ctx.restore();
}

const G = (draw, group) => ({ draw, group: group || null });
export const GENTOU = {
  x_nami: G(nami),
  x_mi1: G(inFire),
  x_mi2: G(inFire),
  x_mi3: G(inFire),
  x_mi4: G(inFire),
  x_mi5: G(inFire),
  x_umi: G(umi, "umi"),
  x_umi_oya: G(umi, "umi"),
  x_umi_sail: G(umi, "umi"),
  x_umi_past: G(umi, "umi"),
  x_umi_kodai: G(umi, "umi"),
  x_umi_taiko: G(umi, "umi"),
  x_umi_yami: G(umi, "umi"),
  x_umi_kaeri: G(kaeri),
  x_umi_asa: G(hitotsuki),
  x_owaranai: G(owaranai),
  x_nodo: G(nodo),
  x_ehon: G(ehon),
  x_ji: G(ji),
  x_iwa: G(iwa),
  x_todai: G((ctx, name, local, t) => todai(ctx, t, ease(local / 2))),
};
for (let i = 1; i <= 9; i++) GENTOU["x_sora" + i] = G(sora, "sora");

export const groupOf = (name) => (GENTOU[name] ? GENTOU[name].group : null);

// 一枚絵を描く。alpha が 1 より小さい時（溶け替え）は、控えに描いてから重ねる
// ここの絵は、どれも 1280×720 の枠に合わせて組んである。広い画面では、左右いっぱいまで大きくする。
// [どこまで大きくしてよいか, 上の帯（46）のすぐ下に見せる行]。大きくすると、せりふの窓に大事な所が隠れる絵や、
// 字がはしまである絵は、控えめに。足りない左右は、折り返してぼかした絵でうめる
const YOSE = { x_ji: [1, 46, { hayasa: 0.2 }], x_iwa: [1, 46, { hayasa: 0.2 }], x_ehon: [1, 46, { tsugi: "kami", kage: 0.1 }], x_umi_kaeri: [1.1, 58] };
export function hirogeru(ctx, name, fn) {
  ctx.save();
  if (OX <= 0 || name === "x_nodo") { // x_nodo（beat.js）は、自分で広げる
    fn();
    ctx.restore();
    return;
  }
  const [zmax, ue, soto] = YOSE[name] || (name.startsWith("x_sora") ? [1.1, 72] : [9, 60]);
  const z = Math.min(zmax, (W + 2 * OX) / W);
  ctx.translate(((1 - z) * W) / 2, 46 - ue * z);
  ctx.scale(z, z);
  fn();
  ctx.restore();
  fuchi(ctx, { ...soto, haba: OX - ((z - 1) * W) / 2 });
}
export function drawGentou(ctx, name, local, t, alpha, run) {
  const e = GENTOU[name];
  if (!e) return false;
  if (alpha >= 1) {
    hirogeru(ctx, name, () => e.draw(ctx, name, local, t, run));
    return true;
  }
  const f = sheet("fade", W + 2 * OX);
  f.g.setTransform(1, 0, 0, 1, OX, 0);
  f.g.fillStyle = "#05070d";
  nuru(f.g);
  hirogeru(f.g, name, () => e.draw(f.g, name, local, t, run));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(f.el, -OX, 0);
  ctx.restore();
  return true;
}
