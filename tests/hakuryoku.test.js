import test from "node:test";
import assert from "node:assert/strict";
import { KATA, enshutsu, hayasa, jiku, newHaku, yoriOf } from "../src/hakuryoku.js";
import { OX, setHaba } from "../src/haba.js";

// 1コマ（16.7ミリ秒）ずつ最後まで進めて、戦いの中で進んだ時間と、寄りぐあいの変わり方を見る
const tooshi = (type, dt = 1000 / 60) => {
  const h = newHaku();
  h.utsu(type, 960, 330);
  let t = 0, v = 0;
  const Z = [h.bai()];
  while (h.k) { v += h.susumu(dt); t += dt; Z.push(h.bai()); }
  return { h, t, v, Z };
};

test("止まって、ゆっくりになって、もとの速さにもどる", () => {
  const k = KATA.todome;
  assert.equal(hayasa(k, 10), 0);
  assert.equal(hayasa(k, k.tome + 10), k.hayasa);
  assert.ok(hayasa(k, enshutsu("todome")) > 0.999);
});

test("寄りは、止まっているあいだに寄りきり、終わりには、もとの大きさにもどる", () => {
  for (const type of Object.keys(KATA)) {
    const { Z } = tooshi(type);
    assert.ok(Math.abs(Math.max(...Z) - KATA[type].yori) < 0.012, type + " いちばん寄った所 " + Math.max(...Z));
    assert.equal(Z.at(-1), 1);
    // もどる時は、がくっと変わらない（1コマで3.5%まで）
    const i = Z.indexOf(Math.max(...Z));
    for (let n = i + 1; n < Z.length; n++) assert.ok(Z[n - 1] - Z[n] < 0.035, type + " " + (Z[n - 1] - Z[n]));
  }
  assert.equal(yoriOf(KATA.todome, 0), 0);
});

test("延びる時間は、ざこ・合体技で0.55秒まで、主で0.95秒まで", () => {
  const nobi = (type) => { const { t, v } = tooshi(type); return t - v; };
  for (const type of ["waza", "uke"]) assert.ok(nobi(type) < 90, type + nobi(type));
  for (const type of ["futari", "sannin", "todome"]) assert.ok(nobi(type) < 550, type + nobi(type));
  assert.ok(nobi("nushi") < 950, "nushi" + nobi("nushi"));
});

test("コマの間があいても（重い端末でも）、進む時間はほとんど同じ", () => {
  const a = tooshi("nushi", 1000 / 60), b = tooshi("nushi", 50);
  assert.ok(Math.abs(a.t - a.v - (b.t - b.v)) < 12, `${a.t - a.v} ${b.t - b.v}`);
});

test("寄っても、画面のはしが空かない", () => {
  for (const [w, h] of [[844, 390], [1280, 720], [932, 430]]) {
    setHaba(w, h, 47);
    for (const type of Object.keys(KATA)) for (const x of [420, 800, 960, 1180]) for (const y of [200, 330, 470]) {
      const z = KATA[type].yori, c = jiku(x, y, z);
      assert.ok(c.x + z * (-OX - c.x) <= -OX + 1e-6 && c.x + z * (1280 + OX - c.x) >= 1280 + OX - 1e-6);
      assert.ok(c.y + z * (0 - c.y) <= 1e-6 && c.y + z * (720 - c.y) >= 720 - 1e-6);
      // 相手は、まんなかへ近づくか、そのまま（遠ざからない）
      const x1 = c.x + z * (x - c.x);
      assert.ok(Math.abs(x1 - 640) <= Math.abs(x - 640) + 1e-6, `${type} ${x} → ${x1}`);
    }
  }
  setHaba(1280, 720, 0);
});

test("負けてやり直す時は、寄りもゆっくりも、すぐに消える", () => {
  const h = newHaku();
  h.utsu("nushi", 900, 400);
  h.susumu(300);
  assert.ok(h.bai() > 1.2 && h.susumu(16) < 8);
  h.yameru();
  assert.equal(h.bai(), 1);
  assert.equal(h.susumu(16), 16);
});
test("何も起きていない時は、時間も大きさも変えない", () => {
  const h = newHaku();
  assert.equal(h.susumu(16), 16);
  assert.equal(h.bai(), 1);
  assert.equal(h.yoru({}), false);
});
