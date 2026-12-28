import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, statSync } from "node:fs";
import { ASHI } from "../src/data/ashi.js";
import { SCENES } from "../src/data/scenes.js";
import { LAND } from "../src/data/world.js";
import { jimenAt, jimenMap, tsuyosa, erabu, UMI } from "../src/ashi.js";
import { walkCel, setFumu } from "../src/motion.js";

const S = SCENES;
const doko = (id, x, y, flags = {}) => jimenAt(S[id], x, y, flags);

test("足音の表：どの地面にも6通りあり、重ならず、ファイルの中に収まっている", () => {
  assert.ok(existsSync("assets/ashi.mp3"));
  let owari = 0.4;
  for (const [n, L] of Object.entries(ASHI)) {
    assert.equal(L.length, 6, n);
    for (const [at, sec] of L) {
      assert.ok(at >= owari - 0.001, n + " が前の音と重なる");
      assert.ok(sec > 0.05 && sec < 1.1, n + " の長さ " + sec);
      owari = at + sec;
    }
  }
  assert.ok(statSync("assets/ashi.mp3").size > owari * 6000);
});

test("どの場面にも、歩ける所の地面が決まっている（海の上の場面だけは、無し）", () => {
  const nai = [];
  for (const [id, sc] of Object.entries(S))
    for (let i = 0; i <= 12; i++)
      for (const k of [0, 0.5, 1]) {
        const g = jimenAt(sc, 40 + ((sc.width - 80) * i) / 12, sc.band[0] + (sc.band[1] - sc.band[0]) * k, {});
        if (UMI.has(id)) assert.equal(g, null, id);
        else if (!ASHI[g]) nai.push(id + ":" + g);
      }
  assert.deepEqual([...new Set(nai)], []);
});

test("地面は、背景の絵のとおり", () => {
  assert.equal(doko("home_now", 700, 680), "ki"); // 家の床
  assert.equal(doko("home_now", 1450, 670), "tsuchi"); // 戸口の土間
  assert.equal(doko("port_now", 1500, 600), "ishi"); // 今の港
  assert.equal(doko("port_past", 1500, 600), "suna"); // 昔の浜
  assert.equal(doko("hill_now", 1000, 600), "tsuchi"); // 丘の小道
  assert.equal(doko("hill_now", 1000, 645), "kusa"); // 小道のあいだの草
  assert.equal(doko("hillcellar_now", 800, 600), "iwaya"); // 地下は響く
  assert.equal(doko("lhtop_now", 800, 640), "ki");
});

test("水につかる場面では、下が何でも水の音", () => {
  const wade = Object.entries(S).find(([, v]) => v.wade);
  assert.equal(doko(wade[0], 800, wade[1].band[0] + 20), "mizu");
  const [id, sc] = Object.entries(S).find(([, v]) => (v.bgAlt || []).some((a) => a.wade));
  const alt = sc.bgAlt.find((a) => a.wade);
  assert.notEqual(doko(id, 800, 640), "mizu");
  assert.equal(doko(id, 800, 640, { [alt.when]: true }), "mizu");
});

test("地図：草・浜の砂・港の石だたみを分け、舟の上では鳴らさない", () => {
  assert.equal(jimenMap("now", {}, 300, 330), "kusa");
  assert.equal(jimenMap("now", {}, 420, 480), "ishi");
  assert.equal(jimenMap("now", {}, 1000, 650), "suna");
  assert.equal(jimenMap("dusk", {}, 300, 330), "tsuchi");
  const l = LAND.past.find((v) => v.sea);
  const f = {};
  for (const k of [].concat(l.when || [])) if (typeof k === "string") f[k] = true;
  assert.equal(jimenMap("past", f, 620, 520), null);
});

// 足の運び
const aruku = (id, kyori, step, size) => {
  const L = [];
  setFumu((...a) => L.push(a));
  let x = 1000;
  walkCel(id, x, 600, false, 0, size);
  for (let d = 0; d < kyori - 0.001; d += step) walkCel(id, (x += step), 600, true, d / 290, size);
  walkCel(id, x, 600, false, 9, size);
  walkCel(id, x, 600, false, 9.02, size);
  setFumu(null);
  return L;
};

test("足が着くたびに1回だけ知らせる。左右は交互", () => {
  const L = aruku("tA", 76 * 6 + 2, 5).filter((a) => !a[5]);
  assert.equal(L.length, 6);
  assert.deepEqual(L.map((a) => a[3]), [1, 0, 1, 0, 1, 0]);
  assert.equal(L[0][0], "tA");
});

test("画面の速さが半分でも、足音の数は変わらない", () => {
  assert.equal(aruku("tB", 760, 4.8).length, aruku("tC", 760, 9.7).length);
});

test("歩いている途中で止まったら、足をそろえる音が1回だけ。ほんの少し動いただけでは鳴らない", () => {
  const L = aruku("tD", 76 + 45, 5);
  assert.equal(L.filter((a) => a[5]).length, 1);
  assert.equal(aruku("tE", 15, 5).length, 0);
  assert.equal(aruku("tF", 76 * 2 + 8, 4).filter((a) => a[5]).length, 0, "着いたばかりで止まった時は、鳴らさない");
});

// 大きさ
const o = (q) => tsuyosa({ sentou: true, dx: 0, aida: 0.26, foot: 0, ...q });
test("先頭の人がいちばん大きく、後ろの人・まわりの人は小さい。画面の外の人は鳴らさない", () => {
  assert.ok(o().vol <= 1 && o().vol > 0.7);
  assert.ok(o({ sentou: false }).vol < o().vol * 0.5);
  assert.ok(o({ sentou: false, dx: 600 }).vol < o({ sentou: false, dx: 100 }).vol);
  assert.equal(o({ sentou: false, dx: 1100 }), null);
});
test("早足の時は、片方の足を弱くして、せわしく聞こえないようにする", () => {
  const hayai = o({ aida: 0.17, foot: 1 }).vol / o({ aida: 0.17, foot: 0 }).vol;
  const futsu = o({ aida: 0.26, foot: 1 }).vol / o({ aida: 0.26, foot: 0 }).vol;
  assert.ok(hayai < futsu && futsu < 1);
});
test("地図では、片方の足だけ。場面より小さい", () => {
  assert.equal(o({ chizu: true, foot: 1 }), null);
  assert.ok(o({ chizu: true }).vol < o().vol * 0.6);
});
test("そろえる足は小さい。右の人の音は右から", () => {
  assert.ok(o({ soroe: true }).vol < o().vol * 0.7);
  assert.ok(o({ sentou: false, dx: 400 }).pan > 0.1);
  assert.ok(o({ sentou: false, dx: -400 }).pan < -0.1);
  assert.ok(Math.abs(o({ dx: 640 }).pan) <= 0.3);
});
test("同じ音を続けて鳴らさない", () => {
  let mae = -1;
  const deta = new Set();
  for (let n = 0; n < 400; n++) {
    const i = erabu("ishi", 6, () => (n * 0.61803) % 1);
    assert.notEqual(i, mae);
    assert.ok(i >= 0 && i < 6);
    deta.add((mae = i));
  }
  assert.equal(deta.size, 6);
});
