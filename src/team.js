// 「なかま」の画面。連れていく3人と、ひかえを入れ替える。
// 持ち物の画面と同じ形（tap / draw / closed）で、main.js からは同じように扱う。
import { W } from "./data/world.js";
import { HL } from "./haba.js";
import { kaku } from "./ji.js";
import { TEAM_MAX } from "./state.js";
import { CLOSE, KIN, LX, USU, dai1, inRect, mado, maku } from "./waku.js";
import { HERO_BASE, HERO_PROFILE, PIP_NAME, FUTA, statsOf } from "./data/rpg.js";
import { drawArt } from "./art.js";
import { sfx } from "./sound.js";
import { CHARA } from "./render.js";

export const TEAM_BTN = { x: 24, y: 136, w: 150, h: 50 };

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

// 札の幅は、人数と画面の広さで決める（4人ならぶと細く、3人までなら広く）
const CARD_H = 258;
const row = (n, i, y) => {
  const gap = n > 3 ? 14 : 24;
  const w = Math.min(404, Math.floor((1260 + 2 * HL - (n - 1) * gap) / n));
  const total = n * w + (n - 1) * gap;
  return { x: (W - total) / 2 + i * (w + gap), y, w, h: CARD_H };
};

export function createTeam(s) {
  const m = { closed: false };
  let pick = null; // ひかえから選んだ人（だれと替えるかを待っている）
  let note = "";
  const reserve = () => s.party.filter((id) => !s.team.includes(id));
  const teamRects = () =>
    s.team.map((id, i) => ({ id, ...row(TEAM_MAX, i, 122) }));
  const resRects = () => {
    const r = reserve();
    return r.map((id, i) => ({ id, ...row(Math.max(1, r.length), i, 424) }));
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
    mado(ctx, r, { fuchi: sel || can ? 0.2 : 0.5 });
    // 立ち絵のうしろに、その人の色
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(r.x + 7, r.y + 7, 118, 190, 9);
    ctx.clip();
    const iro = CHARA[id] || "#888888";
    const g = ctx.createRadialGradient(r.x + 66, r.y + 88, 6, r.x + 66, r.y + 96, 118);
    g.addColorStop(0, iro + "d0");
    g.addColorStop(1, iro + "10");
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, 126, 200);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(r.x + 66, r.y + 178, 40, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    drawArt(ctx, "hero_" + id, r.x + 66, r.y + 182, 146, false, 0.006 + 0.006 * Math.sin(t * 2 + r.x));
    ctx.restore();
    if (sel || can) {
      ctx.strokeStyle = "rgba(246,214,128," + (0.65 + 0.35 * Math.sin(t * 5)) + ")";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.stroke();
    }
    const tx = r.x + 138; // 字の左はし
    const tw = r.x + r.w - 16 - tx;
    const pf = HERO_PROFILE[id] || { job: "", line: ["", ""], pips: [] };
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 27px sans-serif";
    ctx.fillText(HERO_BASE[id].name, tx, r.y + 38);
    ctx.textAlign = "right";
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "bold 21px sans-serif";
    ctx.fillText("Lv " + st.lv, tx + tw, r.y + 37);
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c56a";
    // 二つ名があれば、役の横に出す。中身は下の2行に
    const fu = FUTA[st.futa];
    kaku(ctx, fu ? pf.job + "「" + fu.name + "」" : pf.job, tx, r.y + 64, tw, 20, 14, "bold");
    // 体力
    ctx.fillStyle = USU;
    ctx.font = "18px sans-serif";
    ctx.fillText("体力", tx, r.y + 91);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "right";
    kaku(ctx, st.hp + " / " + v.maxHp, tx + tw, r.y + 91, tw - 44, 20, 14, "bold");
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.roundRect(tx, r.y + 97, tw, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = st.hp * 3 < v.maxHp ? "#e0705c" : "#6cc47c";
    ctx.beginPath();
    ctx.roundRect(tx, r.y + 97, Math.max(6, (tw * st.hp) / v.maxHp), 7, 3.5);
    ctx.fill();
    // 得意の目安（攻め・守り・速さ・支援）
    const pw = Math.min(34, Math.floor((tw - 44) / 5));
    pf.pips.forEach((n, i) => {
      const py = r.y + 113 + i * 22;
      ctx.fillStyle = USU;
      ctx.font = "18px sans-serif";
      ctx.fillText(PIP_NAME[i], tx, py + 12);
      for (let k = 0; k < 5; k++) {
        ctx.fillStyle = k < n ? KIN : "rgba(255,255,255,0.14)";
        ctx.beginPath();
        ctx.roundRect(tx + 44 + k * pw, py + 1, pw - 4, 10, 3);
        ctx.fill();
      }
    });
    ctx.fillStyle = "#dbe2ec";
    kaku(ctx, pf.line[0], r.x + 18, r.y + 220, r.w - 34, 19, 14);
    ctx.fillStyle = fu ? "#e8c56a" : "#a9b4c4";
    kaku(ctx, fu ? fu.note : pf.line[1], r.x + 18, r.y + 244, r.w - 34, 19, 14);
  }

  m.draw = (ctx, t) => {
    maku(ctx, 0.88);
    const x = dai1(ctx, "なかま");
    ctx.textAlign = "left";
    ctx.font = "bold 22px sans-serif";
    ctx.fillStyle = USU;
    ctx.fillText("たたかう仲間　" + s.team.length + "／" + TEAM_MAX, x + 28, 61);
    const tr = teamRects();
    for (const r of tr) card(ctx, r, r.id, t, pick ? "swap" : "");
    // 空いている席
    for (let i = s.team.length; i < TEAM_MAX; i++) {
      const r = row(TEAM_MAX, i, 122);
      ctx.fillStyle = "rgba(255,255,255,0.04)";
      ctx.strokeStyle = "rgba(232,197,106,0.45)";
      ctx.setLineDash([10, 8]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 14);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#8fa0b8";
      ctx.font = "20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("空き", r.x + r.w / 2, r.y + r.h / 2 + 6);
    }
    ctx.textAlign = "left";
    ctx.font = "bold 22px sans-serif";
    ctx.fillStyle = KIN;
    ctx.fillText("ひかえ", LX(), 411);
    ctx.font = "19px sans-serif";
    ctx.fillStyle = USU;
    ctx.fillText("戦いには出ないが、経験値は同じだけもらえる", LX() + 86, 410);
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
