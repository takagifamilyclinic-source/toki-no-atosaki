// 結び玉の画面。舫い紐の穴に玉を通す・外す。
import { HL } from "./haba.js";
import { kaku, ori } from "./ji.js";
import { heroTab, heroTabs, panel } from "./menu.js";
import { drawShina } from "./shina.js";
import { sfx } from "./sound.js";
import { CLOSE, KIN, LX, RX, USU, botan, dai, inRect, mado, masu, shinaDe } from "./waku.js";
import { BEADS, BEAD_STEP, BEAD_STAGE, beadStage, beadSlots, putBead, takeBead, statsOf, HERO_BASE } from "./data/rpg.js";

export const BEAD_BTN = { x: 184, y: 136, w: 150, h: 50 };
const TYPE_NAME = { michi: "満ち", hiki: "引き", shibuki: "しぶき", nagi: "凪" };
const KIND_NAME = { waza: "わざ玉", kamae: "構え玉", shio: "潮玉" };
const KIND_IRO = { waza: "#b0563f", kamae: "#4d7f6a", shio: "#4a6fc0" };
const MX = 638; // 右がわの左はし

// 玉を1つでも持っているか（持つまでは、入口のボタンを出さない）
export function hasBeads(s) {
  return (s.beadBox || []).length > 0 || Object.values(s.heroes).some((h) => (h.beads || []).length > 0);
}
export function hitBeadBtn(s, px, py) {
  return hasBeads(s) && inRect(BEAD_BTN, px, py);
}
export function drawBeadBtn(ctx, s) {
  if (!hasBeads(s)) return;
  ctx.fillStyle = "rgba(16,22,34,0.78)";
  ctx.beginPath();
  ctx.roundRect(BEAD_BTN.x, BEAD_BTN.y, BEAD_BTN.w, BEAD_BTN.h, 12);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "24px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("結び玉", BEAD_BTN.x + BEAD_BTN.w / 2, BEAD_BTN.y + 34);
}

// 縦に張った、青い舫い紐
function nawa(ctx, x, y0, y1, w = 9) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - w / 2, y0, w, y1 - y0);
  ctx.clip();
  const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  g.addColorStop(0, "#6f93d8");
  g.addColorStop(0.45, "#4668b4");
  g.addColorStop(1, "#1e2f66");
  ctx.fillStyle = g;
  ctx.fillRect(x - w / 2, y0, w, y1 - y0);
  ctx.strokeStyle = "rgba(14,22,52,0.75)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = y0 - w; y < y1 + w; y += 9) {
    ctx.moveTo(x - w / 2 - 1, y + w * 0.9);
    ctx.lineTo(x + w / 2 + 1, y);
  }
  ctx.stroke();
  ctx.restore();
}

export function createBeads(s) {
  let sel = s.team[0] || s.party[0];
  let note = "";
  const m = { closed: false, tama: null };
  const kago = () => s.beadBox || []; // まだ通していない玉
  const tooshi = () => s.heroes[sel].beads || []; // その人が通している玉
  // 選んでいる玉。人を替えたら、その人から見える玉へ移る
  const erabu = () => {
    const L = [...tooshi(), ...kago()];
    if (!L.some((b) => b.id === m.tama)) m.tama = ((kago()[0] || tooshi()[0]) ?? {}).id ?? null;
    return L.find((b) => b.id === m.tama) || null;
  };
  // 選んでいる玉を、通せないわけ（通せる・外せる時は空）
  m.wake = () => {
    const b = erabu();
    if (!b || tooshi().includes(b)) return "";
    const d = BEADS[b.id];
    const na = HERO_BASE[sel].name;
    if (tooshi().length >= beadSlots(s.heroes[sel].lv)) return "穴がふさがっている。先に1つ外そう";
    if (d.type && d.type === HERO_BASE[sel].type) return na + "は、もとから「" + TYPE_NAME[d.type] + "」の型だ";
    if (d.type && tooshi().some((q) => BEADS[q.id].type)) return "潮玉は、ひとりに1つまで";
    return "";
  };

  m.oku = () => {
    const lx = LX();
    const wl = 580 + HL;
    const wr = RX() - MX;
    const L = kago();
    const h = Math.min(132, 396 / Math.max(1, Math.ceil(L.length / 5)));
    const o = {
      tabs: heroTabs(s),
      na: { x: lx, y: 182, w: wl, h: 62 },
      ana: [0, 1, 2, 3].map((i) => ({ i, x: lx, y: 254 + i * 91, w: wl, h: 82 })),
      koto: { x: lx, y: 628, w: wl, h: 74 },
      masu: L.map((b, i) => ({ id: b.id, b, x: MX + (i % 5) * (wr / 5) + 3, y: 160 + Math.floor(i / 5) * h, w: wr / 5 - 6, h: h - 6 })),
    };
    if (erabu()) {
      o.kuwashi = { x: MX, y: 566, w: wr, h: 136 };
      o.kau = { x: MX + wr - 180, y: 598, w: 166, h: 76 };
    }
    return o;
  };
  // コントローラで選べる所
  m.rects = () => {
    const o = m.oku();
    return [...o.tabs, ...o.ana.filter((r) => tooshi()[r.i]), ...o.masu.map(shinaDe), ...(o.kau ? [{ ...o.kau, kin: true }] : []), CLOSE];
  };

  m.tap = (px, py) => {
    const at = (r) => r && inRect(r, px, py);
    if (at(CLOSE)) {
      m.closed = true;
      return;
    }
    const o = m.oku();
    const tb = o.tabs.find(at);
    if (tb) {
      sel = tb.id;
      note = "";
      erabu();
      sfx("next");
      return;
    }
    const an = o.ana.find(at);
    if (an) {
      const b = tooshi()[an.i];
      sfx(b ? "next" : "no");
      if (b) {
        m.tama = b.id;
        note = "";
      } else note = an.i < beadSlots(s.heroes[sel].lv) ? "空いている穴。右の玉を選んで、「通す」を押そう" : "この穴は、まだ開いていない";
      return;
    }
    const ms = o.masu.find(at);
    if (ms) {
      if (m.tama !== ms.id) sfx("next");
      m.tama = ms.id;
      note = "";
      return;
    }
    if (!at(o.kau)) return;
    const b = erabu();
    const d = BEADS[b.id];
    if (tooshi().includes(b)) {
      takeBead(s, sel, b.id);
      note = d.name + "を外した";
      sfx("equip");
      return;
    }
    const w = m.wake();
    if (w) {
      note = w;
      sfx("no");
      return;
    }
    putBead(s, sel, b.id);
    note = HERO_BASE[sel].name + "の紐に、" + d.name + "を通した";
    sfx("equip");
  };

  // ---- 描く ----
  // 育ちぐあい：小→中→大。次までの目盛り
  function sodachi(ctx, pts, x, y, w) {
    const iro = ctx.fillStyle;
    const g = beadStage(pts);
    const a = g ? BEAD_STEP[g - 1] : 0;
    const k = g >= 2 ? 1 : (pts - a) / (BEAD_STEP[g] - a);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.roundRect(x, y, w, 8, 4);
    ctx.fill();
    if (k > 0.02) {
      ctx.fillStyle = g >= 2 ? "#f0c860" : "#6fb8d8";
      ctx.beginPath();
      ctx.roundRect(x, y, Math.max(7, w * k), 8, 4);
      ctx.fill();
    }
    ctx.fillStyle = iro;
    return g >= 2 ? "育ちきった" : "あと" + (BEAD_STEP[g] - pts) + "勝で" + BEAD_STAGE[g + 1];
  }
  const DAN = ["#6f7d8f", "#4a7fc0", "#d0922c"];
  function dan(ctx, pts, x, y, o = 24) {
    const g = beadStage(pts);
    ctx.fillStyle = DAN[g];
    ctx.beginPath();
    ctx.roundRect(x, y, o, o, 6);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.round(o * 0.68)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(BEAD_STAGE[g], x + o / 2, y + o * 0.75);
    ctx.textAlign = "left";
  }

  function drawAna(ctx, r, t) {
    const b = tooshi()[r.i];
    const st = s.heroes[sel];
    const aki = r.i < beadSlots(st.lv);
    masu(ctx, r, b && b.id === m.tama, t);
    const c = { x: r.x + 8, y: r.y + 6, w: 70, h: 70 };
    const cx = c.x + 35;
    const cy = c.y + 35;
    ctx.textAlign = "left";
    if (!b) {
      // 空の穴（紐の輪）。まだ開いていない穴は、うすく
      ctx.globalAlpha = aki ? 1 : 0.35;
      ctx.fillStyle = "#0b1120";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#5b7ecb";
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.strokeStyle = "rgba(168,196,245,0.7)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 17, 21, 0, Math.PI * 0.8, Math.PI * 1.6);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = aki ? "#dbe4ee" : "#93a0b0";
      ctx.font = "22px sans-serif";
      ctx.fillText(aki ? "空いている穴" : "Lv" + (r.i === 2 ? 12 : 24) + "で開く穴", r.x + 96, r.y + 49);
      return;
    }
    const d = BEADS[b.id];
    dai(ctx, c);
    drawShina(ctx, b.id && "tama_" + b.id, cx, cy, 64);
    const x = r.x + 96;
    const w = r.x + r.w - 14 - x;
    ctx.fillStyle = "#fff";
    ctx.font = "bold 23px sans-serif";
    ctx.fillText(d.name, x, r.y + 33);
    dan(ctx, b.pts, x + ctx.measureText(d.name).width + 10, r.y + 13);
    ctx.fillStyle = "#c4d3e2";
    kaku(ctx, d.note, x, r.y + 64, w, 19, 14);
    ctx.textAlign = "right";
    ctx.fillStyle = "#8fd3ee";
    ctx.font = "17px sans-serif";
    ctx.fillText(sodachi(ctx, b.pts, x + w - 120, r.y + 36, 120), x + w, r.y + 28);
    ctx.textAlign = "left";
  }

  function drawKuwashi(ctx, o, t) {
    const b = erabu();
    const d = BEADS[b.id];
    const k = o.kuwashi;
    mado(ctx, k);
    const c = { x: k.x + 14, y: k.y + 15, w: 106, h: 106 };
    dai(ctx, c);
    drawShina(ctx, "tama_" + b.id, c.x + 53, c.y + 52, 94, { kage: 0.35 });
    const x = c.x + 122;
    const w = o.kau.x - 14 - x;
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 24px sans-serif";
    ctx.fillText(d.name, x, k.y + 38);
    const nw = ctx.measureText(d.name).width;
    dan(ctx, b.pts, x + nw + 10, k.y + 17, 26);
    // 玉の種類
    ctx.font = "bold 16px sans-serif";
    const kw = ctx.measureText(KIND_NAME[d.kind]).width + 16;
    ctx.fillStyle = KIND_IRO[d.kind];
    ctx.beginPath();
    ctx.roundRect(x + nw + 44, k.y + 17, kw, 26, 6);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(KIND_NAME[d.kind], x + nw + 52, k.y + 36);
    ctx.fillStyle = "#ffe9a8";
    const n = ori(ctx, d.tech ? "「" + d.tech.name + "」" + d.tech.note.replace("｜", "に、") : d.note, x, k.y + 68, w, 19, 23);
    ctx.fillStyle = "#8fd3ee";
    ctx.font = "17px sans-serif";
    const y = k.y + (n > 1 ? 112 : 104);
    const g = sodachi(ctx, b.pts, x, y + 6, Math.min(150, w));
    ctx.fillText(g, x + Math.min(150, w) + 10, y + 14, w - 160);
    const mine = tooshi().includes(b);
    botan(ctx, o.kau, mine ? "外す" : "通す", { nashi: !!m.wake(), kin: !mine, sub: HERO_BASE[sel].name + (mine ? "の紐から" : "の紐に") });
  }

  m.draw = (ctx, t = 0) => {
    panel(ctx, "結び玉", s);
    const o = m.oku();
    for (const r of o.tabs) heroTab(ctx, r, r.id === sel, t);
    const st = s.heroes[sel];
    const v = statsOf(sel, st);
    // だれの紐か
    mado(ctx, o.na);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(v.name + "の舫い紐", o.na.x + 20, o.na.y + 40);
    ctx.textAlign = "right";
    ctx.fillStyle = USU;
    ctx.font = "20px sans-serif";
    ctx.fillText("型　" + v.types.map((q) => TYPE_NAME[q] || q).join("＋") + "　　穴　" + beadSlots(st.lv) + "つ", o.na.x + o.na.w - 20, o.na.y + 39);
    // 紐は、4つの穴をつらぬいて通る
    const nx = o.ana[0].x + 43;
    nawa(ctx, nx, o.na.y + o.na.h, o.ana[3].y + o.ana[3].h + 4);
    for (const r of o.ana) drawAna(ctx, r, t);
    // 持っている玉
    ctx.textAlign = "left";
    ctx.fillStyle = KIN;
    ctx.font = "bold 23px sans-serif";
    ctx.fillText("持っている玉", MX + 4, 124);
    ctx.fillStyle = USU;
    ctx.font = "18px sans-serif";
    ctx.fillText("通したまま勝つと、玉が育つ", MX + 4, 149);
    if (!o.masu.length) {
      ctx.fillStyle = USU;
      ctx.font = "22px sans-serif";
      ctx.fillText("通していない玉は無い", MX + 4, 200);
    }
    for (const r of o.masu) {
      masu(ctx, r, r.id === m.tama, t);
      const e = Math.min(r.h - 28, r.w - 14);
      drawShina(ctx, "tama_" + r.id, r.x + r.w / 2, r.y + 4 + e / 2, e);
      dan(ctx, r.b.pts, r.x + r.w - 27, r.y + 5, 22);
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff";
      kaku(ctx, BEADS[r.id].name, r.x + r.w / 2, r.y + r.h - 8, r.w - 8, 18, 12);
      ctx.textAlign = "left";
    }
    if (o.kuwashi) drawKuwashi(ctx, o, t);
    const n = note || m.wake();
    if (n) {
      ctx.textAlign = "left";
      ctx.fillStyle = note ? "#8fe3a0" : "#e8c79a";
      ori(ctx, n, o.koto.x + 4, o.koto.y + 28, o.koto.w - 8, 21, 27);
    }
  };
  return m;
}
