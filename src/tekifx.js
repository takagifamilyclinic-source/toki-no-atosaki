// 敵の手の、当たりの絵と、みんなへ来る技の絵。場所は 1280×720 の座標。battleui.js の演出の列（fx）から呼ぶ
import { crescent } from "./linkfx.js";

const TAU = Math.PI * 2;
const c01 = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => { const x = c01(v); return x * x * (3 - 2 * x); };
const ran = (i, n = 1) => { const v = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return v - Math.floor(v); }; // いつも同じ、ばらけた数

// みんなへ来る技の名 → 絵の種類・色・いっしょに鳴らす音
export const MINNA = {
  大口: ["t_suu", "150,220,230", "swirl", 0.7],
  泥の波: ["t_nami", "138,104,66", "wave", 0.72],
  泥しぶき: ["t_nami", "120,96,62", "wave", 0.72],
  割れ波: ["t_nami", "110,190,235", "wave", 0.85],
  砂なだれ: ["t_nami", "206,178,122", "wave", 0.66],
  砂しぶき: ["t_nami", "206,182,132", "wave", 0.66],
  霜おろし: ["t_furu", "210,238,255", "rain", 1.2, "shimo"],
  硝子しぶき: ["t_furu", "150,222,255", "glass", 1.1, "shimo"],
  塩あらし: ["t_furu", "248,248,244", "rain", 0.8, "shio"],
  灰ふらし: ["t_furu", "168,164,160", "rain", 0.6, "hai"],
  石ふらし: ["t_furu", "150,142,128", "quake", 0.9, "ishi"],
  火の粉ばらい: ["t_furu", "255,150,60", "fire", 0.9, "hi"],
  糸なだれ: ["t_ito", "190,240,255", "swirl", 1.1],
  鍵束ふり: ["t_nagi", "214,190,150", "slash", 0.72],
  なぎ払い: ["t_nagi", "255,214,190", "slash", 0.72],
  長い影: ["t_kage", "26,16,44", "swirl", 0.5],
};
// 1人への手：体の作りごとの、当たりの絵と音。mi は骨の表（data/hone.js）。無ければ、あごのある相手はかむ、ほかは打つ
export const ATARI = {
  kamu: ["t_kamu", "smash", 1.25, 0.34],
  hasamu: ["t_hasa", "smash", 1.35, 0.4],
  tsume: ["t_tsume", "slash", 0.85, 0.42],
  kiru: ["t_kiru", "slash", 0.92, 0.6],
  tsuku: ["t_tsuku", "yari", 1, 0.6],
  ya: ["t_ya", "arrow", 1, 0.65],
  utsu: ["t_utsu", "smash", 0.8, 0.6],
  sasu: ["t_sasu", "yari", 1.2, 0.45],
  mizu: ["t_mizu", "splash", 1, 0.5],
  hi: ["t_hi", "fire", 1.05, 0.5],
};
export const miOf = (r) => ATARI[(r && r.mi) || (r && r.hone.some((h) => h.r === "ago") ? "kamu" : "utsu")] || ATARI.utsu;

function hane(ctx, x, y, k, col, n, r, w = 4, seed = 0) {
  ctx.strokeStyle = col;
  ctx.lineWidth = w * (1 - k * 0.7);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + ran(i, seed) * 0.5, l = r * (0.7 + 0.5 * ran(i, seed + 3)), q = 1 - (1 - k) ** 2.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * l * q * 0.55, y + Math.sin(a) * l * q * 0.55);
    ctx.lineTo(x + Math.cos(a) * l * q, y + Math.sin(a) * l * q);
    ctx.stroke();
  }
}

// かんだ跡：上下のあごが閉じて、散る
function kamu(ctx, f, k) {
  const z = f.big ? 1.5 : 1, tojiru = 1 - (1 - c01(k * 5.5)) ** 3, W = 56 * z, aki = 46 * (1 - tojiru) * z;
  const gum = (u) => (1 - u * u) * 15 * z; // 歯ぐきの丸み
  ctx.globalAlpha = c01(1.3 - k * 1.7);
  for (const s of [-1, 1]) {
    const ne = (u) => f.y + s * (aki + 21 * z + gum(u));
    // 歯ぐき（弓なりの帯）
    ctx.fillStyle = "rgba(150,20,40,0.9)";
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const u = i / 6 - 1; ctx.lineTo(f.x + u * (W + 9 * z), ne(u) + s * (3 + 9 * (1 - u * u)) * z); }
    for (let i = 12; i >= 0; i--) { const u = i / 6 - 1; ctx.lineTo(f.x + u * (W + 9 * z), ne(u) - s * 2); }
    ctx.fill();
    // 歯：すき間なくならび、上下で互いちがい
    const n = s < 0 ? 6 : 5;
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = "rgba(96,14,30,0.9)";
    ctx.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const u0 = (i / n) * 2 - 1, u1 = ((i + 1) / n) * 2 - 1, um = (u0 + u1) / 2, l = (30 - 13 * um * um) * z * (0.94 + 0.12 * (i % 2)), kd = n === 5 ? 0.86 : 1;
      ctx.beginPath();
      ctx.moveTo(f.x + u0 * W * kd, ne(u0));
      ctx.quadraticCurveTo(f.x + (u0 * 0.35 + um * 0.65) * W * kd, ne(um) - s * l * 0.45, f.x + um * W * kd, ne(um) - s * l);
      ctx.quadraticCurveTo(f.x + (u1 * 0.35 + um * 0.65) * W * kd, ne(um) - s * l * 0.45, f.x + u1 * W * kd, ne(u1));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  if (k > 0.16) hane(ctx, f.x, f.y, (k - 0.16) / 0.84, "#ff8a78", 9, 92 * z, 5, 2);
}
// はさむ：左右から、弓なりのはさみが閉じる
function hasa(ctx, f, k) {
  const q = 1 - (1 - c01(k * 5)) ** 3, aki = 62 * (1 - q);
  ctx.globalAlpha = c01(1.25 - k * 1.5);
  for (const s of [-1, 1]) {
    const x = f.x + s * (aki + 6);
    ctx.fillStyle = "rgba(196,70,40,0.85)";
    ctx.beginPath(); ctx.moveTo(x, f.y - 52); ctx.quadraticCurveTo(x + s * 74, f.y, x, f.y + 52); ctx.quadraticCurveTo(x + s * 30, f.y, x, f.y - 52); ctx.fill();
    ctx.fillStyle = "#fff4e8";
    ctx.beginPath(); ctx.moveTo(x, f.y - 50); ctx.quadraticCurveTo(x + s * 46, f.y, x, f.y + 50); ctx.quadraticCurveTo(x + s * 26, f.y, x, f.y - 50); ctx.fill();
  }
  if (k > 0.16) hane(ctx, f.x, f.y, (k - 0.16) / 0.84, "#ffe0c0", 8, 80, 4, 6);
}
// 爪：3本の、先の細い跡
function tsume(ctx, f, k) {
  const q = ease(k * 4.2), big = f.big ? 1.35 : 1;
  ctx.globalAlpha = c01(1.2 - k * 1.3);
  for (let i = -1; i <= 1; i++) {
    const x = f.x + 40 + i * 24, y = f.y - 58 + Math.abs(i) * 8, l = 118 * q * big;
    for (const [w, c] of [[13, "rgba(190,24,40,0.75)"], [5, "#ffe9e4"]]) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - l * 0.3 - w, y + l * 0.45, x - l * 0.72, y + l);
      ctx.quadraticCurveTo(x - l * 0.3 + w * 0.6, y + l * 0.55, x, y);
      ctx.fill();
    }
  }
}
function kiru(ctx, f, k) {
  const q = c01(k * 4), big = f.big ? 1.3 : 1;
  ctx.globalAlpha = c01(1.15 - k * 1.3);
  crescent(ctx, f.x + 46, f.y, 104 * big, 5.2, 5.2 - 3.0 * q, 30 * big * (1 - k * 0.6), "#ffb9a4");
  crescent(ctx, f.x + 46, f.y, 100 * big, 5.2, 5.2 - 3.0 * q, 13 * big * (1 - k * 0.6), "#ffffff");
  if (k > 0.16) hane(ctx, f.x, f.y, (k - 0.16) / 0.84, "#ffe0d0", 7, 70, 4, 5);
}
function tsuku(ctx, f, k) {
  const q = c01(k * 6);
  ctx.globalAlpha = c01(1.2 - k * 1.5);
  const g = ctx.createLinearGradient(f.x + 170, 0, f.x - 60, 0);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(1, "rgba(255,250,236,0.95)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(f.x + 170 - 60 * q, f.y - 2);
  ctx.lineTo(f.x + 20 - 60 * q, f.y - 9 * (1 - k));
  ctx.lineTo(f.x - 10 - 60 * q, f.y);
  ctx.lineTo(f.x + 20 - 60 * q, f.y + 9 * (1 - k));
  ctx.closePath();
  ctx.fill();
  hane(ctx, f.x - 20, f.y, k, "#fff0d8", 8, 76, 4, 8);
}
// 飛んでいる矢（放した所から、相手まで）
function tobuYa(ctx, f, k) {
  const q = c01(k), x = f.x0 + (f.x - f.x0) * q, y = f.y0 + (f.y - f.y0) * q - Math.sin(q * Math.PI) * 26;
  const a = Math.atan2(f.y - f.y0 - Math.cos(q * Math.PI) * 26 * Math.PI, f.x - f.x0);
  ctx.globalAlpha = 1;
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.strokeStyle = "rgba(255,250,235,0.35)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-150, 0); ctx.lineTo(-40, 0); ctx.stroke();
  ctx.strokeStyle = "#5e432d"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-46, 0); ctx.lineTo(4, 0); ctx.stroke();
  ctx.fillStyle = "#e4ebf0";
  ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(0, -6); ctx.lineTo(0, 6); ctx.fill();
  ctx.fillStyle = "#d86a50";
  ctx.beginPath(); ctx.moveTo(-50, -7); ctx.lineTo(-36, 0); ctx.lineTo(-50, 7); ctx.lineTo(-44, 0); ctx.fill();
}
function tama(ctx, f, k) {
  const at = (q) => [f.x0 + (f.x - f.x0) * q, f.y0 + (f.y - f.y0) * q - Math.sin(q * Math.PI) * 44], deru = c01(k * 4), col = f.iro || "255,150,60";
  if (f.moe) ctx.globalCompositeOperation = "lighter";
  for (let i = 9; i >= 0; i--) {
    const q = k - i * 0.045;
    if (q < 0) continue;
    const [x, y] = at(q), r = (i ? 21 - i * 1.7 : 24) * deru, w = i ? 5 * Math.sin(i * 2.1 + f.t * 0.05) : 0;
    ctx.globalAlpha = i ? 0.55 - i * 0.05 : 1;
    if (f.moe) {
      const g = ctx.createRadialGradient(x, y + w, 0, x, y + w, r * 1.5);
      g.addColorStop(0, i > 2 ? `rgba(${col},0.9)` : "rgba(255,252,240,0.95)"); g.addColorStop(0.4, `rgba(${col},0.8)`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r * 1.5, y + w - r * 1.5, r * 3, r * 3);
    } else {
      ctx.fillStyle = `rgba(${col},0.95)`;
      if (i) { ctx.beginPath(); ctx.arc(x, y + w, r * 0.62, 0, TAU); ctx.fill(); }
      else for (let n = 0; n < 5; n++) { const a = n * 1.26 + f.t * 0.02, d = n ? r * 0.42 : 0; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (n ? 0.5 + 0.12 * (n % 3) : 0.8), 0, TAU); ctx.fill(); }
    }
  }
  if (!f.moe) { const [x, y] = at(k); ctx.globalAlpha = 0.5; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(x - 7, y - 9, 5, 2.6, -0.6, 0, TAU); ctx.fill(); }
}
function utsu(ctx, f, k) {
  const big = f.big ? 1.5 : 1, q = 1 - (1 - k) ** 2.6;
  ctx.globalAlpha = c01(1.1 - k * 1.2);
  ctx.strokeStyle = "#fff4e2";
  ctx.lineWidth = 12 * (1 - k) * big + 1;
  ctx.beginPath(); ctx.arc(f.x, f.y, 78 * q * big + 4, 0, TAU); ctx.stroke();
  ctx.strokeStyle = "rgba(230,190,140,0.8)";
  ctx.lineWidth = 6 * (1 - k) + 1;
  ctx.beginPath(); ctx.ellipse(f.x, f.y + 66, 120 * q * big, 28 * q * big, 0, 0, TAU); ctx.stroke();
  hane(ctx, f.x, f.y, k, "#ffd9a0", 10, 96 * big, 6, 1);
}
function sasu(ctx, f, k) {
  const q = 1 - (1 - c01(k * 3)) ** 3;
  ctx.globalAlpha = c01(1.2 - k * 1.4);
  ctx.fillStyle = "#fff3d8";
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + i * 0.3, l = 74 * q, x = f.x + 40, y = f.y;
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI + a);
    ctx.beginPath(); ctx.moveTo(24 * q, -4); ctx.lineTo(24 * q + l, 0); ctx.lineTo(24 * q, 4); ctx.fill();
    ctx.restore();
  }
}
// しぶき：水・泥・霧
function mizu(ctx, f, k) {
  const col = f.iro || "150,214,240", t = k * 0.62;
  ctx.globalAlpha = c01(0.9 - k);
  ctx.strokeStyle = `rgba(${col},0.95)`;
  ctx.lineWidth = 9 * (1 - k) + 1;
  ctx.beginPath(); ctx.ellipse(f.x, f.y + 62, 112 * Math.sqrt(k), 30 * Math.sqrt(k), 0, 0, TAU); ctx.stroke();
  ctx.globalAlpha = c01(1.35 - k * 1.35);
  // まんなかの、はじけた玉
  ctx.fillStyle = `rgba(${col},0.9)`;
  if (k < 0.3) { const r = 40 * (1 - k * 2.6); if (r > 0) { ctx.beginPath(); ctx.arc(f.x, f.y, r, 0, TAU); ctx.fill(); } }
  for (let i = 0; i < 24; i++) {
    const a = -Math.PI * (-0.1 + 1.2 * ran(i, 4)), v = 170 + 260 * ran(i, 6), x = f.x + Math.cos(a) * v * t, y = f.y + Math.sin(a) * v * t + 420 * t * t, r = (5 + 10 * ran(i, 9)) * (1 - 0.55 * k);
    const vx = Math.cos(a) * v, vy = Math.sin(a) * v + 840 * t, n = Math.hypot(vx, vy) || 1;
    ctx.beginPath(); ctx.moveTo(x - (vx / n) * r * 2.4, y - (vy / n) * r * 2.4); ctx.arc(x, y, r, Math.atan2(vy, vx) - 1.9, Math.atan2(vy, vx) + 1.9); ctx.fill();
  }
}
function hi(ctx, f, k) {
  const col = f.iro || "255,150,60";
  ctx.globalCompositeOperation = "lighter";
  const R = 92 * Math.sqrt(k) + 6, g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, R);
  g.addColorStop(0, `rgba(255,250,235,${0.9 * (1 - k)})`);
  g.addColorStop(0.45, `rgba(${col},${0.75 * (1 - k)})`);
  g.addColorStop(1, `rgba(${col},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(f.x - R, f.y - R, R * 2, R * 2);
  for (let i = 0; i < 12; i++) {
    const a = ran(i, 2) * TAU, r = (30 + 70 * ran(i, 5)) * Math.sqrt(k);
    ctx.fillStyle = `rgba(${col},${1 - k})`;
    ctx.beginPath(); ctx.arc(f.x + Math.cos(a) * r, f.y + Math.sin(a) * r - 60 * k * ran(i, 7), 5 * (1 - k) + 1, 0, TAU); ctx.fill();
  }
}

// ---- みんなへ来る技 ---- f.at＝当たる時（ミリ秒）
// 右から左へ走る波（水・泥・砂・硝子）
function nami(ctx, f) {
  const u = f.t / f.at, front = u < 1 ? 1010 - 610 * u ** 1.25 : 400 - 520 * (u - 1), a = c01(f.t / 90) * c01((f.dur - f.t) / 220), col = f.iro.split(",").map(Number);
  const iro = (k, al) => `rgba(${col.map((v) => Math.round(Math.min(255, v * k)))},${al})`;
  ctx.globalAlpha = a;
  for (let n = 2; n >= 0; n--) {
    const x0 = front + n * 64, base = 542 - n * 14, high = (196 - n * 36) * (0.7 + 0.3 * c01(u)), len = 470 - n * 40, lip = high * 0.34;
    const g = ctx.createLinearGradient(0, base - high, 0, base);
    g.addColorStop(0, iro(1.32, 0.95 - n * 0.16));
    g.addColorStop(1, iro(0.55, 0.62 - n * 0.1));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x0 + len, base);
    ctx.bezierCurveTo(x0 + len * 0.5, base - high * 0.12, x0 + len * 0.34, base - high, x0 + 10, base - high);
    ctx.bezierCurveTo(x0 - 46, base - high, x0 - 74, base - high + lip * 0.7, x0 - 52, base - high + lip * 1.5);
    ctx.bezierCurveTo(x0 - 40, base - high + lip * 0.8, x0 + 6, base - high + lip * 0.9, x0 + 12, base - high * 0.42);
    ctx.quadraticCurveTo(x0 + 8, base - 12, x0 - 44, base);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = iro(1.75, 0.9);
    for (let i = 0; i < 12; i++) {
      const q = i / 11, bx = x0 + len * 0.36 - (len * 0.36 + 56) * q, by = base - high * (0.74 + 0.27 * Math.sin(Math.min(1, q * 1.25) * Math.PI * 0.5)) + Math.max(0, q - 0.82) * lip * 5;
      ctx.beginPath(); ctx.arc(bx, by + Math.sin(i * 2.3 + f.t * 0.02) * 5, 4 + ((i * 7) % 6) - n, 0, TAU); ctx.fill();
    }
  }
  ctx.fillStyle = iro(1.5, 0.85);
  for (let i = 0; i < 22; i++) {
    const v = (f.t / 420 + ran(i, 1)) % 1;
    ctx.beginPath(); ctx.arc(front - 20 - 120 * ran(i, 2) * v, 540 - 170 * (1 - v * v) * (0.6 + 0.6 * ran(i, 3)), 2 + 3 * ran(i, 4), 0, TAU); ctx.fill();
  }
}
// 上から降る物。shimo 針の形の氷・硝子／shio 横なぐりの粒／hai 重い灰／ishi 石／hi 火の粉
function furu(ctx, f) {
  const a = c01(f.t / 80) * c01((f.dur - f.t) / 260), kata = f.kata;
  ctx.globalAlpha = a;
  if (kata === "hai" || kata === "shio") {
    for (let i = 0; i < 5; i++) {
      const x = 20 + 115 * i + 24 * Math.sin(i * 2 + f.t * 0.004), y = 430 - 26 * ran(i, 8), r = 190, g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${f.iro},0.26)`); g.addColorStop(1, `rgba(${f.iro},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  const N = kata === "ishi" ? 13 : kata === "shimo" ? 30 : 60;
  for (let i = 0; i < N; i++) {
    const x1 = 60 + 440 * ran(i, 1), y1 = 470 + 74 * ran(i, 2), ochi = f.at * (0.72 + 0.75 * ran(i, 3)), dur = kata === "hai" ? 520 : kata === "ishi" ? 300 : 230, q = (f.t - ochi + dur) / dur;
    if (q < 0) continue;
    const dx = kata === "shio" ? 520 : kata === "hai" ? 90 : kata === "hi" ? 260 : 120, dy = kata === "shio" ? 150 : 560;
    if (q < 1) {
      const e = kata === "hai" ? q : q ** 1.6, x = x1 + dx * (1 - e), y = y1 - dy * (1 - e);
      if (kata === "shimo") {
        const l = 34 + 26 * ran(i, 4), th = Math.atan2(dy, -dx);
        ctx.save(); ctx.translate(x, y); ctx.rotate(th);
        ctx.fillStyle = `rgba(${f.iro},0.95)`;
        ctx.beginPath(); ctx.moveTo(l * 0.5, 0); ctx.lineTo(0, -5); ctx.lineTo(-l * 0.6, 0); ctx.lineTo(0, 5); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath(); ctx.moveTo(l * 0.5, 0); ctx.lineTo(0, -2); ctx.lineTo(-l * 0.4, 0); ctx.fill();
        ctx.restore();
      } else if (kata === "ishi") {
        const r = 13 + 17 * ran(i, 4);
        ctx.save(); ctx.translate(x, y - r); ctx.rotate(q * 5 + i);
        ctx.fillStyle = `rgb(${f.iro})`; ctx.strokeStyle = "#3a352d"; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let n = 0; n < 7; n++) { const b = (n / 7) * TAU, rr = r * (0.8 + 0.32 * ran(i * 7 + n, 5)); ctx.lineTo(Math.cos(b) * rr, Math.sin(b) * rr); }
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.3, r * 0.4, 0, TAU); ctx.fill();
        ctx.restore();
      } else {
        ctx.fillStyle = `rgba(${f.iro},${kata === "hai" ? 0.8 : 0.95})`;
        ctx.beginPath(); ctx.ellipse(x, y, (kata === "hai" ? 6 : 4) + 4 * ran(i, 4), kata === "shio" ? 2.4 : 4, kata === "shio" ? -0.28 : 0.3, 0, TAU); ctx.fill();
      }
    } else if (q < 1.9) {
      const k = (q - 1) / 0.9;
      ctx.globalAlpha = a * (1 - k);
      ctx.strokeStyle = `rgba(${f.iro},0.9)`;
      ctx.lineWidth = kata === "ishi" ? 5 : 2.5;
      ctx.beginPath(); ctx.ellipse(x1, y1, (kata === "ishi" ? 46 : 22) * Math.sqrt(k), (kata === "ishi" ? 14 : 7) * Math.sqrt(k), 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = a;
    }
  }
}
// 大口：口のほうへ、風ごと吸いよせる
function suu(ctx, f) {
  const a = c01(f.t / 90) * c01((f.dur - f.t) / 300), X = f.x0, Y = f.y0;
  ctx.globalAlpha = a;
  ctx.strokeStyle = `rgba(${f.iro},0.75)`;
  for (let i = 0; i < 26; i++) {
    const q = (f.t / 330 + ran(i, 1)) % 1, e = q ** 1.5, x1 = 30 + 420 * ran(i, 2), y1 = 300 + 240 * ran(i, 3), x = x1 + (X - x1) * e, y = y1 + (Y - y1) * e, l = 0.05 + 0.1 * e;
    const e2 = Math.max(0, e - l), bend = Math.sin(e * Math.PI) * 60 * (ran(i, 5) - 0.5);
    ctx.lineWidth = 1.5 + 3 * (1 - q);
    ctx.beginPath(); ctx.moveTo(x1 + (X - x1) * e2, y1 + (Y - y1) * e2 + bend * 0.9); ctx.lineTo(x, y + bend); ctx.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const q = (f.t / 420 + i / 3) % 1;
    ctx.strokeStyle = `rgba(${f.iro},${0.6 * q})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(X, Y, 110 * (1 - q) + 6, 150 * (1 - q) + 8, 0, 0, TAU); ctx.stroke();
  }
}
// なぎ払い：横に大きく
function nagi(ctx, f) {
  const k = c01((f.t - f.at + 130) / 420), q = ease(k * 2.6);
  if (k <= 0) return;
  ctx.globalAlpha = c01(1.3 - k * 1.35);
  ctx.save();
  ctx.translate(560, 356);
  ctx.rotate(-0.17); // 手前の人ほど低い所に立っているので、左下がりに
  ctx.scale(1, 0.24);
  crescent(ctx, 0, 0, 560, 0.2, 0.2 + 3.2 * q, 210 * (1 - k * 0.55), `rgba(${f.iro},0.85)`);
  crescent(ctx, 0, 0, 548, 0.2, 0.2 + 3.2 * q, 86 * (1 - k * 0.55), "#ffffff");
  ctx.restore();
}
// 長い影：地面を、影の指がのびてきて、一人ずつの足もとから突き上げる
function kage(ctx, f) {
  const u = ease(c01(f.t / f.at)), a = c01(f.t / 60) * c01((f.dur - f.t) / 300);
  ctx.globalAlpha = a;
  ctx.fillStyle = `rgb(${f.iro})`;
  const X = f.x0 + 60, Y = f.ashi;
  (f.mato || []).forEach((m, i) => {
    // 指1本：根もとが太く、先が細い。少し波うつ
    const n = 16, up = [], down = [];
    for (let k = 0; k <= n; k++) {
      const q = (k / n) * u, x = X + (m.x + 6 - X) * q, y = Y + (m.y + 8 - Y) * q + Math.sin(q * 7 + i * 2 + f.t * 0.008) * 7 * (1 - q), w = (17 * (1 - k / n) ** 0.7 + 3) * (1 - 0.25 * q);
      up.push([x, y - w * 0.55]); down.push([x, y + w * 0.55]);
    }
    ctx.beginPath();
    for (const [x, y] of up) ctx.lineTo(x, y);
    for (const [x, y] of down.reverse()) ctx.lineTo(x, y);
    ctx.fill();
    if (f.t < f.at - 60) return;
    const q = c01((f.t - f.at + 60) / 100);
    ctx.beginPath(); ctx.ellipse(m.x, m.y + 8, 62 * q, 15 * q, 0, 0, TAU); ctx.fill();
    for (let k = 0; k < 5; k++) {
      const x = m.x - 44 + k * 22, h = (84 + 46 * ran(k + i * 5, 7)) * q * (1 - 0.35 * Math.abs(k - 2) / 2), v = (k - 2) * 9;
      ctx.beginPath(); ctx.moveTo(x - 9, m.y + 12); ctx.quadraticCurveTo(x - 3, m.y - h * 0.5, x + v, m.y + 8 - h); ctx.quadraticCurveTo(x + 5, m.y - h * 0.5, x + 9, m.y + 12); ctx.fill();
    }
  });
}
// 糸：光る糸が、斜めに何本も張る
function ito(ctx, f) {
  const a = c01((f.dur - f.t) / 300);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 16; i++) {
    const q = ease((f.t - 14 * i) / (f.at * 0.7)), x1 = 40 + 30 * i, y1 = 560 - 30 * ran(i, 3), x0 = f.x0 + 40 * (ran(i, 1) - 0.5), y0 = f.y0 + 60 * (ran(i, 2) - 0.5);
    if (q <= 0) continue;
    ctx.strokeStyle = `rgba(${f.iro},${0.85 * a})`; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, Math.min(y0, y1) - 150 + 40 * ran(i, 5), x0 + (x1 - x0) * q, y0 + (y1 - y0) * q); ctx.stroke();
  }
}
// ---- 打たない手 ----
// よどみ：灰色の霧がかかる／引き戻し：足もとの水が引く／影縫い：黒い針／太鼓：音の輪／呼び灯：光が渡る
function moya(ctx, f, k) {
  for (let i = 0; i < 12; i++) {
    const x = 30 + 40 * i + 40 * Math.sin(i + k * 3), y = 500 - 70 * ran(i, 2) - 30 * k, r = 62 + 46 * ran(i, 3), g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(170,184,186,${0.42 * Math.sin(c01(k) * Math.PI)})`); g.addColorStop(1, "rgba(170,184,186,0)");
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
function hiku(ctx, f, k) {
  ctx.globalAlpha = Math.sin(c01(k) * Math.PI);
  ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    const q = (k * 1.6 + ran(i, 1)) % 1, x = 60 + 700 * q, y = 470 + 90 * ran(i, 2), l = 60 + 60 * ran(i, 3);
    ctx.strokeStyle = `rgba(150,214,240,${0.8 * (1 - q)})`;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l / 2, y - 7, x + l, y); ctx.stroke();
  }
}
function nuu(ctx, f, k) {
  const q = ease(k * 5);
  ctx.globalAlpha = c01(1.4 - k * 1.4);
  ctx.strokeStyle = "#1c1030"; ctx.fillStyle = "#1c1030";
  for (let i = 0; i < 4; i++) {
    const x = f.x - 48 + i * 32, y = f.y + 68, h = 190 * (1 - q);
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x + 12, y - 70 - h); ctx.lineTo(x, y - h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 5, y - 8 - h); ctx.lineTo(x + 6, y - 6 - h); ctx.lineTo(x - 2, y + 10 - h); ctx.fill();
  }
  ctx.lineWidth = 3; ctx.setLineDash([10, 7]);
  ctx.beginPath(); ctx.ellipse(f.x, f.y + 68, 62 * q, 15 * q, 0, 0, TAU); ctx.stroke();
}
function taiko(ctx, f, k) {
  for (let i = 0; i < 3; i++) {
    const q = c01((k - i * 0.22) / 0.5);
    if (q <= 0 || q >= 1) continue;
    ctx.globalAlpha = 1 - q;
    ctx.strokeStyle = "#ffcf7a"; ctx.lineWidth = 9 * (1 - q) + 1;
    ctx.beginPath(); ctx.ellipse(f.x, f.y, 260 * Math.sqrt(q), 130 * Math.sqrt(q), 0, 0, TAU); ctx.stroke();
  }
}
function watasu(ctx, f, k) {
  const q = ease(k * 1.7), x = f.x0 + (f.x - f.x0) * q, y = f.y0 + (f.y - f.y0) * q - Math.sin(q * Math.PI) * 90, r = 46 * (1 - 0.4 * k), g = ctx.createRadialGradient(x, y, 0, x, y, r);
  ctx.globalAlpha = c01(1.5 - k * 1.5);
  ctx.globalCompositeOperation = "lighter";
  g.addColorStop(0, "rgba(240,255,250,0.95)"); g.addColorStop(0.35, "rgba(130,240,214,0.6)"); g.addColorStop(1, "rgba(130,240,214,0)");
  ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

const E = { t_kamu: kamu, t_hasa: hasa, t_tsume: tsume, t_kiru: kiru, t_tsuku: tsuku, t_tobu: tobuYa, t_tama: tama, t_ya: (c, f, k) => { utsu(c, { ...f, big: 0 }, k); }, t_utsu: utsu, t_sasu: sasu, t_mizu: mizu, t_hi: hi, t_nami: nami, t_furu: furu, t_suu: suu, t_nagi: nagi, t_kage: kage, t_ito: ito, t_moya: moya, t_hiku: hiku, t_nuu: nuu, t_taiko: taiko, t_watasu: watasu };
// 描けたら true
export function drawTekiFx(ctx, f) {
  const e = E[f.kind];
  if (!e) return false;
  if (f.t < 0) return true; // まだ出番ではない
  ctx.save();
  ctx.lineCap = "round";
  e(ctx, f, c01(f.t / f.dur));
  ctx.restore();
  return true;
}
