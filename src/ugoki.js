// 話の中で、町の人が歩いて来る・去る（台本の @come・@leave・@hide）。ここは居場所の計算だけで、描くのは render.js。
//   ["come",  だれ, どこから, どこへ, 速さ, おまけ]   どこから＝null なら、いま立っている所から。着いたら、話が終わるまでそこにいる
//   ["leave", だれ, どこへ, 速さ, おまけ]              着いたら姿が消える
//   ["hide",  だれ]                                    旗が立っていても、@come で来るまでは姿を見せない
// だれ＝場面の人（objs・hito）の id。場面にいない人は、好きな名と おまけの art（絵の名）で呼べる。
//         "@ganji" のように @ を付けると、一緒に歩いている仲間。どこへ＝"@" で、列へ戻る
// 居場所は x か [x, 足もとのy]。速さ＝1秒に進む長さ。どこから・どこへが両方 null なら、その場で絵だけを替える。
// おまけ：art＝歩きだしてからの絵（"moto"＝ふだんの絵）、ato＝着いたあとの絵、h＝背の高さ、wait＝動き出すまでの秒、
//         kei＝途中で通る所の並び（石段など）、wade＝着いた所の水の深さ、muki＝着いたあとに向く側（1＝右、-1＝左。書かなければ主人公のほう）、
//         snd＝着いた時に鳴る音、tataku＝着いて、目の前の石を1回叩く、
//         tome＋tsugi＝着いて tome 秒たったら、tsugi（点か、点の並び）へ歩いて姿を消す、hibi＝石のひびへ光になって消える、
//         kage＝影だけが残る所 [x, 足もとのy]（false＝影が無い、null＝もとどおり付いてくる）、tatsu＝地面から立ち上がる秒（負＝沈む）、
//         tobu＝段や船べりの上り下りで、跳ぶ高さ、ojigi＝1で頭を下げる・-1で上げる、
//         migi＝[境のx, 行き先]：主人公が境より右にいる時の行き先（main.js が選ぶ）
let L = new Map();
let at = null; // どの場面の人か
let P = new Map(); // 1つ前の場面の人（場面の溶け替えの間だけ使う）
let mae = null;
const FADE = 0.35;
const HIBI = 1.1;
const UTSU = 0.34; // 着いてから、のみを打つまで

function utsuru(sceneId) {
  if (at === sceneId) return;
  P = L;
  mae = at;
  L = new Map();
  at = sceneId;
}

// objs＝その場面の人と物。いま見えている人を先に、旗で隠れた人をあとに並べて渡す
export function ugoku(c, t, sceneId, objs = [], foot = 568) {
  utsuru(sceneId);
  const [k, id] = c;
  if (k === "hide") return void L.set(id, { id, k });
  const old = L.get(id);
  const now = old && old.k !== "hide" ? poseOf(old, t) : null;
  const o = objs.find((v) => v.id === id);
  const xy = (p, y) => (Array.isArray(p) ? p : p === "@" ? (o ? [o.x, o.y || foot] : [0, foot]) : [p, y]);
  const here = now ? [now.x, now.y] : o ? [o.x, o.y || foot] : null;
  const [from, to, v, plus] = k === "come" ? [c[2], c[3], c[4], c[5]] : [null, c[2], c[3], c[4]];
  const q = plus || {};
  const [x1, y1] = to == null ? here || [0, foot] : xy(to, here ? here[1] : foot);
  const [x0, y0] = from == null ? here || [x1, y1] : xy(from, foot);
  const t0 = t + (q.wait || 0);
  const K = [[t0, x0, y0, now ? now.wade : 0]]; // 時刻・x・足もと・水の深さ
  const aruku = (x, y, w) => {
    const b = K[K.length - 1];
    K.push([b[0] + Math.hypot(x - b[1], y - b[2]) / (v || 110), x, y, w]);
  };
  for (const p of q.kei || []) aruku(...xy(p, y1), 0);
  aruku(x1, y1, q.wade || 0);
  const tA = K[K.length - 1][0];
  const tB = q.tsugi != null ? tA + (q.tome || 0) : Infinity;
  if (q.tsugi != null) {
    K.push([tB, x1, y1, q.wade || 0]);
    for (const p of Array.isArray(q.tsugi[0]) ? q.tsugi : [q.tsugi]) aruku(...xy(p, y1), 0);
  }
  const moto = now ? now.art : o && o.art;
  const na = (n) => (n === "moto" ? undefined : n || moto);
  L.set(id, { id, k, K, t0, tA, tB, v: v || 110, out: k === "leave" || q.tsugi != null || (to === "@" && !!(o && o.nai)), fadeIn: from != null || !!(o && o.nai && !now), art0: moto, art: na(q.art), ato: q.ato, h: q.h || (now ? now.h : o && o.h), hibi: q.hibi, muki: q.muki || 0, snd: q.snd || (q.tataku ? ["nomi", { vol: 0.42 }] : null), tataku: !!q.tataku, tobu: q.tobu || 0, kage: q.kage === undefined ? old && old.kage : q.kage, tatsu: q.tatsu || 0, ojigi: q.ojigi || 0, modoru: to === "@" && !(o && o.nai) });
}

// 頭を下げている深さ（0〜1）
function ojigiAt(k, u) {
  const v = Math.max(0, Math.min(1, u / 0.7));
  const s = v * v * (3 - 2 * v);
  return k > 0 ? s : 1 - s;
}
function poseOf(e, t) {
  if (e.k === "hide") return { id: e.id, gone: true };
  const K = e.K;
  const end = K[K.length - 1];
  let i = 0;
  while (i < K.length - 2 && t >= K[i + 1][0]) i += 1;
  const [a, b] = [K[i], K[i + 1]];
  const u = b[0] > a[0] ? Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))) : 1;
  const mix = (j) => a[j] + (b[j] - a[j]) * u;
  const far = Math.hypot(b[1] - a[1], b[2] - a[2]) > 0.5;
  const moving = far && t > a[0] && t < b[0];
  const over = t - end[0]; // 最後の所に着いてからの秒
  const kie = e.hibi ? HIBI : e.tatsu < 0 ? -e.tatsu : FADE; // 沈む時は、沈みきるまで
  const tomaru = t >= e.tA && t < e.tB; // 着いて、とどまっているあいだ
  let al = e.fadeIn ? Math.max(0, Math.min(1, (t - e.t0) / FADE)) : 1;
  if (e.out) al = Math.min(al, Math.max(0, 1 - over / kie));
  return {
    id: e.id,
    x: mix(1),
    y: mix(2),
    wade: mix(3),
    moving,
    kage: e.kage || (e.kage === false ? false : undefined),
    tate: e.tatsu > 0 ? Math.max(0.03, Math.min(1, (t - e.t0) / e.tatsu)) : e.tatsu < 0 ? Math.max(0.03, 1 + (t - e.t0) / e.tatsu) : 1, // 地面から立ち上がる（沈む）割合
    up: e.tobu && moving && Math.abs(b[2] - a[2]) > 60 ? 4 * e.tobu * u * (1 - u) : 0, // 跳んでいるあいだの高さ
    oj: e.ojigi ? ojigiAt(e.ojigi, t - e.tA) : 0,
    done: over >= 0,
    face: moving || (e.out && over >= 0) ? Math.sign(b[1] - a[1]) : t >= e.tA ? e.muki : 0, // 0＝主人公のほうを向く
    a: al,
    gone: e.out && over > kie,
    hibi: e.hibi && over > 0 ? Math.min(1, over / kie) : 0,
    art: t < e.t0 ? e.art0 : e.ato && tomaru ? (e.ato === "moto" ? undefined : e.ato) : e.art,
    utsu: e.tataku ? Math.max(0, 1 - Math.abs(t - e.tA - UTSU) / 0.16) : 0, // 石を叩く、体の動き
    h: e.h,
    k: Math.max(0, t - e.t0) * (e.v / 110), // 足を運ぶ拍
  };
}

// その場面の、動いている人たち。id → 居場所
export function ugokiAt(sceneId, t) {
  const M = sceneId === at ? L : sceneId === mae ? P : null;
  if (!M || !M.size) return null;
  const m = new Map();
  for (const e of M.values()) m.set(e.id, poseOf(e, t));
  return m;
}

// 話が終わった。旗で場面に立っている人は、着きしだいふつうの人に戻る。そうでない人は、その場で去る。objs＝いま見えている人
export function ugokiOwari(t, objs = []) {
  for (const e of [...L.values()]) {
    if (e.id[0] === "@" && !e.modoru) L.delete(e.id); // 仲間は、列へ戻る
    if (e.out) continue;
    if (e.k === "hide") L.delete(e.id);
    else if (e.modoru) continue;
    else if (objs.some((o) => o.id === e.id)) e.owari = true;
    else {
      const p = poseOf(e, t);
      L.set(e.id, { ...e, out: true, fadeIn: false, snd: null, tataku: false, K: [[t, p.x, p.y, p.wade], [t, p.x, p.y, p.wade]], t0: t, tA: t, tB: Infinity, art: p.art, ato: null });
    }
  }
}
// 毎コマ呼ぶ。場面が替わったら、前の場面の人を忘れる。話をしていない時は、去り終えた人と着いた人も忘れる。着いた時の音の名を返す
export function ugokiKatazuke(t, sceneId, busy = false) {
  utsuru(sceneId);
  const oto = [];
  for (const e of [...L.values()]) {
    if (e.modoru && t >= e.tA) {
      L.delete(e.id); // 列へ戻った
      continue;
    }
    if (e.snd && t >= e.tA + (e.tataku ? UTSU : 0)) {
      oto.push(e.snd);
      e.snd = null;
    }
    if (busy) continue;
    const p = poseOf(e, t);
    if (p.gone || (e.owari && p.done)) L.delete(e.id);
  }
  return oto;
}
