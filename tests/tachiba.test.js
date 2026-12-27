// 話のあいだの立ち位置：話している人を隠さない・重ならない・顔の絵の裏に入らない・動きすぎない
import test from "node:test";
import assert from "node:assert/strict";
import { naraberu, tatsuTokoro, yokeru } from "../src/tachiba.js";

const maru = (a) => a && a.map(Math.round);
const aida = (a) => [...a].sort((p, q) => p - q).reduce((m, v, i, b) => (i ? Math.min(m, v - b[i - 1]) : m), 1e9);

test("間がじゅうぶんなら、だれも動かない", () => {
  assert.deepEqual(naraberu([100, 200, 300], [1, 1, 1], 0, 1000, 80), [100, 200, 300]);
  assert.deepEqual(yokeru([100, 200, 300], [1, 1, 4], [500], { lo: 0, hi: 1000, ma: 80, r: 68 }), [100, 200, 300]);
});
test("つまっていたら、動きにくい人を残して、間をあける", () => {
  const o = naraberu([288, 220, 152].reverse(), [1, 1, 1e6], 0, 1000, 80);
  assert.deepEqual(maru(o), [128, 208, 288]);
  assert.equal(naraberu([1, 2, 3], [1, 1, 1], 0, 100, 80), null); // 入りきらない
});
test("話し手のまん前に立っていたら、近い側へよける。後ろの人は、反対の側に残ってよい", () => {
  const o = tatsuTokoro([520, 452, 384], [500], 500, { lo: 40, hi: 1500, kao: 0 });
  assert.ok(o.every((x) => Math.abs(x - 500) >= 67.9), String(o));
  assert.ok(aida(o) >= 55 && Math.max(...o.map((x, i) => Math.abs(x - [520, 452, 384][i]))) < 60, String(o));
});
test("ふだんの話しかけ方（70はなれた横）なら、先頭は動かない", () => {
  const o = tatsuTokoro([430, 362, 294], [500], 500, { lo: 40, hi: 1500, kao: 0 });
  assert.ok(Math.abs(o[0] - 430) < 1.5, String(o));
});
test("場面の左のはしでは、顔の絵の右まで歩いて入ってくる", () => {
  const o = tatsuTokoro([288, 220, 152], [], null, { lo: 40, hi: 1500, kao: 349 });
  assert.ok(Math.min(...o) >= 348.9 && aida(o) >= 79.9, String(o));
  assert.ok(o[0] > o[1] && o[1] > o[2]); // 並ぶ順は、そのまま
});
test("歩いて入った先に、話さない人が立っていたら、その人の前もあける", () => {
  const o = tatsuTokoro([288, 220, 152], [], null, { lo: 40, hi: 1500, kao: 349, hoka: [430, 900] });
  assert.ok(o.every((x) => Math.abs(x - 430) >= 51.9), String(o));
  const p = tatsuTokoro([600, 532, 464], [], null, { lo: 40, hi: 1500, kao: 349, hoka: [530] }); // もともとそこにいるなら、動かない
  assert.ok(Math.abs(p[0] - 600) < 1.5, String(p));
});
test("物を調べている時は、その物から離れすぎない", () => {
  const o = tatsuTokoro([288, 220, 152], [], null, { lo: 40, hi: 1500, kao: 349, moto: 288 });
  assert.ok(Math.abs(o[0] - 288) <= 90.1, String(o));
});
test("大勢でも、入りきらない所でも、答えが出る（数がこわれない）", () => {
  for (let k = 0; k < 400; k++) {
    const r = (n) => (((k * 7919 + n * 104729) % 1000) / 1000);
    const xs = Array.from({ length: 1 + (k % 7) }, (_, i) => 60 + r(i) * 900), hito = Array.from({ length: k % 4 }, (_, i) => 100 + r(i + 9) * 800);
    const o = tatsuTokoro(xs, hito, hito[0] ?? null, { lo: 40, hi: 300 + r(20) * 1200, kao: r(21) * 400, wide: k % 5 ? 1 : 1.5, moto: k % 3 ? null : r(22) * 900 });
    assert.equal(o.length, xs.length);
    for (const x of o) assert.ok(Number.isFinite(x), JSON.stringify({ k, xs, hito, o }));
  }
});
test("話のあいだ消えていた敵は、少し離れた所にもどる（歩きまわる範囲の中で、いた側へ）", async () => {
  const { hanareru, spawn } = await import("../src/roam.js");
  const at = (x, home, range, px) => { const r = { ...spawn([{ x: home, range }])[0], x }; hanareru(r, px, 260); return r.x; };
  assert.equal(at(500, 500, 400, 480), 740); // 右にいたので、右へ
  assert.equal(at(450, 500, 400, 480), 220); // 左にいたので、左へ
  assert.equal(at(500, 500, 220, 700), 440); // 右に場所が無ければ、左へ
  assert.equal(at(500, 500, 100, 480), 600); // どちらにも足りなければ、遠いほうの端
  assert.equal(at(900, 900, 220, 480), 900); // はじめから遠ければ、そのまま
});
