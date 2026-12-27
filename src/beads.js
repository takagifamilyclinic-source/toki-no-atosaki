// 結び玉の画面。舫い紐の穴に玉を通す・外す。
import { CHARA } from "./render.js";
import { sfx } from "./sound.js";
import { panel, box, heroTab, CLOSE, LX, RX } from "./menu.js";
import { HL } from "./haba.js";
import { kaku } from "./ji.js";
import { BEADS, BEAD_STEP, BEAD_STAGE, beadStage, beadSlots, putBead, takeBead, statsOf, HERO_BASE } from "./data/rpg.js";

export const BEAD_BTN = { x: 184, y: 136, w: 150, h: 50 };
const TYPE_NAME = { michi: "満ち", hiki: "引き", shibuki: "しぶき", nagi: "凪" };
const KIND_NAME = { waza: "わざ玉", kamae: "構え玉", shio: "潮玉" };
const inRect = (r, px, py) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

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

function grow(pts) {
  const g = beadStage(pts);
  return g >= 2 ? "育ちきった" : "あと" + (BEAD_STEP[g] - pts) + "勝で" + BEAD_STAGE[g + 1];
}

export function createBeads(s) {
  let sel = s.team[0] || s.party[0];
  let note = "玉を押すと、通す・外す。通したまま勝つと、玉が育つ";
  const m = { closed: false };
  const tabs = () =>
    s.party
      .filter((id) => s.heroes[id])
      .map((id, i, all) => {
        const w = Math.min(184, Math.floor((580 + HL - (all.length - 1) * 10) / all.length));
        return { id, x: LX() + i * (w + 10), y: 92, w, h: 56 };
      });
  const slotRows = () => [0, 1, 2, 3].map((i) => ({ i, x: LX(), y: 252 + i * 88, w: 580 + HL, h: 80 }));
  const boxRows = () => (s.beadBox || []).slice(0, 9).map((b, i) => ({ b, x: 650, y: 146 + i * 62, w: RX() - 650, h: 56 }));

  // コントローラで選べる所
  m.rects = () => {
    const open = beadSlots(s.heroes[sel].lv);
    return [...tabs(), ...slotRows().filter((r) => r.i < open && (s.heroes[sel].beads || [])[r.i]), ...boxRows(), CLOSE];
  };

  m.tap = (px, py) => {
    if (inRect(CLOSE, px, py)) {
      m.closed = true;
      return;
    }
    const tb = tabs().find((r) => inRect(r, px, py));
    if (tb) {
      sel = tb.id;
      note = "";
      sfx("next");
      return;
    }
    const st = s.heroes[sel];
    const sr = slotRows().find((r) => inRect(r, px, py));
    if (sr) {
      const bd = (st.beads || [])[sr.i];
      sfx(bd ? "equip" : "no");
      if (bd) {
        takeBead(s, sel, bd.id);
        note = BEADS[bd.id].name + "を外した";
      } else note = sr.i < beadSlots(st.lv) ? "空いている穴。右の玉を押すと、ここに通る" : "この穴は、まだ開いていない";
      return;
    }
    const br = boxRows().find((r) => inRect(r, px, py));
    if (br) {
      const res = putBead(s, sel, br.b.id);
      sfx(res === "ok" ? "equip" : "no");
      const d = BEADS[br.b.id];
      note =
        res === "ok"
          ? HERO_BASE[sel].name + "の紐に、" + d.name + "を通した"
          : res === "full"
            ? "穴がふさがっている。先に、通してある玉を外そう"
            : d.type === HERO_BASE[sel].type
              ? HERO_BASE[sel].name + "は、もとから「" + TYPE_NAME[d.type] + "」の型だ"
              : "潮玉は、ひとりに1つまで";
    }
  };

  m.draw = (ctx) => {
    panel(ctx, "結び玉", s);
    for (const r of tabs()) heroTab(ctx, r, r.id === sel);
    const st = s.heroes[sel];
    const v = statsOf(sel, st);
    const open = beadSlots(st.lv);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText(v.name + "の舫い紐", LX(), 194);
    ctx.font = "23px sans-serif";
    ctx.fillStyle = "#cfd8e3";
    ctx.fillText("型　" + v.types.map((t) => TYPE_NAME[t] || t).join("＋") + "　　穴　" + open + "つ", LX(), 232);
    for (const r of slotRows()) {
      const bd = (st.beads || [])[r.i];
      const locked = r.i >= open;
      box(ctx, r, false);
      ctx.textAlign = "left";
      if (bd) {
        const d = BEADS[bd.id];
        ctx.fillStyle = "#e8c56a";
        ctx.beginPath();
        ctx.arc(r.x + 34, r.y + 39, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "25px sans-serif";
        ctx.fillText(d.name + "　" + BEAD_STAGE[beadStage(bd.pts)], r.x + 64, r.y + 34);
        ctx.textAlign = "right";
        ctx.fillStyle = "#8fd3ee";
        ctx.font = "19px sans-serif";
        const gw = ctx.measureText(grow(bd.pts)).width;
        ctx.fillText(grow(bd.pts), r.x + r.w - 14, r.y + 64);
        ctx.fillText("押して外す", r.x + r.w - 14, r.y + 31);
        ctx.textAlign = "left";
        ctx.fillStyle = "#b4c6d8";
        kaku(ctx, d.note, r.x + 64, r.y + 64, r.w - gw - 96, 20, 15);
      } else {
        ctx.strokeStyle = locked ? "rgba(255,255,255,0.18)" : "rgba(232,197,106,0.7)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x + 34, r.y + 39, 15, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = locked ? "#93a0b0" : "#cfd8e3";
        ctx.font = "23px sans-serif";
        ctx.fillText(locked ? "Lv" + (r.i === 2 ? 12 : 24) + "で開く穴" : "空いている穴", r.x + 64, r.y + 46);
      }
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c56a";
    ctx.font = "22px sans-serif";
    ctx.fillText("持っている玉　押すと" + HERO_BASE[sel].name + "の紐に通す", 650, 132);
    const rows = boxRows();
    if (!rows.length) {
      ctx.fillStyle = "#9fb4c8";
      ctx.fillText("通していない玉は無い", 650, 184);
    }
    for (const r of rows) {
      const d = BEADS[r.b.id];
      box(ctx, r, false);
      ctx.textAlign = "left";
      ctx.fillStyle = "#fff";
      ctx.font = "23px sans-serif";
      ctx.fillText(d.name + "　" + BEAD_STAGE[beadStage(r.b.pts)], r.x + 14, r.y + 25);
      ctx.fillStyle = "#b4c6d8";
      kaku(ctx, d.note, r.x + 14, r.y + 48, r.w - 28, 19, 15);
      ctx.textAlign = "right";
      ctx.fillStyle = "#e8c56a";
      ctx.font = "19px sans-serif";
      ctx.fillText(KIND_NAME[d.kind], r.x + r.w - 12, r.y + 25);
    }
    if (note) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#8fe3a0";
      kaku(ctx, note, LX(), 644, 580 + HL, 23, 17);
    }
  };
  return m;
}
