// 背景の絵がまだ届いていない時の、黒い画面。ほかの試験に響かないよう、別のファイルで動かす
import test from "node:test";
import assert from "node:assert/strict";

const tanomi = {};
globalThis.Image = class {
  width = 1280;
  height = 720;
  set src(v) { tanomi[v.replace(/^.*\/|\.\w+$/g, "")] = this; }
};
const { loadArt, want } = await import("../src/art.js");
const { drawMap, waitBg, liftDark, kurai, newDark, miete } = await import("../src/render.js");
const { newState } = await import("../src/state.js");
// なんでも受け取る紙。書いた字と、塗った回数を控える
function kami() {
  const o = { ji: [], nuri: 0 };
  o.ctx = new Proxy({ canvas: {} }, {
    get: (q, k) => (k in q ? q[k] : k === "fillText" ? (v) => o.ji.push(v) : k === "fillRect" ? () => o.nuri++ : () => ({ addColorStop() {} })),
    set: (q, k, v) => ((q[k] = v), true),
  });
  return o;
}
const s = newState();
const kaku = (t) => { const o = kami(); drawMap(o.ctx, s, "now", t, []); return o; };

test("背景が届くまでは黒い画面で待ち、1秒あまりで「絵を読んでいます」と出す", () => {
  loadArt();
  want("bg_map_now");
  assert.deepEqual([kaku(100).ji, kurai(100)], [[], true]);
  for (let t = 100; t < 102; t += 0.5) kaku(t);
  assert.deepEqual([kaku(102).ji, kurai(102)], [["絵を読んでいます"], true]);
  assert.equal(kurai(102.02), false, "そのコマで黒い画面を出した時だけ");
});

test("届いたら、待つのをやめて、少しずつ明るくする", () => {
  tanomi.bg_map_now.onload();
  kaku(102.1);
  assert.equal(kurai(102.1), false);
});

test("長くても20秒で、あきらめて進む", () => {
  const o = kami();
  for (let t = 200; t <= 219.9; t += 0.5) assert.ok(waitBg(o.ctx, t) && kurai(t), t);
  assert.ok(!waitBg(o.ctx, 220.5) && !kurai(220.5));
});

test("一枚絵の後ろにあるあいだは、待った時間に数えない", () => {
  const o = kami();
  for (let t = 400; t < 460; t += 0.5) { waitBg(o.ctx, t); miete(false); } // 一枚絵が、上をおおっている
  assert.ok(waitBg(o.ctx, 460.1) && kurai(460.1), "絵が消えてから、あらためて待つ");
});

test("一枚絵の待ちと、後ろの場面の待ちは、別に数える", () => {
  const o = kami(), e = newDark();
  for (let t = 500; t < 530; t += 0.5) waitBg(o.ctx, t); // 後ろの場面は、もうあきらめた
  assert.ok(!waitBg(o.ctx, 530) && waitBg(o.ctx, 530, e));
  const n = o.nuri;
  liftDark(o.ctx, 530.1, e);
  assert.ok(o.nuri > n);
});

test("明るくなる途中は0.4秒", () => {
  const o = kami();
  waitBg(o.ctx, 300);
  const nuru = (t) => { const n = o.nuri; liftDark(o.ctx, t); return o.nuri - n; };
  assert.ok(nuru(300.1) > 0 && nuru(300.3) > 0);
  assert.equal(nuru(300.5), 0);
  assert.equal(nuru(300.6), 0);
});
