// イサリ（最後の相手）。体の絵は tools/isari/（Blender の計算）で作った「口の開き8段 × 光2層」。
//   isa_0a〜7a＝海の底の冷たい光で見た姿／isa_0b〜7b＝竿の先の灯が照らした分だけ（足し算で重ねる）
// 竿・灯・父の白い糸・戻ってくる海は、ここで描く。
import { ART, want, drawArt } from "./art.js";
import { W, H } from "./data/world.js";
import { OX, nuru } from "./haba.js";

const N = 8;
export const ISA_ART = Array.from({ length: N }, (_, i) => ["isa_" + i + "a", "isa_" + i + "b"]).flat();
// 絵を置く所（画面の単位）。体の後ろは、画面の右の外へ切れる
const BOX = { x: 566, y: 26, w: 839, h: 745 };
const ROOT = { x: 0.225, y: 0.125 }; // 竿の付け根（絵の中の割合）
const MOUTH = { x: 0.4, y: 0.5 };

export function newIsari() {
  for (const n of ISA_ART) want(n);
  return { jaw: 0.1, lamp: 0.35, water: 0, bite: 0, pull: 0, hurt: 0, glow: 0, open: 0, voice: null, tell: null, glows: 0, opens: 0, t: 0 };
}

const near = (a, b, k) => a + (b - a) * Math.min(1, k);

// 目標の形へ、少しずつ近づける
export function stepIsari(st, dtMs, b) {
  const dt = dtMs / 1000;
  st.t += dt;
  const f = b.foes[0];
  const over = b.result === "win";
  st.bite = Math.max(0, st.bite - dt / 0.42);
  st.hurt = Math.max(0, st.hurt - dt / 0.22);
  st.open = near(st.open, f.openT > 0 || over ? 1 : 0, dt * 7);
  st.glow = near(st.glow, f.glow ? 1 : 0, dt * 2.6);
  st.pull = near(st.pull, f.openT > 0 ? 1 : 0, dt * 9);
  st.water = near(st.water, b.water, dt * 0.9);
  // 噛む時は、大きく開いてから閉じる
  const snap = st.bite > 0 ? Math.sin(Math.min(1, st.bite) * Math.PI) * 0.75 : 0;
  const calm = 0.09 + 0.05 * Math.sin(st.t * 1.15) + 0.2 * st.glow;
  const to = Math.max(calm, snap, st.open * (0.95 + 0.05 * Math.sin(st.t * 21)));
  st.jaw = near(st.jaw, to, dt * (st.bite > 0 ? 24 : st.open > 0.5 ? 13 : 5));
  const flick = 0.03 * Math.sin(st.t * 7.3) + 0.02 * Math.sin(st.t * 12.7);
  st.lamp = near(st.lamp, (over ? 0.06 : 0.32 + 0.68 * st.glow - 0.16 * st.open) + flick, dt * 5);
  for (const k of ["voice", "tell"]) if (st[k] && (st[k].t += dtMs) > st[k].dur) st[k] = null;
}

const place = (st) => ({
  x: BOX.x + Math.sin(st.t * 0.53) * 7 - 54 * Math.sin(Math.min(1, st.bite) * Math.PI) + (st.hurt > 0 ? Math.sin(st.t * 96) * 6 : 0) - 26 * st.open,
  y: BOX.y + Math.sin(st.t * 0.79 + 1) * 8 + 10 * st.open,
});
const tipOf = (st) => ({
  x: 498 + Math.sin(st.t * 0.9) * 12 - 24 * st.glow + 34 * st.open,
  y: 196 + Math.sin(st.t * 1.3 + 0.6) * 7 + 40 * st.glow - 26 * st.open,
});

function pair(ctx, side, k, alpha, x, y) {
  const i = Math.max(0, Math.min(N - 1, Math.floor(k)));
  const u = k - i;
  const a = ART["isa_" + i + side];
  const c = ART["isa_" + Math.min(N - 1, i + 1) + side];
  if (!a) return false;
  // 下の段をそのまま、上の段を重ねて溶かす（光の層は、足して1になるように）
  ctx.globalAlpha = side === "a" ? alpha : alpha * (1 - (c ? u : 0));
  ctx.drawImage(a, x, y, BOX.w, BOX.h);
  if (c && u > 0.02) {
    ctx.globalAlpha = alpha * u;
    ctx.drawImage(c, x, y, BOX.w, BOX.h);
  }
  return true;
}

// 父の手から、口の奥の糸の根へ。ふだんはたるみ、引くと、まっすぐに張る
function thread(ctx, st, p) {
  const x0 = 74;
  const y0 = 396;
  const x1 = p.x + MOUTH.x * BOX.w;
  const y1 = p.y + MOUTH.y * BOX.h;
  const sag = 92 * (1 - st.pull) + 6;
  const hum = st.pull > 0.6 ? Math.sin(st.t * 88) * 3 : 0;
  ctx.save();
  ctx.lineCap = "round";
  for (const [w, c] of [[7, `rgba(160,205,255,${0.1 + 0.16 * st.pull})`], [2.2, `rgba(244,250,255,${0.62 + 0.35 * st.pull})`]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2 + hum, x1, y1);
    ctx.stroke();
  }
  ctx.restore();
}

// 奥から：体 → 灯の光 → 竿
export function drawIsari(ctx, st, hit = 0) {
  const p = place(st);
  const k = Math.max(0, Math.min(1, st.jaw)) * (N - 1);
  ctx.save();
  // 灯が明るい時は、まわりが沈む
  if (st.glow > 0.02) {
    ctx.fillStyle = `rgba(2,3,10,${0.42 * st.glow})`;
    nuru(ctx, -20, H + 40);
  }
  const ok = pair(ctx, "a", k, 1, p.x, p.y);
  ctx.globalCompositeOperation = "lighter";
  if (ok) {
    pair(ctx, "b", k, Math.min(1, st.lamp * 1.05), p.x, p.y);
    if (hit > 0) pair(ctx, "a", k, Math.min(0.85, hit), p.x, p.y);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  // 絵がまだ届いていない時は、暗い影と歯だけ
  if (!ok) {
    ctx.fillStyle = "#0b1020";
    ctx.beginPath();
    ctx.ellipse(p.x + BOX.w * 0.62, p.y + BOX.h * 0.46, BOX.w * 0.4, BOX.h * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // 下のほうは、暗い海に沈む
  const g = ctx.createLinearGradient(0, 430, 0, 556);
  g.addColorStop(0, "rgba(4,6,14,0)");
  g.addColorStop(1, "rgba(4,6,14,0.92)");
  ctx.fillStyle = g;
  for (let i = 0; i < 14; i++) {
    ctx.globalAlpha = (i + 1) / 15; // 左のはしは、砂へなじませる
    ctx.fillRect(470 + i * 14, 430, 14, 130);
  }
  ctx.globalAlpha = 1;
  ctx.fillRect(666, 430, W + OX - 666, 130);
  thread(ctx, st, p);
  // 竿
  const r = { x: p.x + ROOT.x * BOX.w, y: p.y + ROOT.y * BOX.h };
  const tip = tipOf(st);
  const c1 = { x: r.x - 40, y: r.y - 150 };
  const c2 = { x: tip.x + 110, y: tip.y - 200 };
  const at = (u) => {
    const v = 1 - u;
    return {
      x: v * v * v * r.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * tip.x,
      y: v * v * v * r.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * tip.y,
    };
  };
  ctx.lineCap = "round";
  for (let i = 0; i < 26; i++) {
    const a = at(i / 26);
    const e = at((i + 1) / 26);
    const w = 15 * (1 - i / 26) ** 1.3 + 3;
    ctx.strokeStyle = "#0c1122";
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(e.x, e.y);
    ctx.stroke();
    ctx.strokeStyle = i > 15 ? `rgba(255,190,110,${0.16 + 0.5 * st.lamp * ((i - 15) / 11)})` : "rgba(128,164,226,0.34)";
    ctx.lineWidth = Math.max(1.2, w * 0.2);
    ctx.beginPath();
    ctx.moveTo(a.x - w * 0.28, a.y - w * 0.28);
    ctx.lineTo(e.x - w * 0.28, e.y - w * 0.28);
    ctx.stroke();
  }
  ctx.restore();
}

// 味方の手前：灯そのものと、砂や水に落ちる光
export function drawLamp(ctx, st) {
  const tip = tipOf(st);
  const x = tip.x;
  const y = tip.y + 30;
  const l = Math.max(0, Math.min(1.1, st.lamp));
  ctx.save();
  ctx.strokeStyle = "rgba(255,214,150,0.7)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.lineTo(x, y - 8);
  ctx.stroke();
  ctx.globalCompositeOperation = "lighter";
  const halo = (r, stops) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    for (const [o, c] of stops) g.addColorStop(o, c);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  halo(150 + 330 * l, [[0, `rgba(255,170,84,${0.42 * l})`], [0.35, `rgba(255,138,60,${0.17 * l})`], [1, "rgba(255,120,40,0)"]]);
  halo(44 + 30 * l, [[0, `rgba(255,232,176,${0.55 + 0.45 * l})`], [0.4, `rgba(255,186,96,${0.5 * l + 0.2})`], [1, "rgba(255,150,60,0)"]]);
  halo(13 + 5 * l, [[0, "rgba(255,252,236,1)"], [0.6, "rgba(255,238,190,0.85)"], [1, "rgba(255,220,150,0)"]]);
  // 地面に落ちる光
  ctx.translate(x, 508);
  ctx.scale(1, 0.17);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 330);
  g.addColorStop(0, `rgba(255,180,96,${0.36 * l})`);
  g.addColorStop(1, "rgba(255,140,60,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-330, -330, 660, 660);
  ctx.restore();
  // 灯の中から聞こえる声
  if (st.voice) {
    const u = st.voice.t;
    const a = Math.min(1, u / 500) * Math.min(1, (st.voice.dur - u) / 700);
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.textAlign = "center";
    ctx.font = "bold 34px serif";
    ctx.lineJoin = "round";
    ctx.lineWidth = 8;
    ctx.strokeStyle = "rgba(40,16,2,0.85)";
    const vy = y + 92 - Math.min(14, u / 120);
    ctx.strokeText(st.voice.text, x + 16, vy);
    ctx.fillStyle = "#ffe2ac";
    ctx.fillText(st.voice.text, x + 16, vy);
    ctx.restore();
  }
}

// 戻ってくる海。level 0→1＝砂がぬれる、1→2＝足首まで
export function drawTide(ctx, st, front) {
  const lv = st.water;
  if (lv < 0.02) return;
  const t = st.t;
  const wet = Math.min(1, lv);
  const deep = Math.max(0, Math.min(1, lv - 1));
  ctx.save();
  if (!front) {
    // 沖（右）から左へ、ぬれて光る
    const edge = 1280 + OX - (1380 + 2 * OX) * wet;
    const g = ctx.createLinearGradient(edge - 90, 0, edge + 190, 0);
    g.addColorStop(0, "rgba(18,40,74,0)");
    g.addColorStop(1, `rgba(18,40,74,${0.62 + 0.22 * deep})`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(W + OX, 424);
    for (let x = W + OX; x >= -OX - 20; x -= 40) ctx.lineTo(x, 424 + Math.sin(x * 0.021 + t * 1.1) * 4);
    ctx.lineTo(-OX - 20, 560);
    ctx.lineTo(W + OX, 560);
    ctx.fill();
  }
  // さざ波の光
  ctx.globalCompositeOperation = "lighter";
  const rows = front ? 4 : 9;
  for (let i = 0; i < rows; i++) {
    const y = front ? 500 + i * 13 : 436 + i * 13;
    const a = (front ? 0.2 * deep : 0.1 + 0.1 * deep) * wet;
    ctx.strokeStyle = `rgba(150,200,255,${a})`;
    ctx.lineWidth = 1.4 + i * 0.16;
    for (let j = 0; j < 7; j++) {
      const x = ((j * 211 + i * 97 + t * (16 + i * 5)) % (1500 + 2 * OX)) - 110 - OX;
      const len = 60 + ((i * 53 + j * 37) % 90);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len / 2, y - 4 - Math.sin(t * 2 + j) * 2, x + len, y);
      ctx.stroke();
    }
  }
  ctx.restore();
}
// 水に入った足もと：足首から下を水の色で隠し、輪を広げる
export function wade(ctx, st, x, y) {
  const deep = Math.max(0, Math.min(1, st.water - 1));
  if (deep < 0.05) return;
  ctx.save();
  ctx.fillStyle = `rgba(20,44,80,${0.72 * deep})`;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 52, 13 + 4 * deep, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(190,226,255,${0.5 * deep})`;
  ctx.lineWidth = 2;
  for (let i = 0; i < 2; i++) {
    const u = (st.t * 0.55 + i * 0.5 + x * 0.003) % 1;
    ctx.globalAlpha = 1 - u;
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 36 + 40 * u, 9 + 10 * u, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// 糸を引く父。画面の左はし、みんなの後ろ
export function drawFather(ctx, st) {
  ctx.save();
  ctx.translate(62, 470);
  ctx.rotate(-0.1 * st.pull + (st.pull > 0.6 ? Math.sin(st.t * 40) * 0.006 : 0));
  drawArt(ctx, "npc_father_ito", 0, 0, 158, st.flipFather);
  ctx.restore();
}

// ---- 戦いの前と後の、しまいの浜 ----
const OKI = { x: 1326, y: 88, w: 482, h: 428, sea: 398 }; // 沖にいるイサリ。sea＝海面の高さ
const mark = {}; // 旗が立ってからの時間を数える
export const since = (flags, f, t) => {
  if (!flags[f]) delete mark[f];
  else if (mark[f] === undefined) mark[f] = t;
  return flags[f] ? t - mark[f] : -1;
};
const yaw = (v) => {
  const u = Math.max(0, Math.min(1, v));
  return u * u * (3 - 2 * u);
};
// 戦いのあと：イサリが口を開け、飲まれた日々が、水になって砂の上へあふれる。奥に、家の窓の灯が1つ
function kuchi(ctx, s, mado, t) {
  want("isa_7a");
  want("mu_kaitate"); // このあと、ナギが突いていく櫂
  const im = ART.isa_7a;
  const de = yaw(s / 2.4);
  const w = OKI.w * 1.2; // 沖にいる時より、近い
  const h = OKI.h * 1.2;
  const x = 1190 + (1 - de) * 220;
  const y = 40 + Math.sin(t * 0.7) * 3;
  if (im) {
    ctx.save();
    ctx.globalAlpha = de;
    ctx.drawImage(im, x, y, w, h);
    ctx.restore();
  }
  const mx = x + 0.405 * w;
  const my = y + 0.53 * h;
  if (mado >= 0) {
    // 町の灯が流れ出て、窓の灯だけが残る
    const a = yaw(mado / 1.6);
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(0.62, 1.06);
    const q = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.25 * w);
    q.addColorStop(0, `rgba(9,12,26,${0.97 * a})`);
    q.addColorStop(0.62, `rgba(9,12,26,${0.95 * a})`);
    q.addColorStop(1, "rgba(9,12,26,0)");
    ctx.fillStyle = q;
    ctx.fillRect(-0.26 * w, -0.26 * w, 0.52 * w, 0.52 * w);
    ctx.restore();
    const f = yaw((mado - 0.7) / 1.4) * (0.94 + 0.06 * Math.sin(t * 6));
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(mx, my - 4, 0, mx, my - 4, 92);
    g.addColorStop(0, `rgba(255,190,104,${0.62 * f})`);
    g.addColorStop(1, "rgba(255,150,70,0)");
    ctx.fillStyle = g;
    ctx.fillRect(mx - 92, my - 96, 184, 184);
    ctx.restore();
    ctx.globalAlpha = f;
    ctx.fillStyle = "#3a2a24";
    ctx.fillRect(mx - 13, my - 20, 26, 32);
    ctx.fillStyle = "#ffd98a";
    for (const [a1, b1] of [[-10, -17], [1.5, -17], [-10, -2.5], [1.5, -2.5]]) ctx.fillRect(mx + a1, my + b1, 8.5, 11.5);
    ctx.globalAlpha = 1;
  }
  // 口から砂へ落ちて、左へ走る水
  const r = yaw((s - 0.9) / 1.2);
  if (r <= 0) return;
  const saki = 1560 - Math.max(0, s - 1.1) * 380; // 水の先
  ctx.save();
  const hi = (Y) => saki + (Y - 560) * 0.5 + 26 * Math.sin(Y * 0.047 + t * 1.1) + 13 * Math.sin(Y * 0.13 - t * 1.7);
  const g = ctx.createLinearGradient(0, 552, 0, 800);
  g.addColorStop(0, `rgba(58,98,162,${0.1 * r})`);
  g.addColorStop(0.18, `rgba(48,92,164,${0.62 * r})`);
  g.addColorStop(1, `rgba(30,64,130,${0.74 * r})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(1700, 552);
  for (let Y = 552; Y <= 806; Y += 6) ctx.lineTo(hi(Y), Y);
  ctx.lineTo(1700, 806);
  ctx.closePath();
  ctx.fill();
  ctx.lineCap = "round";
  for (const [d, lw, c] of [[0, 5, 0.75], [16, 2.4, 0.42], [40, 1.6, 0.26]]) {
    ctx.strokeStyle = `rgba(232,244,255,${c * r})`;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let Y = 556; Y <= 806; Y += 6) ctx[Y === 556 ? "moveTo" : "lineTo"](hi(Y) + d + 5 * Math.sin(Y * 0.09 + t * 2 + d), Y);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) { // 流れの筋
    const Y = 566 + ((i * 37) % 226);
    const u = (t * (0.28 + (i % 5) * 0.03) + i * 0.137) % 1;
    const X = 1680 - u * 1500;
    if (X < hi(Y) + 20) continue;
    ctx.strokeStyle = `rgba(214,234,255,${0.6 * r * Math.sin(u * Math.PI)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(X, Y);
    ctx.lineTo(X + 46 + (i % 4) * 18, Y + Math.sin(i + t) * 2);
    ctx.stroke();
  }
  ctx.restore();
}
export function drawHama(ctx, cam, flags, t) {
  ctx.save();
  ctx.translate(-cam, 0);
  if (!flags.x_nekiri) {
    const aku = since(flags, "x_isari", t); // 口を開けて、暗がりから出てくる
    if (aku >= 0) kuchi(ctx, aku, since(flags, "x_mado", t), t);
    // 暗がりの灯。来た時から、ずっとある
    const x = 1522 + Math.sin(t * 0.6) * 7;
    const y = 318 + Math.sin(t * 0.83 + 1) * 4;
    const k = (0.86 + 0.09 * Math.sin(t * 5.1) + 0.05 * Math.sin(t * 11.3)) * (aku < 0 ? 1 : Math.max(0, 1 - aku / 1.2));
    ctx.globalCompositeOperation = "lighter";
    for (const [r, a] of [[92, 0.3], [30, 0.6], [8, 1]]) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(255,${r < 10 ? 240 : 190},${r < 10 ? 206 : 110},${a * k})`);
      g.addColorStop(1, "rgba(255,140,60,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = "source-over";
    // 父の手から、闇の奥へのびる糸
    ctx.lineCap = "round";
    const hum = Math.sin(t * 31) * 0.7 * Math.max(0, Math.sin(t * 0.7));
    for (const [w, c] of [[5, "rgba(170,208,255,0.16)"], [1.8, "rgba(246,250,255,0.86)"]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(1346, 566);
      ctx.quadraticCurveTo(1452, 552 + hum * 4, 1620, 452);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  // 海が戻ったあと：灯の消えたイサリが、口を開けたまま、沖にいる。目を閉じて、しずかに沈む
  const im = ART.isa_7a;
  want("isa_7a");
  const s = since(flags, "x_shizumu", t);
  const me = since(flags, "x_me", t);
  const down = s < 0 ? 0 : Math.min(1, s / 6.5);
  if (im && down < 1) {
    const { x, y, w, h, sea } = OKI;
    const dy = down * down * (3 - 2 * down) * (sea - y) + Math.sin(t * 0.7) * 3;
    ctx.beginPath();
    ctx.rect(x - 60, 0, 700, sea + Math.sin(t * 1.3) * 1.5);
    ctx.save();
    ctx.clip();
    ctx.globalAlpha = 0.94;
    ctx.drawImage(im, x, y + dy, w, h);
    // 食べた物は、もう口の中に無い（町の灯を消す）
    const mx = x + 0.405 * w;
    const my = y + dy + 0.53 * h;
    ctx.save();
    ctx.translate(mx, my);
    ctx.scale(0.62, 1.06);
    const q = ctx.createRadialGradient(0, 0, 0, 0, 0, 0.25 * w);
    q.addColorStop(0, "rgba(9,12,26,0.97)");
    q.addColorStop(0.62, "rgba(9,12,26,0.95)");
    q.addColorStop(1, "rgba(9,12,26,0)");
    ctx.fillStyle = q;
    ctx.fillRect(-0.26 * w, -0.26 * w, 0.52 * w, 0.52 * w);
    ctx.restore();
    if (me >= 0) {
      ctx.globalAlpha = Math.min(1, me / 0.7);
      ctx.fillStyle = "#1a2238";
      ctx.beginPath();
      ctx.ellipse(x + 0.446 * w, y + dy + 0.232 * h, 0.036 * w, 0.03 * h, 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(120,146,196,0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x + 0.446 * w, y + dy + 0.232 * h, 0.034 * w, 0.018 * h, 0.05, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
    ctx.restore();
    // 水ぎわの波と、映り
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 7; i++) {
      const u = (t * 0.16 + i / 7) % 1;
      ctx.strokeStyle = `rgba(150,190,240,${0.3 * (1 - u) * (1 - down * 0.4)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x + w * 0.42, sea + 4 + u * 26, w * (0.3 + 0.3 * u), 2 + 9 * u, 0, 0.1, Math.PI - 0.1);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  // 投げ入れた、握り飯
  const n = since(flags, "x_nage", t);
  if (n >= 0.3 && n < 1.8) {
    const u = (n - 0.3) / 1.5;
    const x = 1112 + (OKI.x + 0.3 * OKI.w - 1112) * u;
    const y = 520 + (306 - 520) * u - 190 * Math.sin(Math.PI * u);
    const k = 1.75 - 0.85 * u;
    ctx.translate(x, y);
    ctx.rotate(u * 6.6);
    ctx.scale(k, k);
    ctx.lineJoin = "round";
    ctx.fillStyle = "#faf7ee";
    ctx.strokeStyle = "#23263a";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-3, -11);
    ctx.quadraticCurveTo(0, -13, 3, -11);
    ctx.lineTo(12, 5);
    ctx.quadraticCurveTo(13, 10, 8, 10);
    ctx.lineTo(-8, 10);
    ctx.quadraticCurveTo(-13, 10, -12, 5);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = "rgba(150,164,200,0.5)";
    ctx.fillRect(-9, 7, 18, 2);
    ctx.fillStyle = "#27332d";
    ctx.fillRect(-4, 4, 8, 6);
  }
  ctx.restore();
}

// 父のせりふ（灯が明るくなった時・糸を引いた時）
const GLOW_SAY = ["見るな。背を向けて、待て。", "まだだ。見るな。", "腹が減ってるだけだ。……待て。", "待て。"];
const OPEN_SAY = ["いまだ。打て！", "打て！", "食った物を、吐かせろ！"];
export function hear(st, e) {
  const say = (text, dur = 2600) => (st.tell = { text: "トウマ「" + text + "」", t: 0, dur });
  if (e.kind === "glow") {
    say(GLOW_SAY[Math.min(GLOW_SAY.length - 1, st.glows++)], 3600);
    st.voice = e.voice ? { text: e.voice, t: 0, dur: 4200 } : null;
  } else if (e.kind === "open") {
    say(OPEN_SAY[st.opens++ % OPEN_SAY.length]);
    st.voice = null;
  } else if (e.kind === "lure") {
    say("見たな。……足を、踏んばれ。");
    st.bite = 1;
    st.voice = null;
  } else if (e.kind === "water") say(e.level === 1 ? "潮だ。……戻ってきてるぞ。" : "あと、少しだ。");
}
