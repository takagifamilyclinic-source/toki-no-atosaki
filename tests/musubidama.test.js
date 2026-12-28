// 「結び玉」の画面：置き場所・選ぶ・通す・外す
import test from "node:test";
import assert from "node:assert/strict";
import { setHaba, HL } from "../src/haba.js";
import { newState } from "../src/state.js";
import { BEADS, HERO_BASE, beadSlots, giveBead, newHero, putBead } from "../src/data/rpg.js";
import { createBeads } from "../src/beads.js";

const HABA = [[1280, 720, 0], [844, 390, 47], [2000, 720, 0]];
const MINNA = Object.keys(HERO_BASE).filter((id) => id !== "touma").slice(0, 8);
function jotai(ids = ["nagi", "sayo", "hayase"], tama = []) {
  const s = newState();
  s.party = ids.slice();
  s.team = ids.slice(0, 3);
  for (const id of ids) s.heroes[id] ||= newHero(id);
  for (const id of tama) giveBead(s, id);
  return s;
}
const naka = (r) => [r.x + r.w / 2, r.y + r.h / 2];

test("置き場所：玉が何個でも全部ならび、はみ出さず、重ならず、押せる大きさ", () => {
  const zenbu = Object.keys(BEADS);
  for (const [w, h, inset] of HABA) {
    setHaba(w, h, inset);
    for (const n of [1, 3, MINNA.length])
      for (const k of [0, 1, 6, zenbu.length]) {
        const s = jotai(MINNA.slice(0, n), zenbu.slice(0, k));
        s.heroes.nagi.lv = 30;
        const m = createBeads(s);
        assert.equal(m.oku().masu.length, k, "全部ならぶ");
        const L = m.rects();
        for (const r of L) {
          assert.ok(r.x >= 36 - HL - 0.01 && r.x + r.w <= 1246 + HL + 10, `よこ ${JSON.stringify(r)}`);
          assert.ok(r.y >= 18 && r.y + r.h <= 712, `たて ${JSON.stringify(r)}`);
          assert.ok(r.w >= 60 && r.h >= 50, `小さい ${JSON.stringify(r)}`);
        }
        for (const a of L) for (const b of L) assert.ok(a === b || a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y + 0.01 || b.y + b.h <= a.y + 0.01, "重なり");
      }
  }
  setHaba(1280, 720, 0);
});

test("玉は、押すと選ぶだけ。「通す」で通り、続けて押すと外れる", () => {
  const s = jotai(["nagi"], ["kai", "kugi"]);
  const m = createBeads(s);
  m.tap(...naka(m.oku().masu.find((r) => r.id === "kugi")));
  assert.equal(m.tama, "kugi");
  assert.equal(s.heroes.nagi.beads?.length || 0, 0, "選んだだけでは通らない");
  m.tap(...naka(m.oku().kau));
  assert.deepEqual(s.heroes.nagi.beads.map((b) => b.id), ["kugi"]);
  assert.deepEqual(m.oku().masu.map((r) => r.id), ["kai"]);
  assert.equal(m.tama, "kugi", "通した玉を選んだまま");
  m.tap(...naka(m.oku().kau));
  assert.equal(s.heroes.nagi.beads.length, 0);
  assert.equal(s.beadBox.length, 2);
});

test("通してある玉は、左の穴を押して選び、外せる", () => {
  const s = jotai(["nagi"], ["kai", "kugi"]);
  putBead(s, "nagi", "kai");
  const m = createBeads(s);
  m.tap(...naka(m.oku().ana[0]));
  assert.equal(m.tama, "kai");
  m.tap(...naka(m.oku().kau));
  assert.equal(s.heroes.nagi.beads.length, 0);
});

test("穴がいっぱい・同じ型の時は、通らず、わけが出る", () => {
  const s = jotai(["nagi"], ["kai", "kugi", "suzu", "s_" + HERO_BASE.nagi.type]);
  assert.equal(beadSlots(s.heroes.nagi.lv), 2);
  const m = createBeads(s);
  const osu = (id) => {
    m.tap(...naka(m.oku().masu.find((r) => r.id === id)));
    m.tap(...naka(m.oku().kau));
  };
  osu("s_" + HERO_BASE.nagi.type);
  assert.equal(s.heroes.nagi.beads?.length || 0, 0);
  assert.match(m.wake(), /もとから/);
  osu("kai");
  osu("kugi");
  m.tap(...naka(m.oku().masu.find((r) => r.id === "suzu")));
  assert.match(m.wake(), /穴/);
  m.tap(...naka(m.oku().kau));
  assert.equal(s.heroes.nagi.beads.length, 2);
});

test("人を替えると、前の人が通している玉は選べない", () => {
  const s = jotai(["nagi", "sayo"], ["kai", "kugi"]);
  putBead(s, "nagi", "kai");
  const m = createBeads(s);
  m.tap(...naka(m.oku().ana[0]));
  assert.equal(m.tama, "kai");
  m.tap(...naka(m.oku().tabs[1]));
  assert.equal(m.tama, "kugi");
  // 玉が1つも残っていない人では、何も選ばれず、押す所も無い
  m.tap(...naka(m.oku().kau));
  m.tap(...naka(m.oku().tabs[0]));
  assert.equal(m.tama, "kai");
});
