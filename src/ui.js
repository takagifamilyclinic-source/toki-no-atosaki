import { ERAS, ERA_NAME } from "./state.js";
import { canSwitch, WHY_TEXT } from "./era.js";
import { W, H } from "./data/world.js";

export const WATCH = { x: 1196, y: 76, r: 50 };
const MENU = { x: 880, y: 150, w: 370, row: 84 };

export function hitWatch(px, py) {
  return Math.hypot(px - WATCH.x, py - WATCH.y) <= WATCH.r + 8;
}

export function hitMenu(px, py) {
  for (let i = 0; i < ERAS.length; i++) {
    const y = MENU.y + i * MENU.row;
    if (
      px >= MENU.x &&
      px <= MENU.x + MENU.w &&
      py >= y &&
      py <= y + MENU.row - 10
    )
      return ERAS[i];
  }
  return null;
}

function wrap(ctx, text, maxW) {
  const lines = [];
  let line = "";
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxW && line) {
      lines.push(line);
      line = ch;
    } else line += ch;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawWatch(ctx, s, t) {
  ctx.fillStyle = "rgba(20,30,45,0.75)";
  ctx.beginPath();
  ctx.arc(WATCH.x, WATCH.y, WATCH.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#e8c56a";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = "#8fd3ee";
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let i = 0; i <= 20; i++) {
    const x = WATCH.x - 30 + i * 3;
    const y = WATCH.y + 6 + Math.sin(i * 0.6 + t * 2) * 6;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "18px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(ERA_NAME[s.era], WATCH.x, WATCH.y - 14);
}

export function drawMenu(ctx, s) {
  ctx.font = "26px sans-serif";
  for (let i = 0; i < ERAS.length; i++) {
    const era = ERAS[i];
    const y = MENU.y + i * MENU.row;
    const c = canSwitch(s, era);
    const known = s.visited.includes(era);
    ctx.fillStyle = c.ok ? "rgba(20,30,45,0.9)" : "rgba(20,30,45,0.6)";
    ctx.beginPath();
    ctx.roundRect(MENU.x, y, MENU.w, MENU.row - 10, 14);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = c.ok ? "#fff" : "#9aa5b1";
    ctx.fillText(known ? ERA_NAME[era] : "？？？", MENU.x + 22, y + 34);
    ctx.font = "18px sans-serif";
    ctx.fillStyle = c.ok ? "#8fd3ee" : "#9aa5b1";
    ctx.fillText(c.ok ? "ここから渡る" : WHY_TEXT[c.why], MENU.x + 22, y + 60);
    ctx.font = "26px sans-serif";
  }
}

export function drawSay(ctx, view, t) {
  const x = 60;
  const y = 500;
  const w = W - 120;
  const h = 190;
  ctx.fillStyle = "rgba(16,22,34,0.88)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = "left";
  let ty = y + 50;
  if (view.who) {
    ctx.fillStyle = "#e8c56a";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(view.who, x + 30, ty);
    ty += 42;
  } else ty += 10;
  ctx.fillStyle = "#fff";
  ctx.font = "30px sans-serif";
  for (const line of wrap(ctx, view.text, w - 70).slice(0, 3)) {
    ctx.fillText(line, x + 30, ty);
    ty += 42;
  }
  if (Math.sin(t * 6) > 0) {
    ctx.fillStyle = "#8fd3ee";
    ctx.beginPath();
    ctx.moveTo(x + w - 50, y + h - 34);
    ctx.lineTo(x + w - 26, y + h - 34);
    ctx.lineTo(x + w - 38, y + h - 18);
    ctx.fill();
  }
}

// 選択肢。問いの下に、押せる札を縦に並べる
function choiceRect(view, i) {
  const n = view.opts.length;
  const h = 92;
  const gap = 26;
  const top = 330 - ((n - 2) * (h + gap)) / 2;
  return { x: W / 2 - 300, y: top + i * (h + gap), w: 600, h };
}

export function hitChoice(view, px, py) {
  for (let i = 0; i < view.opts.length; i++) {
    const r = choiceRect(view, i);
    if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return i;
  }
  return -1;
}

export function drawChoice(ctx, view) {
  ctx.fillStyle = "rgba(8,12,22,0.55)";
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "bold 36px sans-serif";
  ctx.fillText(view.prompt, W / 2, 250);
  for (let i = 0; i < view.opts.length; i++) {
    const r = choiceRect(view, i);
    ctx.fillStyle = "rgba(16,22,34,0.94)";
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 18);
    ctx.fill();
    ctx.strokeStyle = "#e8c56a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "34px sans-serif";
    ctx.fillText(view.opts[i][0], W / 2, r.y + r.h / 2 + 12);
  }
}

export function drawToast(ctx, text) {
  ctx.font = "26px sans-serif";
  ctx.textAlign = "center";
  const tw = ctx.measureText(text).width + 50;
  ctx.fillStyle = "rgba(16,22,34,0.85)";
  ctx.beginPath();
  ctx.roundRect(W / 2 - tw / 2, 40, tw, 54, 14);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(text, W / 2, 76);
}

export function drawLabel(ctx, text, version) {
  ctx.font = "22px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(16,22,34,0.6)";
  const tw = ctx.measureText(text).width + 30;
  ctx.beginPath();
  ctx.roundRect(24, 24, tw, 40, 10);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(text, 39, 52);
  ctx.font = "14px sans-serif";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("v" + version, 12, H - 10);
}

export const TITLE_BTN = {
  cont: { x: W / 2 - 180, y: 400, w: 360, h: 76, label: "つづきから" },
  fresh: { x: W / 2 - 180, y: 500, w: 360, h: 76, label: "はじめから" },
};

export function hitBtn(b, px, py) {
  return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
}

export function drawTitle(ctx, t, canContinue, version, confirmFresh, art) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#22324e");
  g.addColorStop(0.6, "#c9774a");
  g.addColorStop(1, "#f0b060");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const has = art && art(ctx);
  if (!has) {
    ctx.fillStyle = "rgba(20,24,40,0.6)";
    ctx.fillRect(0, 560, W, 160);
  } else {
    const sh = ctx.createLinearGradient(0, 0, 0, H);
    sh.addColorStop(0, "rgba(10,14,28,0.55)");
    sh.addColorStop(0.45, "rgba(10,14,28,0)");
    sh.addColorStop(1, "rgba(10,14,28,0.5)");
    ctx.fillStyle = sh;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.7)";
  ctx.shadowBlur = 18;
  ctx.fillStyle = "#fff";
  ctx.font = "bold 96px serif";
  ctx.fillText("刻のあとさき", W / 2, 190);
  ctx.font = "26px serif";
  ctx.fillText("序章　父のいない朝", W / 2, 244);
  ctx.shadowBlur = 0;
  for (const key of ["cont", "fresh"]) {
    if (key === "cont" && !canContinue) continue;
    const b = TITLE_BTN[key];
    const label = confirmFresh ? (key === "cont" ? "はい、はじめから" : "やめる") : b.label;
    ctx.fillStyle = "rgba(16,22,34,0.8)";
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 18);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "34px sans-serif";
    ctx.fillText(label, W / 2, b.y + 50);
  }
  if (confirmFresh) {
    ctx.font = "26px sans-serif";
    ctx.fillStyle = "#fff";
    ctx.fillText("いまの記録は消えます。はじめからにしますか？", W / 2, 370);
  }
  ctx.font = "14px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("v" + version, 12, H - 10);
}
