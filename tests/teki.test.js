// 敵の動き：骨の表・しぐさ・手の印・当たりの絵が、どの敵でもそろっているか
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { FOES, BATTLES, createBattle, tick, nokori } from "../src/battle.js";
import { HONE } from "../src/data/hone.js";
import { ART_H } from "../src/data/takasa.js";
import { TE, susumi, newShigusa, susumeru, utareru } from "../src/shigusa.js";
import { MINNA, ATARI, miOf, drawTekiFx } from "../src/tekifx.js";
import { eOf, teOf, hazu, takasa, newTeki, susumuTeki, utareTeki, sugata, kietaka, KIE_MS } from "../src/teki.js";

const dir = path.resolve(import.meta.dirname, "..", "assets");
const ookisa = (n) => { const b = fs.readFileSync(path.join(dir, `foe_${n}.png`)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const MINA = Object.entries(FOES).filter(([, f]) => !f.isari);

test("敵のだれにも、骨の表と、戦いの時の高さがある", () => {
  for (const [k, f] of MINA) {
    const n = f.art || k;
    assert.ok(HONE[n], n + " の骨の表が無い");
    assert.ok(ART_H[n], n + " の高さが無い");
    if (f.shell) assert.ok(HONE[n + "_w"], n + "_w の骨の表が無い");
    assert.equal(eOf({ ...f, key: k, shellOn: true }), n);
  }
});

test("骨のまんなか・目・灯は、絵の中にある", () => {
  for (const [n, r] of Object.entries(HONE)) {
    const [w, h] = ookisa(n), naka = ([x, y], m = 0) => x >= -m && x <= w + m && y >= -m && y <= h + m;
    for (const b of r.hone) if (b.c) assert.ok(naka(b.c, 12), `${n} の ${b.r} のまんなか ${b.c}（絵は ${w}×${h}）`);
    for (const e of r.me || []) assert.ok(naka(e), `${n} の目 ${e}`);
    for (const p of !r.hi ? [] : Array.isArray(r.hi[0]) ? r.hi : [r.hi]) assert.ok(naka(p), `${n} の灯 ${p}`);
    assert.ok((r.me || []).length <= 3, n + " の目は3つまで");
  }
});

test("手の進み：当たる時に打ち切り、終わる時には元の姿", () => {
  for (const [k, e] of Object.entries(TE)) {
    assert.ok(e.at > 0 && e.at + e.tome < e.end, k);
    const a = susumi(k, e.at), z = susumi(k, e.end);
    assert.ok(a.S >= 0.99 || a.U >= 0.99, k + " は、当たる時に届いていない");
    assert.deepEqual([z.K, z.S, z.U].map((v) => Math.abs(Math.round(v * 100))), [0, 0, 0], k);
  }
});

test("どの敵も、どの手でも、向きや大きさがこわれない", () => {
  for (const [n, r] of Object.entries(HONE)) {
    const g = newShigusa(r, 1), high = ART_H[n] || 150;
    const mawasu = (q, s) => { for (let t = 0; t < s; t += 0.02) susumeru(g, { ...q, high }, 0.02); };
    mawasu({}, 0.6); mawasu({ kamae: 1 }, 0.4);
    for (const kind of Object.keys(TE)) for (let t = 0; t < TE[kind].end; t += 20) susumeru(g, { te: { kind, t }, high }, 0.02);
    mawasu({ tame: true, yowa: true }, 0.8); utareru(g, 1.5); mawasu({ hiku: 1 }, 0.3); mawasu({ aruku: 1.6 }, 0.5); mawasu({ toki: 0 }, 0.2);
    for (const p of g.pose) {
      for (const v of Object.values(p)) assert.ok(v === undefined || Number.isFinite(v), n);
      assert.ok(Math.abs(p.a) < 1.5, `${n} の骨が回りすぎる ${p.a}`);
    }
    for (const v of Object.values(g.zen)) assert.ok(Number.isFinite(v), n);
    assert.ok(g.zen.sx > 0.6 && g.zen.sx < 1.6 && g.zen.sy > 0.6 && g.zen.sy < 1.6, n + " がつぶれる");
  }
});

test("みんなへ来る技と、当たりの種類には、どれも絵がある", () => {
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : /Gradient/.test(k) ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  const kaku = (kind, more) => { for (let t = -20; t < 700; t += 40) assert.equal(drawTekiFx(ctx, { kind, x: 300, y: 400, x0: 800, y0: 380, t, at: 280, dur: 720, iro: "150,214,240", ashi: 480, mato: [{ x: 380, y: 452 }], ...more }), true, kind); };
  for (const [k, f] of MINA) {
    if (f.all) { assert.ok(MINNA[f.all], `${k} の「${f.all}」の絵が無い`); kaku(MINNA[f.all][0], { kata: MINNA[f.all][4] }); }
    const m = HONE[f.art || k].mi;
    if (m) assert.ok(ATARI[m], `${k} の mi「${m}」が無い`);
    kaku(miOf(HONE[f.art || k])[0]);
  }
  for (const k of ["t_tobu", "t_tama", "t_moya", "t_hiku", "t_nuu", "t_taiko", "t_watasu"]) kaku(k);
  assert.equal(drawTekiFx(ctx, { kind: "slash", t: 0, dur: 1 }), false); // 味方のわざは、前からの描き方のまま
});

test("戦い：手を出した相手と手の種類が残り、数字にも、だれの手かが付く", () => {
  const b = createBattle(["nagi", "sayo"], "nushi", () => 0.4);
  const seen = new Set();
  for (let i = 0; i < 4000 && !b.result; i++) {
    b.heroes.forEach((h) => { h.gauge = 0; h.hp = h.maxHp; });
    const n0 = b.foes.map((f) => nokori(b, f));
    tick(b, 16);
    for (const j of b.acts) {
      assert.ok(n0[j] <= 17, "構える時間の見こみ（" + n0[j] + "）が合わない");
      assert.ok(TE[teOf(b.foes[j])] || ["tame", "nige"].includes(b.foes[j].te), b.foes[j].te);
      seen.add(b.foes[j].te);
    }
    if (b.acts.length) for (const e of b.events) assert.ok(b.acts.includes(e.by), "だれの手か分からない " + e.kind);
    b.acts.length = 0; b.events.length = 0;
  }
  for (const k of ["hit", "all", "tame", "big"]) assert.ok(seen.has(k), k + " が一度も出ない");
});

test("手の当たる時：何体が同時に動いても、いちばん遅い手に合わせる", () => {
  const f = (key, te) => ({ ...FOES[key], key, te });
  assert.deepEqual(hazu([f("sunahami", "hit")]), { at: TE.hit.at, dur: TE.hit.end });
  const q = hazu([f("sunahami", "hit"), f("shinhami", "all")]);
  assert.equal(q.at, TE.all.at);
  assert.ok(q.dur >= TE.all.end);
  assert.equal(teOf(f("yumimochi", "hit")), "ya"); // 弓持ちは、その場で放つ
  assert.equal(teOf(f("shinhami", "big")), "big");
});

test("倒れ方：ハミは粒になり、兵は走って逃げ、おもな人はひざをつく。どれも最後は消える", () => {
  for (const [key, how] of [["sunahami", "kie"], ["scout", "nige"], ["kogashira", "hiza"], ["shinhami", "kie"]]) {
    const foes = [{ ...FOES[key], key, maxHp: 100, hp: 100, atkMul: 1 }], tk = newTeki(foes);
    susumuTeki(tk, foes, null, () => 1e9, 16);
    assert.equal(sugata(tk[0]).alpha, 1);
    foes[0].hp = 0;
    utareTeki(tk, 0, 1);
    susumuTeki(tk, foes, null, () => 1e9, 16);
    assert.equal(tk[0].how, how, key);
    let t = 0;
    while (!kietaka(tk[0]) && t < 3000) { susumuTeki(tk, foes, null, () => 1e9, 16); t += 16; }
    assert.ok(t >= 500 && t <= Math.max(...Object.values(KIE_MS)) + 40, `${key} ${t}`);
    const s = sugata(tk[0]);
    assert.ok(s.alpha < 0.02 || s.kie > 0.98, key + " が消えきらない");
  }
});

test("戦いに出る敵は、どれも一覧にある", () => {
  for (const [k, v] of Object.entries(BATTLES)) for (const f of v.foes) assert.ok(FOES[typeof f === "string" ? f : f.key], `${k} の ${f}`);
  assert.ok(takasa({ key: "sunahami" }) > 0);
});
