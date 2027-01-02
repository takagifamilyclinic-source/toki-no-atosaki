// 時を渡る時の画面の歪み（watari.js）と、その前ぶれ（events.js の mae）
import test from "node:test";
import assert from "node:assert/strict";
import { createWatari, watariNo, mieNo, mukiOf, NAGASA, DERU, HIRAKU } from "../src/watari.js";
import { createRunner, kawaru } from "../src/events.js";
import { newState, ERAS } from "../src/state.js";
import { SCENES } from "../src/data/scenes.js";
import { EVENTS } from "../src/data/script.js";

test("向き：昔へは左回り、先へは右回り。暮れ残りは、いまより先", () => {
  assert.equal(mukiOf("now", "past"), -1);
  assert.equal(mukiOf("past", "now"), 1);
  assert.equal(mukiOf("oya", "sail"), -1);
  assert.equal(mukiOf("kodai", "taiko"), -1);
  assert.equal(mukiOf("now", "dusk"), 1);
  assert.equal(mukiOf("dusk", "now"), -1);
  for (const a of ERAS) for (const b of ERAS) if (a !== b) assert.equal(mukiOf(a, b), -mukiOf(b, a), a + "→" + b);
});

test("渡り：はじめは前の景色のまま、とちゅうで時の流れが画面をおおい、おわりは新しい景色のまま", () => {
  const a = watariNo(0), m = watariNo(DERU), z = watariNo(NAGASA);
  for (const k of ["uzu", "sui", "ana", "deru"]) assert.ok(Math.abs(a[k]) < 1e-6, k);
  assert.equal(a.usui, 1);
  assert.equal(m.ana, 1); // 1＝画面のすみまで
  assert.ok(m.deru < 1e-6);
  assert.equal(z.deru, 1);
  assert.ok(Math.abs(z.hod) < 1e-6);
  assert.ok(z.usui < 1e-6);
  // 急に飛ばない（1コマで変わる量）
  for (const k of ["uzu", "sui", "nami", "ana", "deru", "hod", "usui"]) {
    let mx = 0, top = 0;
    for (let t = 0; t <= NAGASA; t += 1 / 60) {
      mx = Math.max(mx, Math.abs(watariNo(t + 1 / 60)[k] - watariNo(t)[k]));
      top = Math.max(top, Math.abs(watariNo(t)[k]));
    }
    assert.ok(mx < top * 0.16, k + " " + mx + "/" + top);
  }
  assert.ok(NAGASA <= 1.8, "長すぎない");
});

test("渡り：絵が届くまでは、時の流れの中で待つ。押せば早く終わる。押しまちがいでは早くならない", () => {
  const w = createWatari(1);
  for (let i = 0; i < 300; i++) w.susumu(1 / 60, true);
  assert.equal(w.t, DERU);
  assert.ok(!w.owari());
  const nagare = w.nagare;
  w.susumu(1 / 60, true);
  assert.ok(w.nagare > nagare, "待つあいだも、流れは動く");
  let n = 0;
  while (!w.owari()) { w.susumu(1 / 60, false); n++; }
  assert.ok(Math.abs(n / 60 - (NAGASA - DERU)) < 0.05);

  const kazoe = (osu) => {
    const q = createWatari(-1);
    let k = 0;
    while (!q.owari()) { if (k === osu) q.isogu(); q.susumu(1 / 60, false); k++; }
    return k / 60;
  };
  assert.ok(kazoe(3) > NAGASA - 0.05, "せりふを送る連打では、早くならない");
  assert.ok(kazoe(30) < NAGASA * 0.65, "あとから押すと、早く終わる");
});

test("見える：輪がひらいて、見えて、閉じる。短くても、くずれない", () => {
  for (const ms of [1800, 2400, 1000]) {
    assert.ok(mieNo(0, ms).ana < 1e-6);
    assert.equal(mieNo(ms / 2, ms).ana, 1);
    assert.equal(mieNo(ms / 2, ms).ura, false);
    assert.ok(mieNo(ms - 1, ms).ana < 0.02);
    assert.equal(mieNo(ms - 1, ms).ura, true);
    assert.ok(mieNo(ms, ms).usui < 1e-6);
  }
  assert.ok(HIRAKU < 1);
});

test("前ぶれ：時代が替わる命令の前に、その旗が立つより先に、知らせる", () => {
  const s = newState();
  s.sceneId = "port_past";
  s.era = "past";
  const L = [];
  const r = createRunner(s, { mae: () => L.push([s.era, !!s.flags.za]) });
  r.start([["say", "", "1"], ["flag", "za"], ["goto", "port_now", 300], ["say", "", "2"], ["goto", "hill_now", 300], ["say", "", "3"], ["flash", "past", 900], ["say", "", "4"], ["flash", "now", 300]]);
  assert.deepEqual(L, []);
  r.tap();
  assert.deepEqual(L, [["past", false]]);
  assert.equal(s.era, "now");
  r.tap(); // 同じ時代の中の場面替えでは、知らせない
  assert.equal(L.length, 1);
  r.tap();
  assert.equal(L.length, 2); // ほかの時代が見える
  r.tick(1000);
  r.tap();
  assert.equal(r.view.kind, "flash");
  assert.equal(L.length, 2); // いまの時代の flash は、ただの光
});

test("前ぶれ：分かれ道の先も、話の途中で立つ旗も見る。止まる命令より先は見ない", () => {
  const s = newState();
  const saki = ["goto", "port_past", 1];
  assert.equal(kawaru([["flag", "a"], ["if", "a", [saki], []]], s), true);
  assert.equal(kawaru([["if", "a", [saki], [["say", "", "x"]]], saki], s), false);
  assert.equal(kawaru([["say", "", "x"], saki], s), false);
  assert.equal(kawaru([["era", "past"]], s), true);
  assert.equal(kawaru([["goto", "port_now", 1]], s), false);
  assert.equal(s.flags.a, undefined);
});

test("台本：未来が見えたすぐあとに、その時代へ渡らない（歪みが2つ続いてしまう）", () => {
  const miru = (L, na) => L.forEach((c, i) => {
    if (!Array.isArray(c)) return;
    if (c[0] === "flash") {
      const g = L.slice(i + 1).find((q) => ["say", "goto", "ma"].includes(q[0]));
      assert.ok(!(g && g[0] === "goto" && SCENES[g[1]].era === c[1]), na);
    }
    if (c[0] === "if") { miru(c[2] || [], na); miru(c[3] || [], na); }
    if (c[0] === "choice") for (const o of c[2] || []) miru(o[1] || [], na);
  });
  for (const [na, L] of Object.entries(EVENTS)) miru(L, na);
});
