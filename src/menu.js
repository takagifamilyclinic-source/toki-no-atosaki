// もちもの（つよさ・そうび・どうぐ）と、店の画面。
import { W, H } from "./data/world.js";
import { CHARA } from "./render.js";
import { drawArt } from "./art.js";
import { sfx } from "./sound.js";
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
  HERO_PROFILE,
  GEAR_LORE,
  SHOP_TALK,
  stockOf,
  MAX_LV,
} from "./data/rpg.js";

export const BAG_BTN = { x: 24, y: 76, w: 150, h: 50 };
export const CLOSE = { x: W - 190, y: 24, w: 166, h: 54 };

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

export function panel(ctx, title, s) {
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

export function box(ctx, r, on) {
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

  m.rects = () => [...tabs(), ...SLOTS.map((k, i) => gearRow(i)), BEST, ...itemRows(), CLOSE];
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
    for (let i = 0; i < SLOTS.length; i++) {
      if (inRect(gearRow(i), px, py)) {
        const kind = SLOTS[i];
        const before = s.heroes[sel][kind];
        equipNext(s, sel, kind);
        sfx(s.heroes[sel][kind] === before ? "no" : "equip");
        note =
          s.heroes[sel][kind] === before ? "替えの装備を持っていない" : GEAR[s.heroes[sel][kind]].name + "に持ち替えた";
        return;
      }
    }
    if (inRect(TEAM, px, py)) {
      note = "入れ替えは、画面左上の「なかま」から";
      return;
    }
    if (inRect(BEST, px, py)) {
      equipBest(s);
      sfx("equip");
      note = "全員、手持ちでいちばん強い装備にした";
      return;
    }
    const it = itemRows().find((r) => inRect(r, px, py));
    const had = it ? s.items[it.key] || 0 : 0;
    if (it) {
      note = ITEMS[it.key].battleOnly
        ? "これは戦闘用。戦いの中で使おう"
        : ITEMS[it.key].fieldOnly && !confirmEat(it.key)
          ? ITEMS[it.key].name + "を食べる？　もう一度押すと決定"
          : useItem(s, it.key, sel)
          ? HERO_BASE[sel].name + "に" + ITEMS[it.key].name + "を使った"
          : "いまは使っても効果がない";
      sfx((s.items[it.key] || 0) < had ? "heal" : "no");
    }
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
      ctx.fillText(HERO_BASE[r.id].name, r.x + 50, r.y + 36, r.w - 56);
    }
    const st = s.heroes[sel];
    const v = statsOf(sel, st);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(v.name + "　Lv " + st.lv, 36, 190);
    ctx.font = "bold 16px sans-serif";
    ctx.fillStyle = "#e8c56a";
    ctx.fillText((HERO_PROFILE[sel] || {}).job || "", 300, 168);
    ctx.font = "20px sans-serif";
    ctx.fillStyle = "#cfd8e3";
    ctx.fillText(
      st.lv >= MAX_LV
        ? "レベル最大"
        : "次のレベルまで　あと " + (expNeed(st.lv) - st.exp),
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
          (kind === "weapon" ? "（" + HERO_BASE[sel].arm + "）" : "") +
          (GEAR_LORE[st[kind]] ? "　" + GEAR_LORE[st[kind]] : ""),
        r.x + 16,
        r.y + 22,
        r.w - 150,
      );
      ctx.fillStyle = "#fff";
      ctx.font = "22px sans-serif";
      ctx.fillText(gearText(GEAR[st[kind]]), r.x + 16, r.y + 48);
      ctx.fillStyle = "#8fd3ee";
      ctx.font = "16px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(n > 1 ? "押して持ち替え" : "", r.x + r.w - 14, r.y + 22);
    });
    box(ctx, BEST, false);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8c56a";
    ctx.font = "20px sans-serif";
    ctx.fillText(
      "おまかせ装備（全員）",
      BEST.x + BEST.w / 2,
      BEST.y + 30,
    );
    const inTeam = s.team.includes(sel);
    box(ctx, TEAM, inTeam);
    ctx.font = "16px sans-serif";
    ctx.fillStyle = sel === "nagi" ? "#7c8794" : "#fff";
    ctx.fillText(inTeam ? "連れている" : "ひかえ", TEAM.x + TEAM.w / 2, TEAM.y + 29);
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
      ctx.fillText(tc.note, 190, 606 + i * 24, 430);
    });
    ctx.fillStyle = "#e8c56a";
    ctx.font = "20px sans-serif";
    ctx.fillText("どうぐ　押すと" + HERO_BASE[sel].name + "に使う", 650, 132);
    const rows = itemRows();
    if (!rows.length) {
      ctx.fillStyle = "#9fb4c8";
      ctx.fillText("どうぐ袋は空っぽだ", 650, 180);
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
      ctx.fillText(it.note, r.x + 10, r.y + 39, r.w - 20);
    }
    ctx.fillStyle = "#cfd8e3";
    ctx.font = "18px sans-serif";
    ctx.fillText("舫い紐　残り " + (s.items.cord || 0) + " 本", 950, 690);
    if (s.party.includes("homura")) ctx.fillText("光の技　" + (s.light || 0) + " 回", 950, 656);
    if (note) {
      ctx.fillStyle = "#8fe3a0";
      ctx.font = "20px sans-serif";
      ctx.fillText(note, 110, 580);
    }
    drawArt(ctx, "hero_" + sel, 588, 284, 112, false);
  };
  return m;
}

// ---- 店 ----
export function createShop(s, shopId) {
  const shop = SHOPS[shopId] || SHOPS.yorozu_now;
  const talk = SHOP_TALK[shopId] || SHOP_TALK.yorozu_now;
  // いま並んでいる品。前に来たときより増えていたら、店の人が知らせる
  const goods = stockOf(shopId, s);
  if (!s.shopSeen) s.shopSeen = {};
  const before = s.shopSeen[shopId] || [];
  const fresh = new Set(before.length ? goods.filter((k) => !before.includes(k)) : []);
  s.shopSeen[shopId] = goods.slice();
  let note = fresh.size ? talk.fresh || talk.hi : talk.hi;
  const m = { closed: false };
  // 品数が多い店でも、下の口上の上に収まる高さにする
  const PITCH = Math.min(92, Math.floor((H - 156) / Math.max(4, Math.ceil(goods.length / 2))));
  const rows = () =>
    goods.map((k, i) => ({
      key: k,
      x: 36 + (i % 2) * 608,
      y: 92 + Math.floor(i / 2) * PITCH,
      w: 592,
      h: PITCH - 8,
    }));
  m.rects = () => [...rows(), CLOSE];
  m.tap = (px, py) => {
    if (inRect(CLOSE, px, py)) {
      m.closed = true;
      return;
    }
    const r = rows().find((x) => inRect(x, px, py));
    if (!r) return;
    const g = GEAR[r.key] || ITEMS[r.key];
    const res = buy(s, r.key);
    sfx(res === "ok" ? "coin" : "no");
    note =
      res === "ok"
        ? talk.ok +
          (GEAR[r.key] ? "　（" + g.name + "は「もちもの」で装備できる）" : "")
        : res === "have"
          ? talk.have
          : talk.poor;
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
      ctx.font = (PITCH < 80 ? 21 : 24) + "px sans-serif";
      ctx.fillText(rankMark(g) + g.name, r.x + 16, r.y + r.h * 0.44);
      if (fresh.has(r.key)) {
        const nx = r.x + 24 + ctx.measureText(rankMark(g) + g.name).width;
        ctx.fillStyle = "#e0603a";
        ctx.beginPath();
        ctx.roundRect(nx, r.y + r.h * 0.44 - 20, 62, 24, 6);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 14px sans-serif";
        ctx.fillText("新入荷", nx + 10, r.y + r.h * 0.44 - 3);
      }
      ctx.fillStyle = "#9fb4c8";
      ctx.font = "17px sans-serif";
      // 左下：ひとこと。右下：だれ用か・強さ（武器は、いまの装備との差も）
      ctx.fillText(isGear ? GEAR_LORE[r.key] || "" : g.note, r.x + 16, r.y + r.h - 12, r.w - 300);
      let spec;
      if (!isGear) spec = "手持ち ×" + (s.items[r.key] || 0);
      else {
        const power = gearText(g).split("　")[1];
        if (g.who) {
          const h = s.heroes[g.who];
          const now = h && GEAR[h.weapon] ? GEAR[h.weapon].atk || 0 : null;
          const d = now === null ? null : (g.atk || 0) - now;
          spec =
            HERO_BASE[g.who].name +
            "専用　" +
            power +
            (d === null || have ? "" : d > 0 ? "　▲" + d : d < 0 ? "　▼" + -d : "　＝");
        } else spec = (g.kind === "armor" ? "よろい" : "かざり") + "・全員　" + power;
      }
      ctx.textAlign = "right";
      ctx.fillStyle = have ? "#7c8794" : "#cfe6c8";
      ctx.font = "16px sans-serif";
      ctx.fillText(spec, r.x + r.w - 16, r.y + r.h - 12);
      ctx.textAlign = "right";
      ctx.fillStyle = have
        ? "#7c8794"
        : s.gold >= g.price
          ? "#e8c56a"
          : "#c98a8a";
      ctx.font = "22px sans-serif";
      ctx.fillText(
        have ? "購入ずみ" : g.price + " " + MONEY,
        r.x + r.w - 16,
        r.y + r.h * 0.44,
      );
    }
    // 店の人のひとこと（名札つき）
    ctx.textAlign = "left";
    ctx.font = "bold 18px sans-serif";
    const tw = ctx.measureText(talk.who).width + 28;
    ctx.fillStyle = "#e8c56a";
    ctx.beginPath();
    ctx.roundRect(36, H - 52, tw, 32, 8);
    ctx.fill();
    ctx.fillStyle = "#1a2030";
    ctx.fillText(talk.who, 50, H - 30);
    ctx.fillStyle = "#fff";
    ctx.font = "22px sans-serif";
    ctx.fillText("「" + note + "」", 36 + tw + 12, H - 28, W - tw - 90);
  };
  return m;
}
