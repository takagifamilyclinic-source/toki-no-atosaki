// 「もちもの」の画面：置き場所・付け替えの一覧・どうぐを使う
import test from "node:test";
import assert from "node:assert/strict";
import { setHaba, HL } from "../src/haba.js";
import { newState } from "../src/state.js";
import { GEAR, HERO_BASE, ITEMS, SLOTS, newHero, statsOf } from "../src/data/rpg.js";
import { createBag } from "../src/menu.js";

const HABA = [[1280, 720, 0], [844, 390, 47], [2000, 720, 0]];
const MINNA = Object.keys(HERO_BASE).filter((id) => id !== "touma").slice(0, 8);
function jotai(ids = ["nagi", "sayo", "hayase"]) {
  const s = newState();
  s.party = ids.slice();
  s.team = ids.slice(0, 3);
  for (const id of ids) s.heroes[id] ||= newHero(id);
  return s;
}
const naka = (r) => [r.x + r.w / 2, r.y + r.h / 2];
const kasanari = (L) => {
  for (const a of L) for (const b of L) if (a !== b && !(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01)) return [a, b];
  return null;
};

test("置き場所：人数・どうぐの数・画面の幅が変わっても、はみ出さず、重ならず、押せる大きさ", () => {
  for (const [w, h, inset] of HABA) {
    setHaba(w, h, inset);
    for (const n of [1, 3, MINNA.length])
      for (const k of [0, 3, 9, Object.keys(ITEMS).length]) {
        const s = jotai(MINNA.slice(0, n));
        Object.keys(ITEMS).slice(0, k).forEach((i) => (s.items[i] = 12));
        for (const g of Object.keys(GEAR)) s.items[g] = 1;
        const m = createBag(s);
        for (const migi of ["item", "tech", "gear"]) {
          m.miru(migi, "armor");
          const L = m.rects();
          for (const r of L) {
            assert.ok(r.x >= 36 - HL - 0.01 && r.x + r.w <= 1246 + HL + 10, `${migi} よこ ${JSON.stringify(r)}`);
            assert.ok(r.y >= 18 && r.y + r.h <= 712, `${migi} たて ${JSON.stringify(r)}`);
            assert.ok(r.w >= 60 && r.h >= 50, `${migi} 小さい ${JSON.stringify(r)}`);
          }
          assert.equal(kasanari(L), null, `${n}人 ${k}個 ${migi}`);
        }
      }
  }
  setHaba(1280, 720, 0);
});

test("装備の段を押すと、手持ちの一覧が右に出て、選ぶと付け替わる", () => {
  const s = jotai();
  s.items.yoroi1 = s.items.yoroi2 = 1;
  const m = createBag(s);
  m.tap(...naka(m.oku().gear[SLOTS.indexOf("armor")]));
  assert.equal(m.migi, "gear");
  assert.deepEqual(m.oku().list.map((r) => r.key), [null, "yoroi1", "yoroi2"]);
  assert.equal(s.heroes.nagi.armor ?? null, null, "開いただけでは変わらない");
  m.tap(...naka(m.oku().list[2]));
  assert.equal(s.heroes.nagi.armor, "yoroi2");
  m.tap(...naka(m.oku().list[0])); // 外す
  assert.equal(s.heroes.nagi.armor, null);
  m.tap(...naka(m.oku().gear[SLOTS.indexOf("armor")])); // もう一度押すと、どうぐに戻る
  assert.equal(m.migi, "item");
});

test("人を替えると、一覧もその人の物になる。ほかの人が付けている物は出ない", () => {
  const s = jotai();
  s.items.yoroi1 = s.items.yoroi2 = 1;
  s.heroes.nagi.armor = "yoroi2";
  const m = createBag(s);
  m.tap(...naka(m.oku().gear[1]));
  m.tap(...naka(m.oku().tabs[1]));
  assert.deepEqual(m.oku().list.map((r) => r.key), [null, "yoroi1"]);
});

test("どうぐは、押すと選ぶだけ。「使う」で使う。戦い用は使えない", () => {
  const s = jotai();
  s.items.hoshiuo = 2;
  s.items.kayaku = 1;
  s.heroes.nagi.hp = 10;
  const m = createBag(s);
  const oku = (k) => m.oku().masu.find((r) => r.key === k);
  m.tap(...naka(oku("hoshiuo")));
  assert.equal(s.items.hoshiuo, 2);
  m.tap(...naka(m.oku().tsukau));
  assert.equal(s.items.hoshiuo, 1);
  assert.equal(s.heroes.nagi.hp, 70);
  m.tap(...naka(oku("kayaku")));
  m.tap(...naka(m.oku().tsukau));
  assert.equal(s.items.kayaku, 1);
  // 使い切ったら、残っている物へ移る
  m.tap(...naka(oku("hoshiuo")));
  m.tap(...naka(m.oku().tsukau));
  assert.equal(s.items.hoshiuo, 0);
  assert.equal(m.item, "kayaku");
});

test("実は、2回押して食べる。人や品を替えたら、数え直す", () => {
  const s = jotai();
  s.items.mi_chikara = 2;
  const m = createBag(s);
  const v = statsOf("nagi", s.heroes.nagi).atk;
  const u = () => m.tap(...naka(m.oku().tsukau));
  u();
  assert.equal(s.items.mi_chikara, 2);
  m.tap(...naka(m.oku().tabs[1]));
  m.tap(...naka(m.oku().tabs[0]));
  u();
  assert.equal(s.items.mi_chikara, 2, "人を替えたので、数え直す");
  u();
  assert.equal(s.items.mi_chikara, 1);
  assert.equal(statsOf("nagi", s.heroes.nagi).atk, v + 2);
});

// ---- 物をもらった時の絵 ----
import { createRunner } from "../src/events.js";
import { EVENTS } from "../src/data/script.js";
import { SHINA } from "../src/data/shina.js";
import { kaoSaki } from "../src/kao.js";
import { SHOPS, SHOP_TALK } from "../src/data/rpg.js";

test("もらった直後の地の文に、その物の絵が付く。次の文には残らない", () => {
  const s = jotai();
  const r = createRunner(s);
  r.start([["say", "", "箱がある。"], ["item", "hoshiuo", 2], ["bead", "kai"], ["item", "cord", 1], ["flag", "x"], ["say", "", "手に入れた。"], ["say", "", "つぎの文。"]]);
  assert.equal(r.view.shina, undefined);
  r.tap();
  assert.deepEqual(r.view.shina, ["hoshiuo", "tama_kai", "himo"]);
  r.tap();
  assert.equal(r.view.shina, undefined);
});
test("手放した時・人のせりふには、絵は付かない。前の話の分も残らない", () => {
  const s = jotai();
  s.items.cord = 3;
  const r = createRunner(s);
  r.start([["item", "cord", -1], ["say", "", "結んだ。"], ["item", "hoshiuo", 1], ["say", "ナギ", "もらうね。"], ["say", "", "食べた。"], ["item", "yakiuo", 1]]);
  assert.equal(r.view.shina, undefined);
  r.tap();
  assert.equal(r.view.shina, undefined);
  r.tap();
  assert.equal(r.view.shina, undefined);
  r.tap();
  assert.equal(r.busy, false);
  r.start([["say", "", "別の話。"]]);
  assert.equal(r.view.shina, undefined);
});
test("話の中でもらう物は、どれも、もらったと書いてあって、絵がある", () => {
  let n = 0;
  const miru = (L, na) => {
    L.forEach((c, i) => {
      if (!Array.isArray(c)) return;
      if ((c[0] === "item" && (c[2] || 1) > 0 && c[1] !== "acorn") || c[0] === "bead") {
        n++;
        const key = c[0] === "bead" ? "tama_" + c[1] : c[1] === "cord" ? "himo" : c[1];
        assert.ok(key in SHINA, na + "：絵が無い " + key);
        const say = L.slice(i + 1).find((d) => d[0] === "say");
        assert.ok(say && say[1] === "" && /手に入れた|もらった|受け取った|入れた/.test(say[2]), na + "：もらったと書いていない " + key);
      }
      c.forEach((v) => Array.isArray(v) && Array.isArray(v[0]) && miru(v, na));
    });
  };
  for (const [k, ev] of Object.entries(EVENTS)) miru(ev, k);
  assert.ok(n >= 40, "見た数 " + n);
});
test("店を開く話では、店の人の顔も先に読んでおく", () => {
  for (const id of Object.keys(SHOPS)) assert.ok(kaoSaki([[["say", "", "…"], ["shop", id]]]).includes("kao_" + SHOP_TALK[id].kao), id);
});
