// 「前回まで」の文と、読み返し
import test from "node:test";
import assert from "node:assert/strict";
import { ZENKAI, zenkaiOf } from "../src/data/zenkai.js";
import { createKioku, createYomi, YOMI_KEY, YOMI_MAX } from "../src/yomi.js";
import { EVENTS } from "../src/data/script.js";

const FLAGS = ZENKAI.filter((v) => v[0] !== "章").map((v) => v[0]);
const ORDER = new Map(FLAGS.map((f, i) => [f, i]));

// 出来事を下り、旗が立つ所ごとに、「それまでに必ず立っている旗」を集める
function tatsu(L, mae, see) {
  let have = mae;
  for (const c of L || []) {
    if (!Array.isArray(c)) continue;
    if (c[0] === "flag") {
      see(c[1], have);
      have = new Set(have).add(c[1]);
    } else if (c[0] === "if") {
      const all = typeof c[1] === "string" ? [c[1]] : c[1] && Array.isArray(c[1].all) ? c[1].all.filter((v) => typeof v === "string") : [];
      tatsu(c[2], new Set([...have, ...all]), see);
      tatsu(c[3], have, see);
    } else if (c[0] === "choice") for (const o of c[2] || []) tatsu(o[1], have, see);
  }
}

test("前回まで: 旗はどれも本当に立つ物で、物語の順に並んでいる", () => {
  const seen = new Set();
  for (const [id, L] of Object.entries(EVENTS))
    tatsu(L, new Set(), (f, have) => {
      seen.add(f);
      if (!ORDER.has(f)) return;
      for (const a of have) if (ORDER.has(a)) assert.ok(ORDER.get(a) < ORDER.get(f), `${id}: ${a} は ${f} より前に置く`);
    });
  for (const f of FLAGS) assert.ok(seen.has(f), f + " という旗は、どの出来事でも立たない");
  assert.equal(new Set(FLAGS).size, FLAGS.length);
});

test("前回まで: 文は長すぎず、書き方の決まりを守る", () => {
  for (const [f, a, b] of ZENKAI) {
    if (f === "章") continue;
    assert.ok(a.length <= 125 && b && b.length <= 60, `${f} ${a.length}/${b.length}`);
    assert.ok(a.endsWith("。") && b.endsWith("。"), f);
    assert.ok(!/お父さん|親父|常火|特異点/.test(a + b), f);
  }
  assert.equal(zenkaiOf({}), null);
  assert.equal(zenkaiOf({ intro: true, gone: true }).flag, "gone");
  // 次の章が閉じている版では、その先へ案内しない
  assert.match(zenkaiOf({ w_end2: true }).tsugi, /準備中/);
  assert.doesNotMatch(zenkaiOf({ w_end2: true, ch8: true }).tsugi, /準備中/);
  assert.match(zenkaiOf({ z_end: true, ch8: true }).tsugi, /準備中/);
  assert.doesNotMatch(zenkaiOf({ z_end: true, ch9: true }).tsugi, /準備中/);
  assert.equal(zenkaiOf({ intro: true, end: true, m_ring: true }).sho, "1章　王女が持ち出した鍵");
});

test("前回まで: 引用したせりふは、台本にある文のまま", () => {
  const bun = [];
  const hirou = (v) => {
    if (!Array.isArray(v)) return;
    if (v[0] === "say") bun.push(v[2]);
    else v.forEach(hirou);
  };
  Object.values(EVENTS).forEach(hirou);
  for (const [f, a] of ZENKAI) {
    if (f === "章") continue;
    for (const q of a.matchAll(/「([^」]*)」/g)) assert.ok(bun.some((s) => s.includes(q[1])), `${f}: 台本に無い「${q[1]}」`);
  }
});

test("読み返し: 決まった数だけ覚え、しまって、戻せる。壊れた記録でも落ちない", () => {
  const m = {};
  const st = { getItem: (k) => m[k] ?? null, setItem: (k, v) => void (m[k] = v) };
  const a = createKioku(st);
  assert.ok(a.aita(1000)); // 時刻の無い、前の版の記録
  for (let i = 0; i < YOMI_MAX + 30; i++) a.add("ナギ", "せりふ" + i, "現在　港町 潮待");
  assert.equal(a.log.length, YOMI_MAX);
  a.keep(1e12);
  const b = createKioku(st);
  assert.equal(b.log.at(-1)[1], "せりふ" + (YOMI_MAX + 29));
  assert.ok(!b.aita(1e12 + 60e3) && b.aita(1e12 + 3 * 3600e3));
  b.clear();
  assert.equal(b.log.length, 0);
  for (const s of ["", "{", '{"log":3}', '{"log":[1,null,["a"]]}']) {
    m[YOMI_KEY] = s;
    assert.equal(createKioku(st).log.length, 0);
  }
});

test("読み返し: 「前回まで」だけの時は押すと閉じ、読み返しの時は「とじる」でだけ閉じる", () => {
  const k = createKioku({ getItem: () => null, setItem() {} });
  const z = createYomi(k, { intro: true }, true);
  z.down(600, 400);
  assert.ok(!z.closed, "出てすぐの1押しでは閉じない");
  z.update(1);
  z.down(600, 400);
  assert.ok(z.closed);
  const y = createYomi(k, { intro: true });
  y.update(1);
  y.down(600, 400);
  y.move(500);
  y.up();
  assert.ok(!y.closed && y.men === "log");
  y.down(y.rects()[0].x + 5, y.rects()[0].y + 5);
  assert.equal(y.men, "mae");
  y.down(y.rects()[1].x + 5, y.rects()[1].y + 5);
  assert.ok(y.closed);
});
