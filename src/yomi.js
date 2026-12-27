// 読み返し（過ぎたせりふをさかのぼる）と、「前回まで」（つづきから始めた時に、ここまでの話を短く見せる）
import { W, H } from "./data/world.js";
import { nuru } from "./haba.js";
import { wrapText } from "./wrap.js";
import { zenkaiOf } from "./data/zenkai.js";

export const YOMI_KEY = "toki.yomi.v1";
export const YOMI_MAX = 120; // 覚えておく数
const AIDA = 2 * 60 * 60 * 1000; // これより間が空いたら、「前回まで」を見せる

// ---- 覚える ----
// 1つ＝[だれ, せりふ, 所]
export function createKioku(storage) {
  let log = [];
  let last = 0;
  try {
    const d = JSON.parse(storage.getItem(YOMI_KEY));
    if (d && Array.isArray(d.log)) log = d.log.filter((v) => Array.isArray(v) && typeof v[1] === "string").slice(-YOMI_MAX);
    if (d && Number.isFinite(d.t)) last = d.t;
  } catch {}
  return {
    get log() {
      return log;
    },
    add(who, text, basho) {
      log.push([who || "", String(text), basho || ""]);
      if (log.length > YOMI_MAX) log = log.slice(-YOMI_MAX);
    },
    clear() {
      log = [];
    },
    keep(now = Date.now()) {
      last = now;
      try {
        storage.setItem(YOMI_KEY, JSON.stringify({ t: now, log }));
      } catch {}
    },
    // 前に遊んでから、間が空いたか（前の版の記録には時刻が無いので、空いたと見なす）
    aita: (now = Date.now()) => !last || now - last > AIDA || now < last,
  };
}

// ---- ボタン ----
export const YOMI_BTN = { x: 278, y: 76, w: 112, h: 50 }; // 歩いている時
export const YOMI_SAY = { x: 1080, y: 491, w: 130, h: 38 }; // せりふの窓の右上。名札と同じ高さで、窓のふちにのせる（右に立つ人の足にかからない）
const near = (b, px, py, m = 0) => px >= b.x - m && px <= b.x + b.w + m && py >= b.y - m && py <= b.y + b.h + m;
export const hitYomiBtn = (px, py) => near(YOMI_BTN, px, py);
export const hitYomiSay = (px, py) => near(YOMI_SAY, px, py, 6);

export function drawYomiBtn(c, b, usui = false) {
  c.fillStyle = usui ? "rgba(10,14,24,0.55)" : "rgba(16,22,34,0.75)";
  c.beginPath();
  c.roundRect(b.x, b.y, b.w, b.h, usui ? 9 : 12);
  c.fill();
  c.fillStyle = usui ? "rgba(243,226,173,0.85)" : "#fff";
  c.font = (usui ? 19 : 20) + "px sans-serif";
  c.textAlign = "center";
  c.fillText("読み返し", b.x + b.w / 2, b.y + b.h / 2 + 7);
}

// ---- 画面 ----
const TOJI = { x: W - 190, y: 24, w: 166, h: 54 };
const KIRI = { x: W - 420, y: 24, w: 210, h: 54 };
const TOP = 100;
const SHITA = H - 24;
const HABA = 980;
const HIDARI = (W - HABA) / 2;

// kioku＝覚えた物、flags＝いまの旗。mae＝「前回まで」だけを見せて、押したら閉じる
export function createYomi(kioku, flags, mae = false) {
  const z = zenkaiOf(flags);
  let men = mae ? "mae" : "log";
  let t = 0;
  let gyo = null; // 並べ終えた行 {y, kind, text}
  let takasa = 0;
  let oku = null; // いちばん下から、どれだけさかのぼっているか
  let yubi = null;
  let hayasa = 0;
  const y = {
    closed: false,
    get men() {
      return men;
    },
    get mae() {
      return mae;
    },
    update(dt) {
      t += dt;
      if (yubi === null && Math.abs(hayasa) > 4) {
        y.scroll(hayasa * dt);
        hayasa *= Math.exp(-dt * 4);
      }
    },
    scroll(d) {
      oku = Math.max(0, Math.min(Math.max(0, takasa - (SHITA - TOP)), (oku || 0) + d));
    },
    down(px, py) {
      if (mae) {
        if (t > 0.6) y.closed = true;
        return;
      }
      if (near(TOJI, px, py)) y.closed = true;
      else if (z && near(KIRI, px, py)) {
        men = men === "log" ? "mae" : "log";
        t = 0;
      } else {
        yubi = py;
        hayasa = 0;
      }
    },
    move(py, dt = 1 / 60) {
      if (yubi === null) return;
      const d = py - yubi;
      yubi = py;
      hayasa = hayasa * 0.6 + (d / dt) * 0.4;
      y.scroll(d);
    },
    up() {
      yubi = null;
    },
    rects: () => (mae ? [] : z ? [KIRI, TOJI] : [TOJI]),
    draw(c, time) {
      c.fillStyle = mae ? `rgba(8,12,20,${0.86 * Math.min(1, t / 0.4)})` : "#0b101b";
      nuru(c);
      if (men === "mae") maeDraw(c, time);
      else logDraw(c);
      if (mae) return;
      c.fillStyle = "#e8c56a";
      c.font = "bold 32px serif";
      c.textAlign = "left";
      c.fillText(men === "mae" ? "前回まで" : "読み返し", 36, 62);
      if (z) botan(c, KIRI, men === "log" ? "前回まで" : "読み返し");
      botan(c, TOJI, "とじる");
    },
  };

  function botan(c, b, s) {
    c.fillStyle = "#273044";
    c.beginPath();
    c.roundRect(b.x, b.y, b.w, b.h, 12);
    c.fill();
    c.fillStyle = "#fff";
    c.font = "24px sans-serif";
    c.textAlign = "center";
    c.fillText(s, b.x + b.w / 2, b.y + 36);
  }

  function maeDraw(c, time) {
    if (!z) return;
    c.save();
    c.globalAlpha = mae ? Math.max(0, Math.min(1, (t - 0.15) / 0.5)) : 1;
    const w = 860;
    const x = (W - w) / 2;
    c.font = "29px serif";
    const L = z.hanashi.split("\n").map((s) => wrapText(s, (v) => c.measureText(v).width, w, 6, 12));
    const gyosu = L.reduce((n, v) => n + v.length, 0);
    c.font = "26px sans-serif";
    const T = wrapText(z.tsugi, (v) => c.measureText(v).width, w - 118, 4, 12);
    const all = 34 + 74 + gyosu * 50 + (L.length - 1) * 14 + 40 + T.length * 42;
    let yy = Math.max(116, (H - all) / 2 + 10);
    c.textAlign = "left";
    if (mae) {
      c.fillStyle = "#e8c56a";
      c.font = "22px sans-serif";
      c.fillText("前回まで", x, yy);
    }
    yy += 46;
    c.fillStyle = "#fff6dc";
    c.font = "bold 36px serif";
    c.fillText(z.sho, x, yy);
    c.fillStyle = "rgba(232,197,106,0.5)";
    c.fillRect(x, yy + 18, w, 1.5);
    yy += 74;
    c.fillStyle = "#e6eaf2";
    c.font = "29px serif";
    for (const [i, dan] of L.entries()) {
      if (i) yy += 14;
      for (const l of dan) {
        c.fillText(l, x, yy);
        yy += 50;
      }
    }
    yy += 24;
    c.fillStyle = "#e8c56a";
    c.font = "24px sans-serif";
    c.fillText("つぎに", x, yy);
    c.fillStyle = "#fff";
    c.font = "26px sans-serif";
    for (const l of T) {
      c.fillText(l, x + 118, yy);
      yy += 42;
    }
    if (mae && t > 0.9) {
      const bob = Math.sin(time * 5) * 4;
      c.fillStyle = "#e8c56a";
      c.beginPath();
      c.moveTo(x + w - 12, H - 76 + bob);
      c.lineTo(x + w + 12, H - 76 + bob);
      c.lineTo(x + w, H - 60 + bob);
      c.fill();
    }
    c.restore();
  }

  function naraberu(c) {
    gyo = [];
    let yy = 0;
    let basho = null;
    let who = null;
    const m = (v) => c.measureText(v).width;
    for (const [w, s, b] of kioku.log) {
      if (b && b !== basho) {
        yy += basho === null ? 6 : 34;
        gyo.push({ y: yy + 20, kind: "basho", text: b });
        yy += 46;
        basho = b;
        who = null;
      }
      if (w && w !== who) {
        yy += 14;
        gyo.push({ y: yy + 20, kind: "who", text: w });
        yy += 30;
      } else if (!w) yy += 14;
      who = w || null;
      c.font = w ? "26px sans-serif" : "25px serif";
      for (const l of wrapText(s, m, HABA - 28, 6)) {
        gyo.push({ y: yy + 28, kind: w ? "say" : "ji", text: l });
        yy += 38;
      }
      yy += 6;
    }
    takasa = yy + 20;
  }

  function logDraw(c) {
    if (!gyo) naraberu(c);
    if (oku === null) oku = 0;
    const mado = SHITA - TOP;
    const zure = TOP + (takasa > mado ? mado - takasa + oku : 0);
    c.save();
    c.beginPath();
    c.rect(0, TOP, W, mado);
    c.clip();
    c.textAlign = "left";
    for (const g of gyo) {
      const yy = g.y + zure;
      if (yy < TOP - 40 || yy > SHITA + 40) continue;
      if (g.kind === "basho") {
        c.font = "20px sans-serif";
        c.fillStyle = "rgba(232,197,106,0.75)";
        const w = c.measureText(g.text).width;
        c.fillText(g.text, (W - w) / 2, yy);
        c.fillStyle = "rgba(232,197,106,0.25)";
        c.fillRect(HIDARI, yy - 7, (HABA - w) / 2 - 24, 1.5);
        c.fillRect((W + w) / 2 + 24, yy - 7, (HABA - w) / 2 - 24, 1.5);
      } else if (g.kind === "who") {
        c.font = "bold 21px sans-serif";
        c.fillStyle = "#e8c56a";
        c.fillText(g.text, HIDARI, yy);
      } else {
        c.font = g.kind === "say" ? "26px sans-serif" : "25px serif";
        c.fillStyle = g.kind === "say" ? "#ffffff" : "#c3cad8";
        c.fillText(g.text, HIDARI + 28, yy);
      }
    }
    if (!gyo.length) {
      c.font = "26px serif";
      c.fillStyle = "#c3cad8";
      c.textAlign = "center";
      c.fillText("まだ、何も無い。", W / 2, H / 2);
    }
    c.restore();
    if (takasa > mado) {
      // 右のはしに、いま見ている所の印
      const h = Math.max(50, (mado * mado) / takasa);
      const k = 1 - oku / (takasa - mado);
      c.fillStyle = "rgba(255,255,255,0.10)";
      c.fillRect(W - 40, TOP, 6, mado);
      c.fillStyle = "rgba(232,197,106,0.7)";
      c.fillRect(W - 40, TOP + (mado - h) * k, 6, h);
    }
  }
  return y;
}
