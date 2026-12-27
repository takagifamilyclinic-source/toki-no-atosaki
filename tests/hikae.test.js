// 記録の控え：書き出す・読む・戻す
import test from "node:test";
import assert from "node:assert/strict";
import { newState } from "../src/state.js";
import { KEY, EVE_KEY, CLEAR_KEY, serialize, loadFrom, loadEve, clearInfo } from "../src/save.js";
import { YOMI_KEY, createKioku } from "../src/yomi.js";
import { newHero } from "../src/data/rpg.js";
import { MAE_KEY, tsukuru, yomu, modosu, mae, nokosu, nokoru, irekae, gaiyo, hizuke, namae, saigo, shirusu } from "../src/hikae.js";

// 本物と同じ形の、記録の入れ物。dame＝この名に書こうとすると失敗する
function hako(dame = null) {
  const m = new Map();
  return {
    dame,
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) {
      if (this.dame === k) throw new Error("いっぱい");
      m.set(k, String(v));
    },
    removeItem: (k) => void m.delete(k),
  };
}
// flags を立てた記録
function kiroku(flags, lv = 1) {
  const s = newState();
  for (const f of flags) s.flags[f] = true;
  s.party = ["nagi", "sayo"];
  s.heroes = { nagi: { ...newHero("nagi"), lv }, sayo: newHero("sayo") };
  return s;
}
const SAKI = ["intro", "delivered", "gone", "cord", "sayo", "watch"];
const T0 = new Date(2026, 11, 27, 14, 5).getTime();

test("控え: 書き出して読むと、4つとも元のまま戻る", () => {
  const a = hako();
  a.setItem(KEY, serialize(kiroku(SAKI, 12)));
  a.setItem(EVE_KEY, serialize(kiroku([...SAKI, "z_end"], 30)));
  a.setItem(CLEAR_KEY, JSON.stringify({ light: 3, waits: 9 }));
  createKioku(a).keep(T0); // 読み返し
  const text = tsukuru(a, T0);
  const d = yomu(text);
  assert.equal(d.at, T0);
  const b = hako();
  assert.equal(modosu(b, d, T0), true);
  assert.deepEqual(loadFrom(b).flags, loadFrom(a).flags);
  assert.equal(loadFrom(b).heroes.nagi.lv, 12);
  assert.equal(loadEve(b).heroes.nagi.lv, 30);
  assert.deepEqual(clearInfo(b), { light: 3, waits: 9 });
  assert.equal(b.getItem(YOMI_KEY), a.getItem(YOMI_KEY));
});

test("控え: 記録が無い時・こわれている時は、書き出さない", () => {
  const a = hako();
  assert.equal(tsukuru(a, T0), null);
  a.setItem(KEY, "{こわれた");
  assert.equal(tsukuru(a, T0), null);
});

test("控え: よその物・こわれた物・大きすぎる物は読まない", () => {
  const a = hako();
  a.setItem(KEY, serialize(kiroku(SAKI)));
  const ok = JSON.parse(tsukuru(a, T0));
  const dame = [
    null,
    "",
    "こんにちは",
    "[]",
    "null",
    "42",
    JSON.stringify({ hello: 1 }),
    JSON.stringify({ ...ok, app: "yoso" }),
    JSON.stringify({ ...ok, v: 99 }),
    JSON.stringify({ ...ok, save: null }),
    JSON.stringify({ ...ok, save: { ...ok.save, mode: "?" } }),
    JSON.stringify({ ...ok, save: { ...ok.save, mode: "scene", sceneId: "nai" } }),
    JSON.stringify(ok) + " ".repeat(3_000_000),
  ];
  for (const t of dame) assert.equal(yomu(t), null, String(t).slice(0, 40));
  assert.ok(yomu("\uFEFF" + JSON.stringify(ok) + "\n")); // 途中のアプリが付ける印や改行は、気にしない
});

test("控え: おまけの3つがこわれていても、続きの記録は読める", () => {
  const a = hako();
  a.setItem(KEY, serialize(kiroku(SAKI)));
  const o = JSON.parse(tsukuru(a, T0));
  const d = yomu(JSON.stringify({ ...o, eve: { v: 1 }, clear: 7, yomi: "x", at: "きのう" }));
  assert.ok(d);
  assert.equal(d.eve, null);
  assert.equal(d.clear, null);
  assert.equal(d.yomi, null);
  assert.equal(d.at, 0);
});

test("戻す: 控えに無い物は消える。上書きされた記録は、1つ前として残る", () => {
  const a = hako();
  a.setItem(KEY, serialize(kiroku(SAKI, 20)));
  a.setItem(CLEAR_KEY, JSON.stringify({ light: 0, waits: 1 }));
  const b = hako();
  b.setItem(KEY, serialize(kiroku(["intro"], 2)));
  const d = yomu(tsukuru(b, T0));
  assert.equal(modosu(a, d, T0), true);
  assert.equal(loadFrom(a).heroes.nagi.lv, 2);
  assert.equal(clearInfo(a), null);
  assert.equal(mae(a).save.heroes.nagi.lv, 20);
  assert.deepEqual(mae(a).clear, { light: 0, waits: 1 });
});

test("戻す: 途中で書けなくなったら、元のまま", () => {
  for (const k of [MAE_KEY, KEY, YOMI_KEY]) {
    const a = hako();
    a.setItem(KEY, serialize(kiroku(SAKI, 20)));
    createKioku(a).keep(T0);
    const moto = new Map(a.m);
    const b = hako();
    b.setItem(KEY, serialize(kiroku(["intro"], 2)));
    createKioku(b).keep(T0 + 5);
    const d = yomu(tsukuru(b, T0));
    a.dame = k;
    assert.equal(modosu(a, d, T0), false, k);
    a.dame = null;
    assert.equal(a.getItem(KEY), moto.get(KEY), k);
    assert.equal(a.getItem(YOMI_KEY), moto.get(YOMI_KEY), k);
  }
});

test("1つ前: 入れかえは、何度でも行き来できる", () => {
  const a = hako();
  assert.equal(irekae(a, T0), false); // まだ無い
  a.setItem(KEY, serialize(kiroku(SAKI, 20)));
  nokosu(a, T0);
  a.setItem(KEY, serialize(kiroku(["intro"], 2)));
  assert.equal(irekae(a, T0), true);
  assert.equal(loadFrom(a).heroes.nagi.lv, 20);
  assert.equal(mae(a).save.heroes.nagi.lv, 2);
  assert.equal(irekae(a, T0), true);
  assert.equal(loadFrom(a).heroes.nagi.lv, 2);
  assert.equal(mae(a).save.heroes.nagi.lv, 20);
});

test("1つ前: 「はじめから」を2回押しても、長く遊んだ記録が残る", () => {
  const a = hako();
  assert.equal(nokoru(a), false); // 残す記録が無い
  a.setItem(KEY, serialize(kiroku(SAKI, 20)));
  assert.equal(nokoru(a), true);
  assert.equal(nokosu(a, T0), true); // 1回め
  a.setItem(KEY, serialize(kiroku(["intro"], 1)));
  assert.equal(nokoru(a), false);
  assert.equal(nokosu(a, T0), false); // 2回め：少ししか遊んでいない方は残さない
  assert.equal(mae(a).save.heroes.nagi.lv, 20);
});

test("1つ前: こわれた物は、無いものとして扱う", () => {
  const a = hako();
  a.setItem(MAE_KEY, "{");
  assert.equal(mae(a), null);
  a.setItem(MAE_KEY, JSON.stringify({ app: "eventide", v: 1, save: { v: 1 } }));
  assert.equal(mae(a), null);
});

test("あらまし: 章・レベル・仲間の数・さいごに遊んだ時", () => {
  const a = hako();
  a.setItem(KEY, serialize(kiroku(SAKI, 12)));
  createKioku(a).keep(T0);
  const g = gaiyo(yomu(tsukuru(a, T0 + 1)));
  assert.equal(g.sho, "序章　消えた灯台守");
  assert.equal(g.lv, 12);
  assert.equal(g.nin, 1); // ナギのほかに
  assert.equal(g.t, T0);
  assert.equal(gaiyo({ save: newState() }).sho, "序章　消えた灯台守"); // 始めたばかり
  assert.equal(gaiyo({ save: newState() }).t, 0);
});

test("日付と名前", () => {
  assert.equal(hizuke(T0, T0), "12月27日 14:05");
  assert.equal(hizuke(new Date(2025, 0, 3, 9, 7).getTime(), T0), "2025年1月3日 9:07");
  assert.equal(hizuke(0, T0), "");
  assert.equal(namae(T0), "イーブンタイドの控え 2026-12-27.txt");
  assert.doesNotMatch(namae(T0), /[\\/:*?"<>|]/);
});

test("さいごの控え: とった日を覚える。古くなったら分かる", () => {
  const a = hako();
  assert.deepEqual(saigo(a, T0), { t: 0, furui: true });
  shirusu(a, T0);
  assert.deepEqual(saigo(a, T0 + 1000), { t: T0, furui: false });
  assert.equal(saigo(a, T0 + 8 * 86400000).furui, true);
});
