// もちもの（つよさ・そうび・どうぐ）と、店の画面。
import { W, H } from "./data/world.js";
import { toggleTeam } from "./state.js";
import { CHARA, person } from "./render.js";
import {
  GEAR,
  ITEMS,
  SHOPS,
  MONEY,
  SLOTS,
  SLOT_NAME,
  RANK_NAME,
  statsOf,
  techsOf,
  expNeed,
  gearChoices,
  equipNext,
  equipBest,
  useItem,
  buy,
  owned,
  HERO_BASE,
  MAX_LV,
} from "./data/rpg.js";

export const BAG_BTN = { x: 24, y: 76, w: 150, h: 50 };
const CLOSE = { x: W - 190, y: 24, w: 166, h: 54 };

export function hitBagBtn(px, py) {
  return (
    px >= BAG_BTN.x &&
    px <= BAG_BTN.x + BAG_BTN.w &&
    py >= BAG_BTN.y &&
    py <= BAG_BTN.y + BAG_BTN.h
  );
}

export function drawBagBtn(ctx) {
  ctx.fillStyle = "rgba(16,22,34,0.75)";
  ctx.beginPath();
  ctx.roundRect(BAG_BTN.x, BAG_BTN.y, BAG_BTN.w, BAG_BTN.h, 12);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = "22px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("もちもの", BAG_BTN.x + BAG_BTN.w / 2, BAG_BTN.y + 33);
}

const inRect = (r, px, py) =>
  px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

function panel(ctx, title, s) {
  ctx.fillStyle = "rgba(12,17,28,0.96)";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#e8c56a";
  ctx.font = "bold 32px serif";
  ctx.textAlign = "left";
  ctx.fillText(title, 36, 62);
  ctx.fillStyle = "#fff";
  ctx.font = "24px sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(MONEY + "　" + s.gold, CLOSE.x - 24, 60);
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.beginPath();
  ctx.roundRect(CLOSE.x, CLOSE.y, CLOSE.w, CLOSE.h, 12);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.fillText("とじる", CLOSE.x + CLOSE.w / 2, CLOSE.y + 36);
}

function box(ctx, r, on) {
  ctx.fillStyle = on ? "rgba(143,211,238,0.22)" : "rgba(255,255,255,0.08)";
  ctx.beginPath();
  ctx.roundRect(r.x, r.y, r.w, r.h, 12);
  ctx.fill();
}

// 物の強さを一言で
export function gearText(g) {
  if (!g) return "なし";
  const parts = [];
  if (g.atk) parts.push("攻め+" + g.atk);
  if (g.def) parts.push("守り+" + g.def);
  if (g.hp) parts.push("体力+" + g.hp);
  if (g.tp) parts.push("わざの力+" + g.tp);
  if (g.spd) parts.push("素早さ+" + Math.round(g.spd * 10));
  return g.name + "　" + (parts.join("・") || "ふつう");
}

const rankMark = (g) => "〔" + (RANK_NAME[g.rank] || "並") + "〕";

// ---- もちもの ----
export function createBag(s) {
  let sel = s.party[0];
  let note = "";
  let eat = null; // 実は取り返しがつかないので、2回押して食べる
  const confirmEat = (key) => {
    const ok = eat === key + "/" + sel;
    eat = ok ? null : key + "/" + sel;
    return ok;
  };
  const m = { closed: false };
  const tabs = () =>
    s.party
      .filter((id) => s.heroes[id])
      .map((id, i, all) => {
        // 4人を超えたら、左の欄（幅580）に収まるように見出しを詰める
        const w = Math.min(184, Math.floor((580 - (all.length - 1) * 12) / all.length));
        return { id, x: 36 + i * (w + 12), y: 92, w, h: 56 };
      });
  const gearRow = (i) => ({ x: 36, y: 300 + i * 66, w: 580, h: 58 });
  const BEST = { x: 36, y: 502, w: 340, h: 46 };
  const TEAM = { x: 390, y: 502, w: 226, h: 46 };
  const itemRows = () =>
    Object.keys(ITEMS)
      .filter((k) => owned(s, k))
      .slice(0, 20)
      .map((k, i) => ({
        key: k,
        x: 650 + (i % 2) * 300,
        y: 146 + Math.floor(i / 2) * 52,
        w: 290,
        h: 47,
      }));

  m.tap = (px, py) => {
    if (inRect(CLOSE, px, py)) {
      m.closed = true;
      return;
    }
    const tb = tabs().find((r) => inRect(r, px, py));
    if (tb) {
      sel = tb.id;
      note = "";
      return;
    }
    for (let i = 0; i < SLOTS.length; i++) {
      if (inRect(gearRow(i), px, py)) {
        const kind = SLOTS[i];
        const before = s.heroes[sel][kind];
        equipNext(s, sel, kind);
        note =
          s.heroes[sel][kind] === before ? "ほかに持っていない" : "付け替えた";
        return;
      }
    }
    if (inRect(TEAM, px, py)) {
      const res = toggleTeam(s, sel);
      note =
        res === "lead"
          ? "ナギは外せない"
          : res === "full"
            ? "連れて歩けるのは3人まで。先に誰かをひかえに"
            : res === "in"
              ? HERO_BASE[sel].name + "を連れて行く"
              : HERO_BASE[sel].name + "をひかえにした";
      return;
    }
    if (inRect(BEST, px, py)) {
      equipBest(s);
      note = "みんなに、いちばん強い物を付けた";
      return;
    }
    const it = itemRows().find((r) => inRect(r, px, py));
    if (it)
      note = ITEMS[it.key].battleOnly
        ? "これは戦いの中でだけ使える"
        : ITEMS[it.key].fieldOnly && !confirmEat(it.key)
          ? ITEMS[it.key].name + "を食べさせる？　もう一度押すと食べる"
          : useItem(s, it.key, sel)
          ? HERO_BASE[sel].name + "に" + ITEMS[it.key].name + "を使った"
          : "いまは使えない";
  };

  m.draw = (ctx, t) => {
    panel(ctx, "もちもの", s);
    for (const r of tabs()) {
      box(ctx, r, r.id === sel);
      ctx.fillStyle = CHARA[r.id] || "#888";
      ctx.beginPath();
      ctx.arc(r.x + 30, r.y + 28, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "22px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(HERO_BASE[r.id].name, r.x + 54, r.y + 36);
    }
    const st = s.heroes[sel];
    const v = statsOf(sel, st);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(v.name + "　Lv " + st.lv, 36, 190);
    ctx.font = "20px sans-serif";
    ctx.fillStyle = "#cfd8e3";
    ctx.fillText(
      st.lv >= MAX_LV
        ? "これ以上は上がらない"
        : "次の Lv まで　あと " + (expNeed(st.lv) - st.exp),
      300,
      190,
    );
    ctx.fillStyle = "#fff";
    ctx.font = "22px sans-serif";
    ctx.fillText("体力　" + st.hp + " / " + v.maxHp, 36, 228);
    ctx.fillText("わざの力　" + st.tp + " / " + v.maxTp, 300, 228);
    ctx.fillText("攻め　" + v.atk, 36, 264);
    ctx.fillText("守り　" + v.def, 200, 264);
    ctx.fillText("素早さ　" + v.agi, 364, 264);
    SLOTS.forEach((kind, i) => {
      const r = gearRow(i);
      box(ctx, r, false);
      const n = gearChoices(s, sel, kind).length;
      ctx.textAlign = "left";
      ctx.fillStyle = "#9fb4c8";
      ctx.font = "16px sans-serif";
      ctx.fillText(
        SLOT_NAME[kind] +
          (kind === "weapon" ? "（" + HERO_BASE[sel].arm + "）" : ""),
        r.x + 16,
        r.y + 22,
      );
      ctx.fillStyle = "#fff";
      ctx.font = "22px sans-serif";
      ctx.fillText(gearText(GEAR[st[kind]]), r.x + 16, r.y + 48);
      ctx.fillStyle = "#8fd3ee";
      ctx.font = "16px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(n > 1 ? "押すと付け替え" : "", r.x + r.w - 14, r.y + 22);
    });
    box(ctx, BEST, false);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8c56a";
    ctx.font = "20px sans-serif";
    ctx.fillText(
      "いちばん強い物を、みんなに付ける",
      BEST.x + BEST.w / 2,
      BEST.y + 30,
    );
    const inTeam = s.team.includes(sel);
    box(ctx, TEAM, inTeam);
    ctx.font = "16px sans-serif";
    ctx.fillStyle = sel === "nagi" ? "#7c8794" : "#fff";
    ctx.fillText(inTeam ? "連れている（押すとひかえ）" : "ひかえ（押すと連れて行く）", TEAM.x + TEAM.w / 2, TEAM.y + 29);
    ctx.textAlign = "left";
    ctx.fillStyle = "#e8c56a";
    ctx.font = "20px sans-serif";
    ctx.fillText("わざ", 36, 580);
    techsOf(sel, st.lv).forEach((tc, i) => {
      ctx.fillStyle = "#fff";
      ctx.font = "18px sans-serif";
      ctx.fillText(tc.name + "（力" + tc.tp + "）", 36, 606 + i * 24);
      ctx.fillStyle = "#9fb4c8";
      ctx.font = "15px sans-serif";
      ctx.fillText(tc.note, 190, 606 + i * 24);
    });
    ctx.fillStyle = "#e8c56a";
    ctx.font = "20px sans-serif";
    ctx.fillText("どうぐ（押すと、えらんでいる人に使う）", 650, 132);
    const rows = itemRows();
    if (!rows.length) {
      ctx.fillStyle = "#9fb4c8";
      ctx.fillText("何も持っていない", 650, 180);
    }
    for (const r of rows) {
      const it = ITEMS[r.key];
      box(ctx, r, false);
      ctx.fillStyle = it.battleOnly ? "#c9b98a" : "#fff";
      ctx.font = "18px sans-serif";
      ctx.fillText(
        rankMark(it) + it.name + " ×" + s.items[r.key],
        r.x + 10,
        r.y + 21,
      );
      ctx.fillStyle = "#9fb4c8";
      ctx.font = "12px sans-serif";
      ctx.fillText(it.note, r.x + 10, r.y + 39);
    }
    ctx.fillStyle = "#cfd8e3";
    ctx.font = "18px sans-serif";
    ctx.fillText("舫い紐　残り " + (s.items.cord || 0) + " 本", 950, 690);
    if (note) {
      ctx.fillStyle = "#8fe3a0";
      ctx.font = "20px sans-serif";
      ctx.fillText(note, 110, 580);
    }
    person(ctx, 590, 262, CHARA[sel] || "#888", t, false, 0.9);
  };
  return m;
}

// ---- 店 ----
export function createShop(s, shopId) {
  const shop = SHOPS[shopId] || SHOPS.yorozu_now;
  let note = "いらっしゃい。";
  const m = { closed: false };
  const rows = () =>
    shop.goods.map((k, i) => ({
      key: k,
      x: 36 + (i % 2) * 608,
      y: 92 + Math.floor(i / 2) * (shop.goods.length > 12 ? 84 : 92),
      w: 592,
      h: shop.goods.length > 12 ? 77 : 84,
    }));
  m.tap = (px, py) => {
    if (inRect(CLOSE, px, py)) {
      m.closed = true;
      return;
    }
    const r = rows().find((x) => inRect(x, px, py));
    if (!r) return;
    const g = GEAR[r.key] || ITEMS[r.key];
    const res = buy(s, r.key);
    note =
      res === "ok"
        ? g.name +
          "を買った。" +
          (GEAR[r.key] ? "「もちもの」で付けられる。" : "")
        : res === "have"
          ? "それはもう持っている。"
          : MONEY + "が足りない。";
  };
  m.draw = (ctx) => {
    panel(ctx, shop.name, s);
    for (const r of rows()) {
      const g = GEAR[r.key] || ITEMS[r.key];
      const isGear = !!GEAR[r.key];
      const have = isGear && owned(s, r.key);
      box(ctx, r, false);
      ctx.textAlign = "left";
      ctx.fillStyle = have ? "#7c8794" : "#fff";
      ctx.font = "24px sans-serif";
      ctx.fillText(rankMark(g) + g.name, r.x + 16, r.y + 34);
      ctx.fillStyle = "#9fb4c8";
      ctx.font = "17px sans-serif";
      const about = !isGear
        ? g.note + "（持っている数 " + (s.items[r.key] || 0) + "）"
        : (g.who
            ? HERO_BASE[g.who].name + "の" + HERO_BASE[g.who].arm
            : g.kind === "armor"
              ? "身につける物・だれでも"
              : "かざり・だれでも") +
          "　" +
          gearText(g).split("　")[1];
      ctx.fillText(about, r.x + 16, r.y + 64);
      ctx.textAlign = "right";
      ctx.fillStyle = have
        ? "#7c8794"
        : s.gold >= g.price
          ? "#e8c56a"
          : "#c98a8a";
      ctx.font = "22px sans-serif";
      ctx.fillText(
        have ? "持っている" : g.price + " " + MONEY,
        r.x + r.w - 16,
        r.y + 36,
      );
    }
    ctx.textAlign = "left";
    ctx.fillStyle = "#8fe3a0";
    ctx.font = "22px sans-serif";
    ctx.fillText(note, 36, H - 28);
  };
  return m;
}
