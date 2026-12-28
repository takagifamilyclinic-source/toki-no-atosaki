// 会話の身ぶり：どの表情でも体がこわれず、せりふが終われば元の姿に戻るか
import test from "node:test";
import assert from "node:assert/strict";
import { KAO } from "../src/data/kao.js";
import { chikazuku, katachi, newMi, yomu, hitoNa } from "../src/miburi.js";

const KAGIRI = { kami: 60, y: 0.2, x: 0.12, lean: 0.14, mune: 20, kubi: 34, kx: 0.06, kata: 0.06, ude: 50, sy: 0.16, ue: 180, ta: 125, tx: 0.12, ty: 0.12, ua: 50, ux: 0.12, uy: 0.12, a1: 50, a2: 50, n1: 0.4, n2: 0.4 };
const mawasu = (m, iro, text, sec, dt) => {
  const q = yomu(text), out = [];
  for (let u = 0; u < sec; u += dt) {
    chikazuku(m, katachi(iro, q, u, { bun: u % 1.3, shaberu: u < 2, t: u }), dt);
    for (const [k, v] of Object.entries(m.v)) assert.ok(Number.isFinite(v) && Math.abs(v) <= KAGIRI[k], `${iro}「${text}」の ${k} が ${v}（${u.toFixed(2)}秒）`);
    out.push({ ...m.v });
  }
  return out;
};

test("どの表情・どの文・どの速さの画面でも、体の形がこわれない", () => {
  for (const iro of Object.keys(KAO)) for (const text of ["なに！？　どうして！", "見えた。……盤の針が、回った。", "……。", "ごめん、こっちの話！", "うん。行こう。", "いや、ちがう。"])
    for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.05]) mawasu(newMi(), iro, text, 3, dt);
});
test("次のせりふへ急に替わっても、こわれない", () => {
  const m = newMi(), L = Object.keys(KAO);
  for (let i = 0; i < 80; i++) mawasu(m, L[(i * 5) % L.length], i % 2 ? "え！？" : "……そうか。", 0.13 + (i % 4) * 0.1, 1 / 60);
});
test("しずかなせりふでは跳ねない。大きな声では跳ねる", () => {
  const taka = (iro, text) => Math.max(...mawasu(newMi(), iro, text, 1.2, 1 / 60).map((v) => v.y));
  assert.equal(taka("驚", "……舵。"), 0);
  assert.ok(taka("驚", "えっ！　どうして。") > 0.09);
  assert.ok(taka("驚", "直してもらった。") < 0.01);
  assert.ok(taka("喜", "やった！") > 0.05);
});
test("文を読む：頭を下げる・うなずく・首をふる", () => {
  assert.ok(yomu("ごめん、こっちの話！").rei && yomu("……悪い。").rei && !yomu("悪いやつだ。").rei);
  assert.ok(yomu("うん。").un && !yomu("海へ行く。").un);
  assert.ok(yomu("いや、待て。").iya && !yomu("いやあ、助かった。").iya);
});
test("絵の名から、人の名が分かる", () => {
  assert.deepEqual(["pc_nagi", "walk_sayo", "npc_father_ito", "npc_kane2_te", "mu_ishigashira_w1", "foe_yuhami", "obj_kai"].map(hitoNa), ["nagi", "sayo", "father", "kane2", "ishigashira", null, null]);
});
