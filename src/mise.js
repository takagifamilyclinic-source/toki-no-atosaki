// 店の画面。左に店の人、右に2段の棚（上＝どうぐ、下＝装備）、下に選んだ品のくわしい説明と「買う」。
import { ART } from "./art.js";
import { kaku, ookisa } from "./ji.js";
import { drawKao, kaoOf, kumuSaki } from "./kao.js";
import { drawShina, ookii } from "./shina.js";
import { sfx } from "./sound.js";
import { wrapText } from "./wrap.js";
import { CLOSE, LX, RX, USU, botan, dai, dai1, inRect, kazu, kurai, mado, maku, nafuda, shinaDe, zeni } from "./waku.js";
import { GEAR, GEAR_LORE, HERO_BASE, ITEMS, MONEY, SHOPS, SHOP_TALK, buy, equipKey, gearChoices, owned, statsOf, stockOf } from "./data/rpg.js";

// 店の人のうしろに見える景色（背景の絵の中の場所。よこ:たて＝だいたい 1:1.05）と、棚の木の色。
// yoko＝顔を左右へ寄せる長さ（絵の左が切れている人は、窓の左のふちにつける）
const MISE = {
  yorozu_now: { bg: "bg_port_now", x: 32, y: 440, w: 236, h: 248, ki: [122, 82, 52], iro: "#8a6a3a" },
  monouri_past: { bg: "bg_hill_past", x: 1062, y: 300, w: 270, h: 284, ki: [104, 80, 58], iro: "#7a6a3d", yoko: -36 },
  mio: { bg: "bg_mio_now", x: 1394, y: 330, w: 206, h: 217, ki: [128, 88, 62], iro: "#5a7a8a" },
  sail: { bg: "bg_mio_sail", x: 890, y: 560, w: 236, h: 248, ki: [134, 84, 50], iro: "#7a5a8a" },
};

// どこに何を置くか。品は、どうぐが上の段、装備が下の段
export function narabi(goods) {
  const lx = LX();
  const haba = RX() - lx;
  const hw = Math.round(Math.min(384, haba * 0.285));
  const tx = lx + hw + 16;
  const tw = haba - hw - 16;
  const dan = [goods.filter((k) => ITEMS[k]), goods.filter((k) => GEAR[k])];
  const w = (tw - 16) / Math.max(6, dan[0].length, dan[1].length);
  const tana = { x: tx, y: 92, w: tw, h: 400 };
  const kuwashi = { x: tx, y: 506, w: tw, h: 198 };
  return {
    hito: { x: lx, y: 92, w: hw, h: 392 },
    koe: { x: lx, y: 506, w: hw, h: 198 },
    tana,
    masu: dan.flatMap((L, j) => L.map((key, i) => ({ key, x: tx + 8 + i * w, y: tana.y + 4 + j * 197, w, h: 194 }))),
    kuwashi,
    kau: { x: tx + tw - 212, y: kuwashi.y + 98, w: 194, h: 80 },
  };
}

// 付け替えたら、どう変わるか。武器は持ち主だけ、よろいは連れている人みんな
export function kurabe(s, key) {
  const g = GEAR[key];
  if (!g || g.kind === "charm") return [];
  const [v, na] = g.kind === "weapon" ? ["atk", "攻め"] : ["def", "守り"];
  return (g.who ? [g.who] : s.team)
    .filter((id) => s.heroes[id] && s.party.includes(id))
    .map((id) => ({ id, na, ima: statsOf(id, s.heroes[id])[v], ato: statsOf(id, { ...s.heroes[id], [g.kind]: key })[v] }));
}

const kou = (g) => [g.atk && "攻め+" + g.atk, g.def && "守り+" + g.def, g.hp && "体力+" + g.hp, g.tp && "わざの力+" + g.tp, g.spd && "素早さ+" + Math.round(g.spd * 10)].filter(Boolean).join("・");

// ---- 棚の木の絵（1点＝2。板の目を、場所から決まる数で作る）----
const ran = (i, j = 0) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + 7.3) * 43758.5453;
  return v - Math.floor(v);
};
// 横の木目の、1行ぶん（n 点）の明るさ。目は13点と29点のまとまりなので、まとまりごとに1度だけ決める
function mokume(y, s, n) {
  const L = new Float64Array(n);
  for (const [haba, zure, ue, iro, bai] of [[13, (y % 5) * 7, 0.7, -0.085, 1], [29, (y % 3) * 11, 0.8, 0.06, 3]])
    for (let x = 0; x < n; ) {
      const i = Math.floor((x + zure) / haba);
      const saki = Math.min(n, (i + 1) * haba - zure);
      if (ran(i + s, y * bai) > ue) for (let a = x; a < saki; a++) L[a] += iro;
      x = saki;
    }
  return L;
}
// うしろの板（たてに張ってある）の、11行ぶんに使う明るさ
function ushiroIta(dan, n) {
  const L = new Float64Array(n);
  for (let x0 = 0, ban = 0; x0 < n; x0 += 27, ban++) {
    const k = 0.36 + (ran(ban) - 0.5) * 0.05; // 板ごとの濃さ
    for (let u = 0; u < 27 && x0 + u < n; u += 2) {
      const v = k + (ran(u / 2 + ban * 31, dan) > 0.8 ? -0.035 : 0);
      L[x0 + u] = u ? v : 0.19; // 板と板のすき間
      if (u < 26 && x0 + u + 1 < n) L[x0 + u + 1] = u ? v : v + 0.05;
    }
  }
  return L;
}
// 点ごとの色（赤・緑・青・濃さの並び）。dan＝板の上と下（点の数）、ki＝木の色
export function kiTen(W2, H2, dan, ki) {
  const d = new Uint8ClampedArray(W2 * H2 * 4);
  const han = Math.round(H2 / 2);
  const hashira = [0, 1, 2, 3, W2 - 4, W2 - 3, W2 - 2, W2 - 1].map((x) => [x, mokume(x, 40, H2)]); // 左右の柱
  let ita = null;
  for (let y = 0; y < H2; y++) {
    if (y % 11 === 0) ita = ushiroIta(y / 11, W2);
    const kage = 0.62 + 0.42 * Math.min(1, (y % han) / 34); // 上の板のすぐ下は影
    const L = ita.map((k) => k * kage);
    for (const [y0, y1] of dan) {
      if (y < y0 || y >= y1) continue;
      if (y < y0 + 5) mokume(y, 5, W2).forEach((k, x) => { L[x] = 1.46 - (y - y0) * 0.07 + k; }); // 板の上の面
      else if (y >= y1 - 2) L.fill(0.42);
      else if (y === y0 + 5) L.fill(1.12);
      else {
        const f = (y - y0 - 5) / (y1 - y0 - 5);
        mokume(y, 90, W2).forEach((k, x) => { L[x] = 0.9 - f * 0.2 + k; });
      }
    }
    for (const [x, M] of hashira) L[x] = (x === 3 || x === W2 - 4 ? 0.4 : 0.78) + M[y];
    for (let x = 0, i = y * W2 * 4; x < W2; x++, i += 4) {
      for (let e = 0; e < 3; e++) d[i + e] = ki[e] * L[x];
      d[i + 3] = 255;
    }
  }
  return d;
}
const kiE = new Map();
function kiTana(w, h, dan, ki) {
  const W2 = Math.round(w / 2);
  const H2 = Math.round(h / 2);
  const key = [W2, H2, ki].join();
  if (kiE.has(key)) return kiE.get(key);
  const c = Object.assign(document.createElement("canvas"), { width: W2, height: H2 });
  const g = c.getContext("2d");
  const d = g.createImageData(W2, H2);
  d.data.set(kiTen(W2, H2, dan, ki));
  g.putImageData(d, 0, 0);
  if (kiE.size > 3) kiE.clear();
  kiE.set(key, c);
  return c;
}

// 店の人のうしろの景色。少しぼかして、人を引き立てる
const uE = new Map();
function ushiro(q) {
  const im = ART[q.bg];
  if (!im) return null;
  let c = uE.get(q.bg);
  if (c) return c;
  c = Object.assign(document.createElement("canvas"), { width: 190, height: 200 });
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  const b = im.height / 900;
  let n = 0;
  for (const dx of [-1.6, 0, 1.6])
    for (const dy of [-1.6, 0, 1.6]) {
      g.globalAlpha = 1 / ++n;
      g.drawImage(im, (q.x + dx) * b, (q.y + dy) * b, q.w * b, q.h * b, 0, 0, 190, 200);
    }
  uE.set(q.bg, c);
  return c;
}

// 棚と、店の人の手前の台
const tanaE = (r, q) => kiTana(r.w, r.h, [0, 1].map((j) => [Math.round((4 + j * 197 + UE) / 2), Math.round((4 + j * 197 + UE + FUDA_H + 12) / 2)]), q.ki);
const daiE = (r, q) => kiTana(r.w, 80, [[4, 32]], q.ki.map((v) => v * 1.18));

// 開く時に要る絵を、先に作っておく仕事の並び。[使う絵の名（届いてから行う。無ければ ""）, 仕事] を、1コマに1つずつ
export function junbi(s, shopId) {
  const q = MISE[shopId];
  const goods = stockOf(shopId, s);
  const n = narabi(goods);
  const { kao } = SHOP_TALK[shopId];
  return [
    ["", () => tanaE(n.tana, q)],
    ["", () => daiE(n.hito, q)],
    [q.bg, () => ushiro(q)],
    ["kao_" + kao, () => kumuSaki(kao, "笑")],
    ...["zeni", ...goods].map((k) => ["shina", () => ookii(k)]),
  ];
}
// これらの話の中で開く店の名。無ければ null
export function miseSagasu(evs) {
  for (const v of evs) {
    if (!Array.isArray(v)) continue;
    const id = v[0] === "shop" && MISE[v[1]] ? v[1] : miseSagasu(v);
    if (id) return id;
  }
  return null;
}

const UE = 121; // 棚の段の上から、板までの高さ
const FUDA_H = 58; // 値札の高さ
const NADAN = new Map();
// 値札の名。入るなら1行、入らなければ、意味の切れ目で2行
function naDan(ctx, na, w) {
  const key = Math.round(w) + na;
  let v = NADAN.get(key);
  if (!v) {
    const o = ookisa(ctx, na, w, 22, 5, "bold");
    if (o >= 16.5) v = { o, l: [na] };
    else {
      ctx.font = "bold 16px sans-serif";
      const l = wrapText(na, (q) => ctx.measureText(q).width, w, 2);
      v = { o: Math.min(...l.map((q) => ookisa(ctx, q, w, 16, 12, "bold"))), l };
    }
    if (NADAN.size > 80) NADAN.clear();
    NADAN.set(key, v);
  }
  return v;
}

export function createShop(s, shopId) {
  const id = SHOPS[shopId] ? shopId : "yorozu_now";
  const shop = SHOPS[id];
  const talk = SHOP_TALK[id] || SHOP_TALK.yorozu_now;
  const q = MISE[id] || MISE.yorozu_now;
  // いま並んでいる品。前に来たときより増えていたら、店の人が知らせる
  const goods = stockOf(id, s);
  if (!s.shopSeen) s.shopSeen = {};
  const before = s.shopSeen[id] || [];
  const fresh = new Set(before.length ? goods.filter((k) => !before.includes(k)) : []);
  s.shopSeen[id] = goods.slice();

  const m = { closed: false, fresh, sel: [...fresh][0] || goods[0] };
  const iu = (text, iro) => {
    m.koe = { who: talk.who, text, iro: iro + ":" + talk.kao, t0: null, same: !!m.koe };
  };
  iu(fresh.size ? talk.fresh || talk.hi : talk.hi, "笑");
  Object.defineProperty(m, "narabi", { get: () => narabi(goods) });

  let katta = null; // 買った時の、品がはねる動き
  let mieru = s.gold; // 画面に出ている銭（減る時は、すばやく数える）

  // 右下のボタンが、いま何をするか
  m.osu = () => {
    const g = GEAR[m.sel] || ITEMS[m.sel];
    if (GEAR[m.sel] && owned(s, m.sel)) {
      const w = g.kind === "weapon" && g.who;
      if (w && s.heroes[w] && s.heroes[w].weapon !== m.sel && gearChoices(s, w, "weapon").includes(m.sel)) return { act: "equip", label: "装備する", sub: HERO_BASE[w].name };
      return { act: "have", label: w && s.heroes[w] && s.heroes[w].weapon === m.sel ? "装備ずみ" : "購入ずみ", nashi: true };
    }
    if (s.gold < g.price) return { act: "poor", label: "買う", sub: "銭が足りない", nashi: true };
    return { act: "buy", label: "買う" };
  };
  m.rects = () => {
    const n = m.narabi;
    return [...n.masu.map(shinaDe), { ...n.kau, kin: true }, CLOSE];
  };
  m.tap = (px, py) => {
    if (inRect(CLOSE, px, py)) {
      m.closed = true;
      return;
    }
    const n = m.narabi;
    const r = n.masu.find((x) => inRect(x, px, py));
    if (r) {
      if (m.sel !== r.key) sfx("next");
      m.sel = r.key;
      return;
    }
    if (!inRect(n.kau, px, py)) return;
    const o = m.osu();
    if (o.act === "equip") {
      equipKey(s, GEAR[m.sel].who, m.sel);
      sfx("equip");
      return;
    }
    const res = buy(s, m.sel);
    sfx(res === "ok" ? "coin" : "no");
    if (res === "ok") katta = { t0: null };
    iu(res === "ok" ? talk.ok : res === "have" ? talk.have : talk.poor, res === "ok" ? "喜" : res === "have" ? "呆" : "困");
  };

  // 店の人
  function drawHito(ctx, r, t) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 14);
    ctx.clip();
    const u = ushiro(q);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (u) ctx.drawImage(u, r.x, r.y, r.w, r.h);
    else {
      ctx.fillStyle = "#1a2438";
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }
    let g = ctx.createRadialGradient(r.x + r.w / 2, r.y + r.h * 0.45, 40, r.x + r.w / 2, r.y + r.h * 0.5, r.h * 0.72);
    g.addColorStop(0, "rgba(255,214,150,0.12)");
    g.addColorStop(0.55, "rgba(12,16,30,0.34)");
    g.addColorStop(1, "rgba(6,8,16,0.8)");
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    // 顔
    const k = m.koe;
    if (k.t0 === null) k.t0 = t;
    const age = (t - k.t0) * 1000;
    const shown = Math.floor(age / 32);
    const n = [...k.text].length;
    const view = { who: k.who, iro: k.iro, text: k.text, shown, full: shown >= n, age, same: k.same };
    const f = kaoOf(view);
    const CH = 46; // 手前の台の高さ
    if (f) {
      const bai = (r.h - CH - 18) / 240;
      ctx.save();
      ctx.translate(r.x + r.w / 2 + (q.yoko || 0), r.y + r.h - CH + 6);
      ctx.scale(bai, bai);
      drawKao(ctx, f, view, -(f.q.w * f.q.ten) / 2, -(r.h - CH) / bai - 20, 0, t);
      ctx.restore();
    }
    // 手前の、木の台（いちばん手前なので、棚より明るい）
    const y = r.y + r.h - CH;
    g = ctx.createLinearGradient(0, y - 14, 0, y);
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,0.45)");
    ctx.fillStyle = g;
    ctx.fillRect(r.x, y - 14, r.w, 14);
    const e = daiE(r, q);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(e, 0, 4, e.width, 27, r.x - 8, y, r.w + 16, 54);
    ctx.restore();
    ctx.strokeStyle = "rgba(232,197,106,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 14);
    ctx.stroke();
    return view;
  }

  // 店の人のひとこと
  function drawKoe(ctx, r, view) {
    mado(ctx, r);
    nafuda(ctx, talk.who, r.x + 18, r.y - 24, q.iro, 22);
    ctx.fillStyle = "#fff";
    ctx.font = "26px sans-serif";
    ctx.textAlign = "left";
    let left = view.full ? Infinity : view.shown;
    const gyou = wrapText(view.text, (v) => ctx.measureText(v).width, r.w - 48, 4);
    const y0 = r.y + 66 + (3 - Math.min(3, gyou.length)) * 13;
    gyou.forEach((l, i) => {
      const c = [...l];
      if (left > 0) ctx.fillText(left >= c.length ? l : c.slice(0, left).join(""), r.x + 24, y0 + i * 38);
      left -= c.length;
    });
  }

  function drawTana(ctx, n, t) {
    const r = n.tana;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 12);
    ctx.clip();
    const e = tanaE(r, q);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(e, r.x, r.y, r.w, r.h);
    const big = Math.min(116, n.masu.length ? n.masu[0].w - 8 : 116);
    for (const c of n.masu) {
      const g = GEAR[c.key] || ITEMS[c.key];
      const mota = !!GEAR[c.key] && owned(s, c.key);
      const on = c.key === m.sel;
      const cx = c.x + c.w / 2;
      const ita = c.y + UE;
      if (on) {
        const h = ctx.createRadialGradient(cx, ita - big * 0.5, 6, cx, ita - big * 0.5, big * 0.86);
        h.addColorStop(0, "rgba(255,226,140,0.62)");
        h.addColorStop(1, "rgba(255,200,90,0)");
        ctx.fillStyle = h;
        ctx.fillRect(c.x - 20, c.y - 10, c.w + 40, UE + 10);
      }
      // 板に落ちる影
      ctx.fillStyle = "rgba(20,10,4,0.5)";
      ctx.beginPath();
      ctx.ellipse(cx, ita + 3, big * 0.38, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      const uku = on ? 5 + Math.sin(t * 3.4) * 3 : 0;
      drawShina(ctx, c.key, cx, ita - big * 0.485 - uku, big * (on ? 1.06 : 1), { usui: mota ? 0.42 : 1 });
      // 値札（紙）
      const f = { x: c.x + 4, y: ita + 12, w: c.w - 8, h: FUDA_H };
      ctx.fillStyle = "rgba(20,10,4,0.45)";
      ctx.fillRect(f.x + 2, f.y + 3, f.w, f.h);
      ctx.fillStyle = on ? "#fff3c9" : mota ? "#b3a78c" : "#eadfc0";
      ctx.fillRect(f.x, f.y, f.w, f.h);
      ctx.fillStyle = on ? "#d29a36" : "rgba(120,92,52,0.5)";
      for (const a of [[f.x, f.y, f.w, 2], [f.x, f.y + f.h - 2, f.w, 2], [f.x, f.y, 2, f.h], [f.x + f.w - 2, f.y, 2, f.h]]) ctx.fillRect(...a);
      const v = naDan(ctx, g.name, f.w - 8);
      ctx.fillStyle = mota ? "#5d5444" : "#2c1e12";
      ctx.textAlign = "center";
      ctx.font = `bold ${v.o}px sans-serif`;
      v.l.forEach((l, i) => ctx.fillText(l, cx, f.y + (v.l.length > 1 ? 17 + i * 17 : 26)));
      ctx.fillStyle = mota ? "#5d5444" : s.gold >= g.price ? "#7a4a10" : "#b3261e";
      kaku(ctx, mota ? "購入ずみ" : g.price + " " + MONEY, cx, f.y + f.h - (v.l.length > 1 ? 6 : 10), f.w - 10, v.l.length > 1 ? 16 : 20, 13, "bold");
      ctx.textAlign = "left";
      if (fresh.has(c.key)) hanko(ctx, c.x + 22, c.y + 22, Math.min(19, c.w * 0.13));
      const mochi = ITEMS[c.key] && (s.items[c.key] || 0);
      if (mochi) kazu(ctx, "×" + mochi, c.x + c.w - 6, ita - 6);
    }
    ctx.restore();
    ctx.strokeStyle = "rgba(232,197,106,0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 12);
    ctx.stroke();
  }

  // 選んでいる品の、くわしい説明
  function drawKuwashi(ctx, n, t) {
    const r = n.kuwashi;
    const g = GEAR[m.sel] || ITEMS[m.sel];
    const sou = !!GEAR[m.sel];
    mado(ctx, r);
    const e = { x: r.x + 18, y: r.y + 23, w: 152, h: 152 };
    dai(ctx, e);
    let hane = 0;
    if (katta) {
      if (katta.t0 === null) katta.t0 = t;
      const u = (t - katta.t0) / 0.7;
      if (u >= 1) katta = null;
      else hane = Math.abs(Math.sin(u * Math.PI * 2)) * 26 * (1 - u);
      if (u < 1) {
        ctx.globalAlpha = Math.min(1, (1 - u) * 2);
        ctx.fillStyle = "#ffe9a8";
        ctx.font = "bold 30px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("＋1", e.x + e.w - 26, e.y + 30 - u * 34);
        ctx.globalAlpha = 1;
      }
    }
    drawShina(ctx, m.sel, e.x + e.w / 2, e.y + e.h / 2 - 2 - hane, 128, { kage: 0.4 });
    const x = e.x + e.w + 20;
    const w = n.kau.x - 18 - x;
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText(g.name, x, r.y + 48);
    const nw = ctx.measureText(g.name).width;
    kurai(ctx, g.rank, x + nw + 14, r.y + 24);
    ctx.fillStyle = USU;
    const shurui = !sou ? "どうぐ" : g.kind === "weapon" ? HERO_BASE[g.who].name + "の武器" : g.kind === "armor" ? "よろい（だれでも）" : "かざり（だれでも）";
    kaku(ctx, shurui, x + nw + 58, r.y + 46, w - nw - 58, 20, 14);
    kaku(ctx, sou ? GEAR_LORE[m.sel] || "" : "", x, r.y + 84, w, 21, 15);
    const y = sou ? r.y + 122 : r.y + 96;
    ctx.fillStyle = "#ffe9a8";
    kaku(ctx, sou ? kou(g) : g.note.replace("｜", "　"), x, y, w, 25, 17, "bold");
    if (!sou) {
      ctx.fillStyle = USU;
      ctx.font = "21px sans-serif";
      ctx.fillText("手持ち　" + (s.items[m.sel] || 0), x, r.y + 138);
    }
    // 付け替えたら、どう変わるか
    const L = kurabe(s, m.sel);
    const kw = w / Math.max(L.length, 1);
    const mae = (v) => HERO_BASE[v.id].name + "　" + (L.length < 3 ? v.na + " " : "") + v.ima + "→" + v.ato;
    const ato = (d) => (d > 0 ? " ▲" + d : d < 0 ? " ▼" + -d : " ＝");
    const ji = Math.min(21, ...L.map((v) => ookisa(ctx, mae(v) + ato(v.ato - v.ima), kw - 12, 21, 14))); // 字の大きさは、みんな同じに
    L.forEach((v, i) => {
      const d = v.ato - v.ima;
      const xx = x + i * kw;
      ctx.fillStyle = "#dbe4ee";
      const a = mae(v);
      const z = ato(d);
      ctx.font = ji + "px sans-serif";
      ctx.fillText(a, xx, r.y + 162);
      const aw = ctx.measureText(a).width;
      ctx.fillStyle = d > 0 ? "#8fe3a0" : d < 0 ? "#f0958a" : "#a7b0be";
      ctx.font = `bold ${ji}px sans-serif`;
      ctx.fillText(z, xx + aw, r.y + 162);
    });
    // 値段とボタン
    const k = n.kau;
    const o = m.osu();
    if (o.act === "buy" || o.act === "poor") {
      const nedan = g.price + " " + MONEY;
      ctx.font = "bold 32px sans-serif";
      const pw = ctx.measureText(nedan).width;
      const px = k.x + (k.w - pw - 44) / 2;
      drawShina(ctx, "zeni", px + 18, k.y - 36, 40);
      ctx.fillStyle = o.act === "buy" ? "#ffe9a8" : "#f0958a";
      ctx.fillText(nedan, px + 44, k.y - 25);
    }
    botan(ctx, k, o.label, { nashi: o.nashi, sub: o.sub || "", size: o.sub ? 27 : 32 });
  }

  m.draw = (ctx, t) => {
    maku(ctx, 0.84);
    const tx = dai1(ctx, shop.name);
    mieru += Math.sign(s.gold - mieru) * Math.min(Math.abs(s.gold - mieru), Math.max(1, Math.ceil(Math.abs(s.gold - mieru) * 0.2)));
    zeni(ctx, mieru, Math.max(tx + 40, CLOSE.x - 24));
    const n = m.narabi;
    drawTana(ctx, n, t);
    drawKuwashi(ctx, n, t);
    drawKoe(ctx, n.koe, drawHito(ctx, n.hito, t));
  };
  return m;
}

// 新しく入った品の、朱い判
function hanko(ctx, x, y, r = 19) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.16);
  ctx.scale(r / 19, r / 19);
  ctx.fillStyle = "#c8321f";
  ctx.beginPath();
  ctx.arc(0, 0, 19, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffe3d2";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "bold 21px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("新", 0, 7.5);
  ctx.restore();
}
