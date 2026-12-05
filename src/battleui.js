// 戦闘の絵と操作。計算は battle.js。場面の絵の上に重ねて描く（絵は仮）。
import {
  createBattle,
  tick,
  commands,
  act,
  settle,
  TRIO_NAME,
  TRIO_NOTE,
  duoNote,
  HEROES,
} from "./battle.js";
import { MONEY } from "./data/rpg.js";
import { person, CHARA } from "./render.js";
import { W, H } from "./data/world.js";

const heroPos = (i) => ({ x: 340 - i * 95, y: 470 + i * 42 });
const foePos = (j) => ({ x: 850 + j * 125, y: 470 + (j % 2) * 52 });
const MENU = { x: 440, y: 64, w: 400, h: 70, gap: 8 };

// s: 記録。勝ったときだけ、体力・経験・お金・持ち物を書き戻す
export function createSession(s, battleId) {
  const fresh = () =>
    createBattle(s.team, battleId, Math.random, s.heroes, s.items);
  let b = fresh();
  let lock = 0; // 打った・打たれた直後の短い間
  let pops = []; // 浮かぶ数字
  let banner = null; // わざの名前
  let page = "root"; // root | tech | item
  let pick = null; // {side:"foe"|"hero", cmd}
  let endT = 0;
  let report = null; // 勝ったあとの知らせ
  const ses = {
    done: null,
    get battle() {
      return b;
    },
    get page() {
      return page;
    },
    get pick() {
      return pick;
    },
    get report() {
      return report;
    },
    buttons,
    heroPos,
    foePos,
  };

  function buttons() {
    if (!b.active || lock > 0 || b.result || pick) return [];
    const c = commands(b);
    let list = [];
    if (page === "tech") {
      list = c.techs.map((t) => ({
        cmd: { type: "tech", id: t.id },
        label: t.name + "　（力 " + t.tp + "）",
        note: t.ok ? t.note : "わざの力が足りない",
        off: !t.ok,
        needsFoe: t.needsTarget,
      }));
      list.push({ back: true, label: "もどる", note: "" });
    } else if (page === "item") {
      list = c.items.map((it) => ({
        cmd: { type: "item", key: it.key },
        label: it.name + "　×" + it.count,
        note: it.note,
        needsHero: it.needsHero,
      }));
      list.push({ back: true, label: "もどる", note: "" });
    } else {
      list.push({
        cmd: { type: "attack" },
        label: "たたかう",
        note: "敵1体を打つ",
        needsFoe: true,
      });
      list.push({
        go: "tech",
        label: "わざ",
        note: "わざの力を使う（" + c.techs.length + "つ）",
      });
      for (const d of c.duo)
        list.push({
          cmd: { type: "duo", partner: d.partner },
          label: "2人技　" + d.name + "（" + HEROES[d.partner].name + "と）",
          note: duoNote(b.active, d.partner),
        });
      if (c.trio)
        list.push({
          cmd: { type: "trio" },
          label: "3人技　" + TRIO_NAME,
          note: TRIO_NOTE,
          big: true,
        });
      if (c.items.length)
        list.push({ go: "item", label: "どうぐ", note: "持ち物を使う" });
      if (c.wait && b.heroes.length > 1)
        list.push({
          cmd: { type: "wait" },
          label: "まつ",
          note: "仲間のゲージを待つ（2人技・3人技のため）",
        });
    }
    // 数が多いとき（どうぐ）は3列に並べる。1列だと画面の下へはみ出す
    if (page === "item" && list.length > 6) {
      const cw = 404;
      return list.map((it, i) => ({
        ...it,
        x: 22 + (i % 3) * (cw + 12),
        y: MENU.y + Math.floor(i / 3) * (MENU.h + MENU.gap),
        w: cw,
        h: MENU.h,
      }));
    }
    // 6つより多いときは2列（下の体力の欄に重ねない）
    if (list.length > 6)
      return list.map((it, i) => ({
        ...it,
        x: 232 + (i % 2) * (MENU.w + 16),
        y: MENU.y + Math.floor(i / 2) * (MENU.h + MENU.gap),
        w: MENU.w,
        h: MENU.h,
      }));
    return list.map((it, i) => ({
      ...it,
      x: MENU.x,
      y: MENU.y + i * (MENU.h + MENU.gap),
      w: MENU.w,
      h: MENU.h,
    }));
  }

  function drain() {
    if (!b.events.length) return;
    for (const e of b.events) {
      if (e.kind === "name") {
        banner = { text: e.text, t: 1100 };
        continue;
      }
      const p = e.side === "foe" ? foePos(e.index) : heroPos(e.index);
      const text =
        e.kind === "miss"
          ? "はずれ"
          : (e.kind === "heal" ? "+" : "") + e.amount + (e.weak ? "！" : "");
      const color =
        e.kind === "heal"
          ? "#8fe3a0"
          : e.kind === "miss"
            ? "#cfd8e3"
            : e.side === "foe"
              ? "#ffe08a"
              : "#ff8f8f";
      pops.push({
        x: p.x + (pops.length % 3) * 14 - 14,
        y: p.y - 110,
        text,
        color,
        t: 0,
      });
    }
    b.events.length = 0;
    lock = 520;
  }

  function doAct(cmd) {
    if (act(b, cmd)) {
      page = "root";
      drain();
    }
    pick = null;
  }

  ses.update = (dtMs) => {
    for (const p of pops) p.t += dtMs;
    pops = pops.filter((p) => p.t < 900);
    if (banner && (banner.t -= dtMs) <= 0) banner = null;
    if (b.result) {
      endT += dtMs;
      if (b.result === "win" && !report && endT > 700)
        report = { exp: b.reward.exp, gold: b.reward.gold, rows: settle(b, s) };
      return;
    }
    if (lock > 0) {
      lock -= dtMs;
      return;
    }
    tick(b, dtMs);
    drain();
  };

  ses.tap = (px, py) => {
    if (b.result === "win") {
      if (report && endT > 1300) ses.done = "win";
      return;
    }
    if (b.result === "lose") {
      if (endT > 700) {
        b = fresh();
        pops = [];
        banner = null;
        pick = null;
        page = "root";
        lock = 0;
        endT = 0;
      }
      return;
    }
    if (lock > 0 || !b.active) return;
    if (pick) {
      if (pick.side === "foe") {
        const j = b.foes.findIndex(
          (f, i) =>
            f.hp > 0 &&
            Math.hypot(foePos(i).x - px, foePos(i).y - 50 - py) <= 85,
        );
        if (j >= 0) doAct({ ...pick.cmd, target: j });
        else pick = null;
      } else {
        const i = b.heroes.findIndex(
          (h, k) => Math.hypot(heroPos(k).x - px, heroPos(k).y - 60 - py) <= 80,
        );
        if (i >= 0) doAct({ ...pick.cmd, target: i });
        else pick = null;
      }
      return;
    }
    const hit = buttons().find(
      (k) => px >= k.x && px <= k.x + k.w && py >= k.y && py <= k.y + k.h,
    );
    if (!hit || hit.off) return;
    if (hit.back) page = "root";
    else if (hit.go) page = hit.go;
    else if (hit.needsFoe && b.foes.filter((f) => f.hp > 0).length > 1)
      pick = { side: "foe", cmd: hit.cmd };
    else if (hit.needsHero) pick = { side: "hero", cmd: hit.cmd };
    else doAct(hit.cmd);
  };

  function bar(ctx, x, y, w, h, rate, color) {
    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, rate)) * w, h);
  }

  function ring(ctx, x, y, t) {
    ctx.strokeStyle = "#ffe08a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, 70 + Math.sin(t * 6) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }

  ses.draw = (ctx, t) => {
    ctx.fillStyle = "rgba(10,14,24,0.28)";
    ctx.fillRect(0, 0, W, H);
    // 敵
    b.foes.forEach((f, j) => {
      if (f.hp <= 0) return;
      const p = foePos(j);
      if (f.kind === "human") person(ctx, p.x, p.y, f.color, t, false, f.big ? 1.35 : 1.05);
      else {
        const big = f.big ? 1.9 : f.maxHp > 100 ? 1.35 : 1;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.ellipse(
          p.x,
          p.y - 34 * big + Math.sin(t * 3 + j) * 4,
          46 * big,
          34 * big,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.fillStyle = "#f3e9a8";
        ctx.beginPath();
        ctx.arc(
          p.x - 14,
          p.y - 40 * big + Math.sin(t * 3 + j) * 4,
          6,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      bar(ctx, p.x - 50, p.y + 14, 100, 8, f.hp / f.maxHp, "#e0603a");
      ctx.fillStyle = "#fff";
      ctx.font = "18px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(f.name, p.x, p.y + 44);
      if (pick && pick.side === "foe") ring(ctx, p.x, p.y - 50, t);
    });
    // 味方
    b.heroes.forEach((h, i) => {
      const p = heroPos(i);
      if (h.id === b.active) {
        ctx.fillStyle = "rgba(143,211,238,0.55)";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y + 4, 46, 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = h.hp > 0 ? 1 : 0.35;
      person(ctx, p.x, p.y, CHARA[h.id] || "#888", t, false, 1);
      ctx.globalAlpha = 1;
      if (h.guard > 0) {
        ctx.strokeStyle = "#cfd8e3";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.x + 34, p.y - 60, 44, -1.1, 1.1);
        ctx.stroke();
      }
      if (pick && pick.side === "hero") ring(ctx, p.x, p.y - 60, t);
    });
    // 下の帯：体力・わざの力・ゲージ
    ctx.fillStyle = "rgba(16,22,34,0.9)";
    ctx.fillRect(0, 590, W, 130);
    b.heroes.forEach((h, i) => {
      const x = 40 + i * 310;
      ctx.textAlign = "left";
      ctx.fillStyle = h.id === b.active ? "#8fd3ee" : "#fff";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(h.name + "　Lv" + h.lv, x, 620);
      ctx.font = "18px sans-serif";
      ctx.fillStyle = h.hp > 0 ? "#fff" : "#ff8f8f";
      ctx.fillText(
        h.hp > 0 ? "体 " + h.hp + "/" + h.maxHp : "たおれた",
        x,
        646,
      );
      ctx.fillStyle = "#b9c8ff";
      ctx.fillText("力 " + h.tp + "/" + h.maxTp, x + 150, 646);
      bar(ctx, x, 656, 270, 10, h.hp / h.maxHp, "#6fcf7f");
      bar(ctx, x, 672, 270, 6, h.maxTp ? h.tp / h.maxTp : 0, "#8f9cf0");
      bar(
        ctx,
        x,
        686,
        270,
        12,
        h.gauge / 100,
        h.gauge >= 100 ? "#8fd3ee" : "#4d7fa8",
      );
    });
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c56a";
    ctx.font = "20px sans-serif";
    ctx.fillText(b.tide >= 100 ? "潮位　満ちた（3人技）" : "潮位", 990, 628);
    bar(
      ctx,
      990,
      642,
      250,
      34,
      b.tide / 100,
      b.tide >= 100 ? "#e8c56a" : "#a8873a",
    );
    // 命令
    for (const k of buttons()) {
      ctx.fillStyle = k.big ? "rgba(120,90,20,0.94)" : "rgba(16,22,34,0.92)";
      ctx.beginPath();
      ctx.roundRect(k.x, k.y, k.w, k.h, 14);
      ctx.fill();
      ctx.strokeStyle = k.big ? "#e8c56a" : "rgba(255,255,255,0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.fillStyle = k.off ? "#7c8794" : "#fff";
      ctx.font = "25px sans-serif";
      ctx.fillText(k.label, k.x + 20, k.y + (k.note ? 31 : 44));
      ctx.fillStyle = k.off ? "#c98a8a" : "#9fb4c8";
      ctx.font = "16px sans-serif";
      if (k.note) ctx.fillText(k.note, k.x + 20, k.y + 56);
    }
    ctx.textAlign = "center";
    if (pick) {
      ctx.fillStyle = "#fff";
      ctx.font = "28px sans-serif";
      ctx.fillText(
        pick.side === "foe"
          ? "どの敵に？（敵を押す。ほかを押すとやめる）"
          : "だれに使う？（仲間を押す。ほかを押すとやめる）",
        W / 2,
        150,
      );
    }
    if (banner) {
      ctx.fillStyle = "rgba(16,22,34,0.85)";
      ctx.beginPath();
      ctx.roundRect(W / 2 - 200, 6, 400, 54, 16);
      ctx.fill();
      ctx.fillStyle = "#e8c56a";
      ctx.font = "bold 32px serif";
      ctx.fillText(banner.text, W / 2, 44);
    }
    for (const p of pops) {
      ctx.globalAlpha = 1 - p.t / 900;
      ctx.fillStyle = p.color;
      ctx.font = "bold 34px sans-serif";
      ctx.fillText(p.text, p.x, p.y - p.t * 0.05);
    }
    ctx.globalAlpha = 1;
    if (b.result === "lose") {
      ctx.fillStyle = "rgba(16,22,34,0.85)";
      ctx.beginPath();
      ctx.roundRect(W / 2 - 320, 240, 640, 120, 18);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 40px serif";
      ctx.fillText("たおれた……", W / 2, 292);
      ctx.font = "22px sans-serif";
      ctx.fillText(
        "画面を押すと、もう一度（失うものはありません）",
        W / 2,
        336,
      );
    }
    if (b.result === "win") {
      const rows = report ? report.rows.filter((r) => r.levels) : [];
      const lines = [];
      for (const r of rows) {
        lines.push(r.name + "は Lv" + r.lv + " に上がった！");
        for (const name of r.learned) lines.push("　「" + name + "」を覚えた");
      }
      const h = 184 + lines.length * 34;
      ctx.fillStyle = "rgba(16,22,34,0.9)";
      ctx.beginPath();
      ctx.roundRect(W / 2 - 340, 170, 680, h, 18);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 40px serif";
      ctx.fillText("追い払った", W / 2, 226);
      if (report) {
        ctx.font = "24px sans-serif";
        ctx.fillStyle = "#e8c56a";
        ctx.fillText(
          "経験 +" + report.exp + "　　" + MONEY + " +" + report.gold,
          W / 2,
          270,
        );
        ctx.fillStyle = "#8fe3a0";
        lines.forEach((ln, i) => ctx.fillText(ln, W / 2, 312 + i * 34));
        ctx.fillStyle = "#9fb4c8";
        ctx.font = "18px sans-serif";
        ctx.fillText("画面を押すと進む", W / 2, 170 + h - 18);
      }
    }
  };

  return ses;
}
