// コントローラの選び枠：見たとおりの向きへ動くか、どの画面でも、全部の所へ行けるか
import test from "node:test";
import assert from "node:assert/strict";
import { atoFocus, nextFocus } from "../src/pad.js";
import { createBag } from "../src/menu.js";
import { createBeads } from "../src/beads.js";
import { createShop } from "../src/mise.js";
import { createTeam } from "../src/team.js";
import { CLOSE } from "../src/waku.js";
import { BATTLES, formOf } from "../src/battle.js";
import { newState } from "../src/state.js";
import { BEADS, giveBead, ITEMS, newHero, SHOPS } from "../src/data/rpg.js";

const MUKI = { sita: { x: 0, y: 1 }, ue: { x: 0, y: -1 }, migi: { x: 1, y: 0 }, hidari: { x: -1, y: 0 } };
const kyara = (items = 1, tama = 0) => {
  const s = newState();
  s.party = ["nagi", "sayo", "hayase", "ganji"];
  s.team = ["nagi", "sayo", "hayase"];
  for (const h of s.party) s.heroes[h] = newHero(h);
  s.gold = 9999;
  s.items = Object.fromEntries(Object.keys(ITEMS).slice(0, items).map((k) => [k, 2]));
  for (const id of Object.keys(BEADS).slice(0, tama)) giveBead(s, id);
  return s;
};
const iku = (R, kara, muki) => R[nextFocus(R, R.indexOf(kara), MUKI[muki])];

test("もちもの：上から下へ、段を飛ばさずに降りる。右を押すと右の品へ、左の行き止まりでは動かない", () => {
  const m = createBag(kyara(3)), o = m.oku(), R = m.rects();
  const at = (r) => R.find((q) => q.x === r.x && q.y === r.y && q.w === r.w);
  const [buki, yoroi, kazari] = o.gear.map(at);
  assert.equal(iku(R, at(o.tabs[0]), "sita"), buki);
  assert.equal(iku(R, buki, "sita"), yoroi);
  assert.equal(iku(R, yoroi, "sita"), kazari);
  assert.equal(iku(R, kazari, "sita"), at(o.best));
  assert.equal(iku(R, buki, "hidari"), buki);
  assert.equal(iku(R, buki, "migi"), at(o.masu[0]));
  assert.ok(o.tabs.map(at).includes(iku(R, buki, "ue")));
});

test("結び玉：玉がまだ1つも通っていない時も、人の右は、とじるではなく玉へ行く", () => {
  const m = createBeads(kyara(1, 3)), o = m.oku(), R = m.rects();
  const at = (r) => R.find((q) => q.x === r.x && q.y === r.y && q.w === r.w);
  assert.equal(iku(R, at(o.tabs.at(-1)), "migi"), at(o.masu[0]));
});

test("どの画面でも、矢印だけで、全部の所へ行ける", () => {
  const men = { 店: [], もちもの: [createBag(kyara(1)), createBag(kyara(12)), createBag(kyara(0))], 結び玉: [createBeads(kyara(1, 0)), createBeads(kyara(1, 11))], なかま: [createTeam(kyara())] };
  for (const id of Object.keys(SHOPS)) men.店.push(createShop(kyara(), id));
  for (const [na, L] of Object.entries(men))
    for (const m of L) {
      const R = m.rects(), itta = new Set([0]), machi = [0];
      while (machi.length) {
        const i = machi.pop();
        for (const d of Object.values(MUKI)) {
          const j = nextFocus(R, i, d);
          if (!itta.has(j)) itta.add(j), machi.push(j);
        }
      }
      assert.deepEqual(R.filter((_, i) => !itta.has(i)), [], na + "：行けない所がある");
    }
});

test("戦いの、重なりあう的も、矢印だけで全部えらべる", () => {
  const maru = ({ x, y }) => ({ x: x - 60, y: y - 60, w: 120, h: 120 });
  const mikata = [0, 1, 2].map((i) => ({ x: 380 - i * 125, y: 452 + i * 36 }));
  // 敵は、倒れた者がぬけていく。どの組み合わせで残っても、全部えらべる
  const nokori = (id) => {
    const F = formOf(id).slice(0, BATTLES[id].foes.length);
    return Array.from({ length: 2 ** F.length - 1 }, (_, k) => F.filter((_, i) => ((k + 1) >> i) & 1));
  };
  for (const L of [mikata, mikata.slice(0, 2), ...Object.keys(BATTLES).flatMap(nokori)]) {
    const R = L.map(maru), itta = new Set([0]), machi = [0];
    while (machi.length) {
      const i = machi.pop();
      for (const d of Object.values(MUKI)) {
        const j = nextFocus(R, i, d);
        if (!itta.has(j)) itta.add(j), machi.push(j);
      }
    }
    assert.equal(itta.size, R.length, JSON.stringify(L));
  }
});

test("品を選ぶと、選び枠は金のボタンへ移る。続けて押せば買える", () => {
  const s = kyara(0), m = createShop(s, Object.keys(SHOPS)[0]);
  const osu = (i) => {
    const R = m.rects(), r = R[i];
    m.tap(r.x + r.w / 2, r.y + r.h / 2);
    return atoFocus(R, m.rects(), i);
  };
  let f = osu(1);
  assert.equal(m.rects()[f].x, m.narabi.kau.x);
  const zeni = s.gold;
  f = osu(f);
  assert.ok(s.gold < zeni);
  assert.equal(m.rects()[f].x, m.narabi.kau.x); // 買ったあとも、金のボタンに残る
});

test("最後の1つを使って品が無くなっても、選び枠は「とじる」へ勝手に行かない", () => {
  const s = kyara(0), m = createBag(s);
  s.items = { [Object.keys(ITEMS)[0]]: 1 };
  s.heroes.nagi.hp = 1;
  const osu = (i) => {
    const R = m.rects(), r = R[i];
    m.tap(r.x + r.w / 2, r.y + r.h / 2);
    return atoFocus(R, m.rects(), i);
  };
  let f = osu(m.rects().findIndex((r) => r.key));
  assert.ok(m.rects()[f].kin);
  f = osu(f);
  assert.deepEqual(m.oku().masu, []);
  const R = m.rects();
  assert.ok(f >= 0 && f < R.length);
  assert.notEqual(R[f].x, CLOSE.x);
});
