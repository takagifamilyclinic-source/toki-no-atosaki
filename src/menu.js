// もちもの（つよさ・そうび・どうぐ）と、店の画面。
import { W, H } from "./data/world.js";
import { HL, nuru } from "./haba.js";
import { kaku, ori } from "./ji.js";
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
// 画面の左はしと右はし。広い画面では、切り欠きの内がわいっぱいまで使う
export const LX = () => 36 - HL;
export const RX = () => 1244 + HL;
export const CLOSE = { get x() { return W - 190 + HL; }, y: 24, w: 166, h: 54 };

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
  nuru(ctx);
  ctx.fillStyle = "#e8c56a";
  ctx.font = "bold 32px serif";
  ctx.textAlign = "left";
  ctx.fillText(title, LX(), 62);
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

// 仲間の見出し。人数が多くて細い時は、丸を下の線に替えて、名を縮めない
export function heroTab(ctx, r, on) {
  box(ctx, r, on);
  ctx.fillStyle = CHARA[r.id] || "#888";
  const hosoi = r.w < 130;
  if (hosoi) ctx.fillRect(r.x + 10, r.y + r.h - 9, r.w - 20, 4);
  else {
    ctx.beginPath();
    ctx.arc(r.x + 30, r.y + 28, 14, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#fff";
  ctx.textAlign = hosoi ? "center" : "left";
  kaku(ctx, HERO_BASE[r.id].name, hosoi ? r.x + r.w / 2 : r.x + 52, r.y + (hosoi ? 34 : 37), hosoi ? r.w - 6 : r.w - 58, 24, 16);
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
  let migi = "item"; // 右がわに出す物。"item"＝どうぐ、"tech"＝わざ
  const m = { closed: false };
  const WL = () => 580 + HL; // 左がわの幅
  const tabs = () =>
    s.party
      .filter((id) => s.heroes[id])
      .map((id, i, all) => {
        // 4人を超えたら、左がわに収まるように見出しを詰める
        const w = Math.min(184, Math.floor((WL() - (all.length - 1) * 10) / all.length));
        return { id, x: LX() + i * (w + 10), y: 92, w, h: 56 };
      });
  const gearRow = (i) => ({ x: LX(), y: 302 + i * 88, w: WL(), h: 80 });
  const BEST = () => ({ x: LX(), y: 570, w: 350, h: 54 });
  const TEAM = () => ({ x: LX() + 362, y: 570, w: WL() - 362, h: 54 });
  const migiTabs = () => [
    { k: "item", label: "どうぐ", x: 650, y: 92, w: 146, h: 56 },
    { k: "tech", label: "わざ", x: 806, y: 92, w: 146, h: 56 },
  ];
  // 数が少ないうちは、1つずつを大きく
  const itemRows = () => {
    if (migi !== "item") return [];
    const ks = Object.keys(ITEMS)
      .filter((k) => owned(s, k))
      .slice(0, 20);
    const p = Math.min(70, Math.floor(516 / Math.max(1, Math.ceil(ks.length / 2))));
    const w = (RX() - 650 - 10) / 2;
    return ks.map((k, i) => ({ key: k, x: 650 + (i % 2) * (w + 10), y: 160 + Math.floor(i / 2) * p, w, h: p - 6 }));
  };

  m.rects = () => [...tabs(), ...migiTabs(), ...SLOTS.map((k, i) => gearRow(i)), BEST(), ...itemRows(), CLOSE];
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
    const mt = migiTabs().find((r) => inRect(r, px, py));
    if (mt) {
      migi = mt.k;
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
    if (inRect(TEAM(), px, py)) {
      note = "入れ替えは、画面左上の「なかま」から";
      return;
    }
    if (inRect(BEST(), px, py)) {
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
    for (const r of tabs()) heroTab(ctx, r, r.id === sel);
    const x0 = LX();
    const x1 = x0 + 252;
    const st = s.heroes[sel];
    const v = statsOf(sel, st);
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 30px sans-serif";
    ctx.fillText(v.name + "　Lv " + st.lv, x0, 196);
    ctx.fillStyle = "#e8c56a";
    ctx.font = "bold 21px sans-serif";
    ctx.fillText((HERO_PROFILE[sel] || {}).job || "", x1, 178);
    ctx.font = "21px sans-serif";
    ctx.fillStyle = "#cfd8e3";
    ctx.fillText(st.lv >= MAX_LV ? "レベル最大" : "次のレベルまで " + (expNeed(st.lv) - st.exp), x1, 208);
    ctx.fillStyle = "#fff";
    ctx.font = "24px sans-serif";
    ctx.fillText("体力　" + st.hp + " / " + v.maxHp, x0, 248);
    ctx.fillText("わざの力　" + st.tp + " / " + v.maxTp, x1, 248);
    ctx.fillText("攻め　" + v.atk, x0, 285);
    ctx.fillText("守り　" + v.def, x0 + 164, 285);
    ctx.fillText("素早さ　" + v.agi, x0 + 328, 285);
    drawArt(ctx, "hero_" + sel, x0 + WL() - 32, 288, 124, false);
    // 装備：上から、どこに付ける物か・名と強さ・いわれ
    SLOTS.forEach((kind, i) => {
      const r = gearRow(i);
      box(ctx, r, false);
      const n = gearChoices(s, sel, kind).length;
      ctx.textAlign = "left";
      ctx.fillStyle = "#b4c6d8";
      ctx.font = "18px sans-serif";
      ctx.fillText(SLOT_NAME[kind] + (kind === "weapon" ? "（" + HERO_BASE[sel].arm + "）" : ""), r.x + 16, r.y + 22);
      ctx.fillStyle = "#fff";
      kaku(ctx, gearText(GEAR[st[kind]]), r.x + 16, r.y + 47, r.w - 32, 24, 18);
      ctx.fillStyle = "#b4c6d8";
      kaku(ctx, GEAR_LORE[st[kind]] || "", r.x + 16, r.y + 71, r.w - 32, 19, 15);
      ctx.fillStyle = "#8fd3ee";
      ctx.font = "19px sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(n > 1 ? "押して持ち替え" : "", r.x + r.w - 14, r.y + 23);
    });
    const best = BEST();
    box(ctx, best, false);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e8c56a";
    ctx.font = "23px sans-serif";
    ctx.fillText("おまかせ装備（全員）", best.x + best.w / 2, best.y + 35);
    const inTeam = s.team.includes(sel);
    const team = TEAM();
    box(ctx, team, inTeam);
    ctx.font = "22px sans-serif";
    ctx.fillStyle = sel === "nagi" ? "#9aa6b4" : "#fff";
    ctx.fillText(inTeam ? "連れている" : "ひかえ", team.x + team.w / 2, team.y + 35);
    if (note) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#8fe3a0";
      kaku(ctx, note, x0, 666, WL(), 23, 18);
    }
    // 右がわ
    for (const r of migiTabs()) {
      box(ctx, r, r.k === migi);
      ctx.textAlign = "center";
      ctx.fillStyle = r.k === migi ? "#fff" : "#b4c0ce";
      ctx.font = "23px sans-serif";
      ctx.fillText(r.label, r.x + r.w / 2, r.y + 36);
    }
    ctx.textAlign = "left";
    const rows = itemRows();
    if (migi === "tech") {
      const ts = techsOf(sel, st.lv);
      const p = Math.min(96, Math.floor(516 / Math.max(1, ts.length)));
      ts.forEach((tc, i) => {
        const r = { x: 650, y: 160 + i * p, w: RX() - 650, h: p - 6 };
        box(ctx, r, false);
        ctx.textAlign = "left";
        ctx.fillStyle = "#fff";
        ctx.font = "24px sans-serif";
        ctx.fillText(tc.name, r.x + 16, r.y + 28);
        ctx.textAlign = "right";
        ctx.fillStyle = "#b9c8ff";
        ctx.font = "21px sans-serif";
        ctx.fillText("力 " + tc.tp, r.x + r.w - 16, r.y + 28);
        ctx.textAlign = "left";
        ctx.fillStyle = "#b4c6d8";
        ori(ctx, tc.note, r.x + 16, r.y + 53, r.w - 32, 20, 23);
      });
    } else if (!rows.length) {
      ctx.fillStyle = "#b4c6d8";
      ctx.font = "22px sans-serif";
      ctx.fillText("どうぐ袋は空っぽだ", 652, 200);
    } else {
      ctx.fillStyle = "#e8c56a";
      ctx.font = "21px sans-serif";
      ctx.fillText("押すと" + HERO_BASE[sel].name + "に使う", 974, 127);
    }
    for (const r of rows) {
      const it = ITEMS[r.key];
      const big = r.h >= 54;
      box(ctx, r, false);
      ctx.fillStyle = it.battleOnly ? "#d8c89a" : "#fff";
      kaku(ctx, rankMark(it) + it.name + " ×" + s.items[r.key], r.x + 10, r.y + (big ? 26 : 20), r.w - 20, big ? 23 : 20, 17);
      ctx.fillStyle = "#b4c6d8";
      kaku(ctx, it.note, r.x + 12, r.y + r.h - (big ? 12 : 7), r.w - 22, big ? 19 : 17, 14);
    }
    ctx.fillStyle = "#cfd8e3";
    ctx.font = "21px sans-serif";
    if (s.party.includes("homura")) ctx.fillText("光の技　" + (s.light || 0) + " 回", 652, 704);
    ctx.textAlign = "right";
    ctx.fillText("舫い紐　残り " + (s.items.cord || 0) + " 本", RX(), 704);
    ctx.textAlign = "left";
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
      x: LX() + (i % 2) * ((RX() - LX() + 16) / 2),
      y: 92 + Math.floor(i / 2) * PITCH,
      w: (RX() - LX() - 16) / 2,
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
        ctx.roundRect(nx, r.y + r.h * 0.44 - 21, 74, 27, 6);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText("新入荷", nx + 10, r.y + r.h * 0.44 - 1);
      }
      // 左下：ひとこと。右下：だれ用か・強さ（武器は、いまの装備との差も）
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
      ctx.font = "19px sans-serif";
      ctx.fillText(spec, r.x + r.w - 16, r.y + r.h - 12);
      const sw = ctx.measureText(spec).width;
      ctx.textAlign = "left";
      ctx.fillStyle = have ? "#7c8794" : "#b4c6d8";
      kaku(ctx, isGear ? GEAR_LORE[r.key] || "" : g.note, r.x + 16, r.y + r.h - 12, r.w - sw - 52, 19, 15);
      ctx.textAlign = "right";
      ctx.fillStyle = have
        ? "#7c8794"
        : s.gold >= g.price
          ? "#e8c56a"
          : "#c98a8a";
      ctx.font = "23px sans-serif";
      ctx.fillText(
        have ? "購入ずみ" : g.price + " " + MONEY,
        r.x + r.w - 16,
        r.y + r.h * 0.44,
      );
    }
    // 店の人のひとこと（名札つき）
    ctx.textAlign = "left";
    ctx.font = "bold 21px sans-serif";
    const tw = ctx.measureText(talk.who).width + 28;
    const x0 = LX();
    ctx.fillStyle = "#e8c56a";
    ctx.beginPath();
    ctx.roundRect(x0, H - 55, tw, 36, 8);
    ctx.fill();
    ctx.fillStyle = "#1a2030";
    ctx.fillText(talk.who, x0 + 14, H - 29);
    ctx.fillStyle = "#fff";
    kaku(ctx, "「" + note + "」", x0 + tw + 12, H - 28, RX() - x0 - tw - 24, 25, 18);
  };
  return m;
}
