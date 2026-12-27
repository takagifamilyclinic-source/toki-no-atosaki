// 終章の「いま！」。待って、来た時に押す。早くても遅くても、何度でもやり直せる。
//   ishi＝地下。張った糸が、たるんだ一拍に石を割る
//   ne  ＝イサリののどの奥。声ではなく、赤い綱が引かれた時に糸の根を断つ
// 進み方は createBeat だけで決まる（絵を読まなくても、試験で動かせる）。
import { ART, layLit, setShade, want } from "./art.js";
import { W, H } from "./data/world.js";
import { OX, nuru } from "./haba.js";

const KIND = {
  ishi: {
    wait: () => 2100,
    more: 2300, // 待つ長さのゆれ
    open: [950, 1400, 2200], // 押せる長さ（失敗が3回、5回で長くなる）
    cue: "matsu",
    early: "ガンジ「まだだ。」",
    late: "ホムラ「……もう1回。もう1回、たるむ。」",
    ask: "糸が、たるんだら——",
  },
  ne: {
    wait: () => 2400,
    more: 1100,
    open: [1700, 2300, 3200],
    cue: "nawa",
    early: "櫂は、糸を、すりぬけた。",
    late: "綱が、ゆるんだ。……また、引かれるはずだ。",
    ask: "声は、信じない。引かれるのを、待つ。",
  },
};
// のどの奥で聞こえる声。いちばん後に、サヨの声で「いま！」（にせもの。綱は動いていない）
const VOICES = [
  { text: "ナギ。ごはんよ。", x: 930, y: 250, dur: 2300 },
  { text: "話なら、ここでできるぞ。", x: 350, y: 210, dur: 2500 },
  { text: "いま！", x: 900, y: 420, dur: 1500, big: true },
];
const AGAIN = [
  { text: "いま！", x: 360, y: 300, dur: 1400, big: true },
  { text: "ナギ、こっち！", x: 930, y: 270, dur: 1900 },
  { text: "もう、いいよ。", x: 380, y: 230, dur: 2100 },
  { text: "いまだよ、いま！", x: 890, y: 400, dur: 1500, big: true },
];

export function createBeat(id, { snd = () => {}, rng = Math.random } = {}) {
  const K = KIND[id] || KIND.ishi;
  const ne = id === "ne";
  const b = {
    id,
    done: null,
    phase: "wait", // wait（待つ）→ cue（いま）→ hit（できた）／ early・late（やり直し）
    t: 0, // その段に入ってからの時間
    all: 0,
    fails: 0,
    voice: null,
    msg: null,
  };
  let left = 0; // 合図までの残り
  let queue = [];
  let feint = null; // ishi：たるまずに、大きく震えるだけの時
  const span = () => K.open[b.fails >= 5 ? 2 : b.fails >= 3 ? 1 : 0];

  function arm(first) {
    b.phase = "wait";
    b.t = 0;
    b.voice = null;
    if (ne) {
      // 声が、間をおいて1つずつ。それから、静けさ
      queue = first
        ? VOICES.slice()
        : [AGAIN[(b.fails - 1 + AGAIN.length * 9) % AGAIN.length]];
      left =
        queue.reduce((n, v) => n + v.dur + 500, first ? 900 : 700) +
        K.wait() * 0.55 +
        rng() * K.more;
      let at = first ? 900 : 700;
      queue = queue.map((v) => {
        const q = { ...v, at };
        at += v.dur + 500;
        return q;
      });
    } else {
      left = K.wait() + rng() * K.more;
      feint =
        left > 1900 ? { at: 700 + rng() * (left - 1900), dur: 420 } : null;
    }
  }
  function slip(kind) {
    b.fails += 1;
    b.phase = kind;
    b.t = 0;
    b.voice = null;
    b.msg = { text: K[kind], t: 0, dur: 1700 };
    snd(kind === "early" ? "miss" : "close");
  }

  b.update = (ms) => {
    if (b.done) return;
    b.t += ms;
    b.all += ms;
    if (b.msg && (b.msg.t += ms) > b.msg.dur) b.msg = null;
    if (b.phase === "wait") {
      if (ne) {
        const v = queue.find((q) => b.t >= q.at && b.t < q.at + q.dur) || null;
        b.voice = v ? { ...v, t: b.t - v.at } : null;
      } else
        b.shake =
          feint && b.t >= feint.at && b.t < feint.at + feint.dur ? 1 : 0;
      if (b.t >= left) {
        b.phase = "cue";
        b.t = 0;
        b.voice = null;
        b.shake = 0;
        snd(K.cue);
      }
    } else if (b.phase === "cue") {
      if (b.t > span()) slip("late");
    } else if (b.phase === "hit") {
      if (b.t > (ne ? 460 : 1000)) b.done = "ok";
    } else if (b.t > (b.phase === "early" ? 1100 : 900)) arm(false);
  };
  // 画面のどこを押しても「いま！」
  b.tap = () => {
    if (b.done || b.all < 500) return; // 前の会話を送った指で、いきなり失敗にしない
    if (b.phase === "wait") slip("early");
    else if (b.phase === "cue") {
      b.phase = "hit";
      b.t = 0;
      snd(ne ? "slash" : "ono");
    }
  };
  b.rate = () =>
    b.phase === "cue"
      ? Math.min(1, b.t / 130)
      : b.phase === "hit"
        ? 1
        : b.phase === "late"
          ? Math.max(0, 1 - b.t / 260)
          : 0;
  b.draw = (ctx, t) => (ne ? drawNe(ctx, b, t) : drawIshi(ctx, b, t));
  arm(true);
  if (ne) want("op_nodo");
  return b;
}

// ---- 絵 ----
export const BTN = { x: 1112, y: 566, r: 82 };
const BTN_ISHI = { x: 168, y: 566, r: 82 }; // 石を割る時は、右に糸と腕があるので左へ

function button(ctx, b, t) {
  const on = b.phase === "cue";
  const { x, y, r } = b.id === "ishi" ? BTN_ISHI : BTN;
  const p = 1 + 0.03 * Math.sin(t * 3);
  ctx.save();
  ctx.fillStyle =
    b.phase === "hit" ? "rgba(255,230,160,0.95)" : "rgba(18,28,54,0.82)";
  ctx.beginPath();
  ctx.arc(x, y, r * p, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = on ? "#ffe08a" : "#d9e2f2";
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = b.phase === "hit" ? "#3a2408" : "#fff";
  ctx.font = "bold 40px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("いま！", x + 6, y + 14);
  ctx.restore();
}
function words(ctx, b) {
  const K = KIND[b.id];
  const text = b.msg
    ? b.msg.text
    : b.phase === "wait" && b.fails === 0
      ? K.ask
      : "";
  if (!text) return;
  ctx.save();
  ctx.font = "bold 26px sans-serif";
  const w = ctx.measureText(text).width + 60;
  ctx.fillStyle = "rgba(10,16,32,0.82)";
  ctx.beginPath();
  ctx.roundRect(W / 2 - w / 2, 40, w, 54, 14);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText(text, W / 2, 76);
  ctx.restore();
}
function glowLine(ctx, path, k) {
  ctx.lineCap = "round";
  for (const [w, c] of [
    [22, `rgba(120,190,255,${0.1 * k})`],
    [10, `rgba(170,215,255,${0.24 * k})`],
    [3.4, `rgba(255,255,255,${0.95 * k})`],
  ]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    path();
    ctx.stroke();
  }
}

// 道具や腕の絵を、点のまま大きくして置く。(px, py) は絵の中の、ここを (x, y) に合わせる点
function prop(ctx, name, x, y, rot, k, px, py) {
  const im = ART[name];
  if (!im) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.imageSmoothingEnabled = false;
  layLit(ctx, name, im, (q) => ctx.drawImage(q, -px * k, -py * k, im.width * k, im.height * k));
  ctx.restore();
}

// 地下：芯の台の石と、床を海へ走る糸。火がかがむと、糸がたるむ。右から、ガンジの両腕（のみと槌）
const TIP = { x: 744, y: 566 }; // のみの刃先が当たる、石の割れ目
const LEAN = 0.44; // のみのかたむき（たてから、頭が右へ）
const CRACK = [[0, 0], [-34, 16], [-58, 2], [-96, 22], [-128, 10], [-176, 30]];
function drawIshi(ctx, b, t) {
  const im = ART.bg_hillcellar_now;
  const sag = b.rate();
  const strike = b.phase === "hit" ? Math.min(1, (b.t / 110) ** 2) : 0; // 振りおろし
  const after = b.phase === "hit" ? Math.max(0, b.t - 110) : 0; // 当たってからの時間
  const jolt = after > 0 ? Math.max(0, 1 - after / 260) : 0;
  ctx.save();
  ctx.fillStyle = "#070a14";
  nuru(ctx);
  ctx.translate(Math.sin(after * 0.09) * 9 * jolt, Math.cos(after * 0.11) * 6 * jolt);
  if (im) {
    const k = im.width / 1600;
    ctx.imageSmoothingEnabled = false;
    const u = 500 / (W + 24); // 画面の1が、絵のいくつか
    ctx.drawImage(im, (296 - OX * u) * k, 404 * k, (500 + 2 * OX * u) * k, 281 * k, -12 - OX, -8, W + 24 + 2 * OX, H + 16);
    ctx.imageSmoothingEnabled = true;
  }
  ctx.fillStyle = "rgba(6,9,22,0.46)";
  nuru(ctx, -20, H + 40);
  ctx.globalCompositeOperation = "lighter";
  // 火：ふだんは背が高い。たるむ時だけ、すっと低くなる
  const fire =
    (1 - 0.68 * sag) * (1 + 0.06 * Math.sin(t * 9) + 0.04 * Math.sin(t * 23));
  const fx = 590;
  const fy = 300;
  const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 460 * fire);
  g.addColorStop(0, `rgba(255,150,80,${0.62 * fire})`);
  g.addColorStop(0.4, `rgba(230,70,50,${0.24 * fire})`);
  g.addColorStop(1, "rgba(180,30,30,0)");
  ctx.fillStyle = g;
  nuru(ctx, -20, H + 40);
  ctx.globalCompositeOperation = "source-over";
  // 石の割れ目。打つと、奥まで走る
  const run = after > 0 ? Math.min(1, after / 130) : 0;
  const upto = 1 + run * (CRACK.length - 1);
  ctx.lineJoin = "miter";
  for (const [dy, w, c] of [[0, 9, "#07060c"], [4, 3, "rgba(190,150,140,0.35)"]]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w * (0.6 + 0.6 * run);
    ctx.beginPath();
    ctx.moveTo(TIP.x + 6, TIP.y + dy - 3);
    for (let i = 1; i < CRACK.length; i++) {
      const u = Math.min(1, upto - i);
      if (u <= 0) break;
      const [x0, y0] = CRACK[i - 1];
      const [x1, y1] = CRACK[i];
      ctx.lineTo(TIP.x + x0 + (x1 - x0) * u, TIP.y + y0 + (y1 - y0) * u + dy);
    }
    ctx.stroke();
  }
  // 糸
  const buzz =
    (b.phase === "wait" || b.phase === "early" ? 1.4 + 7 * (b.shake || 0) : 0) *
    Math.sin(t * 118);
  glowLine(
    ctx,
    () => {
      ctx.moveTo(712, 640);
      ctx.bezierCurveTo(
        860,
        634 + 66 * sag + buzz,
        1080,
        636 + 92 * sag - buzz,
        1300,
        590 + 30 * sag,
      );
      if (OX) ctx.lineTo(1320 + OX, 590 + 30 * sag - (OX + 20) * (0.21 + 0.28 * sag)); // 広い画面では、同じ向きのまま、はしまで
    },
    1 - 0.25 * sag,
  );
  // のみと、それを支える左手。打つと、刃先が石へ入る
  const sink = 13 * Math.min(1, after / 60);
  const nx = TIP.x - Math.sin(LEAN) * sink;
  const ny = TIP.y + Math.cos(LEAN) * sink;
  const breathe = Math.sin(t * 2.1) * 2;
  setShade("150,112,126", 0.5 * fire);
  prop(ctx, "gt_nomi", nx, ny, LEAN, 4.8, 6.5, 62);
  prop(ctx, "gt_ude", nx + Math.sin(LEAN) * 178, ny - Math.cos(LEAN) * 178, LEAN + 0.62, 3.1, 25, 34);
  // 槌を持つ右腕。ひじ（画面の外）を中心に振る
  const top = { x: TIP.x + Math.sin(LEAN) * 286, y: TIP.y - Math.cos(LEAN) * 286 };
  const cue = b.phase === "cue" ? 0.05 : 0;
  const up = (0.62 + cue) * (1 - strike) + breathe * 0.004;
  ctx.save();
  ctx.translate(top.x + 442, top.y - 60);
  ctx.rotate(up);
  ctx.translate(-442, 60);
  prop(ctx, "gt_tsuchi", 0, -6, LEAN - Math.PI / 2, 4.6, 1.5, 12);
  prop(ctx, "gt_ude", 154, 86, -0.36, 3.3, 27, 32);
  ctx.restore();
  setShade(null);
  // 火花
  if (after > 0 && after < 520) {
    const u = after / 520;
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 22; i++) {
      const a = -2.9 + i * 0.27 + Math.sin(i * 7.3) * 0.2;
      const r = (60 + ((i * 53) % 150)) * (1 - (1 - u) ** 2);
      const z = 7 * (1 - u) + 2;
      ctx.fillStyle = i % 3 ? "#ffb85a" : "#fff3c8";
      ctx.fillRect(top.x + Math.cos(a) * r - z / 2, top.y + Math.sin(a) * r + 90 * u * u - z / 2, z, z);
    }
    ctx.globalCompositeOperation = "source-over";
  }
  if (after > 0) {
    ctx.fillStyle = `rgba(255,244,226,${0.62 * Math.max(0, 1 - after / 150)})`;
    nuru(ctx, -20, H + 40);
  }
  ctx.restore();
  button(ctx, b, t);
  words(ctx, b);
}

// のどの奥。まんなかに白い糸、下に帯の赤い綱
// cut＝糸の根を断ったあと／up＝切れた糸が、上へ引っこんだ割合
export function drawNodo(ctx, t, { pull = 0, dim = 0, cut = false, up = 0 } = {}) {
  const im = ART.op_nodo;
  ctx.save();
  ctx.fillStyle = "#05030a";
  nuru(ctx);
  if (im) {
    const k =
      Math.max((W + 2 * OX) / im.width, H / im.height) *
      (1.05 + 0.012 * Math.sin(t * 0.7));
    ctx.drawImage(
      im,
      (W - im.width * k) / 2,
      (H - im.height * k) / 2,
      im.width * k,
      im.height * k,
    );
  } else {
    // 絵が届くまで：暗い輪が、息をするように重なる
    for (let i = 7; i >= 0; i--) {
      const r = 90 + i * 92 + Math.sin(t * 0.9 - i * 0.5) * 8;
      ctx.fillStyle = `rgb(${10 + i * 7},${3 + i * 2},${12 + i * 3})`;
      ctx.beginPath();
      ctx.ellipse(W / 2, 330, r * 1.25, r, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (dim) {
    ctx.fillStyle = `rgba(0,0,0,${dim})`;
    nuru(ctx);
  }
  // 糸の根
  const buzz = Math.sin(t * 60) * 1.2;
  const low = (cut ? 418 : 470) - 470 * up;
  const swing = cut ? Math.sin(t * 7) * 15 * (1 - up) : 0;
  if (up < 1)
    glowLine(
      ctx,
      () => {
        ctx.moveTo(640, -20);
        ctx.quadraticCurveTo(640, low * 0.55, 640 + buzz + swing, low);
      },
      0.95 * (1 - up * 0.5),
    );
  for (let i = 0; i < 7 && !(cut && up >= 1); i++) {
    const a = (i - 3) * 0.3;
    glowLine(
      ctx,
      () => {
        ctx.moveTo(640, 462);
        ctx.quadraticCurveTo(
          640 + Math.sin(a) * 60,
          510,
          640 + Math.sin(a) * (120 + (i % 3) * 40),
          560 + Math.cos(a) * 60 + (i % 2) * 22,
        );
      },
      cut ? 0.34 * (1 - up) : 0.5,
    );
  }
  // 赤い綱：帯（画面の下）から、外（左）へ。引かれると、まっすぐに張る
  const hum = pull > 0.5 ? Math.sin(t * 95) * 2.6 : 0;
  ctx.lineCap = "round";
  for (const [w, c] of [
    [17, "#3b070a"],
    [12, "#b3202a"],
    [4, "rgba(255,170,150,0.7)"],
  ]) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(512, 740);
    ctx.bezierCurveTo(
      420 - 40 * pull,
      700 - 44 * pull + 60 * (1 - pull) + hum,
      190,
      716 - 96 * pull + 30 * (1 - pull) - hum,
      -30,
      700 - 150 * pull,
    );
    if (OX) ctx.lineTo(-30 - OX, 700 - 150 * pull - (OX * (46 + 24 * pull)) / 220);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNe(ctx, b, t) {
  const pull = b.rate();
  drawNodo(ctx, t, {
    pull,
    dim: b.phase === "early" ? 0.25 * Math.max(0, 1 - b.t / 600) : 0,
  });
  ctx.save();
  if (b.voice) {
    const v = b.voice;
    const a = Math.min(1, v.t / 260) * Math.min(1, (v.dur - v.t) / 500);
    ctx.globalAlpha = Math.max(0, a);
    ctx.textAlign = "center";
    ctx.font = `bold ${v.big ? 56 : 38}px serif`;
    ctx.lineJoin = "round";
    ctx.lineWidth = 9;
    ctx.strokeStyle = "rgba(44,14,4,0.85)";
    ctx.strokeText(v.text, v.x, v.y - v.t * 0.006);
    ctx.fillStyle = "#ffdca6";
    ctx.fillText(v.text, v.x, v.y - v.t * 0.006);
    ctx.globalAlpha = 1;
  }
  if (b.phase === "hit") {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.95, b.t / 200)})`;
    nuru(ctx);
  }
  ctx.restore();
  button(ctx, b, t);
  words(ctx, b);
}
