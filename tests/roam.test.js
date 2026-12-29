// 場面を歩く敵の一覧：話の中で場面が替わった時に、前の場面の敵を連れていかない
import test from "node:test";
import assert from "node:assert/strict";
import { createMure } from "../src/roam.js";

const TEKI = { chika: [{ id: "r1", foe: "sunahami", x: 760 }], hama: [{ id: "r2", foe: "yuhami", x: 820 }], toride: undefined };
const tsukuru = () => createMure((s) => (s.mode === "map" ? [{ id: "u1", foe: "arashidori", x: 10 }] : TEKI[s.sceneId]));
const ba = (sceneId, mode = "scene") => ({ mode, sceneId, era: "now" });

test("話の中で場面が替わったら、前の場面の敵は見せない", () => {
  const m = tsukuru();
  m.awaseru(ba("chika"));
  assert.deepEqual(m.mieru(ba("chika")).map((r) => r.id), ["r1"]);
  assert.deepEqual(m.mieru(ba("toride")), []);
  assert.deepEqual(m.mieru(ba("hama")), []);
});

test("話が終わったら、その場面の敵が、すっと出る（うすさ0から）", () => {
  const m = tsukuru();
  m.awaseru(ba("chika"));
  m.hanashi(ba("hama")); // 話の中で、もう見せていた場面
  assert.equal(m.awaseru(ba("hama")), true);
  assert.deepEqual(m.mieru(ba("hama")).map((r) => [r.id, r.a]), [["r2", 0]]);
});

test("ふつうに入った場面では、はじめから見えている。同じ場面なら、置き直さない", () => {
  const m = tsukuru();
  m.awaseru(ba("chika"));
  assert.deepEqual(m.mieru(ba("hama")), []); // 置き直す前に、1コマ描いただけ
  m.awaseru(ba("hama"));
  assert.equal(m.mieru(ba("hama"))[0].a, undefined);
  m.mieru(ba("hama"))[0].x = 900;
  assert.equal(m.awaseru(ba("hama")), false);
  assert.equal(m.mieru(ba("hama"))[0].x, 900);
});

test("話の中で行って帰ってきたら、敵は元のまま。次にふつうに入った時も、すぐ見える", () => {
  const m = tsukuru();
  m.awaseru(ba("chika"));
  m.mieru(ba("chika"))[0].x = 700;
  m.hanashi(ba("hama"));
  m.hanashi(ba("chika"));
  assert.equal(m.mieru(ba("chika"))[0].x, 700);
  assert.equal(m.awaseru(ba("chika")), false);
  m.awaseru(ba("hama"));
  assert.equal(m.mieru(ba("hama"))[0].a, undefined);
});

test("海の図では、すぐ出る（うすさを戻す役が、場面にしかいない）", () => {
  const m = tsukuru();
  m.awaseru(ba("chika"));
  m.hanashi(ba("chika", "map"));
  m.awaseru(ba("chika", "map"));
  assert.equal(m.mieru(ba("chika", "map"))[0].a, undefined);
});

test("忘れさせたら、同じ場面でも置き直す", () => {
  const m = tsukuru();
  m.awaseru(ba("chika"));
  m.mieru(ba("chika"))[0].dead = true;
  m.wasureru();
  assert.equal(m.awaseru(ba("chika")), true);
  assert.equal(m.mieru(ba("chika"))[0].dead, false);
});
