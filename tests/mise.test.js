// 店の画面：棚に並ぶ場所・選ぶ・買う・その場で装備する。品物の絵の表
import test from "node:test";
import assert from "node:assert/strict";
import { setHaba, HL } from "../src/haba.js";
import { newState } from "../src/state.js";
import { GEAR, ITEMS, BEADS, SHOPS, SHOP_TALK, newHero, statsOf, equipKey } from "../src/data/rpg.js";
import { createShop, narabi, kurabe } from "../src/mise.js";
import { SHINA } from "../src/data/shina.js";
import { HITO } from "../src/data/kao.js";

const HABA = [
  [1280, 720, 0], // 16:9
  [844, 390, 47], // 横に長いスマホ
  [2000, 720, 0], // いちばん広い
];
function jotai(ids = ["nagi", "sayo", "hayase"]) {
  const s = newState();
  s.party = ids.slice();
  s.team = ids.slice(0, 3);
  for (const id of ids) s.heroes[id] ||= newHero(id);
  s.gold = 1000;
  return s;
}
const naka = (r) => [r.x + r.w / 2, r.y + r.h / 2];

test("品物の絵が、装備・どうぐ・結び玉の全部にある", () => {
  for (const k of [...Object.keys(GEAR), ...Object.keys(ITEMS), ...Object.keys(BEADS).map((b) => "tama_" + b), "zeni"]) assert.ok(k in SHINA, k);
  const v = Object.values(SHINA);
  assert.equal(new Set(v).size, v.length, "同じ絵を2つの物に使っていない");
});

test("どの店の人にも、顔の絵がある", () => {
  for (const [id, t] of Object.entries(SHOP_TALK)) assert.ok(HITO[t.kao], id);
});

test("棚：品は1回ずつ、どうぐは上の段・装備は下の段。画面からはみ出さず、重ならず、指で押せる大きさ", () => {
  for (const [w, h, inset] of HABA) {
    setHaba(w, h, inset);
    for (const id of Object.keys(SHOPS)) {
      const goods = SHOPS[id].goods;
      const n = narabi(goods);
      assert.deepEqual(n.masu.map((r) => r.key).sort(), goods.slice().sort(), id);
      const dan = (f) => new Set(n.masu.filter((r) => f(r.key)).map((r) => r.y));
      assert.equal(dan((k) => ITEMS[k]).size, 1);
      assert.ok(Math.max(...dan((k) => ITEMS[k])) < Math.min(...dan((k) => GEAR[k])), id + "：どうぐが上");
      const all = [...n.masu, n.hito, n.koe, n.kuwashi];
      for (const r of all) {
        assert.ok(r.x >= 36 - HL - 0.01 && r.x + r.w <= 1244 + HL + 0.01, id + " よこ " + JSON.stringify(r));
        assert.ok(r.y >= 84 && r.y + r.h <= 712, id + " たて " + JSON.stringify(r));
      }
      for (const a of all)
        for (const b of all)
          if (a !== b) assert.ok(a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, id + " 重なり " + JSON.stringify([a, b]));
      for (const r of n.masu) assert.ok(r.w >= 100 && r.h >= 150, id + " 小さい " + r.w);
      const k = n.kau;
      assert.ok(k.w >= 170 && k.h >= 72 && k.x >= n.kuwashi.x && k.x + k.w <= n.kuwashi.x + n.kuwashi.w && k.y >= n.kuwashi.y && k.y + k.h <= n.kuwashi.y + n.kuwashi.h);
    }
  }
  setHaba(1280, 720, 0);
});

test("品を押すと選ぶだけ。「買う」を押すと買える", () => {
  const s = jotai();
  s.flags.sayo = s.flags.watch = s.flags.hayase = s.flags.sawbridge = true;
  const m = createShop(s, "yorozu_now");
  assert.equal(m.koe.text, SHOP_TALK.yorozu_now.hi);
  const r = m.narabi.masu.find((q) => q.key === "hoshiuo");
  m.tap(...naka(r));
  assert.equal(m.sel, "hoshiuo");
  assert.equal(s.gold, 1000, "選んだだけでは減らない");
  m.tap(...naka(m.narabi.kau));
  assert.equal(s.gold, 980);
  assert.equal(s.items.hoshiuo, 1);
  assert.equal(m.koe.text, SHOP_TALK.yorozu_now.ok);
  assert.equal(m.koe.iro.split(":")[0], "喜");
  m.tap(...naka(m.narabi.kau)); // どうぐは、続けて買える
  assert.equal(s.items.hoshiuo, 2);
});

test("銭が足りない・もう持っている時は買えず、店の人の顔と言葉が変わる", () => {
  const s = jotai();
  s.gold = 10;
  const m = createShop(s, "yorozu_now");
  m.tap(...naka(m.narabi.masu.find((q) => q.key === "hoshiuo")));
  m.tap(...naka(m.narabi.kau));
  assert.equal(s.gold, 10);
  assert.equal(m.koe.text, SHOP_TALK.yorozu_now.poor);
  assert.equal(m.koe.iro.split(":")[0], "困");
  s.items.yoroi1 = 1;
  s.gold = 500;
  m.tap(...naka(m.narabi.masu.find((q) => q.key === "yoroi1")));
  m.tap(...naka(m.narabi.kau));
  assert.equal(s.gold, 500);
  assert.equal(m.koe.text, SHOP_TALK.yorozu_now.have);
});

test("武器は、買ったその場で「装備する」が押せる。だれの物でもない所を押しても変わらない", () => {
  const s = jotai();
  s.flags.sayo = s.flags.watch = s.flags.hayase = true;
  const m = createShop(s, "yorozu_now");
  m.tap(...naka(m.narabi.masu.find((q) => q.key === "hakuto1")));
  assert.equal(m.osu().act, "buy");
  m.tap(...naka(m.narabi.kau));
  assert.equal(s.gold, 880);
  assert.notEqual(s.heroes.nagi.weapon, "hakuto1");
  assert.equal(m.osu().act, "equip");
  m.tap(...naka(m.narabi.kau));
  assert.equal(s.heroes.nagi.weapon, "hakuto1");
  assert.equal(m.osu().act, "have");
  assert.equal(s.gold, 880);
});

test("equipKey：持っていない物・ほかの人の武器は、付けられない", () => {
  const s = jotai();
  const w = s.heroes.nagi.weapon;
  assert.equal(equipKey(s, "nagi", "hakuto1"), false);
  s.items.yumi1 = 1;
  assert.equal(equipKey(s, "nagi", "yumi1"), false);
  assert.equal(s.heroes.nagi.weapon, w);
  assert.equal(equipKey(s, "sayo", "yumi1"), true);
  assert.equal(s.heroes.sayo.weapon, "yumi1");
});

test("くらべ：武器は持ち主だけ、よろいは連れている人の、今との差", () => {
  const s = jotai();
  const v = statsOf("nagi", s.heroes.nagi).atk;
  assert.deepEqual(kurabe(s, "hakuto1"), [{ id: "nagi", na: "攻め", ima: v, ato: v + 6 }]);
  s.items.yoroi1 = 1;
  s.heroes.sayo.armor = "yoroi1";
  const k = kurabe(s, "yoroi2");
  assert.deepEqual(k.map((q) => [q.id, q.ato - q.ima]), [["nagi", 5], ["sayo", 3], ["hayase", 5]]);
  assert.ok(k.every((q) => q.na === "守り"));
  assert.deepEqual(kurabe(s, "hoshiuo"), []);
  assert.equal(s.heroes.sayo.armor, "yoroi1", "くらべるだけで、付け替えない");
});

test("前に来た時より増えた品に、しるしが付く", () => {
  const s = jotai();
  createShop(s, "yorozu_now");
  s.flags.sayo = true;
  const m = createShop(s, "yorozu_now");
  assert.deepEqual([...m.fresh].sort(), ["kitsuke", "yumi1"]);
  assert.equal(m.koe.text, SHOP_TALK.yorozu_now.fresh);
});
