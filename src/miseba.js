// 動く見せ場（終章の地下）。背景のすぐ上、人の後ろに描く。drawScene から呼ぶ。
// 旗が立った時から数えて動かす：x_haneru 糸が跳ねる／x_tobi 飛びつく／x_suberu 引きずられる／x_kabe 壁を抜ける
import { drawArt, want } from "./art.js";
import { since } from "./isari.js";
import { shiftAt } from "./relief.js";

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

const FOOT = 586; // 人より少し奥。話のあいだも、足もとが窓に隠れない高さ
const LAMP = 530; // 芯の火の根もと
const WALL = 1188; // 糸の先の、壁の石
const WALL_Y = 452;
const TOBI = 0.42; // 飛びつくのにかかる秒
const HAND = [31, -33]; // 糸をつかむ手（足もとから）

// 糸の端が、床を走る（だんだん、ゆっくりに見せる）
const endX = (v) => LAMP + 24 + 318 * (1 - Math.exp(-Math.max(0, v) / 1.05));

let off = null;
// 壁の石が、水のようにへこむ。いま描いてある所を写し取り、輪ごとに伸び縮みさせて描き直す
function water(ctx, x, y, R, amp, t) {
  const m = ctx.getTransform();
  const d = Math.ceil(2 * R * m.a);
  if (!off) off = document.createElement("canvas");
  if (off.width !== d) off.width = off.height = d;
  const g = off.getContext("2d");
  g.clearRect(0, 0, d, d);
  g.drawImage(ctx.canvas, (x - R) * m.a + m.e, (y - R) * m.d + m.f, d, d, 0, 0, d, d);
  for (let r = R; r > 7; r -= 7) {
    const u = r / R;
    const k = 1 + amp * Math.sin(r * 0.13 - t * 10) * Math.sin(Math.PI * Math.min(1, u * 1.02)) - amp * 0.5 * (1 - u);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.8, r, 0, 0, PI2);
    ctx.clip();
    ctx.drawImage(off, x - R * k, y - R * k, 2 * R * k, 2 * R * k);
    ctx.restore();
  }
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.7 + i / 4) % 1;
    ctx.strokeStyle = `rgba(178,214,255,${Math.min(0.5, amp * 4.5) * (1 - u) * Math.min(1, u * 6)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, R * 0.8 * u, R * u, 0, 0, PI2);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawChika(ctx, cam, flags, t) {
  const hane = since(flags, "x_haneru", t);
  const tobi = since(flags, "x_tobi", t);
  const sube = since(flags, "x_suberu", t);
  const kabe = since(flags, "x_kabe", t);
  if (hane < 0) return;
  const who = !!flags.tie_father; // 父が見えているか。見えなければ、糸と跡だけが動く
  want("npc_father_hiku");
  ctx.save();
  ctx.translate(-cam, 0);
  const wx = WALL + shiftAt(WALL, WALL_Y);

  // 父の足もとの場所
  const from = who ? 700 : LAMP + 70;
  const got = Math.max(from + 60, endX(hane - Math.max(0, tobi)) - 20); // つかまえた所
  const drag = (v) => got + (1092 - got) * (1 - Math.exp(-Math.max(0, v) / 4.4));
  let px = from + (got - from) * ease(tobi / TOBI);
  let py = FOOT - 40 * Math.sin(Math.PI * cl(tobi / TOBI));
  if (sube >= 0) px = drag(sube);
  const base = kabe >= 0 ? drag(sube - kabe) : px;
  const pulled = kabe >= 0 ? cl(kabe / 0.6) ** 2 : 0;
  if (kabe >= 0) px = base + (wx - 8 - base) * pulled;
  const gone = kabe >= 0 ? cl((kabe - 0.42) / 0.36) : 0;

  // 床の埃に、かかとの跡が2本
  if (tobi >= TOBI) {
    const a = got - 14;
    const b = Math.min(px - 6, WALL - 40);
    if (b > a)
      for (const [dy, w] of [[-3, 3], [4, 4]]) {
        ctx.fillStyle = "rgba(14,16,22,0.42)";
        ctx.fillRect(a, FOOT + dy, b - a, w);
        ctx.fillStyle = "rgba(214,214,198,0.2)";
        ctx.fillRect(a, FOOT + dy + w, b - a, 1.5);
      }
  }

  // 白い糸
  if (gone < 1) {
    const held = tobi >= TOBI * 0.8;
    const hx = held ? px + HAND[0] : endX(hane);
    let hy = held ? py + HAND[1] : FOOT - 12;
    if (!held)
      hy -= hane < 0.55 ? 150 * Math.sin((Math.PI * hane) / 0.55) : 30 * Math.abs(Math.sin(hane * 9)) * Math.exp(-(hane - 0.55) / 1.5);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const calm = Math.exp(-hane / 2.4);
    const path = () => {
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      if (held) {
        const hum = Math.sin(t * 47) * 2.2 * (kabe >= 0 ? 0.3 : 1);
        ctx.quadraticCurveTo((hx + wx) / 2, (hy + WALL_Y) / 2 + 9 + hum, wx, WALL_Y);
        return;
      }
      for (let i = 1; i <= 30; i++) {
        const u = i / 30;
        const x = hx + (wx - hx) * u;
        const lift = ease((u - 0.72) / 0.28);
        const floor = FOOT - 8 - (FOOT - 8 - WALL_Y) * lift;
        const start = (hy - (FOOT - 8)) * (1 - ease(u / 0.16));
        const wave = Math.sin(u * 17 - hane * 15) * (7 + 34 * calm) * (1 - u) * ease(u / 0.12);
        ctx.lineTo(x, floor + start - Math.abs(wave) * (1 - lift));
      }
    };
    for (const [w, c] of [[9, "rgba(150,196,255,0.16)"], [4.5, "rgba(190,220,255,0.35)"], [2, "rgba(250,253,255,0.96)"]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      path();
      ctx.stroke();
    }
    // 床を打つたびに、白い粉がとぶ
    if (!held)
      for (let i = 0; i < 12; i++) {
        const v = (hane * 2.2 + rnd(i)) % 1;
        ctx.fillStyle = `rgba(236,244,255,${0.7 * (1 - v) * calm})`;
        ctx.fillRect(hx - 20 + (rnd(i + 20) - 0.5) * 90 * v, FOOT - 8 - 60 * v * rnd(i + 40), 3, 3);
      }
  }

  // かかとから立つ埃
  const run = kabe >= 0 ? 1 - gone : sube >= 0 ? 0.35 + 0.65 * Math.exp(-sube / 4.4) : tobi >= TOBI ? cl(1 - (tobi - TOBI) / 0.6) : 0;
  if (run > 0.02)
    for (let i = 0; i < 16; i++) {
      const v = (t * 1.5 + rnd(i)) % 1;
      ctx.fillStyle = `rgba(206,204,188,${0.34 * (1 - v) * run})`;
      ctx.beginPath();
      ctx.arc(px - 16 - v * (30 + 46 * rnd(i + 9)), FOOT + 2 - v * 26 * rnd(i + 5), 3 + 9 * v, 0, PI2);
      ctx.fill();
    }

  // 父。引かれるほうと反対へ、体をあずけて踏んばる
  if (who && tobi >= 0 && gone < 1) {
    const lean = tobi < TOBI ? 0.16 * ease(tobi / TOBI) : -0.2 - 0.03 * Math.sin(t * 13) + 0.34 * pulled;
    ctx.save();
    ctx.globalAlpha = 1 - gone;
    ctx.fillStyle = "rgba(10,12,22,0.34)";
    ctx.beginPath();
    ctx.ellipse(px, FOOT + 1, 40, 8, 0, 0, PI2);
    ctx.fill();
    ctx.translate(px, py);
    ctx.rotate(lean);
    drawArt(ctx, "npc_father_hiku", 0, 0, 132);
    ctx.restore();
  }

  // 壁の石
  const soft = kabe - 0.4;
  if (soft > 0 && soft < 4) water(ctx, wx, WALL_Y + 14, 148, 0.22 * Math.min(1, soft / 0.2) * Math.exp(-soft / 1.1), t);
  ctx.restore();
}
