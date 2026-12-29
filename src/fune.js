// 船を、場面の水や地面に合わせて置く。
// X・Y は背景の絵の座標（画面の y は Y − 100）。背景は奥行きで左右へ動くので、船も隠す物も、その場所のずれに合わせる。
//   uku ＝水に浮く船。Y＝水ぎわ、h＝絵の高さ、kaku＝手前にあって船を隠す物、mizu＝映りこみの見える水の形
//   oku ＝陸に置く船。背景と同じ大きさで作ってある絵（tools/fune.py）を、box の所へ。soko＝地面にふれる線（左・右の端）
import { ART, setShade, layLit } from "./art.js";
import { awase, ichi } from "./relief.js";
import { OX, sen } from "./haba.js";

const W = 1280, UP = 100;
const KISSUI = 468 / 520; // 絵の上から、ここまでが水の上
// 絵の中の、水ぎわの左の端と右の端（右向きの絵で、まんなかからの割合）
const TOMO = -0.415, SAKI = 0.285;

const MINATO = { X: 1512, Y: 568, h: 350, kaku: [{ at: [1518, 590], p: [[1512, 555], [1526, 555], [1532, 567], [1560, 573], [1560, 640], [1512, 640]] }], mizu: { at: [1470, 600], p: [[1290, 548], [1318, 566], [1430, 629], [1519, 629], [1519, 606], [1511, 598], [1511, 540], [1290, 540]] } };
const UKU = {
  port: MINATO,
  saka_now: { X: 196, Y: 588, h: 300, mizu: { at: [200, 610], p: [[-60, 560], [-60, 700], [0, 690], [200, 665], [340, 635], [470, 600], [500, 560]] }, iro: "206,214,226" },
  iwa_now: { X: 92, Y: 846, h: 344, mae: true, mizu: { at: [100, 870], p: [[-60, 800], [-60, 905], [330, 905], [330, 862], [345, 848], [306, 806], [115, 800]] } },
  kare_now: { X: 26, Y: 636, h: 270, flip: true, kaku: [{ at: [100, 660], p: [[87, 632], [115, 632], [117, 700], [84, 700]] }], mizu: { at: [40, 640], p: [[-60, 600], [-60, 722], [36, 722], [58, 700], [48, 686], [76, 668], [130, 655], [168, 645], [245, 620], [240, 600]] }, iro: "222,232,244" },
  toki_now: { X: 196, Y: 622, h: 214, kaku: [{ at: [125, 640], p: [[104, 598], [112, 595], [140, 595], [147, 600], [150, 690], [101, 690]] }], mizu: { at: [220, 640], p: [[-60, 560], [-60, 681], [330, 681], [330, 560]] }, iro: "222,232,240" },
  chinto_now: { X: 262, Y: 602, h: 230, mizu: { at: [300, 620], p: [[0, 540], [0, 609], [100, 626], [200, 646], [390, 679], [520, 679], [520, 540]] }, iro: "228,232,238" },
  port_saigo: { X: 1118, Y: 540, h: 262, mizu: { at: [1118, 560], p: [[-60, 455], [1660, 455], [1660, 640], [-60, 640]] }, iro: "214,164,146" }, // 夕方の浜の沖
  mio_now: { X: 640, Y: 624, h: 290, kaku: [{ at: [640, 640], p: [[-60, 622], [1700, 622], [1700, 900], [-60, 900]] }] },
};
for (const id of ["port_now", "port_yoru", "port_yu", "port_kiku", "port_x", "port_asa"]) UKU[id] = MINATO;
const OKU = {
  dock_sail: { art: "obj_atosaki_dai", box: [600, 120], soko: [[652, 660], [1078, 480]], hue: 24 },
  ato_mio: { art: "obj_ashita_dai", box: [600, 120], soko: [[652, 660], [1078, 480]], hue: 24 },
  port_dusk: { art: "obj_atosaki_hi", box: [2300, 220], soko: [[2390, 612], [2724, 612]], hue: 1 },
};
export const isFune = (o) => /^(atosaki_|ashita$)/.test(o.id);
export const placeOf = (scene) => UKU[scene.id] || OKU[scene.id];
export const inFront = (scene) => !!(UKU[scene.id] && UKU[scene.id].mae);

const path = (ctx, q, cam) => {
  const [ax, ay] = q.at, [cx, cy, m] = ichi(ax, ay, cam), P = (x, y) => [cx + (x - ax) * m, cy + (y - ay) * m];
  q.p.forEach(([x, y], i) => (i ? ctx.lineTo(...P(x, y)) : ctx.moveTo(...P(x, y))));
  ctx.closePath();
};
const hasu = (w) => (w - Math.floor(w));

// 水に映った船。さかさにして縦をちぢめ、水の色へなじませた絵を、1度だけ作っておく
const UTSU = new Map();
function utsushi(name, im, h, iro) {
  const key = name + h + iro;
  let c = UTSU.get(key);
  if (c) return c;
  const w = Math.round((h * im.width) / im.height), up = h * KISSUI, H = Math.round(up * 0.62);
  c = document.createElement("canvas");
  c.width = w;
  c.height = H;
  const g = c.getContext("2d");
  g.save();
  g.translate(0, H);
  g.scale(1, -1);
  g.drawImage(im, 0, 0, im.width, im.height * KISSUI, 0, 0, w, H);
  g.restore();
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = "rgba(24,44,74,0.42)";
  g.fillRect(0, 0, w, H);
  g.globalCompositeOperation = "destination-in";
  const f = g.createLinearGradient(0, 0, 0, H);
  f.addColorStop(0, "rgba(0,0,0,0.62)");
  f.addColorStop(0.35, "rgba(0,0,0,0.4)");
  f.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = f;
  g.fillRect(0, 0, w, H);
  UTSU.set(key, c);
  return c;
}

function uku(ctx, o, q, cam, t, name, im) {
  const X = ichi(q.X, q.Y + 4, cam)[0], Y = q.Y - UP;
  const fune = (fn) => awase(ctx, q.X, q.Y + 4, cam, fn); // カメラが寄った時も、浮いている所に合わせる（隠す物と水の形は、それぞれの所に合わせる）
  const w = (q.h * im.width) / im.height, m = q.flip ? -1 : 1;
  const l = X + (m > 0 ? TOMO : -SAKI) * w, r = X + (m > 0 ? SAKI : -TOMO) * w;
  if (r + 90 < -OX || l - 90 > W + OX) return;
  // 水ぎわの線：船の腹の丸みで、まんなかが手前（下）へふくらむ
  const line = (x) => {
    const u = Math.max(-1, Math.min(1, ((x - l) / (r - l)) * 2 - 1));
    return Y + 7 * (1 - u * u) + Math.sin(x * 0.085 + t * 1.5) * 1.1;
  };
  const bob = Math.sin(t * 0.85) * 1.6, lean = Math.sin(t * 0.62 + 1) * 0.0065;
  ctx.save();
  if (q.kaku) for (const k of q.kaku) {
    ctx.beginPath();
    ctx.rect(-OX - 10, -200, W + 2 * OX + 20, 1200);
    path(ctx, k, cam);
    ctx.clip("evenodd");
  }
  if (q.mizu) {
    ctx.save();
    ctx.beginPath();
    path(ctx, q.mizu, cam);
    ctx.clip();
    fune(() => {
    // 船の影で、水が暗くなる所
    ctx.fillStyle = "rgba(10,22,44,0.3)";
    ctx.beginPath();
    ctx.ellipse((l + r) / 2, Y + 7, (r - l) * 0.56, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    const c = utsushi(name, im, q.h, 0), n = 3;
    ctx.save();
    ctx.translate(X, 0);
    ctx.scale(m, 1);
    const at = sen(ctx);
    for (let y = 0; y < c.height; y += n) {
      const k = Math.sin(t * 1.9 + y * 0.31) * (0.8 + y * 0.035) + Math.sin(t * 1.1 - y * 0.12) * (y * 0.02);
      ctx.drawImage(c, 0, y, c.width, n, -c.width / 2 + k, at(Y + 4 + y), c.width, at(Y + 4 + y + n) - at(Y + 4 + y));
    }
    ctx.restore();
    });
    ctx.restore();
  }
  // 船の体。水ぎわから下は、水の中なので描かない
  fune(() => {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(X - w, Y - q.h - 60);
  ctx.lineTo(X - w, line(l));
  for (let x = l; x <= r + 1; x += 8) ctx.lineTo(x, line(x));
  ctx.lineTo(X + w, line(r));
  ctx.lineTo(X + w, Y - q.h - 60);
  ctx.closePath();
  ctx.clip();
  ctx.translate(X, Y + bob);
  ctx.rotate(lean * m);
  ctx.scale(m, 1);
  layLit(ctx, name, im, (g) => ctx.drawImage(g, -w / 2, 7 - q.h * KISSUI, w, q.h));
  ctx.restore();
  // ぬれた船べりと、よせる波
  if (q.mizu) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(6,18,30,0.38)";
    ctx.beginPath();
    for (let x = l + 4; x <= r - 2; x += 8) x === l + 4 ? ctx.moveTo(x, line(x) - 2) : ctx.lineTo(x, line(x) - 2);
    ctx.stroke();
  }
  });
  if (q.mizu) {
    ctx.beginPath();
    path(ctx, q.mizu, cam);
    ctx.clip();
    fune(() => {
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const u = hasu(i * 0.618), ph = hasu(t * 0.21 + i * 0.377), go = ph * 13;
      const len = 7 + hasu(i * 0.37) * 17, x = l - 12 + u * (r - l + 24) + (u - 0.5) * go * 2.4;
      ctx.strokeStyle = `rgba(222,238,250,${(0.62 * (1 - ph) * Math.min(1, ph * 6)).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x - len / 2, line(x) + 1 + go);
      ctx.lineTo(x + len / 2, line(x) + 1 + go);
      ctx.stroke();
    }
    });
  }
  ctx.restore();
}

// 陸に置いた船。背景の地面は、手前と奥で動く量がちがうので、縦に細く切って、ふれている所の動きに合わせる
function oku(ctx, q, cam, name, im) {
  const [[ax, ay], [bx, by]] = q.soko, n = q.hue, w = im.width / n;
  const at = (x) => {
    const u = Math.max(0, Math.min(1, (x - ax) / (bx - ax)));
    return u;
  };
  // 奥行きを見る所と、そこで絵がどれだけずれ、どれだけ大きく見えるか [横, 縦, 大きさ]
  const miru = (x, y) => { const p = ichi(x, y, cam); return [p[0] - x, p[1] - y, p[2], x, y]; };
  const a = miru(ax + 60, ay + 20), b = miru(bx - 30, by + 16), one = miru((ax + bx) / 2, ay + 6);
  const go = (x) => (n < 2 ? one : a.map((v, i) => v + (b[i] - v) * at(x)));
  layLit(ctx, name, im, (g) => {
    for (let i = 0; i < n; i++) {
      const x0 = q.box[0] + i * w, x1 = x0 + w, p = go(x0), r = go(x1), yoko = (x, v) => (n < 2 ? v[3] + v[0] + (x - v[3]) * v[2] : x + v[0]);
      const s0 = yoko(x0, p), s1 = yoko(x1, r), m = (p[2] + r[2]) / 2, Y = (p[4] + r[4]) / 2;
      ctx.drawImage(g, i * w, 0, w, im.height, s0, Y + (p[1] + r[1]) / 2 + (q.box[1] - Y) * m, s1 - s0 + 0.6, im.height * m);
    }
  });
}

// 夕方や夜明け前の場面では、船にも同じ色をかける
const TOKI = { yu: "240,190,160", yoake: "164,174,212" };
export function drawFune(ctx, scene, o, cam, t, lamp, tint) {
  const q = UKU[scene.id], k = OKU[scene.id];
  const name = k ? k.art : o.id === "ashita" ? "obj_ashita" : "obj_atosaki", im = ART[name];
  if (!im) return false;
  if (k) oku(ctx, k, cam, name, im);
  else if (q) {
    const iro = !lamp && (TOKI[tint] || q.iro);
    if (iro) setShade(iro, 0);
    uku(ctx, o, q, cam, t, name, im);
    if (iro) setShade(null);
  }
  return true;
}

// 海の戦いで乗る小舟（tools/kobune）。3人の立つ列に合わせて組んである。KX・KY は、立体を描いた時の枠の左上（戦いの時、場面は100上へずれている）
const KX = -97, KY = 376, KIWA = [[107, 282], [147, 315], [187, 307], [227, 300], [266, 292], [304, 283], [342, 274], [378, 263], [414, 253], [449, 242], [483, 229], [516, 216], [548, 202], [578, 186], [607, 170], [634, 152]];
export function drawKobune(ctx, t) {
  const im = ART.obj_kobune;
  if (!im) return false;
  const p = KIWA.map(([x, y]) => [KX + x, KY + y + Math.sin(x * 0.05 + t * 1.4) * 1.2]);
  // 舟の影が、水に落ちる
  for (const [dy, a] of [[34, 0.12], [22, 0.16], [11, 0.22]]) {
    ctx.fillStyle = `rgba(14,30,36,${a})`;
    ctx.beginPath();
    p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y - 4) : ctx.moveTo(x, y - 4)));
    for (let i = p.length - 1; i >= 0; i--) {
      const [x, y] = p[i], k = Math.min(1, (p.length - 1 - i) / 4, (i + 1) / 2);
      ctx.lineTo(x + 7 * k + Math.sin(t * 1.7 + i * 1.3) * 3, y + dy * k + Math.sin(t * 2.1 + i * 2.1) * 2);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.drawImage(im, KX + 90, KY + 66);
  // 船べりによせる波
  const at = (u) => {
    const q = Math.max(0, Math.min(p.length - 1.001, u * (p.length - 1))), i = Math.floor(q), f = q - i;
    return [p[i][0] + (p[i + 1][0] - p[i][0]) * f, p[i][1] + (p[i + 1][1] - p[i][1]) * f];
  };
  ctx.lineWidth = 2;
  for (let i = 0; i < 30; i++) {
    const u = hasu(i * 0.618), ph = hasu(t * 0.2 + i * 0.377), len = 0.018 + hasu(i * 0.37) * 0.05;
    const [ax, ay] = at(u), [bx, by] = at(Math.min(1, u + len)), go = 1 + ph * 15;
    ctx.strokeStyle = `rgba(206,228,226,${(0.7 * (1 - ph) * Math.min(1, ph * 6)).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(ax + go * 0.5, ay + go);
    ctx.lineTo(bx + go * 0.5, by + go);
    ctx.stroke();
  }
  return true;
}
