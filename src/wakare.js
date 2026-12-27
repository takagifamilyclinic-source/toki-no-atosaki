// 夕方の浜（port_saigo）。満ち潮の水ぎわ・水に入る2人・引いたあとの足あと・それを消す波を、旗が立ってからの時間で動かす。
// 水は2枚の絵で見せる：地＝潮の引いた浜（bg_wakare）、その上に、水が手前まで来た絵（bg_wakare_michi）を、動く水ぎわの線で切り抜いて重ねる
import { drawBg, wantBg } from "./art.js";
import { drawCel, idleCel, walkCel } from "./motion.js";
import { since } from "./isari.js";
import { shiftAt } from "./relief.js";
import { OX, sen } from "./haba.js";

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
export const isWakare = (scene) => scene.id === "port_saigo";

const LOW = 502; // 潮の引いた時の水ぎわ（絵の線に合わせてある）
const HIGH = 590; // 満ち潮
const HIKU = 3.2; // 引くのにかかる秒
// 足あとの所だけ、最後の波が手前まで来る
const MAE = (x) => 26 * Math.exp(-(((x - 955) / 175) ** 2));

// 帰る2人：[はじめに立つ所, 水の中で止まる所, 歩く速さ, 足あとの数]
const KAERU = {
  hayase: { a: [846, 602], b: [922, 554], v: 58, wait: 0.1 },
  migiwa: { a: [936, 610], b: [1036, 548], v: 62, wait: 0.55 },
};
const nagasa = (q) => Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]);

// 水ぎわの高さ。引く・最後の波が来る・また引く
function mizugiwa(x, t, k) {
  const { hiku, kesu } = k;
  let y;
  if (hiku < 0) y = HIGH + 5 * Math.sin(t * 0.9) + 3 * Math.sin(t * 0.37 + 1);
  else {
    y = HIGH + (LOW - HIGH) * ease(hiku / HIKU);
    if (kesu >= 0) {
      const u = kesu < 1.5 ? ease(kesu / 1.5) : 1 - ease((kesu - 1.75) / 2.1);
      y = LOW + (HIGH - LOW + MAE(x)) * u;
    }
  }
  const yure = hiku > HIKU && (kesu < 0 || kesu > 3.9) ? 0 : 1;
  return y + 7 * Math.sin(x * 0.011) + 4 * Math.sin(x * 0.031 + 1) + yure * (2.4 * Math.sin(x * 0.047 + t * 1.3) + 1.4 * Math.sin(x * 0.093 - t * 1.9));
}
const jikan = (flags, t) => ({ hairu: since(flags, "x_hairu", t), mae: since(flags, "x_gmae", t), kaeru: since(flags, "x_kaeru", t), hiku: since(flags, "x_hiku", t), kesu: since(flags, "x_kesu", t) });

// 足あと。歩いたとおりに、左右交互に。水の中では見えない
function ashiato(ctx, k) {
  if (k.hairu < 0) return;
  for (const [id, q] of Object.entries(KAERU)) {
    const L = nagasa(q);
    const [ux, uy] = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L];
    const n = Math.round(L / 13);
    const go = Math.max(0, k.hairu - q.wait) * q.v;
    for (let i = 0; i <= n + 1; i++) {
      const s = Math.min(L, (i * L) / n);
      if (s > go) break;
      const side = i % 2 ? 1 : -1;
      const x = q.a[0] + ux * s - uy * side * 7 + (i > n ? 4 : 0);
      const y = q.a[1] + 6 + uy * s + ux * side * 3.4;
      // 最後の波が、この上を通ったら消える
      if (k.kesu >= 0) {
        const at = LOW + (HIGH - LOW + MAE(x)) * ease(k.kesu / 1.5) + 7 * Math.sin(x * 0.011) + 4 * Math.sin(x * 0.031 + 1);
        if (at > y - 3 || k.kesu > 1.6) continue;
      }
      const X = x + shiftAt(x, y + 100);
      const w = id === "hayase" ? 8.6 : 6.8;
      ctx.save();
      ctx.translate(X, y);
      ctx.rotate(Math.atan2(uy, ux) * 0.7);
      ctx.fillStyle = "rgba(255,206,150,0.3)";
      ctx.beginPath();
      ctx.ellipse(0.5, 1.6, w, 3.9, 0, 0, PI2);
      ctx.fill();
      ctx.fillStyle = "rgba(46,24,34,0.72)";
      ctx.beginPath();
      ctx.ellipse(1.5, 0, w * 0.62, 3.2, 0, 0, PI2);
      ctx.ellipse(-w * 0.62, 0.3, w * 0.34, 2.4, 0, 0, PI2);
      ctx.fill();
      ctx.restore();
    }
  }
}

// 背景のすぐ上：ぬれた砂・足あと・満ち潮
export function drawWakare(ctx, cam, flags, t, width) {
  wantBg("bg_wakare_michi");
  wantBg("bg_wakare_yoru");
  if (flags.x_kure) return;
  const k = jikan(flags, t);
  const x0 = cam - 16 - OX;
  const x1 = cam + 1296 + OX;
  const pts = [];
  for (let x = x0; x <= x1; x += 8) pts.push([x, mizugiwa(x, t, k)]);
  // 水の来た所まで、砂がぬれて暗い
  ctx.save();
  ctx.translate(-cam, 0);
  const reach = (x) => HIGH + 24 + 7 * Math.sin(x * 0.011) + 4 * Math.sin(x * 0.031 + 1) + (k.kesu > 0.8 ? MAE(x) : 0);
  for (const [d, a] of [[16, 0.09], [8, 0.1], [0, 0.13]]) {
    ctx.fillStyle = `rgba(44,26,54,${a})`;
    ctx.beginPath();
    ctx.moveTo(x0, LOW - 6);
    ctx.lineTo(x1, LOW - 6);
    for (let x = x1; x >= x0; x -= 16) ctx.lineTo(x, reach(x) + d - 14);
    ctx.fill();
  }
  // ぬれた砂に、空の色がうすく写る
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x0, LOW - 4);
  ctx.lineTo(x1, LOW - 4);
  for (let x = x1; x >= x0; x -= 16) ctx.lineTo(x, reach(x) - 26);
  ctx.clip();
  ctx.globalCompositeOperation = "lighter";
  const g = ctx.createRadialGradient(690, 470, 40, 690, 540, 560);
  g.addColorStop(0, "rgba(255,170,96,0.2)");
  g.addColorStop(1, "rgba(255,150,96,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x0, LOW - 10, x1 - x0, 140);
  ctx.restore();
  ashiato(ctx, k);
  ctx.restore();

  // 満ち潮：動く水ぎわの線から上だけ、水の絵を重ねる
  const ugoku = k.hiku < 0 || k.hiku < HIKU + 0.6 || (k.kesu >= 0 && k.kesu < 4.4);
  if (!ugoku) return;
  // 引ききる所で、地の絵の海へ溶かす
  const fade = k.kesu >= 0 ? cl(k.kesu / 0.25) * cl((4.4 - k.kesu) / 0.5) : cl((HIKU + 0.6 - k.hiku) / 0.6);
  ctx.save();
  ctx.globalAlpha = k.hiku < 0 ? 1 : fade;
  ctx.beginPath();
  ctx.moveTo(-OX - 20, 452);
  for (const [x, y] of pts) ctx.lineTo(x - cam, y);
  ctx.lineTo(1300 + OX, 452);
  ctx.closePath();
  ctx.clip();
  drawBg(ctx, "bg_wakare_michi", cam, width, t);
  // 浅い所は、下の砂の色がすける
  ctx.lineJoin = "round";
  for (const [w, a] of [[84, 0.1], [58, 0.12], [34, 0.15], [16, 0.17]]) {
    ctx.strokeStyle = `rgba(170,112,82,${a})`;
    ctx.lineWidth = w;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x - cam, y) : ctx.moveTo(x - cam, y)));
    ctx.stroke();
  }
  ctx.restore();
  // 水ぎわの白い筋。絵と同じ、横に切れ切れの点の並び
  ctx.save();
  ctx.translate(-cam, 0);
  ctx.globalAlpha = k.hiku < 0 ? 1 : fade;
  for (const [off, dens, h, a] of [[0, 0.94, 4, 0.8], [-13, 0.4, 2, 0.6], [-31, 0.26, 2, 0.5]]) {
    ctx.fillStyle = `rgba(255,226,186,${a})`;
    let x = Math.floor(x0 / 400) * 400;
    let i = x / 10 + off;
    while (x < x1) {
      const n = 8 + 2 * Math.floor(rnd(i) * 24);
      if (rnd(i + 0.5) < dens) {
        const y = Math.round((mizugiwa(x + n / 2, t, k) + off + 2 * Math.sin(x * 0.05 + off)) / 2) * 2;
        ctx.fillRect(x + (off ? 9 * Math.sin(t * 0.5 + i) : 0), y - h, n, h);
      }
      x += n;
      i++;
    }
  }
  ctx.restore();
}

// 帰っていく姿：水に写った影のように、横の帯がゆれて、足もとから消える
let work = null;
function yurete(ctx, x, footY, h, v, fn) {
  if (typeof document === "undefined") return fn(ctx, x, footY);
  if (!work) {
    work = document.createElement("canvas");
    work.width = 260;
    work.height = 220;
  }
  const g = work.getContext("2d");
  g.clearRect(0, 0, 260, 220);
  const ok = fn(g, 130, 200);
  const n = 4;
  const at = sen(ctx);
  for (let y = 40; y < 212; y += n) {
    const up = (200 - y) / h; // 足もと0、頭1
    const u = cl((v - 0.15 - up * 0.95) / 0.9);
    if (u >= 1) continue;
    const yure = (1.5 + 20 * u * u) * Math.sin(y * 0.19 + v * 8.5) * cl(v / 0.35);
    ctx.save();
    ctx.globalAlpha *= 1 - ease(u);
    const y0 = footY - 200 + y - 10 * u;
    ctx.drawImage(work, 0, y, 260, n, x - 130 + yure, at(y0), 260, at(y0 + n) - at(y0));
    ctx.restore();
  }
  return ok;
}

// 人と同じ順（手前ほど後）に描く物。inWater＝水につかった人の描き方（render.js）
export function wakarePeople(ctx, cam, flags, t, inWater) {
  const k = jikan(flags, t);
  const out = [];
  const cel = (g, id, i, x, y, flip) => drawCel(g, "pc_" + id, i, x, y, 128, flip);
  for (const [id, q] of Object.entries(KAERU)) {
    const L = nagasa(q);
    const go = k.hairu < 0 ? 0 : cl(((k.hairu - q.wait) * q.v) / L);
    const x = q.a[0] + (q.b[0] - q.a[0]) * go;
    const y = q.a[1] + (q.b[1] - q.a[1]) * go;
    const step = go > 0 && go < 1;
    const v = k.kaeru;
    if (v > 2.6) continue;
    const i = step ? walkCel(id + "8", x, y, true, t) : idleCel(id, t);
    const flip = !step; // みんなのほうを向く。水へ入る時だけ、海のほうへ
    out.push({
      x,
      y,
      h: 0,
      bare: true,
      draw: () => {
        const wet = cl((mizugiwa(x, t, k) - (y + 6)) * 0.86, 0, 30);
        const X = x - cam;
        if (v >= 0) {
          yurete(ctx, X, y + 8 - wet, 128, v, (g, gx, gy) => {
            g.save();
            g.beginPath();
            g.rect(0, 0, 260, gy + 0.5);
            g.clip();
            const ok = cel(g, id, i, gx, gy + wet, flip);
            g.restore();
            return ok;
          });
          hikari(ctx, X, y - wet, v, x);
          return true;
        }
        if (wet > 2) return inWater(ctx, X, y + 6, 128, wet, t, () => cel(ctx, id, i, X, y + 8, flip));
        ashimoto(ctx, X, y + 6);
        return cel(ctx, id, i, X, y + 8, flip);
      },
    });
  }
  // ガンジ。ハヤセの前まで、水ぎわを来る
  {
    const a = [508, 602];
    const b = [826, 592];
    const go = k.mae < 0 ? 0 : cl((k.mae * 118) / (b[0] - a[0]));
    const x = a[0] + (b[0] - a[0]) * go;
    const y = a[1] + (b[1] - a[1]) * ease(go * 5);
    const step = go > 0 && go < 1;
    const i = step ? walkCel("ganji8", x, y, true, t) : idleCel("ganji", t);
    out.push({
      x,
      y,
      bare: true,
      draw: () => {
        const X = x - cam;
        const fn = () => cel(ctx, "ganji", i, X, y + 8, false);
        const wet = cl((mizugiwa(x, t, k) - (y + 6)) * 0.86, 0, 30); // 水ぎわに立つので、寄せた時だけ足がぬれる
        if (wet > 3) return inWater(ctx, X, y + 6, 128, wet, t, fn);
        ashimoto(ctx, X, y + 6);
        return fn();
      },
    });
  }
  return out;
}
function ashimoto(ctx, x, y) {
  ctx.fillStyle = "rgba(12,14,30,0.26)";
  ctx.beginPath();
  ctx.ellipse(x, y, 34, 8, 0, 0, PI2);
  ctx.fill();
}
// 立っていた所から、沖へ流れていく光の粒と、広がる輪
function hikari(ctx, x, y, v, seed) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 34; i++) {
    const u = (v - 0.25 - rnd(i + seed) * 1.1) / 1.5;
    if (u <= 0 || u >= 1) continue;
    const s = rnd(i + 40 + seed) - 0.5;
    ctx.fillStyle = `rgba(255,232,190,${0.95 * Math.sin(Math.PI * u) ** 0.7})`;
    const r = u < 0.5 ? 4 : 2;
    ctx.fillRect(x + s * 46 + (40 + 60 * s) * u * u + 5 * Math.sin(u * 9 + i), y - 104 * rnd(i + 80) * (1 - 0.7 * u) - 26 * u, r, r);
  }
  ctx.globalCompositeOperation = "source-over";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const u = (v - i * 0.35) / 1.9;
    if (u <= 0 || u >= 1) continue;
    ctx.strokeStyle = `rgba(255,232,204,${0.7 * (1 - u)})`;
    ctx.beginPath();
    ctx.ellipse(x, y + 5, 16 + 74 * u, (16 + 74 * u) * 0.2, 0, 0, PI2);
    ctx.stroke();
  }
  ctx.restore();
}
