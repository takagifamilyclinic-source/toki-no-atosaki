// 時を渡る時の、画面の歪み（WebGL）。
//   渡り＝前の景色が、先頭の人を中心に渦を巻いて吸いこまれ、時の流れを抜けて、新しい景色がほどけて現れる。昔へは左回り、先へは右回り
//   見える＝水の輪がひらき、その中に、ほかの時代がゆらいで見えて、閉じる（台本の ["flash", 時代, ミリ秒]）
// いつ出すかは main.js が決める。ここは、時間の計算と、描くだけ。
// WebGL が使えない端末では、輪ごとに回して描く（egakuHira）。
import { OX } from "./haba.js";

const W = 1280, H = 720, PI2 = Math.PI * 2;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const yuku = (t, a, b) => { const v = cl((t - a) / (b - a)); return v * v * (3 - 2 * v); }; // a から b へ、なめらかに 0→1

// ---- 時間の計算 ----
export const NAGASA = 1.7; // 渡りの長さ（秒）。時代の音は 0.8秒で山が来る
export const DERU = 0.92; // ここから、新しい景色が現れる。ここまでは、ゲームの時計を止めておく
export const SHITAKU = 0.84; // ここから、新しい景色を、時の流れの下に描いておく。奥行きの絵の用意で1コマ引っかかっても、見えない所（これより早いと、渦の途中で止まって見える）
export const HIRAKU = 0.8; // 見える時の、輪がひらく・閉じる長さ（秒）
const TOSHI = { dusk: -1, now: 0, oya: 20, sail: 150, past: 300, kodai: 3000, taiko: 10000 }; // 何年前か

export const mukiOf = (kara, made) => (TOSHI[made] > TOSHI[kara] ? -1 : 1);

// t 秒の時の、歪みの強さ。ana・deru は 0〜1（1＝画面のすみまで）
export function watariNo(t) {
  const u = cl(t / 0.9);
  return {
    uzu: 5.2 * u * u * (1.4 - 0.4 * u), // 前の景色の渦
    sui: 1.5 * u * u, // 吸いこまれる
    nami: 0.05 * yuku(t, 0, 0.25) * (1 - yuku(t, 1.1, NAGASA)), // 波紋
    ana: yuku(t, 0.26, 0.86), // 時の流れが見える穴
    deru: yuku(t, DERU, 1.5), // 新しい景色の穴
    hod: 1 - yuku(t, DERU, NAGASA - 0.06), // 新しい景色の渦（ほどけて 0）
    usui: 1 - yuku(t, NAGASA - 0.18, NAGASA), // さいごは、そのままの画面へ溶ける
  };
}
// ms の長さの「見える」の、t ミリ秒の時。ura＝閉じる側（輪の中が控えの絵、外がいまの画面）
export function mieNo(t, ms) {
  const q = Math.min(HIRAKU * 1000, ms * 0.4), ura = t >= ms - q;
  return {
    ura,
    ana: ura ? 1 - yuku(t, ms - q, ms - 60) : yuku(t, 60, q),
    nami: yuku(t, 0, 200) * (1 - yuku(t, ms - 260, ms)),
    usui: 1 - yuku(t, ms - 120, ms),
  };
}

// 渡りの1回分。mada＝新しい景色の絵が、まだ届いていない（時の流れの中で待つ）
export function createWatari(muki) {
  const w = { t: 0, nagare: 0, muki, machi: 0 };
  let bai = 1;
  w.susumu = (dt, mada = false) => {
    w.nagare += dt;
    w.t = Math.min(NAGASA, w.t + dt * bai);
    if (!mada) return;
    w.t = Math.min(DERU, w.t);
    w.machi += dt;
  };
  w.isogu = () => { if (w.t > 0.3) bai = 3.5; }; // はじめのうちは、せりふを送る連打かもしれないので、聞かない
  w.owari = () => w.t >= NAGASA;
  return w;
}

// ---- 描く ----
const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;
uniform sampler2D A,B;uniform vec2 res,c;uniform float kata,t,muki,uzu,sui,nami,ana,deru,hod,ura;uniform vec3 i1,i2,i3;
float ran(vec3 p){p=fract(p*.3183099+vec3(.11,.23,.37));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float nz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(ran(i),ran(i+vec3(1,0,0)),f.x),mix(ran(i+vec3(0,1,0)),ran(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(ran(i+vec3(0,0,1)),ran(i+vec3(1,0,1)),f.x),mix(ran(i+vec3(0,1,1)),ran(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec2 mawasu(vec2 q,float a){float s=sin(a),k=cos(a);return vec2(k*q.x-s*q.y,s*q.x+k*q.y);}
vec2 ori(vec2 u){return 1.-abs(1.-mod(abs(u),2.));} // 絵の外は、折り返す
// 中心からの点 q を、tw だけ回して色を取る。赤と青を少しずらす（ib）
vec3 toru(sampler2D s,vec2 q,float tw,float ib){
  vec2 k=vec2(res.y/res.x,1.);
  return vec3(texture2D(s,ori(mawasu(q*(1.+ib),tw*(1.+ib*2.))*k+c)).r,texture2D(s,ori(mawasu(q,tw)*k+c)).g,texture2D(s,ori(mawasu(q*(1.-ib),tw*(1.-ib*2.))*k+c)).b);}
// 時の流れ。奥から手前へ、渦を巻いて流れてくる
vec3 toki(vec2 q,float r){
  float z=log(r+.035);
  vec2 d=mawasu(q/max(r,1e-4),muki*(z*1.5+t*1.7));
  float n=.62*nz(vec3(d*1.9,z*1.5-t*2.4))+.38*nz(vec3(d*4.3,z*3.1-t*4.2)+7.);
  float suji=pow(nz(vec3(d*8.5,z*.9-t*3.1)+3.),5.)*2.6; // 光のすじ
  float wa=pow(.5+.5*sin(z*6.5+n*3.-t*8.),7.); // 光の輪
  vec3 k=mix(i1,i2,smoothstep(.22,.8,n));
  k+=i3*(suji*.75+wa*.3*smoothstep(.02,.3,r));
  return k+i3*.9*exp(-r*5.5);
}
void main(){
  vec2 uv=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y),q=(uv-c)*vec2(res.x/res.y,1.);
  float r=length(q);vec2 d=q/max(r,1e-4);
  vec3 k;
  if(kata<.5){
    float f=exp(-r*1.9),w=sin(r*30.-t*15.)*nami*smoothstep(0.,.2,r)*exp(-r*.9),gz=.11*(nz(vec3(d*2.6,t*2.1))-.5);
    if(deru<.999||ana<.999){
      k=toru(A,q*(1.+sui*f+w),muki*uzu*f,.032*min(1.,uzu*.3)*f);
      k=mix(k,k*.55+i2*.45*dot(k,vec3(.5)),min(.75,uzu*.16)*f+.12*min(1.,uzu*.3));
      float R=ana*2.5,e=r-R*R*.36+gz*min(1.,ana*4.);
      k=mix(k,toki(q,r),smoothstep(.05,-.07,e)*min(1.,ana*12.));
      k+=i3*exp(-abs(e)*17.)*.5*min(1.,ana*6.)*(1.-deru);
    }
    if(deru>0.){
      float R=deru*2.5,e=r-R*R*.36+gz*min(1.,deru*4.)*(1.-deru);
      vec3 b=toru(B,q*(1.+hod*.55*f+w*hod),-muki*hod*2.6*f,.045*hod*f);
      b+=i3*.3*hod*hod*f;
      k=mix(k,b,max(smoothstep(.05,-.07,e)*min(1.,deru*12.),step(.999,deru)));
      k+=i3*exp(-abs(e)*15.)*.5*min(1.,deru*6.)*(1.-deru*deru);
    }
  }else{
    float R=ana*2.5,e=r-R*R*.36,mado=smoothstep(.012,-.012,e)*min(1.,ana*40.),aru=min(1.,ana*14.);
    float fu=exp(-e*e*190.)*aru; // 輪のふち。水のように、ふくらんで見える
    float w=sin(e*46.-t*13.)*exp(-abs(e)*4.5)*.011*nami;
    vec2 yure=(vec2(nz(vec3(q*3.1,t*.9)),nz(vec3(q*3.1+9.,t*.9)))-.5)*.05;
    vec2 na=q*.985+yure*(.35+.65*smoothstep(.25,1.,r))+d*w-d*fu*.075,so=q+d*w*1.5+d*fu*.06;
    vec3 a1=ura>.5?toru(A,na,0.,.006+.02*fu):toru(B,na,0.,.006+.02*fu),b1=ura>.5?toru(B,so,0.,.012*fu):toru(A,so,0.,.012*fu);
    // 見えている景色は、色が少しうすく、画面のはしが光にとける
    float l=dot(a1,vec3(.3,.59,.11));
    a1=mix(a1,vec3(l),.28)*1.03+i3*.045;
    vec2 v=(uv-.5)*2.;float hashi=smoothstep(.62,1.42,length(v*vec2(.92,1.))+.22*(nz(vec3(uv*vec2(5.,3.),t*.7))-.5));
    a1=mix(a1,i3*.93,hashi*.72);
    b1*=1.-.38*aru*exp(-max(e,0.)*1.6)*nami;
    k=mix(b1,a1,mado);
    k+=i3*(exp(-abs(e)*42.)*.46+exp(-abs(e)*6.)*.13+.16*exp(-pow((abs(e)-.11)*26.,2.))*exp(-abs(e)*3.))*aru*nami;
  }
  gl_FragColor=vec4(k,1.);
}`;
// 時の流れの色 [暗い所, 明るい所, 光]
const IRO = { "-1": [[0.07, 0.035, 0.15], [0.4, 0.24, 0.58], [1, 0.86, 0.62]], 1: [[0.02, 0.06, 0.16], [0.1, 0.42, 0.62], [0.78, 0.95, 1]] };

const NA = ["A", "B", "res", "c", "kata", "t", "muki", "uzu", "sui", "nami", "ana", "deru", "hod", "ura", "i1", "i2", "i3"];
let gl = null, cv = null, loc = null, off = false, texA = null, texB = null, yomu = false;
let maeE = null, imaE = null; // 前の景色の控え、いまの画面の写し（画面の1点＝1点）
let maeC = [0.5, 0.6]; // 控えを取った時の、歪みの中心（左上が 0,0、右下が 1,1）

function start() {
  if (gl || off) return !off;
  try {
    cv = document.createElement("canvas");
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
    gl.bindAttribLocation(pr, 0, "p");
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    loc = {};
    for (const n of NA) loc[n] = gl.getUniformLocation(pr, n);
    gl.uniform1i(loc.A, 0);
    gl.uniform1i(loc.B, 1);
    const tsukuru = (i) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3).fill(8));
      return t;
    };
    texA = tsukuru(0);
    texB = tsukuru(1);
    yomu = false;
    // 電話などで絵の場所を取り上げられたら、作り直すまで、輪ごとに回す描き方にする
    cv.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); off = true; });
    cv.addEventListener("webglcontextrestored", () => { off = false; gl = null; });
  } catch (err) {
    console.warn("時の歪みを、輪ごとに描く", err.message);
    off = true;
    gl = null;
  }
  return !off;
}

const kami = (c) => {
  c = c || document.createElement("canvas");
  const w = Math.round(W + 2 * OX);
  if (c.width !== w || c.height !== H) { c.width = w; c.height = H; }
  return c;
};
const utsusu = (c, el) => {
  c = kami(c);
  const g = c.getContext("2d", { alpha: false });
  g.imageSmoothingQuality = "medium";
  g.drawImage(el, 0, 0, c.width, c.height);
  return c;
};

// 先に作っておく（はじめて渡る時に、引っかからないように）
export function watariJunbi() {
  if (!start()) return;
  const c = kami(maeE);
  maeE = c;
  egakuGL(c, { kata: 0, t: 0, muki: 1, c: [0.5, 0.5], ...watariNo(0) }, c);
}
// いまの景色 el を控える。(x, y)＝歪みの中心（枠の点）
export function hikaeru(el, x, y) {
  maeE = utsusu(maeE, el);
  maeC = chushin(x, y);
  yomu = false;
}
const chushin = (x, y) => [cl((x + OX) / (W + 2 * OX), 0.12, 0.88), cl(y / H, 0.2, 0.8)];

function egakuGL(ima, q) {
  if (cv.width !== maeE.width || cv.height !== maeE.height) { cv.width = maeE.width; cv.height = maeE.height; }
  gl.viewport(0, 0, cv.width, cv.height);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (!yomu) {
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, maeE);
    yomu = true;
  }
  if (ima) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, ima);
  }
  gl.uniform2f(loc.res, cv.width, cv.height);
  gl.uniform2f(loc.c, q.c[0], q.c[1]);
  for (const k of ["kata", "t", "muki", "uzu", "sui", "nami", "ana", "deru", "hod", "ura"]) gl.uniform1f(loc[k], +(q[k] || 0));
  IRO[q.muki].forEach((v, i) => gl.uniform3f(loc["i" + (i + 1)], ...v));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function kasaneru(ctx, usui) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = usui;
  ctx.globalCompositeOperation = "source-over";
  ctx.imageSmoothingQuality = "medium";
  ctx.drawImage(cv, 0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

// 渡り。ctx には、新しい景色が描いてある（SHITAKU より前は、何も描いていなくてよい）。(x, y)＝新しい景色での、先頭の人
export function egakuWatari(ctx, w, x, y) {
  if (!maeE) return;
  const q = watariNo(w.t), k = yuku(w.t, 0.5, DERU), b = chushin(x, y);
  q.c = [maeC[0] + (b[0] - maeC[0]) * k, maeC[1] + (b[1] - maeC[1]) * k];
  if (!start()) return egakuHira(ctx, { ...q, muki: w.muki, t: w.nagare });
  const mieru = w.t >= DERU;
  if (mieru) imaE = utsusu(imaE, ctx.canvas);
  egakuGL(mieru ? imaE : null, { ...q, kata: 0, t: w.nagare, muki: w.muki });
  kasaneru(ctx, q.usui);
}
// 見える。ctx には、ひらく時はほかの時代の景色、閉じる時はいまの景色が描いてある。閉じはじめに hikaeru で、見えていた景色を控えておく
export function egakuMie(ctx, t, ms, muki) {
  if (!maeE) return;
  const q = mieNo(t, ms);
  if (!start()) return egakuHira(ctx, { ...q, c: maeC, muki, t: t / 1000, mie: true });
  imaE = utsusu(imaE, ctx.canvas);
  egakuGL(imaE, { ...q, c: maeC, kata: 1, t: t / 1000, muki });
  kasaneru(ctx, q.usui);
}

// WebGL の無い端末：前の景色を輪ごとに切って回し、時の流れは色のぼかしで描く
function egakuHira(ctx, q) {
  const cx = q.c[0] * (W + 2 * OX) - OX, cy = q.c[1] * H, R = Math.hypot(W / 2 + OX + Math.abs(cx - W / 2), H) + 20;
  const iro = IRO[q.muki].map((v) => v.map((n) => Math.round(Math.min(1, n) * 255)).join());
  const en = (r, r2 = 0) => { ctx.beginPath(); ctx.arc(cx, cy, Math.max(0, r), 0, PI2); if (r2) ctx.arc(cx, cy, r2, 0, PI2, true); };
  const nagare = () => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.8);
    [[0, iro[2]], [0.14, iro[1]], [0.6, iro[0]], [1, iro[0]]].forEach(([a, c]) => g.addColorStop(a, `rgb(${c})`));
    ctx.fillStyle = g;
    ctx.fillRect(-OX, 0, W + 2 * OX, H);
    ctx.lineWidth = 5;
    for (let i = 0; i < 7; i++) {
      const u = (q.t * 0.9 + i / 7) % 1;
      ctx.strokeStyle = `rgba(${iro[2]},${0.4 * u * (1 - u)})`;
      en(u * u * R);
      ctx.stroke();
    }
  };
  ctx.save();
  if (q.mie) {
    // 輪の外（ひらく時は前の景色）／輪の中（閉じる時は見えていた景色）
    const r = q.ana * q.ana * R;
    ctx.save();
    ctx.beginPath();
    if (!q.ura) ctx.rect(-OX - 20, -20, W + 2 * OX + 40, H + 40);
    ctx.moveTo(cx + r, cy);
    ctx.arc(cx, cy, r, 0, PI2, !q.ura);
    ctx.clip();
    ctx.drawImage(maeE, -OX, 0);
    ctx.restore();
    ctx.globalAlpha = q.nami;
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = `rgba(${iro[2]},${0.7 / (i * 2 + 1)})`;
      ctx.lineWidth = 6 - i;
      en(r + i * 26);
      ctx.stroke();
    }
    return void ctx.restore();
  }
  const ana = q.ana * q.ana * R, deru = q.deru * q.deru * R, N = 22;
  ctx.globalAlpha = q.usui;
  // 新しい景色の穴の外だけに描く
  if (deru > 1) {
    ctx.beginPath();
    ctx.rect(-OX - 20, -20, W + 2 * OX + 40, H + 40);
    ctx.moveTo(cx + deru, cy);
    ctx.arc(cx, cy, deru, 0, PI2, true);
    ctx.clip();
  }
  if (q.ana < 1) {
    for (let i = N; i > 0; i--) {
      const r = (i / N) * R;
      if (r < ana) break;
      ctx.save();
      en(r);
      ctx.clip();
      const f = Math.exp((-r / H) * 1.9), z = 1 / (1 + q.sui * f * 0.5);
      ctx.translate(cx, cy);
      ctx.rotate(-q.muki * q.uzu * f * 0.5);
      ctx.scale(Math.max(z, 0.72), Math.max(z, 0.72));
      ctx.drawImage(maeE, -OX - cx, -cy);
      ctx.restore();
    }
  }
  if (ana > 1) {
    ctx.save();
    en(ana);
    ctx.clip();
    nagare();
    ctx.restore();
  }
  for (const r of [ana * (q.ana < 1), deru * (q.deru < 1)]) if (r > 1) {
    ctx.strokeStyle = `rgba(${iro[2]},0.8)`;
    ctx.lineWidth = 7;
    en(r);
    ctx.stroke();
  }
  ctx.restore();
}
