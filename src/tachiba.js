// 話のあいだの立ち位置。並んで歩く人が、話している人を隠さず、たがいに重ならず、窓の大きな顔の裏にも入らないように、横へよける。
// 話が終わったら、いま立っている所から、そのまま歩きだす（main.js の tachinaoru）。ここは計算と、よけている長さの控えだけ。
const MA = 80; // 並んだ人の間（身ぶりで前へ出ても、重ならない）
const R = 68; // 話している人の、まん中からこれより近くには立たない
const SAKI = 320; // 先頭の人が、いちどに動いてよい長さ
const MOTO = 90; // 調べている物・話しかけた人から、これより離れない

// 並ぶ順（左から）を変えずに、間を ma 以上あけて lo〜hi に収める。動く長さが、いちばん少なくなるように。omo＝動かしにくさ。入りきらなければ null
export function naraberu(xs, omo, lo, hi, ma) {
  const n = xs.length;
  if (hi - lo < ma * (n - 1) - 0.01) return null;
  const B = []; // いっしょに動くまとまり
  xs.forEach((x, i) => {
    let b = { v: x - ma * i, w: omo[i], n: 1 };
    while (B.length && B[B.length - 1].v >= b.v) {
      const a = B.pop();
      b = { v: (a.v * a.w + b.v * b.w) / (a.w + b.w), w: a.w + b.w, n: a.n + b.n };
    }
    B.push(b);
  });
  const o = [], ue = Math.max(lo, hi - ma * (n - 1));
  for (const b of B) for (let k = 0; k < b.n; k++) o.push(Math.max(lo, Math.min(ue, b.v)) + ma * o.length);
  return o;
}

// hito＝隠してはいけない人の居場所（数か、[居場所, 近づいてよい長さ]）。その左右 r より近くには立たない。だれがどちら側に立つかは、動く長さがいちばん少ない組み合わせ
export function yokeru(xs, omo, hito, { lo, hi, ma, r }) {
  const H = hito.map((h) => (Array.isArray(h) ? h : [h, r])).sort((a, b) => a[0] - b[0]);
  const K = [...H, null].map((h, i) => [i ? Math.max(lo, H[i - 1][0] + H[i - 1][1]) : lo, h ? Math.min(hi, h[0] - h[1]) : hi]);
  for (let i = 1; i < K.length; i++) K[i][0] = Math.max(K[i][0], K[i - 1][0]); // 近くに2人いる時
  let best = null;
  const sagasu = (i, k, out, cost) => {
    if (best && cost >= best.cost) return;
    if (k === K.length) return void (i === xs.length && (best = { cost, out }));
    for (let j = xs.length; j >= i; j--) {
      const o = j === i ? [] : K[k][1] >= K[k][0] ? naraberu(xs.slice(i, j), omo.slice(i, j), K[k][0], K[k][1], ma) : null;
      if (o) sagasu(j, k + 1, [...out, ...o], cost + o.reduce((a, x, n) => a + omo[i + n] * (x - xs[i + n]) ** 2, 0));
    }
  };
  sagasu(0, 0, [], 0);
  return best && best.out;
}

// L＝いまの居場所（先頭が最初）、hito＝この話で話す人の居場所、ima＝いま話している人の居場所（並んでいる人が話す時は null）
//  lo・hi＝立てる範囲、kao＝顔の絵にかからない左のはし、wide＝人を大きく描く部屋の倍率、moto＝調べている物の居場所、hoka＝この話では話さない人の居場所
export function tatsuTokoro(L, hito, ima, { lo, hi, kao, wide = 1, moto = null, hoka = [] }) {
  const jun = L.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0] || b[1] - a[1]); // 左から
  const xs = jun.map((v) => v[0]), omo = jun.map((v) => (v[1] ? 1 : 30)); // 先頭の人は、なるべく動かさない
  const toku = (H, hidari, ma) => {
    const o = yokeru(xs, omo, H, { lo: hidari, hi, ma: ma * wide, r: R * wide });
    if (!o) return null;
    const r = [];
    jun.forEach((v, k) => (r[v[1]] = o[k]));
    return r;
  };
  const I = ima === null ? [] : [ima];
  for (const [H, ma] of [[hito, MA], [I, MA], [I, MA * 0.75]]) {
    // 顔の絵の右まで寄る。遠すぎる時と、調べている物から離れる時は、その分だけ手前で止まる
    for (let hidari = Math.max(lo, kao), n = 0; n < 3; n++) {
      const o = toku(H, hidari, ma);
      if (!o) break;
      const sugi = Math.max(o[0] - L[0] - SAKI, moto === null ? 0 : o[0] - Math.max(L[0], moto + MOTO));
      if (sugi <= 0.5) {
        // 大きく動いた先が、話さない人のまん前なら、その人も隠さない所にする（遠まわりになりすぎない時だけ）
        const ugoku = (p) => Math.max(...p.map((x, i) => Math.abs(x - L[i])));
        if (!o.some((x, i) => Math.abs(x - L[i]) > 60 && hoka.some((h) => Math.abs(h - x) < 44 * wide))) return o;
        const p = toku([...H, ...hoka.filter((h) => h > hidari - 60 && h < Math.max(...o) + 200).slice(0, 5).map((h) => [h, 52 * wide])], hidari, ma);
        return p && ugoku(p) < ugoku(o) + 100 ? p : o;
      }
      hidari = Math.max(lo, hidari - sugi);
    }
    const o = toku(H, lo, ma);
    if (o) return o;
  }
  return toku(I, lo, 40) || toku([], lo, 10) || L.slice();
}

// ---- よけている長さの控え ----
const Z = new Map(); // 仲間の id → { z いまの長さ, to めざす長さ }
const HAYASA = 330; // 1秒に動く長さ
export const zure = (id) => (Z.has(id) ? Z.get(id).z : 0);
export const nokori = (id) => (Z.has(id) ? Z.get(id).to - Z.get(id).z : 0); // あとどれだけ動くか
export const mezasu = (id) => (Z.has(id) ? Z.get(id).to : 0);
export const yoketeiru = () => Z.size > 0;
export const tsuita = () => [...Z.values()].every((e) => Math.abs(e.to - e.z) < 0.5); // みんな、着いたか
export const wasure = () => Z.clear();
export function kimeru(id, to, sugu = false) {
  const e = Z.get(id) || { z: 0, to: 0 };
  Z.set(id, { z: sugu ? to : e.z, to });
}
// いま見えている所を変えずに、もとの居場所だけが変わった時（顔ぶれや並びが変わった時）。めざす所は、そのまま
export function zurasu(id, d) {
  const e = Z.get(id);
  if (e) e.z += d;
  else Z.set(id, { z: d, to: 0 });
}
export function modosu() {
  for (const e of Z.values()) e.to = 0;
}
export function susumu(dt) {
  for (const e of Z.values()) {
    const d = e.to - e.z, v = Math.min(HAYASA, 40 + Math.abs(d) * 9) * dt; // 着く前に、ゆるめる
    e.z = Math.abs(d) <= v ? e.to : e.z + Math.sign(d) * v;
  }
}
