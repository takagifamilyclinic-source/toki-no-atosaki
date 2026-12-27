import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { EVENTS } from "../src/data/script.js";
import { HITO, KAO } from "../src/data/kao.js";
import { KAO_IRO, NA } from "../src/data/kao_iro.js";
import { hanasu, mabataki } from "../src/kao.js";
import { sayMado } from "../src/ui.js";
import { wrapText } from "../src/wrap.js";

const says = [];
const walk = (v) => {
  if (!Array.isArray(v)) return;
  if (v[0] === "say") says.push(v);
  v.forEach(walk);
};
Object.values(EVENTS).forEach(walk);

test("顔の表：台本に無いせりふ・無い表情を書いていない", () => {
  const aru = new Set(says.map((c) => c[1] + "｜" + c[2]));
  for (const [who, L] of Object.entries(KAO_IRO)) {
    assert.ok(HITO[NA[who]], who);
    for (const [text, iro] of Object.entries(L)) {
      assert.ok(aru.has(who + "｜" + text), `台本に無い：${who}「${text}」`);
      assert.ok(KAO[iro], `無い表情：${iro}`);
    }
  }
});

test("顔の部品：どの人にも、どの表情の部品もそろっている", () => {
  for (const [id, q] of Object.entries(HITO)) {
    assert.ok(fs.existsSync(`assets/kao_${id}.webp`), id);
    for (const n of ["dai", "me_tojiru", "me_han", ...Object.values(KAO).flat()]) assert.ok(n in q.bu, `${id} ${n}`);
  }
});

test("会話の窓：顔が有っても、左右の余白の無い画面で、文字が3行に収まる", () => {
  const width = (s) => [...s].reduce((n, c) => n + (/[ -~]/.test(c) ? 0.56 : 1), 0) * 30;
  const { x, w, moji } = sayMado(0);
  assert.ok(x >= 20 && x + w <= 1260);
  assert.equal(sayMado(52).moji, 1044); // 横に長い画面では、顔が無い時と同じ幅
  for (const c of says) if (NA[c[1]]) assert.ok(wrapText(c[2], width, moji).length <= 3, c[2]);
});

test("口：句読点・心の声・出きったあとは動かない。まばたきは、ときどきだけ", () => {
  const v = (text, shown, o = {}) => ({ text, shown, age: 0, full: false, ...o });
  assert.equal(hanasu(v("朝だ。", 1)), true);
  assert.equal(hanasu(v("朝だ。", 3)), false);
  assert.equal(hanasu(v("（朝だ）", 2)), false);
  assert.equal(hanasu(v("朝だ。", 1, { full: true })), false);
  let n = 0;
  for (let t = 0; t < 60; t += 1 / 60) n += mabataki(t, "nagi") ? 1 : 0;
  assert.ok(n > 60 && n < 400, String(n));
});
