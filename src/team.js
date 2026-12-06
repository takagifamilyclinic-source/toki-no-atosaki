// 「なかま」の画面。連れていく3人と、ひかえを入れ替える。
// 持ち物の画面と同じ形（tap / draw / closed）で、main.js からは同じように扱う。
import { W, H } from "./data/world.js";
import { TEAM_MAX } from "./state.js";
import { HERO_BASE, statsOf } from "./data/rpg.js";
import { drawArt } from "./art.js";
import { CHARA } from "./render.js";

export const TEAM_BTN = { x: 24, y: 136, w: 150, h: 50 };
const CLOSE = { x: W - 190, y: 24, w: 166, h: 54 };
const inRect = (r, px, py) =>
  px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

// ひとことで言うと、どんな役か
const ROLE = {
  nagi: "斬りこみ役。敵の手を遅らせる",
  sayo: "弓と笛。傷を治し、敵の手を外させる",
  hayase: "戦槌。まとめて叩き、守りを崩す",
  ganji: "盾役。みんなの受ける傷を減らす",
};

// ひかえがいるときだけ、ボタンを出す
export function hasReserve(s) {
  return s.party.length > TEAM_MAX;
}

export function hitTeamBtn(s, px, py) {
  return hasReserve(s) && inRect(TEAM_BTN, px, py);
}

export function drawTeamBtn(ctx, s) {
  if (!hasReserve(s)) return;
  const b = TEAM_BTN;
  ctx.fillStyle = "rgba(16,22,34,0.75)";
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "22px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("なかま", b.x + b.w / 2, b.y + 33);
}

const CARD_W = 300;
const CARD_H = 250;
const row = (n, i, y) => {
  const gap = 28;
  const total = n * CARD_W + (n - 1) * gap;
  return { x: (W - total) / 2 + i * (CARD_W + gap), y, w: CARD_W, h: CARD_H };
};

export function createTeam(s) {
  const m = { closed: false };
  let pick = null; // ひかえから選んだ人（だれと替えるかを待っている）
  let note = "";
  const reserve = () => s.party.filter((id) => !s.team.includes(id));
  const teamRects = () =>
    s.team.map((id, i) => ({ id, ...row(TEAM_MAX, i, 128) }));
  const resRects = () => {
    const r = reserve();
    return r.map((id, i) => ({ id, ...row(Math.max(1, r.length), i, 436) }));
  };

  m.tap = (px, py) => {
    if (inRect(CLOSE, px, py)) {
      m.closed = true;
      return;
    }
    const t = teamRects().find((r) => inRect(r, px, py));
    const r = resRects().find((q) => inRect(q, px, py));
    if (r) {
      if (s.team.length < TEAM_MAX) {
        s.team.push(r.id);
        note = HERO_BASE[r.id].name + "を連れていく";
        pick = null;
      } else if (pick === r.id) {
        pick = null;
        note = "";
      } else {
        pick = r.id;
        note = "だれと替える？　上の3人から押す";
      }
      return;
    }
    if (t) {
      if (t.id === "nagi") {
        note = "ナギは外せない";
        return;
      }
      const i = s.team.indexOf(t.id);
      if (pick) {
        s.team[i] = pick;
        note =
          HERO_BASE[pick].name +
          "が入り、" +
          HERO_BASE[t.id].name +
          "はひかえに回った";
        pick = null;
      } else {
        s.team.splice(i, 1);
        note = HERO_BASE[t.id].name + "をひかえにした";
      }
      return;
    }
    pick = null;
    note = "";
  };

  function card(ctx, r, id, t, mode) {
    const st = s.heroes[id];
    const v = statsOf(id, st);
    const sel = pick === id;
    const can = mode === "swap" && id !== "nagi";
    ctx.fillStyle = sel ? "rgba(60,48,20,0.95)" : "rgba(26,36,56,0.95)";
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, 14);
    ctx.fill();
    ctx.strokeStyle =
      sel || can
        ? "rgba(232,197,106," + (0.65 + 0.35 * Math.sin(t * 5)) + ")"
        : "rgba(255,255,255,0.22)";
    ctx.lineWidth = sel || can ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = CHARA[id] || "#888";
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, 10, r.h, [14, 0, 0, 14]);
    ctx.fill();
    drawArt(ctx, "hero_" + id, r.x + 70, r.y + 150, 124, false);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(HERO_BASE[id].name, r.x + 132, r.y + 54);
    ctx.font = "20px sans-serif";
    ctx.fillStyle = "#e8c56a";
    ctx.fillText("Lv " + st.lv, r.x + 132, r.y + 86);
    ctx.fillStyle = "#cfd6e2";
    ctx.fillText("体力 " + st.hp + "/" + v.maxHp, r.x + 132, r.y + 116);
    ctx.fillText("力 " + st.tp + "/" + v.maxTp, r.x + 132, r.y + 144);
    ctx.font = "17px sans-serif";
    ctx.fillStyle = "#aeb8c8";
    const role = ROLE[id] || "";
    const cut = role.indexOf("。") + 1;
    ctx.fillText(role.slice(0, cut), r.x + 24, r.y + 190);
    ctx.fillText(role.slice(cut), r.x + 24, r.y + 214);
    if (id === "nagi") {
      ctx.fillStyle = "#8fa0b8";
      ctx.font = "15px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("いつも先頭", r.x + r.w - 14, r.y + 238);
    }
  }

  m.draw = (ctx, t) => {
    ctx.fillStyle = "rgba(12,17,28,0.96)";
    ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c56a";
    ctx.font = "bold 32px serif";
    ctx.fillText("なかま", 36, 62);
    ctx.fillStyle = "rgba(16,22,34,0.9)";
    ctx.beginPath();
    ctx.roundRect(CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "24px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("とじる", CLOSE.x + CLOSE.w / 2, CLOSE.y + 36);

    ctx.textAlign = "left";
    ctx.font = "22px sans-serif";
    ctx.fillStyle = "#8fd3ee";
    ctx.fillText(
      "連れていく（" +
        s.team.length +
        "／" +
        TEAM_MAX +
        "人）　戦うのは、この3人",
      60,
      112,
    );
    const tr = teamRects();
    for (const r of tr) card(ctx, r, r.id, t, pick ? "swap" : "");
    // 空いている席
    for (let i = s.team.length; i < TEAM_MAX; i++) {
      const r = row(TEAM_MAX, i, 128);
      ctx.strokeStyle = "rgba(255,255,255,0.3)";
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#8fa0b8";
      ctx.font = "20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("空き", r.x + r.w / 2, r.y + r.h / 2 + 6);
    }
    ctx.textAlign = "left";
    ctx.font = "22px sans-serif";
    ctx.fillStyle = "#8fd3ee";
    ctx.fillText("ひかえ　（戦わないが、経験は同じだけ入る）", 60, 420);
    const rr = resRects();
    for (const r of rr) card(ctx, r, r.id, t, "");
    if (!rr.length) {
      ctx.fillStyle = "#8fa0b8";
      ctx.font = "20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("ひかえは、いない", W / 2, 560);
    }
    ctx.textAlign = "center";
    ctx.font = "22px sans-serif";
    ctx.fillStyle = note ? "#f3e2ad" : "#aeb8c8";
    ctx.fillText(
      note ||
        "ひかえの人を押すと、入れ替えられる。上の人を押すと、ひかえに回る",
      W / 2,
      708,
    );
  };
  return m;
}
