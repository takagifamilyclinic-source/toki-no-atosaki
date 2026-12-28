// 導入とタイトルの一枚絵を、動かして見せる。
// assets/<名前>.mp4 が置いてあれば、絵の代わりにその動画を流す（置くだけで差し替わる）。
import { ART, eSaki } from "./art.js";
import { GENTOU, beams, drawGentou, groupOf, tell } from "./gentou.js";
import { OX, nuru } from "./haba.js";

const W = 1280;
const H = 720;
const FADE = 1.4;

// a → b へ dur 秒かけて動く。[拡大, 横ずれ, 縦ずれ]（ずれは画面に対する割合）。at は光の位置（絵の中の割合）
const CUTS = {
  title: {
    a: [1.05, 0.01, 0],
    b: [1.11, -0.02, -0.01],
    dur: 30,
    swing: true,
    fx: "dawn",
    at: [0.6, 0.52],
    ue: 0.92,
  },
  op_1: {
    a: [1.02, 0, 0.01],
    b: [1.16, 0, -0.04],
    dur: 16,
    fx: "sun",
    at: [0.5, 0.31],
  },
  op_2: {
    a: [1.14, -0.05, 0],
    b: [1.05, 0.02, 0],
    dur: 16,
    fx: "glass",
    at: [0.5, 0.29],
    ue: 0.15,
  },
  op_3: {
    a: [1.05, 0.02, 0],
    b: [1.16, -0.05, 0.02],
    dur: 18,
    fx: "lamp",
    at: [0.36, 0.52],
    ue: 0.15,
  },
  op_4: {
    a: [1.18, 0.04, 0.05],
    b: [1.03, 0, 0],
    dur: 16,
    fx: "morning",
    at: [0.42, 0.5],
    ue: 0.08,
  },
};

// 絵本の頁。光の効果は付けず、ゆっくり寄るだけ
const PAGE = (a, b, ue = 0.4) => ({ a, b, ue, dur: 22 });
Object.assign(CUTS, {
  // 8章：灯をさげた5人が、灯台の地下へ下りてくる
  op_kage5: { a: [1.03, 0.012, 0], b: [1.13, 0.05, -0.04], dur: 20 },
  // 8章：丘から見おろす、朝の鐘の浜
  op_asakane: { a: [1.02, 0, 0], b: [1.12, 0.035, -0.03], dur: 26 },
  op_3b: { a: [1.05, 0.02, 0], b: [1.14, -0.03, -0.02], dur: 18, fx: "lamp", at: [0.535, 0.63] },
  bk_king: PAGE([1.04, 0, 0], [1.12, 0, -0.01]),
  bk_stop: PAGE([1.1, -0.03, 0], [1.03, 0.02, 0]),
  bk_nawa: PAGE([1.03, 0, 0], [1.12, 0.02, 0.02]),
  bk_depart: PAGE([1.1, 0.03, 0], [1.03, -0.01, 0], 0.1),
  bk_lines: PAGE([1.03, 0, 0.01], [1.12, 0, -0.02]),
  bk_tower: PAGE([1.04, 0.02, 0], [1.12, -0.02, 0], 0.15),
  bk_refuse: PAGE([1.1, 0, 0], [1.03, 0, 0]),
  bk_mound: PAGE([1.03, -0.01, 0], [1.1, 0.02, 0.01]),
});
// 動画を置いてあるのは、この絵だけ（無い名前を読みに行かない）
// op_1〜3 の動画は夜の日が月に見えるので外した（絵を塗り直した。動画を作り直したら戻す）
const HAS_MOVIE = ["title", "op_4"];

const VIDEO = {};

// 動画があるか、起動のときに一度だけ確かめる。無ければ何もしない
// 題の動画だけを先に。物語の頭の動画は、その場面の手前で読む
const askedMovie = new Set();
export function loadMovies(names = ["title"]) {
  if (typeof document === "undefined") return;
  for (const name of names) {
    if (!HAS_MOVIE.includes(name) || askedMovie.has(name)) continue;
    askedMovie.add(name);
    const v = document.createElement("video");
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    v.preload = "auto";
    v.addEventListener("loadeddata", () => (VIDEO[name] = v));
    v.addEventListener("error", () => {});
    eSaki().then(() => (v.src = "assets/" + name + ".mp4"));
  }
}

const ease = (x) => x * x * (3 - 2 * x);
const rnd = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// 絵（か動画）を描き、絵の中の点を画面の点へ移す関数を返す
function place(ctx, name, local, alpha) {
  const cut = CUTS[name] || CUTS.op_1;
  if (name.startsWith("op_")) loadMovies(["op_4"]);
  const video = VIDEO[name];
  const src = video || ART[name];
  let z = 1;
  let ox = 0;
  let oy = 0;
  if (!video) {
    const k = cut.swing
      ? 0.5 - 0.5 * Math.cos((local / cut.dur) * Math.PI)
      : ease(Math.min(1, local / cut.dur));
    z = cut.a[0] + (cut.b[0] - cut.a[0]) * k;
    const m = (z - 1) / 2;
    ox = Math.max(-m, Math.min(m, cut.a[1] + (cut.b[1] - cut.a[1]) * k));
    oy = Math.max(-m, Math.min(m, cut.a[2] + (cut.b[2] - cut.a[2]) * k));
  } else if (video.paused) video.play().catch(() => {});
  const sw = src ? src.videoWidth || src.width : W;
  const sh = src ? src.videoHeight || src.height : H;
  // 広い画面では、幅に合わせて大きくする。上下に切れる分（amari）は、絵ごとに、上と下のどちらを残すか決める（ue：0＝上〜1＝下）
  const V = W + 2 * OX;
  const s0 = Math.max(V / sw, H / sh);
  const s = s0 * z;
  const amari = sh * s0 - H;
  const w = sw * s;
  const h = sh * s;
  const x = (W - w) / 2 + ox * V;
  const y = (H - h) / 2 + oy * H - ((cut.ue ?? 0.5) - 0.5) * amari;
  ctx.globalAlpha = alpha;
  if (src) ctx.drawImage(src, x, y, w, h);
  return {
    cut,
    video: !!video,
    has: !!src,
    pt: (u, v) => [x + u * w, y + v * h],
    s,
  };
}

function glow(ctx, x, y, r, color, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color.replace("A", String(a)));
  g.addColorStop(1, color.replace("A", "0"));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// 絵の上に重ねる光。動画のときは重ねない（動画の側で動いているので）
function effects(ctx, p, local, t, alpha) {
  if (p.video || !p.has || !p.cut.fx) return;
  const [x, y] = p.pt(p.cut.at[0], p.cut.at[1]);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = alpha;
  const fx = p.cut.fx;
  if (fx === "sun") {
    // 夜の太陽が、少しずつ大きくなる。海に光の筋がゆれる
    const grow = 0.6 + 0.4 * Math.min(1, local / 14);
    glow(
      ctx,
      x,
      y,
      420 * grow,
      "rgba(255,214,140,A)",
      0.34 + 0.05 * Math.sin(t * 1.3),
    );
    glow(ctx, x, y, 150 * grow, "rgba(255,246,220,A)", 0.5);
    for (let i = 0; i < 26; i++) {
      const yy = y + 150 + rnd(i) * 300;
      const spread = 30 + (yy - y) * 0.45;
      const xx = x + (rnd(i + 40) - 0.5) * spread * 2;
      const a = 0.25 * (0.5 + 0.5 * Math.sin(t * (1.5 + rnd(i + 9) * 2) + i));
      ctx.fillStyle = `rgba(255,226,170,${a})`;
      ctx.fillRect(xx - 18 - rnd(i + 3) * 26, yy, 36 + rnd(i + 3) * 52, 2.5);
    }
  } else if (fx === "glass") {
    // 平らな海に、光の道がのびる
    glow(ctx, x, y, 300, "rgba(255,226,170,A)", 0.3 + 0.04 * Math.sin(t * 1.1));
    const reach = Math.min(1, local / 9);
    const g = ctx.createLinearGradient(0, y, 0, y + 460 * reach + 1);
    g.addColorStop(0, "rgba(255,236,190,0.13)");
    g.addColorStop(1, "rgba(255,236,190,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - 10, y + 40);
    ctx.lineTo(x + 10, y + 40);
    ctx.lineTo(x + 90, y + 500);
    ctx.lineTo(x - 90, y + 500);
    ctx.fill();
  } else if (fx === "lamp") {
    // 手提げの灯がゆれる
    const f = 0.75 + 0.15 * Math.sin(t * 7.3) + 0.1 * Math.sin(t * 12.1);
    glow(ctx, x, y, 150 * f, "rgba(255,190,110,A)", 0.5);
    glow(ctx, x, y, 44, "rgba(255,240,200,A)", 0.7 * f);
  } else if (fx === "morning" || fx === "dawn") {
    // 朝の光と、流れるもや
    glow(
      ctx,
      x,
      y,
      520,
      "rgba(255,224,170,A)",
      fx === "dawn" ? 0.2 + 0.05 * Math.sin(t * 0.6) : 0.08,
    );
    for (let i = 0; i < 5; i++) {
      const hx = ((t * (9 + i * 4) + i * 330) % (W + 2 * OX + 800)) - 400 - OX;
      glow(ctx, hx, 400 + i * 34, 300, "rgba(230,236,250,A)", 0.07);
    }
  }
  // ただよう光の粒
  for (let i = 0; i < 22; i++) {
    const V = W + 2 * OX;
    const px = ((rnd(i + 70) * V + t * (6 + rnd(i + 71) * 10)) % V) - OX;
    const py = H - ((rnd(i + 72) * H + t * (8 + rnd(i + 73) * 14)) % H);
    const a = 0.22 * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 2.3));
    ctx.fillStyle = `rgba(255,236,200,${a})`;
    ctx.beginPath();
    ctx.arc(px, py, 1.4 + rnd(i + 74) * 1.8, 0, 7);
    ctx.fill();
  }
  ctx.globalCompositeOperation = "source-over";
}

function one(ctx, name, local, t, alpha, run = local) {
  if (GENTOU[name]) return drawGentou(ctx, name, local, t, alpha, run); // 終章の一枚絵
  const p = place(ctx, name, local, alpha);
  effects(ctx, p, local, t, alpha);
  ctx.globalAlpha = 1;
  return p.has;
}

// タイトルの下敷き。描けたら true
let titleT = -9; // タイトルを最後に描いた時刻
// lit＝結末まで見たあと。沖の灯台に、灯がともっている
export function drawTitleArt(ctx, t, lit = false) {
  titleT = t;
  const p = place(ctx, "title", t, 1);
  effects(ctx, p, t, t, 1);
  ctx.globalAlpha = 1;
  if (lit && p.has) {
    const [x, y] = p.pt(1403 / 1600, 255 / 900);
    beams(ctx, x, y, t * 0.62, 0.62, { hy: p.pt(0, 0.52)[1], far: 900 });
  }
  return p.has;
}

// 映っていない動画は止める（流しっぱなしにしない）
function rest(t) {
  for (const name of Object.keys(VIDEO)) {
    const used =
      (cur && cur.name === name) || (prev && prev.name === name) || (name === "title" && t - titleT < 0.5);
    if (!used && !VIDEO[name].paused) VIDEO[name].pause();
  }
}

let cur = null; // { name, t0 }
let prev = null;
// 溶けて消えるのを待たずに、絵をしまう（名前の流れのあと）
export function endMovie() {
  cur = prev = null;
}

// 導入の一枚絵。name が null なら、前の絵を消しながら場面へ戻す。
// 画面をおおっているあいだ true。text・flags は、文に合わせて動く絵（終章）に渡す
export function drawMovie(ctx, name, t, text = "", flags = {}, view = null) {
  rest(t);
  if (cur || name) tell(name, text, t, flags, view);
  if ((cur ? cur.name : null) !== name) {
    // 同じ組の絵（航海・夜明け）は、溶け替えをせず続けて動かす
    const go = !!(cur && name && groupOf(name) && groupOf(name) === groupOf(cur.name));
    prev = go ? null : cur;
    cur = name ? { name, t0: t, run0: go ? cur.run0 : t, go } : null;
    if (!cur && prev) prev.end = t;
  }
  if (!cur) {
    if (!prev) return false;
    const k = (t - prev.end) / FADE;
    if (k >= 1) {
      const v = VIDEO[prev.name];
      if (v) v.pause();
      prev = null;
      return false;
    }
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = "#0b0f1c";
    nuru(ctx);
    one(ctx, prev.name, t - prev.t0, t, 1 - k, t - prev.run0);
    return false;
  }
  const k = cur.go ? 1 : Math.min(1, (t - cur.t0) / FADE);
  ctx.fillStyle = "#0b0f1c";
  nuru(ctx);
  if (prev && k < 1) one(ctx, prev.name, t - prev.t0, t, 1, t - prev.run0);
  one(ctx, cur.name, t - cur.t0, t, k, t - cur.run0);
  if (k >= 1 && prev) {
    const v = VIDEO[prev.name];
    if (v && prev.name !== cur.name) v.pause();
    prev = null;
  }
  // 上下の帯と、字の下の影
  ctx.fillStyle = "#05070d";
  nuru(ctx, 0, 46);
  nuru(ctx, H - 46, 46);
  const g = ctx.createLinearGradient(0, 470, 0, H - 46);
  g.addColorStop(0, "rgba(5,7,13,0)");
  g.addColorStop(1, "rgba(5,7,13,0.78)");
  ctx.fillStyle = g;
  nuru(ctx, 470, H - 46 - 470);
  return true;
}

let capText = "";
let capT0 = 0;

// 2行までに分ける。幅で機械的に切らず、まず「。」、次に「、」の切れ目で分ける
function lines(ctx, text, max) {
  if (ctx.measureText(text).width <= max) return [text];
  let best = null;
  for (const mark of ["。", "、"]) {
    for (let i = 0; i < text.length - 1; i++) {
      if (text[i] !== mark) continue;
      const a = text.slice(0, i + 1);
      const b = text.slice(i + 1);
      const wa = ctx.measureText(a).width;
      const wb = ctx.measureText(b).width;
      if (wa > max || wb > max) continue;
      const d = Math.abs(wa - wb);
      if (!best || d < best.d) best = { d, a, b };
    }
    if (best) return [best.a, best.b];
  }
  const h = Math.ceil(text.length / 2);
  return [text.slice(0, h), text.slice(h)];
}

// 導入の語り。枠なしで、絵の下に出す
export function drawCaption(ctx, view, t) {
  if (view.text !== capText) {
    capText = view.text;
    capT0 = t;
  }
  const a = Math.min(1, (t - capT0) / 0.6);
  ctx.textAlign = "center";
  ctx.font = "32px serif";
  ctx.shadowColor = "rgba(0,0,0,0.9)";
  ctx.shadowBlur = 10;
  ctx.fillStyle = `rgba(255,250,238,${a})`;
  const ls = lines(ctx, view.text, 1040).slice(0, 2);
  let y = ls.length > 1 ? 590 : 616;
  for (const l of ls) {
    ctx.fillText(l, W / 2, y);
    y += 48;
  }
  ctx.shadowBlur = 0;
  if (a >= 1 && Math.sin(t * 5) > 0) {
    ctx.fillStyle = "rgba(255,250,238,0.8)";
    ctx.beginPath();
    ctx.moveTo(W - 96, H - 82);
    ctx.lineTo(W - 72, H - 82);
    ctx.lineTo(W - 84, H - 66);
    ctx.fill();
  }
}
