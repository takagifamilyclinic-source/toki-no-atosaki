// 「もちもの」の画面。左＝人（つよさと、付けている物）、右＝どうぐ・わざ・付け替えの一覧。
import { ART, drawArt } from "./art.js";
import { HL } from "./haba.js";
import { kaku, ori } from "./ji.js";
import { CHARA } from "./render.js";
import { drawShina } from "./shina.js";
import { sfx } from "./sound.js";
import { CLOSE, KIN, LX, RX, USU, botan, dai, dai1, inRect, kazu, kurai, mado, maku, masu, shinaDe, zeni } from "./waku.js";
import {
  GEAR,
  GEAR_LORE,
  HERO_BASE,
  HERO_PROFILE,
  ITEMS,
  MAX_LV,
  SLOTS,
  SLOT_NAME,
  equipBest,
  equipKey,
  expNeed,
  gearChoices,
  owned,
  statsOf,
  techsOf,
  useItem,
} from "./data/rpg.js";

export { CLOSE, LX, RX };
export const BAG_BTN = { x: 24, y: 76, w: 150, h: 50 };

export function hitBagBtn(px, py) {
  return inRect(BAG_BTN, px, py);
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

// 画面いっぱいの窓の、うしろの幕と、題・銭・とじる
export function panel(ctx, title, s) {
  maku(ctx, 0.86);
  const x = dai1(ctx, title);
  zeni(ctx, s.gold, Math.max(x + 40, CLOSE.x - 24));
}

// 仲間の顔。立ち絵の、頭の所だけを切り出す：[頭のまん中, 頭の大きさ]（どちらも、絵の高さを1とした長さ）
const ATAMA = { nagi: [0.285, 0.37], sayo: [0.3, 0.38], hayase: [0.272, 0.36], ganji: [0.363, 0.31], migiwa: [0.235, 0.36], tsugumi: [0.28, 0.37], homura: [0.35, 0.36], touma: [0.285, 0.41] };
export function drawAtama(ctx, id, cx, cy, size, on = true) {
  const im = ART["hero_" + id];
  const q = ATAMA[id];
  ctx.save();
  const r = size / 2;
  const iro = CHARA[id] || "#888";
  const g = ctx.createRadialGradient(cx, cy - r * 0.3, 2, cx, cy, r);
  g.addColorStop(0, iro);
  g.addColorStop(1, "#141c2e");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(cx - r, cy - r, size, size, 9);
  ctx.fill();
  ctx.clip();
  if (im && q) {
    const h = im.height * q[1];
    ctx.globalAlpha = on ? 1 : 0.62;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(im, im.height * q[0] - h / 2, 0, h, h, cx - r, cy - r + 2, size, size);
  }
  ctx.restore();
}

// 仲間の見出し。上に顔、下に名
export function heroTab(ctx, r, on, t = 0) {
  masu(ctx, r, on, t);
  const o = Math.min(r.h - 26, r.w - 8);
  drawAtama(ctx, r.id, r.x + r.w / 2, r.y + 4 + o / 2, o, on);
  ctx.fillStyle = on ? "#ffe9a8" : "#dbe4ee";
  ctx.textAlign = "center";
  kaku(ctx, HERO_BASE[r.id].name, r.x + r.w / 2, r.y + r.h - 6, r.w - 4, 18, 12, "bold");
  ctx.textAlign = "left";
}
// 見出しの置き場所。何人いても、左がわに収まる
export const heroTabs = (s) => {
  const L = s.party.filter((id) => s.heroes[id]);
  const w = Math.min(118, (580 + HL - (L.length - 1) * 8) / L.length);
  return L.map((id, i) => ({ id, x: LX() + i * (w + 8), y: 92, w, h: 80 }));
};

// 物の強さを一言で
export function gearKou(g) {
  const p = [g.atk && "攻め+" + g.atk, g.def && "守り+" + g.def, g.hp && "体力+" + g.hp, g.tp && "わざの力+" + g.tp, g.spd && "素早さ+" + Math.round(g.spd * 10)];
  return p.filter(Boolean).join("・") || "ふつう";
}
// 付けた時の、つよさ（一覧で、今とくらべる）
const HAKARU = [["atk", "攻め"], ["def", "守り"], ["maxHp", "体力"], ["maxTp", "わざの力"], ["agi", "素早さ"]];
export function sa(s, id, kind, key) {
  const a = statsOf(id, s.heroes[id]);
  const b = statsOf(id, { ...s.heroes[id], [kind]: key });
  return HAKARU.map(([v, na]) => ({ na, d: Math.round((b[v] - a[v]) * 10) / 10 })).filter((q) => q.d);
}

const MX = 638; // 右がわの左はし

export function createBag(s) {
  let sel = s.party[0];
  let note = "";
  let eat = null; // 実は取り返しがつかないので、2回押して食べる
  let kawari = 0; // 使った・付けた時に、絵が光る（始まった時刻。0＝まだ描いていない）
  const m = { closed: false, migi: "item", kind: "weapon", item: null };
  const mochi = () => Object.keys(ITEMS).filter((k) => owned(s, k));
  const erabu = () => {
    const L = mochi();
    if (!L.includes(m.item)) m.item = L[0] || null;
    return m.item;
  };
  m.miru = (migi, kind = m.kind) => {
    m.migi = migi;
    m.kind = kind;
  };
  Object.defineProperty(m, "sel", { get: () => sel });

  // どこに何を置くか
  m.oku = () => {
    const lx = LX();
    const wl = 580 + HL;
    const wr = RX() - MX;
    const o = {
      tabs: heroTabs(s),
      hito: { x: lx, y: 182, w: wl, h: 170 },
      gear: SLOTS.map((kind, i) => ({ kind, x: lx, y: 362 + i * 88, w: wl, h: 82 })),
      best: { x: lx, y: 634, w: 290, h: 68 },
      koto: { x: lx + 306, y: 634, w: wl - 306, h: 68 },
      migi: [
        { k: "item", label: "どうぐ", x: MX, y: 92, w: 140, h: 56 },
        { k: "tech", label: "わざ", x: MX + 150, y: 92, w: 140, h: 56 },
      ],
      masu: [],
      list: [],
    };
    if (m.migi === "item") {
      const L = mochi();
      const retsu = L.length > 8 ? 5 : 4;
      const w = wr / retsu;
      const h = Math.min(132, 394 / Math.max(1, Math.ceil(L.length / retsu)));
      o.masu = L.map((key, i) => ({ key, x: MX + (i % retsu) * w + 3, y: 160 + Math.floor(i / retsu) * h, w: w - 6, h: h - 6 }));
      if (L.length) {
        o.kuwashi = { x: MX, y: 566, w: wr, h: 136 };
        o.tsukau = { x: MX + wr - 196, y: 598, w: 182, h: 76 };
      }
    } else if (m.migi === "gear") {
      const L = gearChoices(s, sel, m.kind);
      const h = Math.min(92, 542 / Math.max(1, L.length));
      o.list = L.map((key, i) => ({ key, x: MX, y: 160 + i * h, w: wr, h: h - 7 }));
    }
    return o;
  };
  m.rects = () => {
    const o = m.oku();
    return [...o.tabs, ...o.gear, o.best, ...o.migi, ...o.masu.map(shinaDe), ...o.list, ...(o.tsukau ? [{ ...o.tsukau, kin: true }] : []), CLOSE];
  };

  const hitoDake = (it) => !it.eff.allHp; // 1人に使う物か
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
      eat = null;
      sfx("next");
      return;
    }
    const mt = o.migi.find(at);
    if (mt) {
      m.miru(mt.k);
      sfx("next");
      return;
    }
    const gr = o.gear.find(at);
    if (gr) {
      note = "";
      if (m.migi === "gear" && m.kind === gr.kind) m.miru("item");
      else m.miru("gear", gr.kind);
      sfx("next");
      return;
    }
    if (at(o.best)) {
      equipBest(s);
      sfx("equip");
      kawari = 0;
      note = "全員、手持ちでいちばん強い装備にした";
      return;
    }
    const ls = o.list.find(at);
    if (ls) {
      const st = s.heroes[sel];
      if ((st[m.kind] ?? null) === ls.key) return void sfx("no");
      if (ls.key) equipKey(s, sel, ls.key);
      else {
        st[m.kind] = null;
        const v = statsOf(sel, st);
        st.hp = Math.min(st.hp, v.maxHp);
        st.tp = Math.min(st.tp, v.maxTp);
      }
      kawari = 0;
      sfx("equip");
      note = ls.key ? GEAR[ls.key].name + "を付けた" : SLOT_NAME[m.kind] + "を外した";
      return;
    }
    const ms = o.masu.find(at);
    if (ms) {
      if (m.item !== ms.key) sfx("next");
      m.item = ms.key;
      eat = null;
      note = "";
      return;
    }
    if (!at(o.tsukau)) return;
    const key = erabu();
    const it = ITEMS[key];
    if (it.battleOnly) {
      note = "これは戦闘用。戦いの中で使おう";
      sfx("no");
      return;
    }
    if (it.fieldOnly && eat !== key + "/" + sel) {
      eat = key + "/" + sel;
      note = "食べると戻せない。もう一度押すと決定";
      sfx("next");
      return;
    }
    eat = null;
    const ok = useItem(s, key, sel);
    sfx(ok ? "heal" : "no");
    if (ok) kawari = 0;
    note = !ok ? "いまは使っても効果がない" : (hitoDake(it) ? HERO_BASE[sel].name : "みんな") + (it.fieldOnly ? "が" + it.name + "を食べた" : "に" + it.name + "を使った");
    erabu();
  };

  // ---- 描く ----
  // 名のとなりに、値と目盛り
  function mori(ctx, na, a, b, x, y, w, iro) {
    ctx.textAlign = "left";
    ctx.fillStyle = USU;
    ctx.font = "19px sans-serif";
    ctx.fillText(na, x, y);
    const aki = w - ctx.measureText(na).width - 10; // 数が3けた4けたになっても、名に重ならない
    ctx.fillStyle = "#fff";
    ctx.textAlign = "right";
    kaku(ctx, a + " / " + b, x + w, y, aki, 22, 14, "bold");
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.beginPath();
    ctx.roundRect(x, y + 7, w, 10, 5);
    ctx.fill();
    const k = Math.max(0, Math.min(1, a / Math.max(1, b)));
    if (k > 0.01) {
      const g = ctx.createLinearGradient(0, y + 7, 0, y + 17);
      g.addColorStop(0, iro[0]);
      g.addColorStop(1, iro[1]);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x, y + 7, Math.max(8, w * k), 10, 5);
      ctx.fill();
    }
  }

  function drawHito(ctx, r, t) {
    const st = s.heroes[sel];
    const v = statsOf(sel, st);
    mado(ctx, r);
    // 立ち絵。うしろに、その人の色
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(r.x + 7, r.y + 7, 168, r.h - 14, 9);
    ctx.clip();
    const g = ctx.createRadialGradient(r.x + 90, r.y + 74, 8, r.x + 90, r.y + 84, 120);
    g.addColorStop(0, (CHARA[sel] || "#888888") + "d0");
    g.addColorStop(1, (CHARA[sel] || "#888888") + "10");
    ctx.fillStyle = g;
    ctx.fillRect(r.x, r.y, 190, r.h);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(r.x + 91, r.y + r.h - 20, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    drawArt(ctx, "hero_" + sel, r.x + 91, r.y + r.h - 16, 144, false, 0.006 + 0.006 * Math.sin(t * 2));
    ctx.restore();
    const x = r.x + 190;
    const w = r.w - 206;
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 29px sans-serif";
    ctx.fillText(v.name, x, r.y + 38);
    const nw = ctx.measureText(v.name).width;
    ctx.fillStyle = "#ffe9a8";
    ctx.font = "bold 23px sans-serif";
    ctx.fillText("Lv " + st.lv, x + nw + 14, r.y + 37);
    const lw = ctx.measureText("Lv " + st.lv).width;
    const inTeam = s.team.includes(sel);
    // 右：役と、連れているか
    const tag = inTeam ? "連れている" : "ひかえ";
    ctx.font = "bold 17px sans-serif";
    const tw = ctx.measureText(tag).width + 18;
    ctx.fillStyle = inTeam ? "rgba(64,132,92,0.9)" : "rgba(90,100,118,0.9)";
    ctx.beginPath();
    ctx.roundRect(x + w - tw, r.y + 16, tw, 27, 7);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(tag, x + w - tw + 9, r.y + 36);
    ctx.fillStyle = KIN;
    ctx.textAlign = "right";
    kaku(ctx, (HERO_PROFILE[sel] || {}).job || "", x + w - tw - 10, r.y + 36, w - nw - lw - tw - 40, 19, 13);
    // 次のレベルまで
    ctx.textAlign = "left";
    const need = expNeed(st.lv);
    const k = st.lv >= MAX_LV ? 1 : Math.min(1, st.exp / need);
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(x, r.y + 48, w, 4);
    ctx.fillStyle = "#c9a84f";
    ctx.fillRect(x, r.y + 48, w * k, 4);
    ctx.fillStyle = USU;
    ctx.font = "17px sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(st.lv >= MAX_LV ? "レベル最大" : "次のレベルまで " + (need - st.exp), x + w, r.y + 70);
    ctx.textAlign = "left";
    const hw = (w - 24) / 2;
    mori(ctx, "体力", st.hp, v.maxHp, x, r.y + 96, hw, st.hp * 3 < v.maxHp ? ["#f3a08a", "#c5483a"] : ["#a5e7a0", "#4aa65a"]);
    mori(ctx, "わざの力", st.tp, v.maxTp, x + hw + 24, r.y + 96, hw, ["#a8d4ff", "#4a7fd0"]);
    [["攻め", v.atk], ["守り", v.def], ["素早さ", v.agi]].forEach(([na, n], i) => {
      const xx = x + (i * w) / 3;
      ctx.fillStyle = USU;
      ctx.font = "19px sans-serif";
      ctx.fillText(na, xx, r.y + 148);
      const aw = ctx.measureText(na).width;
      ctx.fillStyle = "#fff";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText(String(n), xx + aw + 10, r.y + 149);
    });
  }

  // 品の絵を置く台と、名・位・効き目・いわれ。装備の段と、付け替えの一覧で使う
  function shinaGyou(ctx, r, key, na, migite, on, t) {
    masu(ctx, r, on, t);
    const o = r.h - 12;
    const d = { x: r.x + 7, y: r.y + 6, w: o, h: o };
    dai(ctx, d);
    if (key) drawShina(ctx, key, d.x + o / 2, d.y + o / 2, o * 0.92);
    const x = d.x + o + 14;
    const w = r.x + r.w - 12 - x;
    ctx.textAlign = "right";
    ctx.font = "bold 19px sans-serif";
    let mw = 0;
    for (const [text, iro] of migite.slice().reverse()) {
      ctx.fillStyle = iro;
      ctx.fillText(text, x + w - mw, r.y + r.h * 0.31 + 4);
      mw += ctx.measureText(text).width + 8;
    }
    ctx.textAlign = "left";
    const g = GEAR[key];
    const hiroi = r.h > 72;
    const y1 = r.y + r.h * (na ? 0.55 : 0.36) + 3;
    if (na) {
      ctx.fillStyle = USU;
      ctx.font = "16px sans-serif";
      ctx.fillText(na, x, r.y + 20);
    }
    if (!g) {
      ctx.fillStyle = "#a7b0be";
      ctx.font = "22px sans-serif";
      ctx.fillText(na ? "付けていない" : "外す", x, r.y + r.h * 0.6);
      return;
    }
    kurai(ctx, g.rank, x, y1 - 20, 24);
    ctx.fillStyle = "#fff";
    const nw = w - 32 - (na ? 0 : mw);
    ctx.font = "bold 23px sans-serif";
    const namae = Math.min(ctx.measureText(g.name).width, nw);
    kaku(ctx, g.name, x + 32, y1, nw, 23, 15, "bold");
    if (na) {
      ctx.fillStyle = "#ffe9a8";
      kaku(ctx, gearKou(g), x + 32 + namae + 14, y1, w - 32 - namae - 14, 20, 13, "bold");
    }
    if (na || hiroi) {
      ctx.fillStyle = USU;
      kaku(ctx, GEAR_LORE[key] || "", x, r.y + r.h - 11, w, 18, 13);
    }
  }

  function drawDougu(ctx, o, t) {
    if (!o.masu.length) {
      ctx.fillStyle = USU;
      ctx.font = "22px sans-serif";
      ctx.fillText("どうぐ袋は空っぽだ", MX + 4, 200);
      return;
    }
    const key = erabu();
    for (const r of o.masu) {
      const it = ITEMS[r.key];
      masu(ctx, r, r.key === key, t);
      const e = Math.min(r.h - 24, r.w - 16);
      drawShina(ctx, r.key, r.x + r.w / 2, r.y + 3 + e / 2, e);
      ctx.textAlign = "center";
      ctx.fillStyle = it.battleOnly ? "#d8c89a" : "#fff";
      kaku(ctx, it.name, r.x + r.w / 2, r.y + r.h - 7, r.w - 8, 18, 12);
      kazu(ctx, "×" + s.items[r.key], r.x + r.w - 4, r.y + r.h - 24, 18);
    }
    const it = ITEMS[key];
    const k = o.kuwashi;
    mado(ctx, k);
    const d = { x: k.x + 14, y: k.y + 15, w: 106, h: 106 };
    dai(ctx, d);
    drawShina(ctx, key, d.x + 53, d.y + 52, 94, { kage: 0.35 });
    const x = d.x + 122;
    const w = o.tsukau.x - 14 - x;
    ctx.textAlign = "left";
    ctx.fillStyle = "#fff";
    ctx.font = "bold 25px sans-serif";
    const nw = Math.min(w - 36, ctx.measureText(it.name).width);
    kaku(ctx, it.name, x, k.y + 42, w - 36, 25, 17, "bold");
    kurai(ctx, it.rank, x + nw + 10, k.y + 21, 26);
    ctx.fillStyle = "#ffe9a8";
    ori(ctx, it.note.replace("戦闘用｜", ""), x, k.y + 76, w, 20, 25);
    ctx.fillStyle = USU;
    const mata = eat === key + "/" + sel;
    const label = it.battleOnly ? "戦いで使う" : mata ? "食べる" : it.fieldOnly ? "食べる" : "使う";
    botan(ctx, o.tsukau, label, { nashi: it.battleOnly, size: it.battleOnly ? 23 : 28, sub: it.battleOnly ? "" : mata ? "決定（戻せない）" : hitoDake(it) ? HERO_BASE[sel].name + (it.fieldOnly ? "が" : "に") : "みんなに" });
  }

  function drawWaza(ctx, t) {
    const st = s.heroes[sel];
    const ts = techsOf(sel, st.lv, st);
    const wr = RX() - MX;
    const p = Math.min(96, Math.floor(544 / Math.max(1, ts.length)));
    ts.forEach((tc, i) => {
      const r = { x: MX, y: 160 + i * p, w: wr, h: p - 7 };
      masu(ctx, r);
      ctx.textAlign = "left";
      ctx.fillStyle = "#fff";
      ctx.font = "bold 23px sans-serif";
      ctx.fillText(tc.name, r.x + 16, r.y + 28);
      ctx.textAlign = "right";
      ctx.fillStyle = "#b9d4ff";
      ctx.font = "bold 21px sans-serif";
      ctx.fillText("力 " + tc.tp, r.x + r.w - 16, r.y + 28);
      ctx.textAlign = "left";
      ctx.fillStyle = USU;
      ori(ctx, tc.note, r.x + 16, r.y + 53, r.w - 32, 20, 23);
    });
  }

  function drawIchiran(ctx, o, t) {
    const now = s.heroes[sel][m.kind] ?? null;
    for (const r of o.list) {
      const on = r.key === now;
      const L = on ? [] : sa(s, sel, m.kind, r.key);
      shinaGyou(ctx, r, r.key, "", on ? [["付けている", "#ffe9a8"]] : L.length ? L.map((q) => [q.na + (q.d > 0 ? " ▲" + q.d : " ▼" + -q.d), q.d > 0 ? "#8fe3a0" : "#f0958a"]) : [["変わらない", "#a7b0be"]], on, t);
    }
  }

  m.draw = (ctx, t) => {
    panel(ctx, "もちもの", s);
    const o = m.oku();
    for (const r of o.tabs) heroTab(ctx, r, r.id === sel, t);
    drawHito(ctx, o.hito, t);
    const st = s.heroes[sel];
    for (const r of o.gear) {
      const on = m.migi === "gear" && m.kind === r.kind;
      const n = gearChoices(s, sel, r.kind).length;
      shinaGyou(ctx, r, st[r.kind], SLOT_NAME[r.kind] + (r.kind === "weapon" ? "（" + HERO_BASE[sel].arm + "）" : ""), n > 1 ? [["付け替える ▶", "#8fd3ee"]] : [], on, t);
    }
    botan(ctx, o.best, "おまかせ装備", { sub: "全員・いちばん強い物", kin: false, size: 25 });
    // 右がわの見出し
    for (const r of o.migi) {
      masu(ctx, r, r.k === m.migi, t);
      ctx.textAlign = "center";
      ctx.fillStyle = r.k === m.migi ? "#ffe9a8" : "#dbe4ee";
      ctx.font = "bold 23px sans-serif";
      ctx.fillText(r.label, r.x + r.w / 2, r.y + 36);
    }
    // 舫い紐の残り
    ctx.textAlign = "right";
    ctx.fillStyle = "#dbe4ee";
    ctx.font = "21px sans-serif";
    const nokori = "舫い紐　残り " + (s.items.cord || 0) + " 本";
    if (s.party.includes("homura")) {
      ctx.fillText(nokori, RX(), 114);
      ctx.fillText("光の技　" + (s.light || 0) + " 回", RX(), 142);
    } else ctx.fillText(nokori, RX(), 128);
    drawShina(ctx, "himo", RX() - ctx.measureText(nokori).width - 26, s.party.includes("homura") ? 108 : 120, 40);
    ctx.textAlign = "left";
    if (m.migi === "item") drawDougu(ctx, o, t);
    else if (m.migi === "tech") drawWaza(ctx, t);
    else {
      ctx.textAlign = "left";
      drawIchiran(ctx, o, t);
    }
    if (note) {
      ctx.textAlign = "left";
      ctx.fillStyle = "#8fe3a0";
      ori(ctx, note, o.koto.x, o.koto.y + 28, o.koto.w, 21, 27);
    }
  };
  return m;
}
