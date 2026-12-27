// 横に長いスマホで、左右の余りを無くす計算（src/haba.js）
import test from "node:test";
import assert from "node:assert/strict";
import { hakaru, HABA_MAX } from "../src/haba.js";
import { SCENES } from "../src/data/scenes.js";

const mieru = (q, w) => (1280 + 2 * q.OX) * q.scale; // 画面に出る絵の幅（CSSの点）

test("16:9 と、それより縦に長い画面は、今までと同じ", () => {
  for (const [w, h] of [[1280, 720], [1920, 1080], [1024, 768], [667, 375]]) {
    const q = hakaru(w, h);
    assert.equal(q.OX, 0, `${w}x${h}`);
    assert.equal(q.HL, 0);
    assert.ok(Math.abs(q.scale - Math.min(w / 1280, h / 720)) < 1e-9);
  }
});

test("iPhone の横画面は、左右の余りが無くなる", () => {
  for (const [w, h] of [[844, 390], [852, 393], [874, 402], [932, 430], [956, 440]]) {
    const q = hakaru(w, h, 47);
    assert.ok(w - mieru(q) < 3, `${w}x${h} の余り ${w - mieru(q)}`);
    assert.ok(mieru(q) <= w + 1e-6, "はみ出さない");
  }
});

test("もっと細長い窓でも、絵の幅（1600）より外は描かない", () => {
  const q = hakaru(844, 320, 47);
  assert.equal(q.OX, HABA_MAX);
  assert.equal(1280 + 2 * HABA_MAX, 1600);
});

test("はしのボタンは、切り欠きにかからない所まで外へ寄せる", () => {
  const nashi = hakaru(844, 390, 0);
  assert.equal(nashi.HL, nashi.OX); // 切り欠きの無い画面では、端まで
  const ari = hakaru(844, 390, 47);
  assert.ok(ari.HL > 0 && ari.HL < ari.OX);
  // ボタンの左のはし（枠の中で20）が、切り欠き（47）より内がわにある
  const x = (ari.OX - ari.HL + 20) * ari.scale + (844 - mieru(ari)) / 2;
  assert.ok(x >= 47, `ボタンの左 ${x}`);
  assert.equal(hakaru(844, 390, 200).HL, 0); // 余白がとても広い時も、枠より内へは入れない
});

test("どの場面も、広げた幅で絵の外が見えない（海の上の戦いだけは別にうめる）", () => {
  const semai = Object.values(SCENES).filter((s) => s.width < 1280 + 2 * HABA_MAX).map((s) => s.id);
  assert.deepEqual(semai, ["sea_past"]);
});
