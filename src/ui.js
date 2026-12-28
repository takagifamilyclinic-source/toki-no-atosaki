import { ERAS, ERA_NAME } from "./state.js";
import { canSwitch, WHY_TEXT } from "./era.js";
import { W, H } from "./data/world.js";
import { wrapText } from "./wrap.js";
import { HL, nuru } from "./haba.js";
import { KAO_W, drawKao, kaoOf } from "./kao.js";
import { kaku } from "./ji.js";
import { drawShina } from "./shina.js";

export const WATCH = { x: 1196, y: 76, r: 50 };
const MENU = { x: 880, y: 150, w: 370, row: 78 };

export function hitWatch(px, py) {
  return Math.hypot(px - WATCH.x, py - WATCH.y) <= WATCH.r + 8;
}

// 月盤の一覧の、押せる行（コントローラで選ぶときに使う）
export function menuRects() {
  return ERAS.map((e, i) => ({
    x: MENU.x,
    y: MENU.y + i * MENU.row,
    w: MENU.w,
    h: MENU.row - 10,
  }));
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

// 折り返しは、文ごとに1回だけ決めて覚えておく
const FOLDED = new Map();
function wrap(ctx, text, maxW) {
  const key = ctx.font + maxW + text;
  let lines = FOLDED.get(key);
  if (!lines) {
    lines = wrapText(text, (v) => ctx.measureText(v).width, maxW);
    if (FOLDED.size > 60) FOLDED.clear();
    FOLDED.set(key, lines);
  }
  return lines;
}

export function drawWatch(ctx, s, t, name = ERA_NAME[s.era]) {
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
  ctx.textAlign = "center";
  kaku(ctx, name, WATCH.x, WATCH.y - 13, 78, 23, 18);
}

export function drawMenu(ctx, s) {
  ctx.font = "26px sans-serif";
  for (let i = 0; i < ERAS.length; i++) {
    const era = ERAS[i];
    const y = MENU.y + i * MENU.row;
    const c = canSwitch(s, era);
    const known = s.visited.includes(era);
    ctx.fillStyle = c.ok ? "rgba(20,30,45,0.94)" : "rgba(38,46,58,0.86)";
    ctx.beginPath();
    ctx.roundRect(MENU.x, y, MENU.w, MENU.row - 10, 14);
    ctx.fill();
    ctx.textAlign = "left";
    ctx.fillStyle = c.ok ? "#fff" : "#c8d0d9";
    ctx.fillText(known ? ERA_NAME[era] : "？？？", MENU.x + 22, y + 34);
    ctx.fillStyle = c.ok ? "#8fd3ee" : "#c8d0d9";
    kaku(ctx, c.ok ? "▶ 押して渡る" : WHY_TEXT[c.why], MENU.x + 22, y + 60, MENU.w - 40, 21, 15);
    ctx.font = "26px sans-serif";
  }
}

// 話し手の色（名札の帯）
const WHO_COLOR = {
  てびき: "#e8c56a",
  ホムラ: "#d08a3a",
  灰をかく子: "#d08a3a",
  ウルイ: "#a08a6a",
  そりを引く女: "#a08a6a",
  オモリ: "#7a8a9a",
  錘を持った年寄り: "#7a8a9a",
  都の人: "#b0a890",
  ミギワ: "#b8902a",
  ツグミ: "#b0707e",
  ハカリ: "#5a6a8a",
  島の長: "#8a6a4a",
  石工の頭: "#7a7a7a",
  弓師: "#6a5a3a",
  ナズナ: "#a06a5a",
  若い母親: "#a06a5a",
  ナズナの子: "#c08a60",
  タガネ: "#8a7a5a",
  若い石工: "#8a7a5a",
  塔の棟梁: "#a05a2a",
  スミ: "#4a4a6a",
  墨を持った娘: "#4a4a6a",
  カジカ: "#8a3b34",
  鯱党の頭目: "#6a3b5a",
  ナギ: "#2f6fd0",
  サヨ: "#e0603a",
  ハヤセ: "#3f8a4f",
  ガンジ: "#7d8590",
  トウマ: "#3d5a80",
  若いトウマ: "#3d5a80",
  父: "#3d5a80",
  セリ: "#a8587a",
  若いセリ: "#a8587a",
  母: "#a8587a",
  ミサゴ: "#5a7a8a",
  ウロ: "#6a6a8a",
  鐘撞きの女: "#a87a3a",
  炊き出しの女: "#a87a3a",
  ヒワ: "#5a8a9a",
  若者: "#8a8a5a",
  浜の子: "#c8923a",
  漁師のおやじ: "#4a7a9a",
  よろず屋: "#8a6a3a",
  網を繕うばあさん: "#7a6a9a",
  社のおばば: "#7a5a3a",
  検め役: "#3a5a8a",
  酒場のおやじ: "#a06a3a",
  渚の子: "#a8823a",
  渡りの年寄り: "#8a8a4a",
};

// 窓の横の形。顔の分だけ左右へ広げる。横に長い画面では、文字の幅は顔が有っても無くても同じ 1044
export const MOJI_W = 1044;
export function sayMado(hl = HL) {
  const w = Math.min(MOJI_W + 96 + KAO_W, W - 40 + 2 * hl);
  return { x: (W - w) / 2, w, moji: Math.min(MOJI_W, w - 96 - KAO_W) }; // moji＝顔が有る時の、文字の幅
}

// movie＝一枚絵の上（顔を、窓の中に収まる大きさにする）
// 手に入れた物の絵。「〜を手に入れた。」が出ているあいだ、窓の上に静かに浮かべる
export function drawMorau(ctx, view, t) {
  const L = view.shina;
  if (!L || !L.length) return;
  const o = [0, 148, 132, 116, 104, 92][Math.min(5, L.length)];
  const w = L.length * (o + 18) - 18;
  const cx = W / 2;
  const cy = 288;
  const k = Math.min(1, (view.age || 0) / 320);
  ctx.save();
  // うしろを、まるく暗くして、品を浮き立たせる
  ctx.translate(cx, cy);
  ctx.scale((w * 0.5 + 130) / 150, 1);
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 150);
  g.addColorStop(0, `rgba(8,14,28,${0.78 * k})`);
  g.addColorStop(0.55, `rgba(8,14,28,${0.55 * k})`);
  g.addColorStop(1, "rgba(8,14,28,0)");
  ctx.fillStyle = g;
  ctx.fillRect(-150, -150, 300, 300);
  ctx.restore();
  L.forEach((key, i) => {
    const m = Math.max(0, Math.min(1, ((view.age || 0) - i * 90) / 260));
    if (m <= 0) return;
    const e = 1 - (1 - m) ** 3;
    const x = cx - w / 2 + o / 2 + i * (o + 18);
    const y = cy + (1 - e) * 18 + Math.sin(t * 1.7 + i * 0.9) * 3;
    ctx.save();
    ctx.globalAlpha = e;
    ctx.globalCompositeOperation = "lighter";
    const h = ctx.createRadialGradient(x, y, 4, x, y, o * 0.72);
    const a = 0.26 + 0.05 * Math.sin(t * 2.3 + i);
    h.addColorStop(0, `rgba(255,226,150,${a})`);
    h.addColorStop(1, "rgba(255,226,150,0)");
    ctx.fillStyle = h;
    ctx.fillRect(x - o * 0.72, y - o * 0.72, o * 1.44, o * 1.44);
    ctx.globalCompositeOperation = "source-over";
    drawShina(ctx, key, x, y, o * (0.86 + 0.14 * e));
    ctx.restore();
  });
}

export function drawSay(ctx, view, t, movie = false) {
  const { x, w, moji } = sayMado();
  const kao = kaoOf(view);
  const yose = kao ? KAO_W : 0; // 顔の分、名札と文字を右へ寄せる
  const h = 178;
  if (view.shina) drawMorau(ctx, view, t);
  // 話し手が替わったときだけ、下からすっと出す
  const k = view.same ? 1 : Math.min(1, (view.age || 0) / 160);
  const ease = 1 - (1 - k) * (1 - k);
  const y = 512 + (1 - ease) * 22;
  ctx.save();
  ctx.globalAlpha = ease;
  // 窓：濃い藍の地に、内がわの細い金の線
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "rgba(22,32,52,0.94)");
  g.addColorStop(1, "rgba(10,14,24,0.96)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(232,197,106,0.85)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = "rgba(232,197,106,0.28)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x + 7, y + 7, w - 14, h - 14, 9);
  ctx.stroke();
  if (kao) {
    // 顔のうしろに、その人の色をうすく敷く
    const c = WHO_COLOR[view.who] || "#8a7a5a";
    const g = ctx.createLinearGradient(x + 8, 0, x + 8 + KAO_W + 150, 0);
    g.addColorStop(0, c + "78");
    g.addColorStop(0.5, c + "4a");
    g.addColorStop(1, c + "00");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x + 8, y + 8, w - 16, h - 16, 8);
    ctx.fill();
    drawKao(ctx, kao, view, x + 6, y, y + h - 7, t, movie);
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  // 名札：窓の左上にのせる
  if (view.who) {
    ctx.font = "bold 24px sans-serif";
    const nw = Math.max(120, ctx.measureText(view.who).width + 56);
    ctx.fillStyle = "rgba(10,14,24,0.97)";
    ctx.beginPath();
    ctx.roundRect(x + yose + 26, y - 24, nw, 44, 10);
    ctx.fill();
    ctx.strokeStyle = "rgba(232,197,106,0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = WHO_COLOR[view.who] || "#8a7a5a";
    ctx.beginPath();
    ctx.roundRect(x + yose + 36, y - 14, 8, 24, 3);
    ctx.fill();
    ctx.fillStyle = "#f3e2ad";
    ctx.fillText(view.who, x + yose + 54, y + 7);
  }
  // 本文。折り返しは全文で決めてから、出ている字数で切る（途中で行が動かない）
  const said = !!view.who;
  ctx.font = said ? "30px sans-serif" : "28px serif";
  ctx.fillStyle = said ? "#ffffff" : "#d5dbe6";
  const lines = wrap(ctx, view.text, kao ? moji : MOJI_W).slice(0, 3);
  let left = view.full ? Infinity : view.shown || 0;
  const lh = 44;
  let ty = y + (said ? 62 : 56) + ((3 - lines.length) * lh) / (said ? 3 : 2);
  for (const line of lines) {
    if (left <= 0) break;
    const chars = [...line];
    ctx.fillText(
      left >= chars.length ? line : chars.slice(0, left).join(""),
      x + yose + 48,
      ty,
    );
    left -= chars.length;
    ty += lh;
  }
  // 出しきったら、送りの印
  if (view.full) {
    const bob = Math.sin(t * 5) * 4;
    ctx.fillStyle = "#e8c56a";
    ctx.beginPath();
    ctx.moveTo(x + w - 44, y + h - 36 + bob);
    ctx.lineTo(x + w - 20, y + h - 36 + bob);
    ctx.lineTo(x + w - 32, y + h - 20 + bob);
    ctx.fill();
  }
  ctx.restore();
}

// 選択肢。問いの下に、押せる札を縦に並べる
export function choiceRect(view, i) {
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
  nuru(ctx);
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
    // 「本文（添え書き）」の形なら2行に分ける。長い文は札の幅に収める
    const label = view.opts[i][0];
    const cut = label.endsWith("）") ? label.indexOf("（") : -1;
    if (cut > 0) {
      ctx.font = "32px sans-serif";
      ctx.fillText(label.slice(0, cut), W / 2, r.y + 40, r.w - 40);
      ctx.fillStyle = "#e8c56a";
      ctx.font = "21px sans-serif";
      ctx.fillText(label.slice(cut + 1, -1), W / 2, r.y + 74, r.w - 40);
    } else {
      ctx.font = "34px sans-serif";
      ctx.fillText(label, W / 2, r.y + r.h / 2 + 12, r.w - 40);
    }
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

// 題名と副題（副題は2026-12-06に院長が選んだ）
export const TITLE_MAIN = "イーブンタイド";
export const TITLE_SUB = "切り捨てた明日を迎えにいく";

export const TITLE_BTN = {
  cont: { x: W / 2 - 180, y: 400, w: 360, h: 76, label: "つづきから" },
  fresh: { x: W / 2 - 180, y: 500, w: 360, h: 76, label: "はじめから" },
  eve: { x: W / 2 - 180, y: 600, w: 360, h: 62, label: "前の日から" }, // 支度の前へ戻る（控えがある時だけ）
};
// 確かめの文。はい＝上の札、やめる＝下の札
// 題の画面の右下。広い画面では HL だけ外へ寄せて描く（main.js）
export const HIKAE_BTN = { x: W - 24 - 212, y: 598, w: 212, h: 74 };
export function drawHikaeBtn(ctx, s, hi) {
  const b = HIKAE_BTN;
  ctx.fillStyle = "rgba(16,22,34,0.8)";
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 14);
  ctx.fill();
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff";
  ctx.font = "25px sans-serif";
  ctx.fillText("記録の控え", b.x + b.w / 2, b.y + 32);
  ctx.fillStyle = s.furui ? "#e8c56a" : "#b4c6d8"; // まだ・7日より前なら、金
  ctx.font = "20px sans-serif";
  ctx.fillText(s.t ? hi : "まだありません", b.x + b.w / 2, b.y + 60);
}

const ASK = {
  fresh: { q: "いまの記録は消えます。はじめからにしますか？", yes: "はい、はじめから" },
  nokoru: { q: "はじめからにしますか？", so: "いまの記録は、1つ前の記録として残ります。", yes: "はい、はじめから" },
  eve: { q: "いまの記録を、大潮の前の日へ戻します。いいですか？", yes: "はい、前の日から" },
};

export function hitBtn(b, px, py) {
  return px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
}

// ask＝確かめている札の名（fresh・eve）。無ければ null
export function drawTitle(ctx, t, canContinue, version, ask, art, hasEve = false, nokoru = false) {
  if (ask === "fresh" && nokoru) ask = "nokoru"; // 「はじめから」でも、いまの記録が残る時
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#22324e");
  g.addColorStop(0.6, "#c9774a");
  g.addColorStop(1, "#f0b060");
  ctx.fillStyle = g;
  nuru(ctx);
  const has = art && art(ctx);
  if (!has) {
    ctx.fillStyle = "rgba(20,24,40,0.6)";
    nuru(ctx, 560, 160);
  } else {
    const sh = ctx.createLinearGradient(0, 0, 0, H);
    sh.addColorStop(0, "rgba(10,14,28,0.55)");
    sh.addColorStop(0.45, "rgba(10,14,28,0)");
    sh.addColorStop(1, "rgba(10,14,28,0.5)");
    ctx.fillStyle = sh;
    nuru(ctx);
  }
  ctx.textAlign = "center";
  ctx.shadowColor = "rgba(0,0,0,0.7)";
  ctx.shadowBlur = 18;
  // 題名：上が白、下が淡い金。下に細い線と菱、その下に副題
  const tg = ctx.createLinearGradient(0, 100, 0, 200);
  tg.addColorStop(0, "#ffffff");
  tg.addColorStop(0.55, "#fff6dc");
  tg.addColorStop(1, "#e8c56a");
  ctx.fillStyle = tg;
  ctx.font = "bold 104px serif";
  ctx.fillText(TITLE_MAIN, W / 2, 186);
  ctx.shadowBlur = 8;
  ctx.fillStyle = "#e8c56a";
  ctx.fillRect(W / 2 - 300, 216, 280, 2);
  ctx.fillRect(W / 2 + 20, 216, 280, 2);
  ctx.save();
  ctx.translate(W / 2, 217);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#fff6dc";
  ctx.font = "34px serif";
  ctx.fillText(TITLE_SUB, W / 2, 268);
  ctx.shadowBlur = 0;
  for (const key of ["cont", "fresh", "eve"]) {
    if (key === "cont" && !canContinue) continue;
    if (key === "eve" && (!hasEve || ask)) continue;
    const b = TITLE_BTN[key];
    const label = ask ? (key === "cont" ? ASK[ask].yes : "やめる") : b.label;
    ctx.fillStyle = "rgba(16,22,34,0.8)";
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 18);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = key === "eve" ? "28px sans-serif" : "34px sans-serif";
    ctx.fillText(label, W / 2, b.y + (key === "eve" ? 41 : 50));
  }
  if (ask) {
    ctx.font = "26px sans-serif";
    ctx.fillStyle = "#fff";
    ctx.shadowColor = "rgba(0,0,0,0.85)";
    ctx.shadowBlur = 8;
    ctx.fillText(ASK[ask].q, W / 2, ASK[ask].so ? 340 : 366);
    if (ASK[ask].so) {
      ctx.font = "22px sans-serif";
      ctx.fillText(ASK[ask].so, W / 2, 376);
    }
    ctx.shadowBlur = 0;
  }
  ctx.font = "14px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText("v" + version, 12, H - 10);
}
