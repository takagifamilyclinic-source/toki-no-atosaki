// 「なかま」の画面。連れていく3人と、ひかえを入れ替える。
// 持ち物の画面と同じ形（tap / draw / closed）で、main.js からは同じように扱う。
import { W, H } from "./data/world.js";
import { TEAM_MAX } from "./state.js";
import { HERO_BASE, HERO_PROFILE, PIP_NAME, FUTA, statsOf } from "./data/rpg.js";
import { drawArt } from "./art.js";
import { sfx } from "./sound.js";
import { CHARA } from "./render.js";

export const TEAM_BTN = { x: 24, y: 136, w: 150, h: 50 };
const CLOSE = { x: W - 190, y: 24, w: 166, h: 54 };
const inRect = (r, px, py) =>
  px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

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
const CARD_H = 262;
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
    s.team.map((id, i) => ({ id, ...row(TEAM_MAX, i, 124) }));
  const resRects = () => {
    const r = reserve();
    return r.map((id, i) => ({ id, ...row(Math.max(1, r.length), i, 432) }));
  };

  m.rects = () => [...teamRects(), ...resRects(), CLOSE];
  m.tap = (px, py) => {
    if (inRect(CLOSE, px, py)) {
      m.closed = true;
      return;
    }
    const t = teamRects().find((r) => inRect(r, px, py));
    const r = resRects().find((q) => inRect(q, px, py));
    if (r || t) sfx(t && t.id === "nagi" && !r ? "no" : "ok");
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
        note = "だれと交代する？　上の仲間を押そう";
      }
      return;
    }
    if (t) {
      if (t.id === "nagi") {
        note = "ナギは主人公。外せない";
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
    const pf = HERO_PROFILE[id] || { job: "", line: ["", ""], pips: [] };
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 26px sans-serif";
    ctx.fillText(HERO_BASE[id].name, r.x + 132, r.y + 46);
    ctx.font = "bold 17px sans-serif";
    ctx.fillStyle = "#e8c56a";
    // 二つ名があれば、役の横に出す。中身は下の2行に
    const fu = FUTA[st.futa];
    ctx.fillText(fu ? pf.job + "　「" + fu.name + "」" : pf.job, r.x + 132, r.y + 72, r.w - 144);
    ctx.font = "16px sans-serif";
    ctx.fillStyle = "#cfd6e2";
    ctx.fillText("Lv " + st.lv + "　体力 " + st.hp + "/" + v.maxHp, r.x + 132, r.y + 98);
    // 得意の目安（攻め・守り・速さ・支援）
    pf.pips.forEach((n, i) => {
      const py = r.y + 118 + i * 17;
      ctx.fillStyle = "#8fa0b8";
      ctx.font = "13px sans-serif";
      ctx.fillText(PIP_NAME[i], r.x + 132, py + 9);
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = k < n ? "#e8c56a" : "rgba(255,255,255,0.16)";
        ctx.beginPath();
        ctx.roundRect(r.x + 174 + k * 22, py, 18, 9, 3);
        ctx.fill();
      }
    });
    ctx.font = "15px sans-serif";
    ctx.fillStyle = "#cfd6e2";
    ctx.fillText(pf.line[0], r.x + 22, r.y + 214, r.w - 40);
    ctx.fillStyle = "#9aa6b8";
    if (fu) {
      ctx.fillStyle = "#e8c56a";
      ctx.fillText(fu.note, r.x + 22, r.y + 236, r.w - 40);
    } else ctx.fillText(pf.line[1], r.x + 22, r.y + 236, r.w - 40);
    if (id === "nagi") {
      ctx.fillStyle = "#8fa0b8";
      ctx.font = "13px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText("主人公・外せない", r.x + r.w - 12, r.y + 254);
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
      "たたかう仲間　" +
        s.team.length +
        "／" +
        TEAM_MAX +
        "",
      60,
      112,
    );
    const tr = teamRects();
    for (const r of tr) card(ctx, r, r.id, t, pick ? "swap" : "");
    // 空いている席
    for (let i = s.team.length; i < TEAM_MAX; i++) {
      const r = row(TEAM_MAX, i, 124);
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
    ctx.fillText("ひかえ　（戦いには出ないが、経験値は同じだけもらえる）", 60, 420);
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
        "ひかえの仲間を押して、入れ替える相手をえらぼう",
      W / 2,
      708,
    );
  };
  return m;
}
