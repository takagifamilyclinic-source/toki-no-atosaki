// 背景の1枚絵に奥行きを付けて描く（WebGL）。奥行きの絵 dp_<名前>.webp は tools/depth.py が作る。
// 歩くと、近い物は速く、遠い物はゆっくり動く。人の立つ高さは今までと同じ速さなので、足もとはずれない。
// WebGL が使えない端末では null を返し、呼んだ側が今までどおり絵をそのまま描く。
import { OX } from "./haba.js";

export const RW = 1280, RH = 800, TOP = 100; // 絵（高さ900）の上から100〜900を描く
const FAR = 0.115, NEAR = 0.08; // いちばん遠い所・近い所が、足もととくらべてどれだけ遅く・速く動くか
const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const STEPS = 40;
const FS = `precision highp float;
uniform sampler2D im,dp,bk;uniform float w,x0,piv,e,g,k,z;
float rel(float X,float y,float o){float q=texture2D(dp,vec2(X/w,y/1800.+o)).r-g;return k*(q<0.?q/g*${FAR.toFixed(3)}:q/(1.-g)*${NEAR.toFixed(3)});}
float at(float sx,float r){float X=x0+piv+(sx-piv-e*r)/(1.+r);return X<0.?-X:X>w?2.*w-X:X;}
void main(){
  float sx=gl_FragCoord.x*z,y=${(TOP + RH).toFixed(1)}-gl_FragCoord.y*z;
  float hi=${NEAR.toFixed(3)},st=${((FAR + NEAR) / STEPS).toFixed(5)},lo=hi;
  // 手前の面から奥へさがして、最初にぶつかった所の色を使う
  for(int i=0;i<=${STEPS};i++){lo=hi-st;if(rel(at(sx,lo),y,0.)>=lo)break;hi=lo;}
  for(int i=0;i<5;i++){float m=.5*(lo+hi);if(rel(at(sx,m),y,0.)>=m)lo=m;else hi=m;}
  float X=at(sx,lo);
  vec3 c=texture2D(im,vec2(clamp(X,1.,w-1.)/w,y/900.)).rgb;
  if(rel(X,y,0.)-lo>.008){
    // 手前の物のかげから出てきた所。後ろをうめた絵（bk）を、後ろの奥行きで使う
    float r=lo;
    for(int i=0;i<5;i++){r=min(rel(at(sx,r),y,.5),lo);}
    X=clamp(at(sx,r),1.,w-1.);
    vec2 p=vec2(X/w,y/900.);
    c=rel(X,y,0.)-rel(X,y,.5)>.004?texture2D(bk,p).rgb:texture2D(im,p).rgb;
  }
  gl_FragColor=vec4(c,1.);
}`;
let gl = null, cv = null, loc = null, off = false, key = "";
const tex = new Map();
const ground = new Map();
const MW = 320;
let now = null; // いま描いている景色

// 重い端末への備え。コマの間（ミリ秒）を見て、効き方の段を決める：0＝ふつう、1＝粗く、2＝平らな絵
// 省電力などで初めから毎秒30コマに抑えられている時は、切っても速くならないので、ふつうに戻す
export function createGovernor() {
  const G = { level: 0 };
  let phase = "watch", buf = [], base = 0;
  const go = (level, next) => { G.level = level; phase = next; buf = []; };
  G.push = (ms) => {
    if (phase === "done" || ms > 250) return G.level;
    buf.push(ms);
    if (buf.length < 100) return G.level;
    const m = buf.slice(10).sort((a, b) => a - b)[45];
    if (phase === "watch") {
      buf = [];
      if (m > 24) { base = m; go(2, "off"); }
    } else if (phase === "off") m < base * 0.75 ? go(1, "half") : go(0, "done");
    else go(m < base * 0.8 ? 1 : 2, "done");
    return G.level;
  };
  return G;
}
const gov = createGovernor();
let last = 0;

function start() {
  if (gl || off) return !off;
  try {
    cv = document.createElement("canvas");
    cv.width = RW;
    cv.height = RH;
    gl = cv.getContext("webgl", { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error("WebGL なし");
    const pr = gl.createProgram();
    for (const [k, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const sh = gl.createShader(k);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
      gl.attachShader(pr, sh);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(pr, 0, "p");
    gl.vertexAttribPointer(gl.getAttribLocation(pr, "p"), 2, gl.FLOAT, false, 0, 0);
    loc = {};
    for (const n of ["im", "dp", "bk", "w", "x0", "piv", "e", "g", "k", "z"]) loc[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(loc.im, 0);
    gl.uniform1i(loc.dp, 1);
    gl.uniform1i(loc.bk, 2);
    // 電話などで絵の場所を取り上げられたら、作り直すまで今までの描き方に戻る
    cv.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); off = true; });
    cv.addEventListener("webglcontextrestored", () => { off = false; gl = null; key = ""; tex.clear(); });
  } catch (err) {
    console.warn("奥行きなしで描く", err.message);
    off = true;
    gl = null;
  }
  return !off;
}

function use(unit, im) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  let t = tex.get(im);
  if (!t) {
    // 電話の記憶を使いすぎないように、最近の3場面ぶんだけ持つ
    if (tex.size >= 9) for (const k of [...tex.keys()].slice(0, 3)) { gl.deleteTexture(tex.get(k)); tex.delete(k); }
    t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const f = unit === 1 ? gl.LUMINANCE : gl.RGB;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, f, f, gl.UNSIGNED_BYTE, im);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, unit === 1 ? gl.NEAREST : gl.LINEAR); // 奥行きは境目をぼかさない
  } else {
    tex.delete(im); // 使った順に並べ直す
    gl.bindTexture(gl.TEXTURE_2D, t);
  }
  tex.set(im, t);
}

// 人の立つ高さの奥行き（そこを「ずれ0」にする）と、印を合わせるための小さな写し
function groundOf(dp) {
  let g = ground.get(dp);
  if (!g) {
    const c = document.createElement("canvas");
    c.width = MW;
    c.height = 90;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(dp, 0, 0, dp.width, dp.height / 2, 0, 0, MW, 90); // 上半分＝見えている面、下半分＝その後ろ
    const d = x.getImageData(0, 0, MW, 90).data, map = new Uint8Array(MW * 90);
    for (let i = 0; i < map.length; i++) map[i] = d[i * 4];
    const v = [...map.subarray(69 * MW, 72 * MW)];
    v.sort((a, b) => a - b);
    g = { g: Math.min(0.9, Math.max(0.1, v[v.length >> 1] / 255)), map };
    ground.set(dp, g);
  }
  return g;
}

const relOf = (d, g) => (d < g ? ((d - g) / g) * FAR : ((d - g) / (1 - g)) * NEAR);
// x＝画面の左のはしが絵のどこか、u＝主人公が場面のどのあたりにいるか（0＝左のはし〜1＝右のはし）。
// 広い画面では、場面のほとんどが一度に見えて画面が流れない。それでも歩けば奥の景色が動くように、柱は u で決める
let U = null;
export const setU = (u) => void (U = u);
export function viewOf(w, x, t, u = null) {
  const span = w - RW - 2 * OX;
  const v = u ?? (span > 40 ? Math.max(0, Math.min(1, x / span)) : 0.5);
  return {
    // ずれ0の柱。場面の端では端へ寄せて、絵の外が見えにくいようにする
    piv: RW * 0.25 + v * (w - RW * 0.5) - x,
    e: Math.sin(t * 0.45) * 45, // 立ち止まっていても、ゆっくり見る向きがゆれる
  };
}
// 奥行き r の所にある、絵の X が、画面のどこに出るか（シェーダーの at の逆）
export const place = (X, x, r, v) => v.piv + v.e * r + (X - x - v.piv) * (1 + r);
// 絵の (X, Y) にある物が、奥行きのために左右へどれだけずれて見えるか。まだ描いていなければ0
export function shiftAt(X, Y) {
  if (!now) return 0;
  const { dp, w, x, v, k } = now, m = groundOf(dp);
  const i = Math.max(0, Math.min(MW - 1, Math.round((X / w) * MW))), j = Math.max(0, Math.min(89, Math.round(Y / 10)));
  return place(X, x, relOf(m.map[j * MW + i] / 255, m.g) * k, v) - (X - x);
}
// 絵の (X, Y) にある遠い物が、画面の sx で手前の物に隠れているか
export function hidden(X, Y, sx) {
  if (!now) return false;
  sx += OX; // 画面の左のはしから数える
  const { dp, w, x, v, k } = now, m = groundOf(dp), j = Math.max(0, Math.min(89, Math.round(Y / 10)));
  const r = (q) => relOf(m.map[j * MW + Math.max(0, Math.min(MW - 1, Math.round((q / w) * MW)))] / 255, m.g) * k;
  const f = r(x + sx);
  return r(x + v.piv + (sx - v.piv - v.e * f) / (1 + f)) - r(X) > 0.012;
}
export function flat() {
  now = null;
}

// im＝背景の絵、dp＝奥行きの絵、bk＝手前の物の後ろをうめた絵、w＝高さ900に合わせた絵の幅、x＝画面の左端が絵のどこか、t＝秒、k＝効きぐあい（0〜1）
export function relief(im, dp, bk, w, x, t = 0, k = 1) {
  if (!dp || !bk || !start()) return null;
  const clock = performance.now();
  if (clock - last > 3) {
    gov.push(clock - last);
    last = clock;
  }
  if (gov.level === 2) return null;
  const z = gov.level ? 4 / 3 : 1;
  const haba = Math.ceil((RW + 2 * OX) / z);
  if (cv.width !== haba || cv.height !== RH / z) {
    cv.width = haba;
    cv.height = RH / z;
    key = "";
  }
  const v = viewOf(w, x, t, U);
  now = { dp, w, x, v, k };
  const id = [im.src, x.toFixed(2), v.piv.toFixed(2), v.e.toFixed(2), k.toFixed(3)].join();
  if (id === key) return cv; // 同じ景色を続けて2回描く時（戦い）は、描き直さない
  key = id;
  use(0, im);
  use(1, dp);
  use(2, bk);
  gl.uniform1f(loc.w, w);
  gl.uniform1f(loc.x0, x);
  gl.uniform1f(loc.piv, v.piv);
  gl.uniform1f(loc.e, v.e);
  gl.uniform1f(loc.k, k);
  gl.uniform1f(loc.z, z);
  gl.viewport(0, 0, cv.width, cv.height);
  gl.uniform1f(loc.g, groundOf(dp).g);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return cv;
}
