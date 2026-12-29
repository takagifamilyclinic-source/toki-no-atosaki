// 話の山場で、カメラがゆっくり寄る：人の足もとはずれない・遠い景色ほどゆっくり大きくなる・絵の外は見えない・動きが飛ばない
import test from "node:test";
import assert from "node:assert/strict";
import { createYori, ASHI } from "../src/yori.js";
import { dokoe, motoe, viewOf, yoOf } from "../src/relief.js";
import { createRunner, KNOWN } from "../src/events.js";
import { newState } from "../src/state.js";
import { setHaba, OX } from "../src/haba.js";
import { EVENTS } from "../src/data/script.js";
import { SCENES } from "../src/data/scenes.js";

const chikai = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ""} ${a} / ${b}`);
const HIROSA = [[1280, 720], [844, 390], [932, 430]]; // 16:9 と、スマホの横
const FAR = -0.115, NEAR = 0.08;

test("寄っていない時は、背景も、重ねた絵も、今までと同じ所", () => {
  const v = viewOf(3080, 700, 3);
  for (const r of [FAR, -0.03, 0, NEAR]) {
    const [x, y, m] = dokoe(1500, 420, r, 700, v, yoOf(1, 0, 0));
    chikai(x, v.piv + v.e * r + (1500 - 700 - v.piv) * (1 + r), 1e-9);
    assert.equal(y, 320);
    assert.equal(m, 1);
  }
});

test("人の立つ面（奥行き0）は、どれだけ寄っても、画面の拡大だけで合う（足もとがすべらない）", () => {
  const v = viewOf(3080, 700, 3);
  for (const [X, Y] of [[900, 660], [1500, 700], [1980, 640]]) {
    const [x, y, m] = dokoe(X, Y, 0, 700, v, yoOf(1.3, -210, -170));
    chikai(x, X - 700, 1e-9);
    chikai(y, Y - 100, 1e-9);
    assert.equal(m, 1);
  }
});

test("絵の上の点を画面に置く式と、画面の点から絵をさがす式（シェーダーと同じ）は、たがいに逆", () => {
  const v = viewOf(3080, 700, 3);
  for (const yo of [yoOf(1, 0, 0), yoOf(1.2, -120, -110), yoOf(1.35, 40, -160)])
    for (const r of [FAR, -0.05, 0, 0.04, NEAR])
      for (const [X, Y] of [[760, 200], [1400, 560], [1950, 860]]) {
        const [x, y] = dokoe(X, Y, r, 700, v, yo);
        const [X2, Y2] = motoe(x, y, r, 700, v, yo);
        chikai(X2, X, 1e-6);
        chikai(Y2, Y, 1e-6);
      }
});

test("寄ると、遠い物ほどゆっくり、近い物ほど早く大きくなる。小さくなる物は無い", () => {
  const S = 1.25, m = [FAR, -0.05, 0, 0.04, NEAR].map((r) => S * dokoe(1500, 420, r, 700, viewOf(3080, 700, 3), yoOf(S, -160, -130))[2]);
  for (let i = 1; i < m.length; i++) assert.ok(m[i] > m[i - 1], String(m));
  assert.ok(m[0] > 1.05 && m[0] < S - 0.04, String(m)); // 差が、目で見て分かるくらい
  assert.ok(m[4] < S * 1.12, String(m));
});

const kuri = (Y, n, cam, f, up = 0) => { for (let i = 0; i < n; i++) { Y.susumu(1 / 60); if (f) f(Y.ima(cam, up), i); } };
const CAM = 900;

test("ゆっくり寄って、着いたら止まる。画面の動きは、どのコマでもなめらか", () => {
  setHaba(844, 390, 0);
  const Y = createYori();
  assert.deepEqual(Y.ima(CAM), { S: 1, ox: 0, oy: 0 });
  Y.yoru({ x: () => CAM + 760, bai: 1.25, sec: 6 });
  let mae = Y.ima(CAM), dmae = 0;
  kuri(Y, 60 * 8, CAM, (q) => {
    assert.ok(q.S >= mae.S - 1e-9, "引いてしまった");
    const d = q.ox + q.S * 760 - (mae.ox + mae.S * 760); // 見せたい人の、画面での動き
    assert.ok(Math.abs(d) < 1.2 && Math.abs(d - dmae) < 0.05, `${d} ${dmae}`);
    [mae, dmae] = [q, d];
  });
  chikai(mae.S, 1.25, 1e-9);
  const q0 = Y.ima(CAM);
  kuri(Y, 60, CAM);
  assert.deepEqual(Y.ima(CAM), q0); // 着いたら、動かない
});

test("足もとの高さ（せりふの窓の上のはし）は、寄っても動かない", () => {
  const Y = createYori();
  Y.yoru({ x: () => CAM + 640, bai: 1.3, sec: 5 });
  kuri(Y, 400, CAM, (q) => chikai(q.oy + q.S * ASHI, ASHI, 1e-9));
});

test("見る高さを書くと、足もとの物は上へ来る。高い所の物を見る時も、人は、せりふの窓に沈まない", () => {
  const up = 110; // 話のあいだ、場面を上へずらしている長さ
  for (const y of [250, 330, 380, 440, 500, 560, 620]) {
    const Y = createYori();
    Y.yoru({ x: () => CAM + 640, bai: 1.25, sec: 5, y });
    kuri(Y, 400, CAM, (q) => assert.ok(q.oy + q.S * ASHI <= ASHI + 1e-6, `y ${y}: 足が ${q.oy + q.S * ASHI}`), up);
    const q = Y.ima(CAM, up);
    if (y >= 560) assert.ok(q.oy + q.S * (y - up) < (y - up) - 20, "足もとの物が、上へ来ていない");
    assert.ok(q.oy + q.S * (y - up) > 40, "見せたい物が、画面の上へ出た");
  }
});

test("見せたい人は、画面のまん中のほうへ寄ってくる。端にいる人でも、絵の外は見えない", () => {
  for (const [w, h] of HIROSA) {
    setHaba(w, h, 0);
    for (const sx of [-60, 120, 400, 640, 900, 1240, 1380].filter((x) => x > -OX && x < 1280 + OX)) {
      const Y = createYori();
      Y.yoru({ x: () => CAM + sx, bai: 1.28, sec: 5 });
      kuri(Y, 360, CAM, (q) => {
        assert.ok(q.ox - q.S * OX <= -OX + 1e-6, "左の外が見える");
        assert.ok(q.ox + q.S * (1280 + OX) >= 1280 + OX - 1e-6, "右の外が見える");
        assert.ok(q.oy <= 1e-9 && q.oy + q.S * 720 >= 720 - 1e-6, "上か下の外が見える");
      });
      const q = Y.ima(CAM), tx = q.ox + q.S * sx, naka = 700;
      assert.ok(Math.abs(tx - naka) <= Math.abs(sx - naka) + 1, `${w}: ${sx} → ${tx}`);
    }
  }
});

test("遠い景色が、絵のはしの外まで見えてしまうことは無い", () => {
  for (const [w, h] of HIROSA) {
    setHaba(w, h, 0);
    for (const sx of [0, 640, 1280]) {
      const Y = createYori();
      Y.yoru({ x: () => CAM + sx, bai: 1.35, sec: 5 });
      kuri(Y, 360, CAM);
      const q = Y.ima(CAM), up = 110, yo = yoOf(q.S, q.ox, q.oy + up * (1 - q.S));
      // 画面の四すみが、寄る前の絵のどこにあたるか
      for (const X of [-OX, 1280 + OX]) for (const Yy of [0, 720]) for (const r of [FAR, NEAR]) {
        const qx = (X - q.ox) / q.S + OX, qy = (Yy - q.oy) / q.S + up;
        const s = [qx - r * (yo.K * qx + yo.cx), qy - r * (yo.K * qy + yo.cy)];
        assert.ok(s[0] >= -1e-6 && s[0] <= 1280 + 2 * OX + 1e-6, `${w} ${sx} ${X} ${r}: ${s}`);
        assert.ok(s[1] >= -1e-6 && s[1] <= up + 720 + 1e-6, `${w} ${sx} ${Yy} ${r}: ${s}`);
      }
    }
  }
});

test("寄っている途中で、別の人へ寄りなおしても、引いても、飛ばない。引いたら、ぴたりと元の画面", () => {
  setHaba(844, 390, 0);
  const Y = createYori();
  let mae = Y.ima(CAM);
  const V = [0, 0, 0];
  const miru = (q) => {
    // どのコマでも、画面の動く速さが、急に変わらない
    [0, 640, 1280].forEach((sx, i) => {
      const v = q.ox + q.S * sx - mae.ox - mae.S * sx;
      assert.ok(Math.abs(v) < 9 && Math.abs(v - V[i]) < 0.5, `急に動いた ${V[i]} → ${v}`);
      V[i] = v;
    });
    mae = q;
  };
  Y.yoru({ x: () => CAM + 400, bai: 1.2, sec: 5 });
  kuri(Y, 150, CAM, miru);
  Y.yoru({ x: () => CAM + 900, bai: 1.3, sec: 4 });
  kuri(Y, 300, CAM, miru);
  Y.hiku(1.4);
  kuri(Y, 30, CAM, miru);
  assert.ok(mae.S > 1);
  kuri(Y, 90, CAM, miru);
  assert.deepEqual(Y.ima(CAM), { S: 1, ox: 0, oy: 0 });
  Y.yoru({ x: () => CAM + 400, bai: 1.2, sec: 5 });
  kuri(Y, 150, CAM);
  Y.yame(); // 戦いに入る時・場面が替わる時は、すぐに元へ
  assert.deepEqual(Y.ima(CAM), { S: 1, ox: 0, oy: 0 });
});

test("見せたい人が立つ所を変えても、画面がゆれずに付いていく。居場所が分からない時は、画面のまん中へ寄る", () => {
  setHaba(844, 390, 0);
  const Y = createYori();
  let x = CAM + 500;
  Y.yoru({ x: () => x, bai: 1.25, sec: 5 });
  let mae = Y.ima(CAM);
  kuri(Y, 500, CAM, (q, i) => {
    if (i === 20) x = CAM + 620; // 話のはじめに、立つ所へ歩いた
    if (i === 340) x = null; // いなくなった：最後の所のまま
    chikai(q.ox + q.S * 640, mae.ox + mae.S * 640, 2.2, "1コマで飛んだ");
    mae = q;
  });
  const Z = createYori();
  Z.yoru({ x: () => null, bai: 1.25, sec: 5 });
  kuri(Z, 400, CAM);
  chikai(Z.ima(CAM).ox + 1.25 * 640, 640, 70);
});

test("台本の命令：待たずに次のせりふへ進む。話が終われば、忘れる", () => {
  for (const n of ["yori", "hiku"]) assert.ok(KNOWN.includes(n), n);
  const r = createRunner(newState());
  r.start([["say", "父", "一"], ["yori", "father", 1.25, 6], ["say", "父", "二"], ["hiku", 2], ["say", "父", "三"], ["yori", "father"], ["say", "父", "四"]]);
  assert.equal(r.yori, null);
  r.tap();
  assert.equal(r.view.text, "二");
  assert.deepEqual(r.yori, { who: "father", bai: 1.25, sec: 6, y: null });
  r.tap();
  assert.equal(r.view.text, "三");
  assert.deepEqual(r.yori, { hiku: true, sec: 2 });
  r.tap();
  const a = r.yori;
  assert.ok(a.who === "father" && a.bai > 1.1 && a.bai < 1.35 && a.sec >= 4, JSON.stringify(a)); // 書かなければ、ふつうの寄り方
  r.tap();
  assert.equal(r.busy, false);
  assert.equal(r.yori, null);
  r.start([["yori", "father"], ["say", "父", "一"], ["goto", "home_now", 600], ["say", "父", "二"]]);
  assert.ok(r.yori);
  r.tap();
  assert.equal(r.yori, null); // 場面が替わったら、寄りは終わり
  r.tap();
  r.start([["yori", "father"], ["say", "父", "一"]]);
  r.abort();
  assert.equal(r.yori, null);
});

test("はじめから寄った所に置いて、そこから引ける（着いた土地が、ひらけて見えてくる）", () => {
  setHaba(844, 390, 0);
  const Y = createYori();
  Y.oku({ x: () => CAM + 500, bai: 1.3 });
  const q = Y.ima(CAM);
  chikai(q.S, 1.3, 1e-9);
  chikai(q.oy + q.S * ASHI, ASHI, 1e-9);
  Y.hiku(7);
  let mae = Y.ima(CAM);
  assert.deepEqual(mae, q); // 引きはじめは、置いた所のまま
  kuri(Y, 60 * 7 + 2, CAM, (n) => {
    assert.ok(n.S <= mae.S + 1e-9 && mae.S - n.S < 0.002, `${mae.S} → ${n.S}`);
    mae = n;
  });
  assert.deepEqual(Y.ima(CAM), { S: 1, ox: 0, oy: 0 });
  const r = createRunner(newState());
  r.start([["hiku", 7, "nagi", 1.3], ["say", "", "着いた。"], ["hiku", 5, "nagi"], ["say", "", "二"]]);
  assert.deepEqual(r.yori, { hiku: true, sec: 7, who: "nagi", bai: 1.3 });
  r.tap();
  assert.ok(r.yori.bai > 1.1 && r.yori.bai < 1.4);
});

// 台本を、分かれ道もぜんぶたどって読む。fn(命令, いまの様子, 場所) が、様子を書きかえる
function tadoru(name, fn) {
  const aru = (L, st, na) => {
    let S = [st];
    L.forEach((c, i) => {
      if (!Array.isArray(c)) return;
      const eda = c[0] === "if" ? [c[2] || [], c[3] || []] : c[0] === "choice" ? (c[2] || []).map((o) => o[1] || []) : null;
      const N = new Map();
      for (const q of S) {
        const T = eda ? eda.flatMap((E, j) => aru(E, { ...q }, `${na}${i}.${j}.`)) : [(fn(c, q, na + i), q)];
        for (const t of T) N.set(JSON.stringify(t), t);
      }
      S = [...N.values()];
    });
    return S;
  };
  return aru(EVENTS[name], { pic: false, yoru: null, machi: null, hajime: true }, name + " ");
}

test("台本の寄り：山場にだけ、しずかに。寄ったあとに読む文か間があり、一枚絵の上では寄らない", () => {
  const hito = new Set(["nagi", "sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura"]);
  for (const sc of Object.values(SCENES)) for (const o of [...(sc.objs || []), ...(sc.hito || [])]) hito.add(o.id);
  const kita = (L) => L.forEach((c) => { if (!Array.isArray(c)) return; if (c[0] === "come") hito.add(c[1]); c.forEach((x) => Array.isArray(x) && kita([x])); });
  for (const L of Object.values(EVENTS)) kita(L);
  let kazu = 0;
  const hanashi = new Set();
  for (const name of Object.keys(EVENTS)) {
    const owari = tadoru(name, (c, q, at) => {
      if (c[0] === "pic") {
        q.pic = c[1] !== null;
        assert.ok(!q.pic || !q.yoru, at + "：寄ったまま、一枚絵に替わる（先に @hiku）");
      }
      if (c[0] === "goto" || c[0] === "battle") {
        assert.ok(!q.machi, at + "：寄る命令のすぐあとに、場面が替わる " + q.machi);
        q.yoru = null;
        q.hajime = c[0] === "goto";
      }
      if (c[0] === "era") q.hajime = false; // 地図になる
      if (c[0] === "say" || c[0] === "ma") {
        q.machi = null;
        q.hajime = false;
      }
      const mita = (who, bai, sec, mijikai) => {
        kazu++;
        hanashi.add(name);
        assert.ok(!q.pic, at + "：一枚絵の上");
        assert.ok(who === null || typeof who === "number" || String(who).split("+").every((w) => hito.has(w)), at + "：いない人 " + who);
        if (bai !== undefined) assert.ok(bai >= 1.1 && bai <= 1.35, at + "：倍 " + bai);
        assert.ok(sec >= mijikai && sec <= 14, at + "：秒 " + sec);
      };
      if (c[0] === "yori") {
        mita(c[1], c[2], c[3] ?? 6, 3);
        q.yoru = at;
        q.machi = at;
      }
      if (c[0] === "hiku") {
        if (c[2] !== undefined) {
          mita(c[2], c[3], c[1], 4);
          assert.ok(q.hajime, at + "：場面のとちゅうで、いきなり寄った画面に飛ぶ");
        }
        else assert.ok(q.yoru, at + "：寄っていないのに、引く");
        assert.ok((c[1] ?? 1.6) >= 0.8, at + "：引くのが急すぎる");
        q.yoru = null;
        q.machi = c[2] !== undefined ? at : null;
      }
    });
    for (const q of owari) assert.ok(!q.machi, name + "：寄る命令で終わっている");
  }
  assert.ok(kazu >= 60, "寄る所の数 " + kazu);
  assert.ok(hanashi.size >= 45 && hanashi.size <= 80, "寄る話の数 " + hanashi.size); // ほとんどの話では、寄らない
});
