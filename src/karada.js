// 敵と人の体。1枚の絵に骨を入れ、あご・尾・腕・灯・首・腰を曲げて描く（WebGL）。
// 敵：骨の表は data/hone.js、動きの決まりは shigusa.js。人：骨の表は data/hone_hito.js、動きの決まりは miburi.js、置くのは hito.js。
// WebGL が使えない端末では何もせず false を返し、呼んだ側が今までどおり絵をそのまま描く。
import { ART, shadeNow } from "./art.js";
import { HONE } from "./data/hone.js";
import { honeHito } from "./data/hone_hito.js";
import { SHEETS } from "./data/sheets.js";
import { newShigusa } from "./shigusa.js";

const GX = 40, GY = 36, NV = (GX + 1) * (GY + 1); // 網の目
const VS = "attribute vec2 p,q;uniform vec4 s,c;varying vec2 v;void main(){v=q*c.xy+c.zw;gl_Position=vec4(p*s.xy+s.zw,0.,1.);}";
const FS = `precision highp float;
uniform sampler2D im;uniform vec4 iro,tasu,kie;uniform float toji;uniform vec3 fuchi;uniform float shiro;uniform vec4 me[3];uniform vec2 sz;varying vec2 v;
float h(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
void main(){
  vec4 c=texture2D(im,v);vec2 P=v*sz;
  if(toji>.01)for(int i=0;i<3;i++){vec4 e=me[i];if(e.z<=0.)continue;vec2 d=(P-e.xy)/e.zw;
    if(dot(d,d)<1.&&c.a>.5){float w=-1.+2.*toji;if(d.y<w){vec4 a=texture2D(im,vec2((e.x-e.z*1.16)/sz.x,v.y)),b=texture2D(im,vec2((e.x+e.z*1.16)/sz.x,v.y));
      vec3 m=mix(a.a>.5?a.rgb:b.rgb,b.a>.5?b.rgb:a.rgb,d.x*.5+.5);c.rgb=d.y<w-.3?m:m*.32;}}}
  c.rgb*=iro.rgb;c.rgb+=tasu.rgb*c.a*tasu.a;c.rgb=mix(c.rgb,vec3(c.a),shiro);
  if(kie.x>0.){vec2 g=floor(P/kie.z);float n=h(g)*.5+h(floor(g/3.)+7.)*.5;float k=n*.7+(kie.y>0.?v.y:1.-v.y)*.6-kie.x*1.45+.06;
    if(k<0.)c=vec4(0.);else if(k<.13)c.rgb=mix(fuchi*c.a,c.rgb,k/.13);}
  gl_FragColor=c*iro.a;
}`;
let gl = null, cv = null, loc = null, off = false, posBuf = null, nIdx = 0;
const tex = new Map();
const LIM = 2048;
let maiNo = 0; // 何コマ目か（そのコマで使っている絵は、捨てない）

function start() {
  if (gl || off) return !off;
  if (typeof document === "undefined") return false;
  try {
    cv = document.createElement("canvas");
    cv.width = 1024;
    cv.height = 512;
    gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error("WebGL なし");
    const pr = gl.createProgram();
    for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const sh = gl.createShader(k);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    }
    gl.bindAttribLocation(pr, 0, "p");
    gl.bindAttribLocation(pr, 1, "q");
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    // 絵の中の位置と、三角の順は、どの敵も同じ
    const uv = new Float32Array(NV * 2), ix = [];
    for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) uv.set([i / GX, j / GY], (j * (GX + 1) + i) * 2);
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1;
      ix.push(a, b, c, b, d, c);
    }
    nIdx = ix.length;
    posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, NV * 8, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    loc = {};
    for (const n of ["im", "s", "c", "iro", "tasu", "kie", "toji", "fuchi", "shiro", "me", "sz"]) loc[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(loc.im, 0);
    cv.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); off = true; });
    cv.addEventListener("webglcontextrestored", () => { off = false; gl = null; tex.clear(); });
  } catch (err) {
    console.warn("敵は1枚の絵のまま描く", err.message);
    off = true;
    gl = null;
  }
  return !off;
}

// 名 → 骨の表・絵・寸法。w・h＝1コマの大きさ、H＝背の高さ、fy＝足もとの y、y0＝使わない上の段（仲間の歩きのコマ）。敵は assets/foe_<名>、人は絵の名そのまま（仲間は、コマの並んだ1枚の紙）
const MOTO = new Map();
export function motoOf(name) {
  let m = MOTO.get(name);
  if (m) return m;
  const teki = HONE[name], im = ART[teki ? "foe_" + name : name];
  if (!im) return null;
  const c = teki ? null : SHEETS[name], w = c ? c.cw : im.width, h = c ? c.ch : im.height;
  const r = teki || honeHito(name, w, h);
  if (!r) return null;
  m = { r, im, w, h, H: c ? c.h : h, fy: c ? c.ch - c.foot : h, cols: c ? c.cols : 1, y0: c ? c.ch : 0 };
  m.th = im.height - m.y0;
  MOTO.set(name, m);
  return m;
}

// 骨の効きぐあい（0〜1）。p＝囲み [[x,y]…]（中は1、外へ soft だけかけて0）、e＝だ円 [x,y,rx,ry]、j＝付け根から先 [x0,y0,x1,y1,曲がり方]
function kakoi(p, x, y) {
  let inn = false, d = 1e9;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i], [bx, by] = p[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inn = !inn;
    const vx = bx - ax, vy = by - ay;
    const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
    d = Math.min(d, Math.hypot(x - ax - u * vx, y - ay - u * vy));
  }
  return inn ? d : -d;
}
const maru = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
export function omosa(h, x, y) {
  let w = 1;
  if (h.p) w = maru(1 + kakoi(h.p, x, y) / (h.soft || 10));
  if (h.e) w = maru((1 - Math.hypot((x - h.e[0]) / h.e[2], (y - h.e[1]) / h.e[3])) / (h.e[4] || 0.6));
  if (h.j) {
    const [x0, y0, x1, y1, e = 1] = h.j, vx = x1 - x0, vy = y1 - y0;
    w *= Math.max(0, Math.min(1.15, ((x - x0) * vx + (y - y0) * vy) / (vx * vx + vy * vy))) ** e;
  }
  return w;
}
// うねり：線にそった位置（0〜1）と、線に直角の向き
function senOf(sen, x, y) {
  let best = 1e9, s = 0, nx = 0, ny = 0, L = 0;
  const len = [];
  for (let i = 1; i < sen.length; i++) len.push(Math.hypot(sen[i][0] - sen[i - 1][0], sen[i][1] - sen[i - 1][1]));
  const all = len.reduce((a, b) => a + b, 0);
  for (let i = 1; i < sen.length; i++) {
    const [ax, ay] = sen[i - 1], vx = sen[i][0] - ax, vy = sen[i][1] - ay, l = len[i - 1];
    const u = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (l * l)));
    const d = Math.hypot(x - ax - u * vx, y - ay - u * vy);
    if (d < best) { best = d; s = (L + u * l) / all; nx = -vy / l; ny = vx / l; }
    L += l;
  }
  return { s, nx, ny, d: best };
}

// 絵ごとに1回だけ作る：網の目の元の位置と、骨の効きぐあい
const KATA = new Map();
function kataOf(name, m) {
  let k = KATA.get(name);
  const { w, h, r } = m;
  if (k && k.w === w) return k;
  k = { w, h, H: m.H, fy: m.fy, rest: new Float32Array(NV * 2), hone: [], fx: r.ashi ?? w / 2 };
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) k.rest.set([(i / GX) * w, (j / GY) * h], (j * (GX + 1) + i) * 2);
  for (const b of r.hone) {
    const at = [], wt = [], sn = [];
    for (let v = 0; v < NV; v++) {
      const x = k.rest[v * 2], y = k.rest[v * 2 + 1];
      let q = omosa(b, x, y), z = null;
      if (b.nami) {
        z = senOf(b.nami.sen, x, y);
        if (b.nami.r) q *= maru((b.nami.r * 1.5 - z.d) / (b.nami.r * 0.5));
        q *= Math.max(0, (z.s - (b.nami.moto || 0)) / (1 - (b.nami.moto || 0))) ** (b.nami.e ?? 1);
      }
      if (q < 0.004) continue;
      at.push(v); wt.push(q);
      if (z) sn.push(z.s, b.nami.muki ? b.nami.muki[0] : z.nx, b.nami.muki ? b.nami.muki[1] : z.ny);
    }
    k.hone.push({ at: Uint16Array.from(at), wt: Float32Array.from(wt), sn: sn.length ? Float32Array.from(sn) : null });
  }
  KATA.set(name, k);
  return k;
}

const TAU = Math.PI * 2;
const naMi = (n, s, t) => Math.sin(TAU * (n.k * s - n.f * t) + (n.ph || 0));
const out = new Float32Array(NV * 2);
const kiku = (b, so) => b.zen || (Array.isArray(b.so) ? b.so.includes(so) : (b.so || 0) === so); // その骨は、何枚目の絵に効くか
// 骨の向きに合わせて、網を曲げる。so＝何枚目の重ね（0＝体、1〜＝前に出る腕や武器）か。右向きの絵（migi）は、向きを逆にする
function mageru(k, r, g, so) {
  const M = r.migi ? -1 : 1;
  out.set(k.rest);
  r.hone.forEach((b, i) => {
    if (!kiku(b, so)) return;
    const p = g.pose[i], m = k.hone[i], cx = b.c ? b.c[0] : 0, cy = b.c ? b.c[1] : 0;
    const big = p.sx !== 1 || p.sy !== 1;
    for (let n = 0; n < m.at.length; n++) {
      const v = m.at[n] * 2, w = m.wt[n];
      let x = out[v] - cx, y = out[v + 1] - cy;
      if (big) { x *= 1 + w * (p.sx - 1); y *= 1 + w * (p.sy - 1); }
      if (p.a) {
        const a = M * p.a * w, c = Math.cos(a), s = Math.sin(a), u = c * x - s * y;
        y = s * x + c * y;
        x = u;
      }
      if (p.nami) {
        const q = p.nami * w * naMi(b.nami, m.sn[n * 3], p.nt);
        x += m.sn[n * 3 + 1] * q;
        y += m.sn[n * 3 + 2] * q;
      }
      out[v] = x + cx + w * M * p.dx;
      out[v + 1] = y + cy + w * p.dy;
    }
  });
  return out;
}
// 体ぜんたいの、のびちぢみとかたむき（足もとを留める）。絵の単位で、絵のまんなかの足もとからのずれを返す
function zentai(k, z, x, y, M) {
  const q = (k.fy - y) / k.H;
  return [(x - k.fx) * z.sx + (k.fx - k.w / 2) + M * z.lean * k.H * (q < 0 ? -1 : 1) * Math.abs(q) ** 1.25, -(k.fy - y) * z.sy];
}

// 灯などの1点が、いまどこにあるか（足もとからのずれ・画面の単位）
export function ten(b, x0, y0, so = 0) {
  const m = motoOf(b.name);
  if (!m) return [0, 0];
  const r = m.r, k = kataOf(b.name, m), M = r.migi ? -1 : 1;
  let x = x0, y = y0;
  r.hone.forEach((h, i) => {
    const w = h.nami || !kiku(h, so) ? 0 : omosa(h, x0, y0);
    if (w < 0.004) return;
    const p = b.g.pose[i], cx = h.c ? h.c[0] : 0, cy = h.c ? h.c[1] : 0;
    const a = M * p.a * w, X = (x - cx) * (1 + w * (p.sx - 1)), Y = (y - cy) * (1 + w * (p.sy - 1));
    x = cx + X * Math.cos(a) - Y * Math.sin(a) + w * M * p.dx;
    y = cy + X * Math.sin(a) + Y * Math.cos(a) + w * p.dy;
  });
  const q = zentai(k, b.g.zen, x, y, M);
  return [M * q[0] * b.s, q[1] * b.s];
}

export const aru = (name) => !!HONE[name] && !!ART["foe_" + name];
export function karada(name, tane = 0) {
  return HONE[name] ? { name, g: newShigusa(HONE[name], tane), s: 1, cel: null } : null;
}

// 前に出る腕や武器を、絵から切り分ける。切った跡は、まわりの色をのばしてうめる（ume の囲みの中だけ）。nuku＝体から消す所が、切る囲みとちがう時
// コマの並んだ紙（仲間）では、どのコマも同じ囲みで切る
// 仲間の紙は大きいので、少しずつ進められるようにしてある（kizamu を1回呼ぶごとに、1つ進む）
const KIRU = new Map();
const KIRI = new Map(); // 切りかけの物
function kizamu(name, m) {
  let g = KIRI.get(name);
  if (!g) {
    if (KIRI.size > 1) KIRI.delete(KIRI.keys().next().value); // とちゅうで要らなくなった物は、ためない
    KIRI.set(name, (g = kiriwakeru(m)));
  }
  const q = g.next();
  if (!q.done) return;
  KIRI.delete(name);
  KIRU.set(name, q.value);
}
function kiriwake(name, m) {
  while (!KIRU.has(name)) kizamu(name, m);
  return KIRU.get(name);
}
function* kiriwakeru(m) {
  const { im, r } = m;
  const kami = () => { const c = document.createElement("canvas"); c.width = im.width; c.height = m.th; return c; };
  const michi = (g, p, sen) => { // sen＝閉じない線
    g.beginPath();
    for (let Y = 0; Y + m.h <= m.th; Y += m.h) for (let X = 0; X + m.w <= im.width; X += m.w) { p.forEach(([x, y], i) => (i ? g.lineTo(X + x, Y + y) : g.moveTo(X + x, Y + y))); if (!sen) g.closePath(); }
  };
  const nobasu = function* (g, c, p, dd = 36) { // 囲みの中の空いた所へ、まわりの色をのばす
    const s = kami();
    s.getContext("2d").drawImage(c, 0, 0);
    g.save();
    michi(g, p);
    g.clip();
    g.globalCompositeOperation = "destination-over";
    for (let d = 2; d <= dd; d += 2) {
      for (let a = 0; a < 8; a++) g.drawImage(s, Math.round(Math.cos((a * Math.PI) / 4) * d), Math.round(Math.sin((a * Math.PI) / 4) * d));
      if (d % 6 === 0) yield;
    }
    g.restore();
  };
  const moto = kami(), g = moto.getContext("2d"), mai = [moto];
  g.drawImage(im, 0, -m.y0);
  for (const k of r.kiru) {
    const c = kami(), q = c.getContext("2d");
    michi(q, k.p);
    q.save();
    q.clip();
    q.drawImage(im, 0, -m.y0);
    q.restore();
    if (k.ura) yield* nobasu(q, c, k.ura, k.d); // 頭に隠れていた所
    mai.push(c);
    g.save();
    g.globalCompositeOperation = "destination-out";
    michi(g, k.nuku || k.p);
    g.fill();
    g.restore();
    yield;
  }
  for (const p of r.kesu || []) {
    g.save();
    g.globalCompositeOperation = "destination-out";
    michi(g, p);
    g.fill();
    g.restore();
  }
  for (const k of r.kiru) if (k.ume) yield* nobasu(g, moto, k.ume, k.d);
  for (const k of r.nuri || []) { // 手が隠していた布を、塗り足す
    g.save();
    g.globalCompositeOperation = "destination-over";
    michi(g, k.p);
    g.fillStyle = k.iro;
    g.fill();
    g.restore();
    if (!k.sen) continue;
    g.save();
    michi(g, k.sen, true);
    g.strokeStyle = "#1c1018";
    g.lineWidth = k.w || 3;
    g.lineJoin = g.lineCap = "round";
    g.stroke();
    g.restore();
  }
  // 奥の腕を大きく開く時の絵：手前の腕を裏返して、奥の肩に付ける（utsusu）
  for (const u of r.utsusu || []) {
    const c = kami(), q = c.getContext("2d"), k = u.k || 0.94;
    for (let Y = 0; Y + m.h <= m.th; Y += m.h) for (let X = 0; X + m.w <= im.width; X += m.w) {
      q.save();
      q.beginPath();
      q.rect(X, Y, m.w, m.h);
      q.clip();
      q.translate(X + u.e[0], Y + u.e[1]);
      q.scale(-k, k);
      q.drawImage(mai[u.moto], X, Y, m.w, m.h, -u.s[0], -u.s[1], m.w, m.h);
      q.restore();
    }
    q.globalCompositeOperation = "source-atop";
    q.fillStyle = "rgba(20,12,40,0.13)"; // 体の向こうなので、少し暗く
    q.fillRect(0, 0, c.width, c.height);
    mai.push(c);
    yield;
  }
  return mai;
}
const kasane = (r) => (r.kiru ? r.kiru.length : 0);
// 重ねる順：体の後ろの物 → 体 → 前の物
const junOf = (r) => (r.jun ||= [...(r.utsusu || []).map((_, i) => r.kiru.length + 1 + i), ...(r.kiru || []).flatMap((k, i) => (k.ushiro ? [i + 1] : [])), 0, ...(r.kiru || []).flatMap((k, i) => (k.ushiro ? [] : [i + 1]))]);

// 絵を、画面の点の細かさに合わせて縮めてから渡す（縮めずに渡すと、細い線がちらつく）
function texOf(name, so, high) {
  const key = name + "/" + so;
  const m = motoOf(name), { r, im, H } = m;
  const w = im.width, h = m.th;
  const k = kizami(r, high, H);
  let t = tex.get(key);
  if (t && Math.abs(t.k / k - 1) < 0.12) { t.mai = maiNo; tex.delete(key); tex.set(key, t); return t; }
  if (t) { gl.deleteTexture(t.t); tex.delete(key); }
  // 多くなったら、いちばん長く使っていない物から捨てる（点の数で数える。仲間の紙は大きい）
  let ten = w * k * h * k;
  for (const v of tex.values()) ten += v.ten;
  for (const [a, b] of tex) { if (tex.size <= 40 && ten <= 20e6) break; if (b.mai === maiNo) continue; gl.deleteTexture(b.t); tex.delete(a); ten -= b.ten; }
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(w * k));
  c.height = Math.max(2, Math.round(h * k));
  const g = c.getContext("2d");
  g.imageSmoothingQuality = "high";
  g.drawImage(kasane(r) ? kiriwake(name, m)[so] : im, 0, kasane(r) ? 0 : m.y0, w, h, 0, 0, c.width, c.height);
  t = { t: gl.createTexture(), k, ten: c.width * c.height, mai: maiNo };
  gl.bindTexture(gl.TEXTURE_2D, t.t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  for (const q of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, q, gl.CLAMP_TO_EDGE);
  for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.LINEAR);
  tex.set(key, t);
  if (r.hito && junOf(r).every((n) => tex.has(name + "/" + n))) KIRU.delete(name); // 渡し終えた紙は、手もとに残さない
  return t;
}
export const kamiSu = () => ({ mai: tex.size, ten: [...tex.values()].reduce((a, v) => a + v.ten, 0) }); // 点検用：いま渡してある絵の数と、点の数
const kizami = (r, high, H) => Math.min(1, ((r.hito ? 1.45 : 1) * high) / H); // 人は、少し細かめに渡す（動かない時の絵と、はっきりさをそろえる）
// 話しだす前に、その人の絵を少しずつ用意する（切り分けて、渡す）。made＝この時刻まで。もう全部できていれば true
export function junbi(name, high, made = 0) {
  const m = start() && motoOf(name);
  if (!m) return true;
  const k = kizami(m.r, high, m.H);
  do {
    const so = junOf(m.r).find((n) => { const t = tex.get(name + "/" + n); if (t) t.mai = maiNo; return !t || Math.abs(t.k / k - 1) >= 0.12; }); // 用意した物は、使っている物として扱う（捨てない）
    if (so === undefined) return true;
    if (kasane(m.r) && !KIRU.has(name)) kizamu(name, m);
    else texOf(name, so, high);
  } while (performance.now() < made);
  return false;
}

// 1コマの初めに、その画面に出る敵と人をまとめて描いておく。list＝[{ b: 体（人は cel0＝何コマ目か）, h: 画面での高さ, shiro, tasu:[r,g,b,強さ], kie:0〜1, fuchi, alpha, sh その場の光（書かなければ、いまの光） }]
// 描けたら true。あとは oku で1体ずつ置く
// bai＝いま画面が寄っている分（戦いのとどめなど）。寄っていない時の細かさで作って、広げて置く（寄るたびに絵を渡し直すと、引っかかる）
// yori＝話の山場で、場面ごと寄っている分（yori.js）。渡してある絵には余裕があるので、寄った大きさのまま、細かく作る
export function yoi(ctx, list, bai = 1, yori = 1) {
  for (const q of list) if (q.b) q.b.cel = null;
  if (!list.length || !start()) return false;
  maiNo += 1;
  const m = ctx.getTransform(), ten1 = (Math.hypot(m.a, m.b) || 1) / bai;
  const SH = shadeNow();
  // 置き場所を、棚に並べるように決める
  let x = 0, y = 0, row = 0, W = 0;
  const cells = [];
  for (const q of list) {
    if (!q.b) continue;
    const m = motoOf(q.b.name);
    if (!m) continue;
    const { r, im } = m, s = q.h / m.H, w = m.w * s;
    // まわりに、動いた分の余りをとる（左・右・上・下）
    const yo = r.yo || [0.42, 0.34, 0.4, 0.12];
    const L = w / 2 + yo[0] * q.h, R = w / 2 + yo[1] * q.h, T = q.h * (1 + yo[2]), B = q.h * yo[3];
    const cw = Math.ceil((L + R) * ten1) + 2, ch = Math.ceil((T + B) * ten1) + 2;
    if (x + cw > LIM) { x = 0; y += row; row = 0; }
    q.b.s = s;
    cells.push({ q, m, r, im, s, L, T, cw, ch, x, y });
    x += cw; row = Math.max(row, ch); W = Math.max(W, x);
  }
  const Hh = y + row;
  if (!cells.length || Hh > LIM) return false;
  if (cv.width < W || cv.height < Hh) {
    cv.width = Math.max(cv.width, Math.min(LIM, Math.ceil(W / 256) * 256));
    cv.height = Math.max(cv.height, Math.min(LIM, Math.ceil(Hh / 256) * 256));
  }
  gl.viewport(0, 0, cv.width, cv.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
  for (const c of cells) {
    const { q, m, r, im, s } = c, g = q.b.g, k = kataOf(q.b.name, m), n = q.b.cel0 || 0;
    gl.uniform4f(loc.c, m.w / im.width, m.h / m.th, ((n % m.cols) * m.w) / im.width, (Math.floor(n / m.cols) * m.h - m.y0) / m.th);
    gl.viewport(c.x, cv.height - c.y - c.ch, c.cw, c.ch);
    // 足もと（まんなか）を原点に、絵の単位 → 枠の中
    const e = s * ten1, M = r.migi ? -1 : 1;
    gl.uniform4f(loc.s, (M * 2 * e) / c.cw, (-2 * e) / c.ch, (2 * c.L * ten1) / c.cw - 1, 1 - (2 * c.T * ten1) / c.ch);
    const sh = q.sh === undefined ? SH : q.sh, a = sh ? sh.rgb.map((v) => v + (1 - v) * Math.min(1, sh.near)) : [1, 1, 1];
    gl.uniform4f(loc.iro, a[0], a[1], a[2], q.alpha ?? 1);
    gl.uniform4fv(loc.tasu, q.tasu || [0, 0, 0, 0]);
    gl.uniform1f(loc.shiro, q.shiro || 0);
    gl.uniform4f(loc.kie, q.kie || 0, r.kieUe ? 1 : 0, im.height / 46, 0);
    gl.uniform3fv(loc.fuchi, q.fuchi || [0.75, 1, 0.95]);
    const me = r.me || [];
    gl.uniform4fv(loc.me, [0, 1, 2].flatMap((i) => me[i] || [0, 0, 0, 0]));
    gl.uniform1f(loc.toji, me.length ? g.me : 0);
    gl.uniform2f(loc.sz, im.width, im.height);
    for (const so of junOf(r)) {
      if (g.nai && g.nai[so]) continue; // いまは出さない重ね（奥の腕の、2通りの絵の片方）
      const t = texOf(q.b.name, so, (q.h * ten1) / yori);
      if (!t) continue;
      gl.bindTexture(gl.TEXTURE_2D, t.t);
      const o = mageru(k, r, g, so);
      for (let v = 0; v < NV * 2; v += 2) {
        const u = zentai(k, g.zen, o[v], o[v + 1], M);
        o[v] = u[0];
        o[v + 1] = u[1];
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, o);
      gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0);
    }
    q.b.cel = { x: c.x, y: c.y, w: c.cw, h: c.ch, L: c.L, T: c.T, k: ten1, hito: r.hito && yori === 1 }; // 寄っているあいだは、点の境目に合わせない（動きが、かくかくする）
  }
  return true;
}

// 提灯や目の光。体を置いたあとに、同じ足もとの位置で呼ぶ
export function tomosu(ctx, b, x, footY, alpha = 1, flip = false) {
  const r = HONE[b.name], im = ART["foe_" + b.name];
  if (!r || !r.hi || !im) return;
  const I = (r.hiIro || [0.62, 1, 0.93]).map((v) => Math.round(v * 255));
  const k = Math.max(0, Math.min(1.25, b.g.hi)) * 0.34 * alpha;
  if (k < 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const p of Array.isArray(r.hi[0]) ? r.hi : [r.hi]) {
    const [dx, dy] = ten(b, p[0], p[1], p[3] || 0), R = p[2] * b.s * 2.5, X = x + (flip ? -dx : dx), Y = footY + dy;
    const g = ctx.createRadialGradient(X, Y, 0, X, Y, R);
    g.addColorStop(0, `rgba(${I},${k})`);
    g.addColorStop(0.45, `rgba(${I},${k * 0.42})`);
    g.addColorStop(1, `rgba(${I},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(X - R, Y - R, R * 2, R * 2);
  }
  ctx.restore();
}

// 弓の弦と、つがえた矢（構えの深さだけ引く）
export function tsuru(ctx, b, x, footY, alpha = 1, flip = false) {
  const y = HONE[b.name] && HONE[b.name].yumi;
  if (!y) return;
  const F = flip ? -1 : 1, P = (p) => { const [dx, dy] = ten(b, p[0], p[1], 1); return [x + F * dx, footY + dy]; };
  const A = P(y.a), B = P(y.b), N = P(y.nigiri), K = b.g.KK || 0, M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
  const ux = M[0] - N[0], uy = M[1] - N[1], l = Math.hypot(ux, uy) || 1, h = y.hiku * b.s * K;
  const Q = [M[0] + (ux / l) * h, M[1] + (uy / l) * h];
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#d8cbb0";
  ctx.lineWidth = Math.max(0.8, 1.6 * b.s);
  ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...Q); ctx.lineTo(...B); ctx.stroke();
  if (K > 0.25) {
    const s = [N[0] - (ux / l) * 26 * b.s, N[1] - (uy / l) * 26 * b.s];
    ctx.strokeStyle = "#6b4a30"; ctx.lineWidth = Math.max(1, 3 * b.s);
    ctx.beginPath(); ctx.moveTo(...Q); ctx.lineTo(...s); ctx.stroke();
    ctx.fillStyle = "#cfd8e0";
    const n = [-uy / l, ux / l], w = 5 * b.s, t = 12 * b.s;
    ctx.beginPath(); ctx.moveTo(s[0] - (ux / l) * t, s[1] - (uy / l) * t); ctx.lineTo(s[0] + n[0] * w, s[1] + n[1] * w); ctx.lineTo(s[0] - n[0] * w, s[1] - n[1] * w); ctx.fill();
  }
  ctx.restore();
}

// yoi で描いておいた体を、足もと (x, footY) に置く
export function oku(ctx, b, x, footY, flip = false) {
  const c = b && b.cel;
  if (!c) return false;
  const w = c.w / c.k, h = c.h / c.k;
  // 人は、画面の点の境目に合わせて置く（ずれると、動かない時の絵よりぼけて、話しはじめに気づかれる）
  const m = c.hito && ctx.getTransform();
  if (m && !m.b && !m.c && Math.abs(m.a - c.k) < 1e-3) {
    const X = (x + (flip ? c.L : -c.L)) * m.a + m.e, Y = (footY - c.T) * m.d + m.f;
    x += (Math.round(X) - X) / m.a;
    footY += (Math.round(Y) - Y) / m.d;
  }
  if (flip) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(cv, c.x, c.y, c.w, c.h, -c.L, footY - c.T, w, h);
    ctx.restore();
  } else ctx.drawImage(cv, c.x, c.y, c.w, c.h, x - c.L, footY - c.T, w, h);
  return true;
}
