// 合体技の演出。一人ひとりの色と形（MOTIF）を順に重ねるので、組み合わせで見た目が変わる。
export const TINT = { nagi: "120,200,255", sayo: "255,196,110", hayase: "240,200,140", ganji: "205,216,230", migiwa: "140,240,215", tsugumi: "228,176,255", homura: "255,128,56", touma: "255,206,128" };
// 踏みこまずに、その場から打つ人
export const SHOOT = new Set(["sayo", "tsugumi"]);

export const LINK = { band: 820, gap: 250, swing: 300, last: 230, tail: 430 };

// 連携の段取り：ids の順に踏みこみ、最後に全員で決める。aim＝相手の手前（無ければその場で行う）
export function linkPlan(ids, aim) {
  let m = 0;
  const near = ids.filter((id) => aim && !SHOOT.has(id)).length;
  const runs = ids.map((id, k) => {
    const start = LINK.band - 40 + k * LINK.gap;
    const run = { id, start, hit: start + LINK.swing, tx: null, ty: 0 };
    if (aim && !SHOOT.has(id)) {
      run.tx = aim.x - (near - 1 - m) * 78;
      run.ty = aim.y + (m % 2 ? 20 : -12);
      m += 1;
    }
    return run;
  });
  const at = runs[runs.length - 1].hit + LINK.last;
  return { runs, band: LINK.band, at, dur: at + LINK.tail };
}
// 踏みこみの進みぐあい（0→1→0）
export function runRate(run, st) {
  const u = st.t - run.start;
  if (u <= 0) return 0;
  if (st.t < st.at + 150) return 1 - (1 - Math.min(1, u / 210)) ** 3;
  return Math.max(0, 1 - (st.t - st.at - 150) / 250);
}
// 連携のときの攻撃のコマ：自分の番で1度振り、締めでもう1度振る
export function runCel(run, st) {
  const u = st.t - run.start;
  if (u <= 0) return -1;
  if (u < LINK.swing) return Math.min(5, Math.floor((u / LINK.swing) * 6));
  const left = st.at - st.t;
  if (left <= 0) return -left < 60 ? 6 : -left < 160 ? 7 : -left < 300 ? 8 : 9;
  if (left < 130) return left < 60 ? 5 : 4;
  const v = st.t - run.hit;
  return v < 60 ? 6 : v < 140 ? 7 : 8;
}

// 三日月の太刀筋
export function crescent(ctx, x, y, r, a0, a1, w, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  const n = 18;
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  for (let i = n; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / n;
    const q = r - w * Math.sin((Math.PI * i) / n);
    ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  ctx.closePath();
  ctx.fill();
}
const rgba = (id, a) => `rgba(${TINT[id] || "255,255,255"},${Math.max(0, Math.min(1, a))})`;
const white = (a) => `rgba(255,255,255,${Math.max(0, Math.min(1, a))})`;
function glow(ctx, x, y, r, id, a) {
  if (r <= 0 || a <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(id, a));
  g.addColorStop(1, rgba(id, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// k: 0→1。x,y＝当たる所、gy＝地面、from＝打つ人のいる所
const MOTIF = {
  // 青い太刀筋と、水しぶき
  nagi(ctx, f, k) {
    const q = Math.min(1, k * 4);
    const a = 1 - k * 1.25;
    crescent(ctx, f.x - 40, f.y, 165, -1.5, -1.5 + 2.7 * q, 46 * (1 - k * 0.6), rgba("nagi", a));
    crescent(ctx, f.x - 40, f.y, 158, -1.4, -1.4 + 2.5 * q, 20 * (1 - k), white(a));
    for (let i = 0; i < 18; i++) {
      const v = 160 + ((i * 53) % 150);
      const an = -1.35 + (i / 18) * 1.9;
      const x = f.x + 60 + Math.cos(an) * v * k * 1.5;
      const y = f.y + Math.sin(an) * v * k * 1.5 + 240 * k * k;
      ctx.fillStyle = i % 3 ? rgba("nagi", 1 - k) : white(1 - k);
      ctx.beginPath();
      ctx.arc(x, y, 3 + (i % 4) * 1.6 * (1 - k), 0, Math.PI * 2);
      ctx.fill();
    }
  },
  // 光の矢が3本、弧をえがいて集まる
  sayo(ctx, f, k) {
    for (let i = 0; i < 3; i++) {
      const q = Math.min(1, Math.max(0, k * 3.6 - i * 0.28));
      if (q <= 0) continue;
      const sx = f.from.x + 40;
      const sy = f.from.y - 84;
      const px = (u) => sx + (f.x - sx) * u;
      const py = (u) => sy + (f.y - sy) * u - Math.sin(u * Math.PI) * (40 + i * 62);
      if (q < 1) {
        const b = Math.max(0, q - 0.3);
        ctx.lineCap = "round";
        for (const [w, c] of [[13, rgba("sayo", 0.5)], [5, white(0.95)]]) {
          ctx.strokeStyle = c;
          ctx.lineWidth = w;
          ctx.beginPath();
          for (let u = 0; u <= 6; u++) ctx.lineTo(px(b + ((q - b) * u) / 6), py(b + ((q - b) * u) / 6));
          ctx.stroke();
        }
      } else glow(ctx, f.x, f.y - 20 + i * 20, 130 * Math.min(1, k * 2), "sayo", 0.8 * (1 - k));
    }
    if (k > 0.3)
      for (let i = 0; i < 12; i++) {
        const an = (i / 12) * Math.PI * 2;
        const r = 40 + (k - 0.3) * 230;
        ctx.strokeStyle = rgba("sayo", 1.2 - k * 1.2);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(f.x + Math.cos(an) * r, f.y + Math.sin(an) * r);
        ctx.lineTo(f.x + Math.cos(an) * (r + 26), f.y + Math.sin(an) * (r + 26));
        ctx.stroke();
      }
  },
  // 地面が割れて、石のかけらが飛ぶ
  hayase(ctx, f, k) {
    const q = Math.min(1, k * 4);
    ctx.strokeStyle = rgba("hayase", 1 - k);
    ctx.lineWidth = 7 * (1 - k) + 1;
    for (let i = 0; i < 7; i++) {
      const an = -0.35 + i * 0.62;
      ctx.beginPath();
      ctx.moveTo(f.x, f.gy);
      ctx.lineTo(f.x + Math.cos(an) * 100 * q, f.gy + Math.sin(an) * 26 * q);
      ctx.lineTo(f.x + Math.cos(an + 0.16) * 200 * q, f.gy + Math.sin(an + 0.16) * 46 * q);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(f.x, f.gy, 230 * Math.sqrt(k), 58 * Math.sqrt(k), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    for (let i = 0; i < 16; i++) {
      const vx = ((i * 97) % 440) - 220;
      const x = f.x + vx * k * 1.25;
      const y = f.gy - (260 + ((i * 61) % 240)) * k + 560 * k * k;
      const r = 7 + (i % 5) * 4;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i + k * 7);
      ctx.fillStyle = `rgba(${i % 2 ? "120,104,92" : "168,150,130"},${Math.max(0, 1.3 - k * 1.4)})`;
      ctx.fillRect(-r / 2, -r / 2, r, r * 0.8);
      ctx.restore();
    }
  },
  // 石垣が、地面からせり上がる
  ganji(ctx, f, k) {
    ctx.globalCompositeOperation = "source-over";
    const a = Math.min(1, 3 * (1 - k));
    for (let c = -2; c <= 2; c++) {
      const up = Math.min(1, Math.max(0, k * 5 - Math.abs(c) * 0.3));
      const rows = 4 - Math.abs(c);
      for (let r = 0; r < rows; r++) {
        const w = 58;
        const h = 40;
        const x = f.x + c * w - w / 2 + (r % 2 ? 8 : 0);
        const y = f.gy + 14 - (r + 1) * h * up + Math.abs(c) * 3;
        ctx.fillStyle = `rgba(${["104,112,124", "128,136,148", "90,98,112"][(r + c + 6) % 3]},${a})`;
        ctx.fillRect(x, y, w - 3, h - 3);
        ctx.fillStyle = `rgba(226,234,244,${a * 0.6})`;
        ctx.fillRect(x, y, w - 3, 5);
      }
    }
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, f.x, f.gy, 240 * Math.sqrt(k), "ganji", 0.5 * (1 - k));
  },
  // 帆を打つ風：左右の刃が交わり、風の線が走る
  migiwa(ctx, f, k) {
    const q = Math.min(1, k * 4);
    const a = 1 - k * 1.2;
    crescent(ctx, f.x - 70, f.y - 10, 170, -1.1, -1.1 + 2.2 * q, 34 * (1 - k * 0.5), rgba("migiwa", a));
    crescent(ctx, f.x + 70, f.y - 10, 170, Math.PI + 1.1, Math.PI + 1.1 - 2.2 * q, 34 * (1 - k * 0.5), rgba("migiwa", a));
    ctx.lineCap = "round";
    for (let i = 0; i < 12; i++) {
      const y = f.y - 130 + i * 24;
      const x = f.x - 420 + k * 760 + ((i * 131) % 230);
      ctx.strokeStyle = i % 3 ? rgba("migiwa", 0.7 * a) : white(0.7 * a);
      ctx.lineWidth = 2 + (i % 3) * 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 70, y - 14, x + 150, y);
      ctx.stroke();
    }
  },
  // 鐘の音の輪が、手もとから広がる
  tsugumi(ctx, f, k) {
    for (let i = 0; i < 4; i++) {
      const q = k * 1.35 - i * 0.14;
      if (q <= 0 || q > 1.2) continue;
      const x = f.from.x + 60 + (f.x - f.from.x - 60) * Math.min(1, q * 1.5);
      const y = f.from.y - 70 + (f.y - f.from.y + 70) * Math.min(1, q * 1.5);
      const r = 34 + 210 * q;
      ctx.strokeStyle = i % 2 ? white(0.9 - q) : rgba("tsugumi", 1.1 - q);
      ctx.lineWidth = 9 * (1.1 - q) + 1;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.62, r, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    glow(ctx, f.x, f.y, 190 * Math.min(1, k * 2), "tsugumi", 0.55 * (1 - k));
  },
  // 長い竿の鉤が上から掛かり、手前へ引きはがす。鉤の先に、灯の色が残る
  touma(ctx, f, k) {
    const q = Math.min(1, k * 3.2);
    const pull = Math.max(0, Math.min(1, (k - 0.3) * 3));
    const a = Math.max(0, 1 - Math.max(0, k - 0.45) * 1.9);
    const hx = f.x + 70 - 190 * pull;
    const hy = f.y - 190 + 150 * q + 36 * pull;
    const sx = f.from.x + 30;
    const sy = f.from.y - 96;
    ctx.lineCap = "round";
    for (const [w, c] of [[15, rgba("touma", 0.45 * a)], [5, white(0.9 * a)]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(sx + (hx - sx) * 0.35, sy + (hy - sy) * 0.35 - 40 * (1 - q));
      ctx.lineTo(hx, hy);
      ctx.arc(hx - 4, hy + 30, 30, -Math.PI / 2, Math.PI * 0.72);
      ctx.stroke();
    }
    crescent(ctx, f.x - 10, f.y - 20, 175, -0.5, -0.5 + 2.6 * q, 40 * (1 - k * 0.7), rgba("touma", a));
    glow(ctx, hx, hy + 30, 130 * q, "touma", 0.6 * a);
    // 引いた跡に、灯の粉がこぼれる
    for (let i = 0; i < 18; i++) {
      const u = ((i * 37) % 100) / 100;
      ctx.fillStyle = i % 3 ? rgba("touma", a * (1 - u * 0.4)) : white(a);
      ctx.fillRect(hx + u * 210 * pull + Math.sin(i * 2.1) * 26, hy + 20 + u * 60 + (60 + ((i * 29) % 70)) * k * k, 5, 5);
    }
  },
  // 火の柱
  homura(ctx, f, k) {
    const up = Math.min(1, k * 4);
    const a = Math.min(1, 2.2 * (1 - k));
    for (let i = 0; i < 3; i++) {
      const w = (70 - i * 20) * (1 + 0.12 * Math.sin(k * 40 + i));
      const h = (330 - i * 40) * up;
      const g = ctx.createLinearGradient(0, f.gy, 0, f.gy - h);
      g.addColorStop(0, i === 2 ? white(a) : rgba(i ? "sayo" : "homura", a));
      g.addColorStop(1, "rgba(255,80,20,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(f.x - w, f.gy);
      for (let s = 0; s <= 8; s++) ctx.lineTo(f.x - w * (1 - (s / 8) ** 2) + Math.sin(k * 26 + s * 1.3 + i) * 9, f.gy - (h * s) / 8);
      for (let s = 8; s >= 0; s--) ctx.lineTo(f.x + w * (1 - (s / 8) ** 2) + Math.sin(k * 26 + s * 1.1 + i * 2) * 9, f.gy - (h * s) / 8);
      ctx.fill();
    }
    glow(ctx, f.x, f.gy - 30, 210, "homura", 0.55 * (1 - k));
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 ? rgba("homura", 1 - k) : rgba("sayo", 1 - k);
      ctx.fillRect(f.x - 110 + ((i * 47) % 220) + Math.sin(k * 9 + i) * 12, f.gy - ((k * 380 + i * 43) % 360), 5, 8);
    }
  },
};
export function drawMotif(ctx, f, k) {
  const m = MOTIF[f.id];
  if (!m) return;
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "lighter";
  m(ctx, f, k);
  ctx.globalCompositeOperation = "source-over";
}
