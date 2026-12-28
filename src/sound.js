// 音。曲・環境音・効果音のファイルを読んで鳴らす。
// 曲は tools/music/ の楽譜から書き出した assets/bgm_<名前>.mp3、環境音は assets/amb_<名前>.mp3。
// 効果音は assets/se.mp3 の1本にまとめてある。くり返す所や、何秒めに何があるかは data/sounds.js。
// どの場面で何を鳴らすかは data/tunes.js。
// iPhone・iPad は、画面に一度触れるまで音が出せない。最初に押されたときに unlock() を呼ぶ。
import { artBusy, eSaki } from "./art.js";
import { BGM, AMB, SE } from "./data/sounds.js";
import { ASHI } from "./data/ashi.js";
import { erabu } from "./ashi.js";

const KEY = "toki-sound-off";
const has = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);

// 全体の大きさ。最後に置いた「つぶれ止め」が 4dB ほど持ち上げるので、その分だけ低くしてある
const LEVEL = { bgm: 0.66, amb: 0.8, se: 0.95 };
const KEEP = 3; // 読みおえた曲を、いくつまで持っておくか（1曲で35MBほど使う）

let ac = null;
let out = null; // { master, bgm, amb, se }
let off = false;
try {
  off = typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "1";
} catch {
  off = false;
}

const raw = {}; // 起動のときに先に取っておいた中身（まだ音にしていない）
const bufs = {}; // 読みおえた音 { 名前: {buf, at} }
const wait = {}; // 読んでいる途中
const bad = {}; // 読めなかった時刻。しばらく待ってから、もう一度だけ試す

const now = () => ac.currentTime;

function ensure() {
  if (!has || ac) return;
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  const g = (v, to) => {
    const n = ac.createGain();
    n.gain.value = v;
    n.connect(to);
    return n;
  };
  // 大きな音が重なっても割れないように、最後で押さえる
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -8;
  comp.knee.value = 6;
  comp.ratio.value = 12;
  comp.attack.value = 0.002;
  comp.release.value = 0.16;
  comp.connect(ac.destination);
  const master = g(off ? 0 : 1, comp);
  out = { master, bgm: g(LEVEL.bgm, master), amb: g(LEVEL.amb, master), se: g(LEVEL.se, master) };
  load("se");
}

const visible = () => typeof document === "undefined" || document.visibilityState !== "hidden";

// 押されるたびに呼ぶ。止まっていたら動かす
export function unlock() {
  ensure();
  if (ac && ac.state !== "running" && visible()) ac.resume().catch(() => {});
}

if (has && typeof document !== "undefined") {
  // iPhone は「指を離したとき」でないと音を出させてくれないことがある
  for (const ev of ["touchend", "pointerup", "keydown"]) document.addEventListener(ev, unlock, { capture: true, passive: true });
  // 画面を離れたら止め、戻ったら続きから鳴らす
  document.addEventListener("visibilitychange", () => {
    if (!ac) return;
    if (visible()) ac.resume().catch(() => {});
    else ac.suspend().catch(() => {});
  });
}

// 曲は大きいので、画面の絵より後でよい
async function grab(name) {
  await eSaki();
  const r = await fetch("assets/" + name + ".mp3", name === "se" ? {} : { priority: "low" });
  if (!r.ok) throw new Error(name + " " + r.status);
  return r.arrayBuffer();
}

// 起動のときに、いちばん先に要るものだけ取っておく
export function loadSound() {
  if (!has || off) return;
  raw.se = grab("se").catch(() => null);
  raw.bgm_title = raw.se.then(() => grab("bgm_title")).catch(() => null); // 大きい物は1つずつ
}

function load(name) {
  if (!ac || bufs[name] || wait[name]) return;
  if (bad[name] && Date.now() - bad[name] < 15000) return;
  const got = raw[name] ? raw[name].then((b) => b || grab(name)) : grab(name);
  delete raw[name];
  wait[name] = got
    .then((b) => new Promise((ok, ng) => {
      const p = ac.decodeAudioData(b, ok, ng); // 古い Safari は約束（Promise）を返さない
      if (p && p.then) p.then(ok, ng);
    }))
    .then((buf) => {
      bufs[name] = { buf, at: Date.now() };
      if (name === "se") shift = findHead(buf);
      if (name === "ashi") zureAshi = findHead(buf);
      trim();
    })
    .catch(() => {
      bad[name] = Date.now();
    })
    .finally(() => {
      delete wait[name];
    });
}

// 持ちすぎた曲を、使っていない古い順に手放す
function trim() {
  const L = Object.keys(bufs).filter((n) => n.startsWith("bgm_") && !pins.includes(n) && !(cur && "bgm_" + cur.name === n) && n !== "bgm_" + want);
  L.sort((a, b) => bufs[a].at - bufs[b].at);
  while (L.length > KEEP - 1) delete bufs[L.shift()];
  const M = Object.keys(bufs).filter((n) => n.startsWith("amb_") && !(air && "amb_" + air.name === n));
  M.sort((a, b) => bufs[a].at - bufs[b].at);
  while (M.length > 4) delete bufs[M.shift()];
}

export const isMuted = () => off;

export function toggleMute() {
  off = !off;
  try {
    localStorage.setItem(KEY, off ? "1" : "0");
  } catch {
    // 覚えられなくても鳴らす・消すはできる
  }
  if (out) out.master.gain.setTargetAtTime(off ? 0 : 1, now(), 0.05);
  return off;
}

// ---- 効果音 ----
// mp3 は機種によって頭が少しずれる。頭に入れてある合図の音をさがして、ずれを直す
let shift = 0;
function findHead(buf) {
  const d = buf.getChannelData(0);
  const n = Math.min(d.length, Math.floor(buf.sampleRate * 0.4));
  for (let i = 0; i < n; i++)
    if (Math.abs(d[i]) > 0.2) return i / buf.sampleRate - 0.1;
  return 0;
}

// 音の消えた場面。曲も効果音も鳴らさない（話の中の鐘だけは force で通す）
let hushed = false;
export function setHush(on) {
  hushed = !!on;
}

// se.mp3 に無い、計算で作る小さな音。nomi＝のみが石に当たる「カッ」
const TSUKURU = {
  nomi: (sr) => {
    const a = new Float32Array(Math.floor(sr * 0.3));
    let z = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / sr;
      const w = Math.random() * 2 - 1;
      z += (w - z) * 0.55;
      let v = (w - z) * 0.55 * Math.exp(-t / 0.0035) + Math.sin(2 * Math.PI * 430 * t) * 0.3 * Math.exp(-t / 0.011);
      for (const [f, g, k] of [[2630, 0.2, 0.05], [4170, 0.13, 0.034], [5890, 0.08, 0.022], [7720, 0.05, 0.013]]) v += Math.sin(2 * Math.PI * f * t) * g * Math.exp(-t / k);
      a[i] = v * 0.62;
    }
    return a;
  },
  // 舟の板に、釘を打つ「トン」。板の低い響きに、釘の頭の短い音がのる
  kugi: (sr) => {
    const a = new Float32Array(Math.floor(sr * 0.22));
    let z = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / sr;
      z += (Math.random() * 2 - 1 - z) * 0.3;
      let v = z * 0.5 * Math.exp(-t / 0.005);
      for (const [f, g, k] of [[214, 0.42, 0.03], [388, 0.26, 0.022], [735, 0.13, 0.013], [3120, 0.07, 0.018]]) v += Math.sin(2 * Math.PI * f * t) * g * Math.exp(-t / k);
      a[i] = v * 0.7;
    }
    return a;
  },
  // 吊り板を木槌で打つ「コーン」。厚い板の、低くて乾いた音
  ita: (sr) => {
    const a = new Float32Array(Math.floor(sr * 0.9));
    let z = 0;
    for (let i = 0; i < a.length; i++) {
      const t = i / sr;
      const w = Math.random() * 2 - 1;
      z += (w - z) * 0.28;
      let v = z * 0.9 * Math.exp(-t / 0.006);
      for (const [f, g, k] of [[392, 0.46, 0.16], [787, 0.26, 0.09], [1240, 0.15, 0.05], [2110, 0.09, 0.022], [196, 0.2, 0.12]]) v += Math.sin(2 * Math.PI * f * t) * g * Math.exp(-t / k);
      a[i] = v * 0.7 * Math.min(1, t / 0.0008);
    }
    return a;
  },
};
export const SE_TSUKURU = Object.keys(TSUKURU);
const made = {};
function madeBuf(name) {
  if (!made[name]) {
    const d = TSUKURU[name](ac.sampleRate);
    made[name] = ac.createBuffer(1, d.length, ac.sampleRate);
    made[name].getChannelData(0).set(d);
  }
  return made[name];
}

const last = {}; // 音ごとの、さいごに鳴らした時刻
let heard = null; // 確かめるとき、鳴らした名を控える
// opts：force＝音の消えた場面でも鳴らす／delay＝何秒あとに／rate＝高さ／vol＝大きさ
export function sfx(name, opts = {}) {
  if (opts === true) opts = { force: true };
  if (!ac || off || !(SE[name] || TSUKURU[name]) || !bufs.se || ac.state !== "running" || (hushed && !opts.force)) return;
  // 同じ音が一度に重なったら、1つだけ鳴らす
  const t0 = now() + Math.max(0, opts.delay || 0);
  if (last[name] != null && Math.abs(t0 - last[name]) < 0.055) return;
  last[name] = t0;
  if (heard) heard.push(name);
  const src = ac.createBufferSource();
  src.buffer = SE[name] ? bufs.se.buf : madeBuf(name);
  const [at, sec] = SE[name] || [-shift, src.buffer.duration];
  src.playbackRate.value = opts.rate || 1;
  let to = out.se;
  if (opts.vol != null && opts.vol !== 1) {
    to = ac.createGain();
    to.gain.value = opts.vol;
    to.connect(out.se);
  }
  src.connect(to);
  src.start(now() + 0.003 + Math.max(0, opts.delay || 0), Math.max(0, at + shift), sec + 0.02);
  if (to !== out.se) src.onended = () => to.disconnect();
}

// 足音（音は assets/ashi.mp3、どの地面かは ashi.js）。毎回、高さと大きさを少し変え、続けて同じ音は鳴らさない
let zureAshi = 0;
export function ashi(name, { vol = 1, pan = 0, rate = 1 } = {}) {
  const L = ASHI[name];
  if (!L || !ac || off || hushed || !bufs.ashi || ac.state !== "running") return;
  if (heard) heard.push("ashi_" + name);
  const [at, sec] = L[erabu(name, L.length)];
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = bufs.ashi.buf;
  src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
  g.gain.value = vol * (0.88 + Math.random() * 0.24);
  src.connect(g);
  let p = null;
  if (Math.abs(pan) > 0.04 && ac.createStereoPanner) {
    p = ac.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
  }
  (p || g).connect(out.se);
  src.start(now() + 0.003, Math.max(0, at + zureAshi), sec + 0.02);
  src.onended = () => (p || g).disconnect();
}

// 大きな見せ場のあいだ、曲を引っこめる
let duckT = 0;
export function duck(to = 0.35, sec = 1.2) {
  if (!ac || !out) return;
  out.bgm.gain.setTargetAtTime(LEVEL.bgm * to, now(), 0.05);
  duckT = now() + sec;
}

// ---- 曲と環境音 ----
let want = null; // 鳴らしたい曲
let cur = null; // いま鳴っている曲 {name, src, g, t0, from}
let wantAir = null;
let air = null;
const left = {}; // 途中で止めた曲の続き { 名前: {pos, at} }

export function setBgm(name) {
  want = name && BGM[name] ? name : null;
}
export function setAmb(name) {
  wantAir = name && AMB[name] ? name : null;
}
// いつ要るか分からない曲（戦い・勝ち）。先に読んで、手放さない
let pins = [];
export function pinBgm(...names) {
  pins = names.filter((n) => BGM[n]).map((n) => "bgm_" + n);
  preload(...names);
}
// 次に要りそうな曲を、先に読んでおく。画面の絵がそろってから、1曲ずつ
const later = new Map(); // 名 → 頼まれた時刻
export function preload(...names) {
  if (off) return;
  for (const n of names) if (BGM[n] && !bufs["bgm_" + n] && !later.has(n)) later.set(n, Date.now());
}
function loadLater() {
  if (!later.size || Object.keys(wait).length) return;
  const [n, at] = later.entries().next().value;
  if (artBusy() && Date.now() - at < 5000) return;
  later.delete(n);
  load("bgm_" + n);
}

// いま曲のどこを鳴らしているか（秒）
// 鳴り始めは 0.02秒 先に頼んであるので、その前に入れかわると差がマイナスになる。マイナスの続きからは鳴らせない
export function posOf(p, loop, at = now()) {
  let t = p.from + Math.max(0, at - p.t0);
  if (loop && t > loop[1]) t = loop[0] + ((t - loop[0]) % (loop[1] - loop[0]));
  return t;
}

// 曲の、いまの場所（秒）。鳴っていなければ null。名前の流れを、歌に合わせて進めるため
export const songPos = (name) => (ac && !off && cur && cur.name === name ? posOf(cur, BGM[name].loop) : null);
// すぐ鳴らせるか（音を消している時・音の出せない端末では、待たなくてよいので true）
export const songReady = (name) => !has || off || !ac || ac.state !== "running" || !!bufs["bgm_" + name];

function begin(name, buf, loop, bus, from, fadeIn) {
  const src = ac.createBufferSource();
  src.buffer = buf;
  if (loop) {
    src.loop = true;
    src.loopStart = loop[0];
    src.loopEnd = Math.min(loop[1], buf.duration);
  }
  const g = ac.createGain();
  const t = now() + 0.02;
  g.gain.setValueAtTime(fadeIn > 0 ? 0.0001 : 1, t);
  if (fadeIn > 0) g.gain.linearRampToValueAtTime(1, t + fadeIn);
  src.connect(g);
  g.connect(bus);
  src.start(t, from);
  return { name, src, g, t0: t, from };
}

function end(p, sec) {
  const t = now();
  p.g.gain.cancelScheduledValues(t);
  p.g.gain.setTargetAtTime(0, t, sec / 4);
  try {
    p.src.stop(t + sec + 0.1);
  } catch {
    // もう終わっている
  }
  p.src.onended = () => p.g.disconnect();
}

const FAST = new Set(["battle", "battle2", "boss", "isari", "win"]);
let gapT = 0; // 前の曲が引くのを待つ
let wokeT = 0;

// 毎コマ呼ぶ。鳴らしたい曲と、いまの曲が違えば入れかえる
export function updateSound() {
  if (!ac) return;
  if (ac.state !== "running") {
    // 電話などで止められたあと、戻れるなら戻る
    if (visible() && Date.now() - wokeT > 1500) {
      wokeT = Date.now();
      ac.resume().catch(() => {});
    }
    return;
  }
  load("se"); // 最初に届かなかった時は、間を空けて読み直す
  if (bufs.se && !artBusy()) load("ashi");
  loadLater();
  const t = now();
  if (duckT && t > duckT) {
    duckT = 0;
    out.bgm.gain.setTargetAtTime(LEVEL.bgm, t, 0.35);
  }
  const w = off || hushed ? null : want;
  if (cur && cur.name !== w) {
    const lp = BGM[cur.name].loop;
    left[cur.name] = { pos: posOf(cur, lp), at: t };
    const quick = FAST.has(w) ? 0.18 : hushed ? 0.3 : FAST.has(cur.name) ? 0.5 : 1.1;
    end(cur, quick);
    cur = null;
    gapT = t + (FAST.has(w) ? 0.05 : quick * 0.55);
  }
  if (w && !cur) {
    const b = bufs["bgm_" + w];
    if (!b) load("bgm_" + w);
    else if (t >= gapT) {
      b.at = Date.now();
      // 戦いなどで途切れた曲は、続きから。間があいたら頭から
      const q = left[w];
      const go = q && t - q.at < 100 && !FAST.has(w) && BGM[w].loop;
      cur = begin(w, b.buf, BGM[w].loop, out.bgm, go ? q.pos : 0, go ? 0.9 : 0);
      delete left[w];
    }
  }
  const a = off || hushed ? null : wantAir;
  if (air && air.name !== a) {
    end(air, hushed ? 0.3 : 1.4);
    air = null;
  }
  if (a && !air) {
    const b = bufs["amb_" + a];
    if (!b) load("amb_" + a);
    else {
      b.at = Date.now();
      const [s0, s1] = AMB[a].loop;
      air = begin(a, b.buf, AMB[a].loop, out.amb, s0 + Math.random() * (s1 - s0), 1.6);
    }
  }
}

// 確かめるための窓口
export function soundHeard() {
  const L = heard || [];
  heard = [];
  return L;
}
export function soundTap() {
  const a = ac.createAnalyser();
  a.fftSize = 32768;
  out.master.connect(a);
  return a;
}
export const soundState = () => ({ ctx: ac && ac.state, bgm: cur && cur.name, want, amb: air && air.name, wantAir, hushed, off, loaded: Object.keys(bufs), shift, bad: Object.keys(bad) });
