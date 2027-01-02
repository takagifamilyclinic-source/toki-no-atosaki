import { newState, ERA_NAME } from "./state.js";
import { saveTo, loadFrom, hasSave, keepEve, loadEve, markClear, clearInfo } from "./save.js";
import { saigo, hizuke, nokoru, nokosu as maeNokosu } from "./hikae.js";
import { akeruHikae } from "./hikaeui.js";
import { SCENES } from "./data/scenes.js";
import { PLACES, SEA_ROAM, W, H } from "./data/world.js";
import { EVENTS } from "./data/script.js";
import { placeAt, nearestWalkable, findPath, afloat } from "./overworld.js";
import { createMure, alive, stepScene, stepMap, hanareru } from "./roam.js";
import { BATTLES } from "./battle.js";
import { canSwitch, switchEra, WHY_TEXT, MAP_ERAS } from "./era.js";
import { createRunner } from "./events.js";
import {
  nearObj,
  nearExit,
  clampToBand,
  fightUp,
  enterEvent,
  visibleObjs,
  visibleHito,
  visibleExits,
  hiddenIds,
  isHush,
  isQuiet,
  castOf,
  tsureOf,
  standOf,
  eraNameOf,
} from "./scene.js";
import { test } from "./cond.js";
import { drawMap, drawScene, sceneCam, setLead, CHARA, NOMI_SEC, UCHI, waitBg, liftDark, kurai, miete, newDark, matsuJi } from "./render.js";
import { toll, tollKo, tsunaHito, tsunaX } from "./kane.js";
import { rinNaru, takeSnd } from "./butai.js";
import { ugoku, ugokiAt, ugokiOwari, ugokiKatazuke } from "./ugoki.js";
import * as ui from "./ui.js";
import { VERSION, checkUpdate } from "./update.js";
import { createSession } from "./battleui.js";
import { coming, loadArt, todoita, want, wantAll, wantBg, yondeoku } from "./art.js";
import { KAO_W, kaoSaki } from "./kao.js";
import { yoyaku } from "./hito.js";
import { dare, dokoni, hanasuHito, minna, mukau, susumuMiburi } from "./miburi.js";
import { susumuHigoro } from "./higoro.js";
import * as tachiba from "./tachiba.js";
import { createYori } from "./yori.js";
import { setYori } from "./relief.js";
import { setFumu } from "./motion.js";
import { createWatari, egakuMie, egakuWatari, hikaeru, mieNo, mukiOf, watariJunbi, DERU, SHITAKU } from "./watari.js";
import { jimenAt, jimenMap, tsuyosa, OMOSA } from "./ashi.js";
import { loadMovies, drawMovie, endMovie, drawTitleArt, drawCaption } from "./opening.js";
import { createBeat } from "./beat.js";
import { createRoll } from "./roll.js";
import { createBag, hitBagBtn, drawBagBtn } from "./menu.js";
import { CLOSE } from "./waku.js";
import { createShop, junbi, miseSagasu } from "./mise.js";
import { createTeam, hitTeamBtn, drawTeamBtn, hasReserve } from "./team.js";
import { createBeads, hitBeadBtn, drawBeadBtn, hasBeads } from "./beads.js";
import { createSea } from "./sea.js";
import { createKioku, createYomi, hitYomiBtn, hitYomiSay, drawYomiBtn, YOMI_BTN, YOMI_SAY } from "./yomi.js";
import { zenkaiOf } from "./data/zenkai.js";
import { unlock, loadSound, sfx, ashi, setBgm, setAmb, setHush, updateSound, preload, pinBgm, toggleMute, isMuted, soundState, soundTap, soundHeard, songPos, songReady } from "./sound.js";
import { bgmFor, ambFor, battleTune, songsIn, voiceOf } from "./data/tunes.js";
import { atoFocus, dir8, nextFocus, readPad, DEAD } from "./pad.js";
import { OX, HL, setHaba, nuru } from "./haba.js";
import { KOKORO_OPEN } from "./data/kokoro.js";
import { CH8_OPEN } from "./data/ch8.js";
import { CH9_OPEN } from "./data/ch9.js";

// 音を消す・鳴らすボタン（タイトルは左上、遊んでいるあいだは「もちもの」の右）
const SND_TITLE = { x: 24, y: 24, w: 84, h: 54 };
const SND_PLAY = { x: 184, y: 76, w: 84, h: 50 };
// 広い画面では、左右のはしのボタンを、切り欠きにかからない所まで外へ寄せる（muki＝-1 左／1 右）
function yose(muki, fn) {
  ctx.save();
  ctx.translate(muki * HL, 0);
  fn();
  ctx.restore();
}
const inBtn = (b, px, py) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
function drawSndBtn(c, b) {
  c.fillStyle = "rgba(16,22,34,0.75)";
  c.beginPath();
  c.roundRect(b.x, b.y, b.w, b.h, 12);
  c.fill();
  c.fillStyle = isMuted() ? "#9aa3b2" : "#fff";
  c.font = "20px sans-serif";
  c.textAlign = "center";
  c.fillText(isMuted() ? "音なし" : "音あり", b.x + b.w / 2, b.y + b.h / 2 + 7);
}

// 古い Safari（15 以前）には roundRect が無いので、角丸を自前で描く
if (typeof CanvasRenderingContext2D !== "undefined" && !CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rr = Math.max(0, Math.min(Number(r) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
    this.moveTo(x + rr, y);
    this.arcTo(x + w, y, x + w, y + h, rr);
    this.arcTo(x + w, y + h, x, y + h, rr);
    this.arcTo(x, y + h, x, y, rr);
    this.arcTo(x, y, x + w, y, rr);
    this.closePath();
  };
}

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const snap = document.createElement("canvas");
const sctx = snap.getContext("2d");

// 保存先。Cookie を全部ブロックする設定では localStorage に触れただけで落ちるので、1回だけ安全に取る
function getStorage() {
  try {
    const st = window.localStorage;
    st.getItem("toki.probe");
    return st;
  } catch {
    const m = {};
    return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } };
  }
}
const storage = getStorage();
const GUARD = {
  guardMs: 280,
  typing: true,
  snd: (name, force, o) => {
    if (name === "kane") toll(time); // 鐘の浜の鐘が揺れる
    if (name === "kane" || name === "bell") tollKo(time); // 港の小さな鐘も
    if (name === "suzu") rinNaru(time); // 井戸の鈴
    sfx(name, { force, ...o }); // o＝{vol, rate, delay}（遠くの音は小さく）
  },
  hito: (c) => { // 町の人が、歩いて来る・去る
    const sc = s.mode === "scene" && SCENES[s.sceneId];
    if (!sc) return;
    const L = [...visibleObjs(sc, s.flags), ...visibleHito(sc, s.flags), ...(sc.objs || []), ...(sc.hito || [])];
    if (String(c[1])[0] === "@") {
      // 一緒に歩いている仲間。列にいない時は、いちばん後ろの人のうしろから出てくる（nai）
      const na = c[1].slice(1);
      const A = actors();
      const a = A.find((v) => v.id === na);
      const b = a || A[0] || { x: s.x, y: s.y, dir: 1 };
      L.unshift({ id: c[1], x: a ? a.x : b.x - 58 * (b.dir || 1), y: b.y + 8, art: "walk_" + na, h: na === "tsugumi" ? 102 : 128, nai: !a });
    }
    // migi＝[境のx, 行き先]。主人公が境より右にいる時は、こちらへ行く（一行のうしろに隠れないように）。話のあいだは、横へよけて立っている所で見る
    const m = c[0] === "come" && c[5] && c[5].migi, tatu = s.x + tachiba.mezasu((retsu(sc).find((v) => v.i === 0) || {}).id);
    ugoku(m && tatu > m[0] ? [c[0], c[1], c[2], m[1], c[4], c[5]] : c, time, s.sceneId, L, sc.footY || 568);
  },
  mae: () => hikaeMae(),
  keep: () => keepEve(storage, s),
  clear: () => markClear(storage, s),
  begin: (cmds) => {
    kaoSaki([cmds]).forEach(want); // この話に出てくる顔
    yoyaku(cmds);
    const sc = s.mode === "scene" && SCENES[s.sceneId], moto = sc && visibleObjs(sc, s.flags).find((o) => o.event && EVENTS[o.event] === (cmds.moto || cmds));
    Object.assign(tatsu, { hito: hanasuHito(cmds), moto: moto ? moto.x : null });
    hanasu = new Set([...tatsu.hito.map((v) => v.id), ...(moto ? [moto.id] : [])]); // この話に出る人は、手を止める
    preload(...songsIn(cmds, s.flags, (id) => (BATTLES[id] ? BATTLES[id].rec : 0), songOf));
  },
};

// 結末まで見たか（題の灯台に灯がともる）、「前の日」の控えがあるか
const cleared = !!clearInfo(storage);
const eveThere = !!loadEve(storage);

let s = newState();
let runner = createRunner(s, GUARD);
let savedExists = hasSave(storage);
const kioku = createKioku(storage); // 過ぎたせりふ
let yomi = null; // 読み返しか「前回まで」を開いているあいだ
let yomiAto = null; // いちばんあとに覚えたせりふ
let ask = null; // 題の画面の確かめ。"fresh"＝はじめから／"eve"＝前の日から
let matsuE = false; // 絵がまだ届かず、黒い画面を出しているあいだ
const kuraE = newDark(); // 一枚絵を待つ時計
let hikaeMado = null; // 記録の控えの画面を開いているあいだ
let hikaeToki = saigo(storage); // さいごに控えをとった時
let holdId = null; // 早歩きに使っている指
let screen = "title";
let target = null; // {x,y}
let pending = null; // {obj}|{exit}|{place}
let route = []; // 全体図で、これから通る点
let menuOpen = false;
let toast = null; // {text, t}
let watari = null; // 時代を渡っているあいだの、画面の歪み（watari.js）
let mie = null; // ほかの時代が、一瞬見えているあいだ {view, ura 閉じているところか}
let wasBusy = false;
let busyKey = "";
let moving = false;
let holdX = 0;
let holdY = 0;
let padTouch = null; // 指の十字キー {id, cx, cy, x, y, t, moved}
let padWalk = false; // 十字キーで歩いているあいだ
let gpPrev = null; // コントローラの前のコマ
let gpDir = { x: 0, y: 0 };
let gpUsed = false; // コントローラを使っているあいだ、選んでいる所に枠を出す
let focus = 0; // 選んでいる所の番号
let focusKey = "";
const ACT = { x: 1186, y: 404, r: 58 }; // 右下の「決定」。近くに人・物・出口があるときだけ出る
let downX = 0;
let downY = 0;
let dragged = false;
let steerT = 0;
let lead = 0; // 画面のずらし。歩いている向きの先を広く見せる
let holding = false;
let time = 0;
let trail = [];
let dpr = 1;
let battle = null; // 戦闘中だけある
let bag = null; // 「もちもの」を開いているあいだ
let shop = null; // 店を開いているあいだ
let miseSaki = []; // 店のある場面で、開く時に要る絵を、1コマに1つずつ先に作る仕事
let sea = null; // 内海の図を開いているあいだ
let beat = null; // 一拍を待って押す所
let roll = null; // 名前の流れ
let nami = null; // 戦いに入るとき、波が画面を横切って替わる {t, dur}
let melt = null; // 場面が替わるときの、短い溶け替え {t, dur}
let seen = null; // 前のコマに映していた場面
let seaStill = null; // 会話の後ろに出す、動かない海の図
const mure = createMure((s) => (s.mode === "scene" ? SCENES[s.sceneId].roam : SEA_ROAM[s.era])); // いまの場面を歩いている敵
// 負けたときに「引き返す」を選べる、調べて始まる戦い（戦いの後にしか旗が立たない出来事）
const LEAVE_OK = new Set(["kogashira", "nushi", "kure", "mio_kui", "kagiban", "funakui", "kagenui", "hainushi", "kuzurenushi", "izuminushi", "uronushi", "tsuribikui", "hari_nushi", "kane_hari", "isari"]);
let fighting = null; // 触れて戦っている相手
let safeT = 0; // この時間は敵が寄ってこない（入った直後・勝った直後）
let face = 1; // 向き
let leftFight = false; // 負けて引き返した

function syncRoam() {
  if (!mure.awaseru(s)) return;
  fighting = null;
  safeT = 1.2;
}
const isAfloat = () => s.mode === "map" && afloat(s.era, s.flags, s.x, s.y);
const partyLv = () => Math.max(1, ...s.team.map((id) => (s.heroes[id] ? s.heroes[id].lv : 1)));
function roamView() {
  const lv = partyLv();
  return alive(mure.mieru(s), s.flags).map((r) => {
    const rec = (BATTLES[r.battle] && BATTLES[r.battle].rec) || 0;
    return { ...r, rec, hard: rec > lv + 1 };
  });
}

// 切り欠き（カメラの出っぱり）を避けるための、左右の余白。広いほう
function kirikaki() {
  const c = getComputedStyle(document.documentElement);
  return Math.max(0, parseFloat(c.getPropertyValue("--hidari")) || 0, parseFloat(c.getPropertyValue("--migi")) || 0);
}
function resize() {
  const q = setHaba(window.innerWidth, window.innerHeight, kirikaki());
  // 描く紙の点を、画面の点と1対1にする（2倍より細かくはしない）
  const ten = window.devicePixelRatio || 1;
  dpr = Math.min(2, q.scale * ten);
  canvas.width = Math.round((W + 2 * OX) * dpr);
  canvas.height = Math.round(H * dpr);
  const k = (q.scale * ten) / dpr / ten;
  canvas.style.width = canvas.width * k + "px";
  canvas.style.height = canvas.height * k + "px";
  snap.width = canvas.width;
  snap.height = canvas.height;
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", resize);
resize();

function toLogical(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - r.left) * (W + 2 * OX)) / r.width - OX,
    y: ((ev.clientY - r.top) * H) / r.height,
  };
}

function save() {
  if (saveTo(storage, s)) savedExists = true;
  kioku.keep();
}

function say(text) {
  toast = { text, t: 2.2 };
}

function resetTrail() {
  trail = [];
  route = [];
  target = null;
  pending = null;
  moving = false;
}

// ほかの、槌を打っている人の音。絵の槌が当たる所に合わせ、遠いほど小さく
const uchiN = {};
function uchiOto() {
  if (s.mode !== "scene" || battle || yomi || menuOpen || bag) return;
  for (const o of visibleHito(SCENES[s.sceneId], s.flags)) {
    const u = UCHI[o.id];
    if (!u || o.art) continue; // art のある時は、手を止めて立っている
    const n = Math.floor((time + u[0]) / u[1]);
    if (n === uchiN[o.id]) continue;
    uchiN[o.id] = n;
    const vol = (o.id === "deshi" ? 0.34 : 0.16) * Math.max(0, 1 - Math.abs(s.x - o.x) / 800);
    if (vol > 0.015) sfx(o.id === "deshi" ? "kugi" : "nomi", { vol, rate: 0.9 + 0.16 * ((n * 0.618) % 1) });
  }
}

// 石工の頭の、のみの音。絵の槌が当たる所に合わせ、遠いほど小さく
let nomiN = 0;
function nomiOto() {
  const n = Math.floor(time / NOMI_SEC);
  if (n === nomiN) return;
  nomiN = n;
  if (s.mode !== "scene" || s.sceneId !== "iwa_now" || battle || menuOpen || bag || ugokiAt(s.sceneId, time)?.has("ishigashira")) return;
  sfx("nomi", { vol: 0.3 * Math.max(0.12, 1 - Math.abs(s.x - 820) / 900), rate: 0.94 + 0.12 * ((n * 0.618) % 1) });
}

// 場面や時代に着いた直後に呼ぶ：保存し、入ったときの出来事を起こす
function afterArrive(keepTrail = false) {
  if (keepTrail) {
    route = [];
    target = null;
    pending = null;
    moving = false;
  } else resetTrail();
  save();
  if (s.flags.z_end) wantAll(); // 終章の絵を、手前で読んでおく
  if (s.mode === "scene") for (const e of visibleExits(SCENES[s.sceneId], s.flags)) wantBg(bgOf(SCENES[e.to])); // となりの背景も
  if (s.mode === "scene") {
    const ev = enterEvent(SCENES[s.sceneId], s.flags);
    const evs = [ev, ...visibleObjs(SCENES[s.sceneId], s.flags).map((o) => o.event)].map((e) => EVENTS[e]);
    yondeoku(kaoSaki(evs)); // ここで話す人の顔も
    const mise = miseSagasu(evs);
    miseSaki = mise ? junbi(s, mise) : [];
    if (ev) runner.start(EVENTS[ev]);
  }
}

// その場面で鳴る曲の名
function songOf(id, flags) {
  const sc = SCENES[id];
  return sc ? bgmFor({ sceneId: id, era: sc.era, quiet: isQuiet(sc, flags), flags }) : null;
}

// いまの旗で、その場面に出る背景の名
function bgOf(sc, flags = s.flags) {
  if (!sc) return "";
  const alt = (sc.bgAlt || []).find((v) => test(v.when, flags));
  return "bg_" + (alt ? alt.name : sc.id);
}

function enterScene(id, x) {
  const sc = SCENES[id];
  // 倒した敵は、場面に入り直すとまた出る
  for (const k of Object.keys(s.flags)) if (k.startsWith("_k_")) delete s.flags[k];
  s.mode = "scene";
  s.sceneId = id;
  s.era = sc.era;
  s.x = x ?? sc.entryX ?? 200;
  s.y = Math.max(600, sc.band[0]);
  lead = 0;
  setLead(0);
  holding = false;
  holdId = null;
  mure.wasureru();
  afterArrive();
}

// 場面の中から、全体図へひと押しで戻るボタン（入り江の外の土地には全体図が無いので出さない）
function mapBtn() {
  if (!s || s.mode !== "scene") return null;
  const sc = SCENES[s.sceneId];
  const place = sc && PLACES.find((p) => p.id === sc.place);
  if (!place || place.far || sc.nomap || !MAP_ERAS.includes(sc.era)) return null; // 20年前の入り江にも、全体図は無い
  return { x: 24, y: hasReserve(s) ? 196 : 136, w: 150, h: 50 };
}

function drawMapBtn(ctx) {
  const b = mapBtn();
  if (!b) return;
  ctx.fillStyle = "rgba(16,22,34,0.75)";
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 12);
  ctx.fill();
  ctx.fillStyle = "#e8c56a";
  ctx.font = "22px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("マップへ", b.x + b.w / 2, b.y + 33);
}

function exitTo(exit) {
  const sc = SCENES[s.sceneId];
  const to = SCENES[exit.to];
  sfx(sc.outdoor && (!to || to.outdoor) ? "walk" : "door");
  if (exit.to === "map") {
    const place = PLACES.find((p) => p.id === sc.place);
    s.mode = "map";
    s.sceneId = null;
    const p = nearestWalkable(s.era, s.flags, place.x, place.y + 52);
    s.x = p.x;
    s.y = p.y;
    afterArrive();
  } else enterScene(exit.to, exit.tx);
}

function startSwitch(era) {
  menuOpen = false;
  hikaeMae();
  switchEra(s, era); // 画面の歪みは、watchScene が始める
  afterArrive();
}

// how＝"fresh" はじめから／"eve" 前の日から／無ければ、つづきから
function begin(how) {
  if (how) maeNokosu(storage); // 上書きされる記録を、1つ前として残す
  // 記録を消さないように、端末に頼んでおく（聞いてくれるかどうかは、端末しだい）
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  s = how === "fresh" ? newState() : (how === "eve" && loadEve(storage)) || loadFrom(storage);
  // 心残り（寄り道）が開いている版かどうか。版が変われば付け直す
  if (KOKORO_OPEN) s.flags.kokoro = true;
  else delete s.flags.kokoro;
  if (CH8_OPEN) s.flags.ch8 = true;
  else delete s.flags.ch8;
  if (CH9_OPEN) s.flags.ch9 = true;
  else delete s.flags.ch9;
  if (s.light > 0) s.flags.x_hikari = true; // 光の技を使ったことがある（終章のせりふに使う）
  // 7: 地形が変わった後の古い記録でも、立てる所から始める
  if (s.mode === "map") {
    const p = nearestWalkable(s.era, s.flags, s.x, s.y);
    s.x = p.x;
    s.y = p.y;
  }
  runner = createRunner(s, GUARD);
  ask = null;
  battle = null;
  beat = null;
  roll = null;
  melt = null;
  nami = null;
  seen = null;
  endMovie();
  bag = null;
  shop = null;
  sea = null;
  screen = "play";
  menuOpen = false;
  wasBusy = false;
  watari = null;
  mie = null;
  watariJunbi();
  // 間が空いてから始めた時は、ここまでの話を先に見せる
  if (how === "fresh") kioku.clear();
  yomiAto = null;
  yomi = how !== "fresh" && (how === "eve" || kioku.aita()) && zenkaiOf(s.flags) ? createYomi(kioku, s.flags, true) : null;
  afterArrive();
  pinBgm("win", battleTune("", s.heroes.nagi ? s.heroes.nagi.lv : 1));
}

function onDown(ev) {
  ev.preventDefault();
  const p = toLogical(ev);
  gpUsed = false;
  down(p.x, p.y, ev.pointerId);
}

// 画面の1点を押したときの動き。id は指の番号（コントローラや、十字キーの「ちょん押し」からは null）
function down(px, py, id) {
  unlock();
  if (screen === "title") {
    if (inBtn(SND_TITLE, px + HL, py)) {
      toggleMute();
      sfx("ok");
      return;
    }
    if (!ask && inBtn(ui.HIKAE_BTN, px - HL, py)) {
      sfx("open");
      hikaeMado = akeruHikae(storage, { oto: sfx, tojita: () => { hikaeMado = null; hikaeToki = saigo(storage); } });
      return;
    }
    sfx("ok");
    if (ask) {
      if (ui.hitBtn(ui.TITLE_BTN.cont, px, py)) begin(ask);
      else ask = null;
    } else if (savedExists && ui.hitBtn(ui.TITLE_BTN.cont, px, py)) begin();
    else if (ui.hitBtn(ui.TITLE_BTN.fresh, px, py)) {
      if (savedExists) ask = "fresh";
      else begin("fresh");
    } else if (eveThere && ui.hitBtn(ui.TITLE_BTN.eve, px, py)) ask = "eve";
    return;
  }
  if (yomi) {
    yomi.down(px, py);
    if (yomi.closed) tojiYomi();
    return;
  }
  if (watari) return void watari.isogu(); // 急ぐ時は、押せば早く抜ける
  if (matsuE) return;
  if (runner.view && runner.view.kind === "say" && yomiMado() && hitYomiSay(px, py)) return void akeYomi();
  if (runner.busy) {
    if (battle) battle.tap(px, py);
    else if (beat) beat.tap();
    else if (roll) roll.tap(px, py);
    else if (shop) shop.tap(px, py);
    else if (sea) sea.tap(px, py);
    else if (runner.view && runner.view.kind === "choice") {
      const i = ui.hitChoice(runner.view, px, py);
      if (i >= 0) {
        sfx("ok");
        kioku.add("", "▷ " + runner.view.opts[i][0], bashoNa());
        runner.choose(i);
      }
    } else {
      if (runner.view && runner.view.kind === "say" && runner.view.full) sfx("next");
      runner.tap();
    }
    return;
  }
  if (bag) {
    bag.tap(px, py);
    if (bag.closed) {
      sfx("close");
      bag = null;
      save();
    }
    return;
  }
  if (menuOpen) {
    const era = ui.hitMenu(px - HL, py);
    if (era) {
      const c = canSwitch(s, era);
      if (c.ok) startSwitch(era);
      else {
        sfx("no");
        say(c.text || WHY_TEXT[c.why]);
      }
    } else {
      sfx("close");
      menuOpen = false;
    }
    return;
  }
  const pl = px + HL; // 左のはしへ寄せたボタンの当たり
  if (inBtn(SND_PLAY, pl, py)) {
    toggleMute();
    sfx("ok");
    return;
  }
  if (hitYomiBtn(pl, py)) return void akeYomi();
  if (hitBeadBtn(s, pl, py)) {
    sfx("open");
    bag = createBeads(s);
    target = null;
    pending = null;
    return;
  }
  if (hitTeamBtn(s, pl, py)) {
    sfx("open");
    bag = createTeam(s);
    target = null;
    pending = null;
    return;
  }
  const mb = mapBtn();
  if (mb && inBtn(mb, pl, py)) {
    target = null;
    pending = null;
    exitTo({ to: "map" });
    return;
  }
  if (hitBagBtn(pl, py)) {
    sfx("open");
    bag = createBag(s);
    target = null;
    pending = null;
    return;
  }
  if (s.flags.watch && ui.hitWatch(px - HL, py)) {
    sfx("open");
    menuOpen = true;
    target = null;
    pending = null;
    return;
  }
  const act = nearAct();
  if (act && Math.hypot(px - HL - ACT.x, py - ACT.y) <= ACT.r + 6) {
    sfx("ok");
    doAct(act);
    return;
  }
  // 左半分の、何も無い所に指を置いたら、そこに十字キーを出す（離すまで）
  if (id !== null && px < W * 0.5 && !fieldHit(px, py)) {
    padTouch = { id, cx: px, cy: py, x: px, y: py, t: time, moved: false };
    target = null;
    pending = null;
    route = [];
    return;
  }
  holding = true;
  holdId = id;
  holdX = downX = px;
  holdY = downY = py;
  dragged = false;
  steerT = 0;
  if (s.mode === "map") {
    const pl = placeAt(s.era, s.flags, px, py);
    pending = pl ? { place: pl } : null;
    route = findPath(
      s.era,
      s.flags,
      s,
      pl ? { x: pl.x, y: pl.y } : { x: px, y: py },
    );
    target = route.shift() || null;
    return;
  }
  const sc = SCENES[s.sceneId];
  [px, py] = hikuMae(px, py);
  const wx = px + sceneCam(sc, s.x);
  const obj = py > 330 ? nearObj(sc, s.flags, wx, 70) : null;
  const exit = !obj && py > 300 ? nearExit(sc, s.flags, wx, 110) : null;
  if (obj) {
    const side = s.x < obj.x ? -70 : 70;
    target = clampToBand(sc, obj.x + (obj.kind === "person" ? side : 0), 600, s.flags);
    pending = { obj };
  } else if (exit) {
    target = clampToBand(sc, exit.x, 600, s.flags);
    pending = { exit };
  } else {
    target = clampToBand(sc, wx, py, s.flags);
    pending = null;
  }
}

// その場所に、押せる人・物・出口・行き先があるか
function fieldHit(px, py) {
  if (s.mode === "map") return !!placeAt(s.era, s.flags, px, py);
  const sc = SCENES[s.sceneId];
  [px, py] = hikuMae(px, py);
  const wx = px + sceneCam(sc, s.x);
  return !!((py > 330 && nearObj(sc, s.flags, wx, 70)) || (py > 300 && nearExit(sc, s.flags, wx, 110)));
}

// いま「決定」で起きること。近くに何も無ければ null
function nearAct() {
  if (screen !== "play" || runner.busy || watari || menuOpen || bag || battle || shop || sea) return null;
  if (s.mode === "map") {
    const pl = PLACES.find((q) => q.scene[s.era] && placeAt(s.era, s.flags, q.x, q.y) === q && Math.hypot(q.x - s.x, q.y - s.y) <= q.r + 12);
    return pl ? { place: pl, label: "入る" } : null;
  }
  const sc = SCENES[s.sceneId];
  const obj = nearObj(sc, s.flags, s.x, 120);
  if (obj) return { obj, label: obj.kind === "person" ? "話す" : "調べる" };
  const exit = nearExit(sc, s.flags, s.x, 70);
  return exit ? { exit, label: "進む" } : null;
}

function doAct(a) {
  if (a.place) {
    sfx(isAfloat() ? "fune" : "walk");
    enterScene(a.place.scene[s.era]);
    return;
  }
  const sc = SCENES[s.sceneId];
  if (a.obj) {
    if (Math.abs(a.obj.x - s.x) <= 90) {
      target = null;
      pending = null;
      runner.start(EVENTS[a.obj.event]);
      return;
    }
    const side = s.x < a.obj.x ? -70 : 70;
    target = clampToBand(sc, a.obj.x + (a.obj.kind === "person" ? side : 0), 600, s.flags);
    pending = { obj: a.obj };
  } else if (a.exit) {
    target = clampToBand(sc, a.exit.x, 600, s.flags);
    pending = { exit: a.exit };
  }
}

// いま倒している向き（指の十字キーが先、無ければコントローラ）
function padNow() {
  if (padTouch) return padTouch.moved ? dir8(padTouch.x - padTouch.cx, padTouch.y - padTouch.cy) : { x: 0, y: 0 };
  return gpDir;
}

function onUp(ev) {
  if (yomi) yomi.up();
  if (padTouch && (!ev || ev.pointerId === padTouch.id)) {
    const p = padTouch;
    padTouch = null;
    // 指を動かさずにすぐ離したら、これまでどおり「そこへ歩く」
    if (!p.moved && time - p.t < 0.35 && screen === "play" && !runner.busy) {
      down(p.cx, p.cy, null);
      holding = false;
      holdId = null;
    }
    return;
  }
  if (ev && holdId !== null && ev.pointerId !== holdId) return;
  holding = false;
  holdId = null;
}

// 指を置いたまま動かすと、主人公が指を追いかける
function onMove(ev) {
  if (yomi) return void yomi.move(toLogical(ev).y);
  if (padTouch && ev.pointerId === padTouch.id) {
    const q = toLogical(ev);
    padTouch.x = q.x;
    padTouch.y = q.y;
    if (Math.hypot(q.x - padTouch.cx, q.y - padTouch.cy) >= DEAD) padTouch.moved = true;
    return;
  }
  if (!holding || ev.pointerId !== holdId) return;
  const p = toLogical(ev);
  holdX = p.x;
  holdY = p.y;
  if (Math.hypot(p.x - downX, p.y - downY) > 24) dragged = true;
}

// 押しているあいだ、行き先を指の位置に合わせ直す。
// 場面では画面が流れても指の下へ歩き続けるので、端を押しっぱなしで端から端まで行ける
function steer(dt) {
  if (pending && !dragged) return; // 人・物・出口・場所を選んだ一回押しは、そのまま
  if (s.mode === "map") {
    if (!dragged) return;
    steerT -= dt;
    if (steerT > 0) return;
    steerT = 0.2;
    const pl = placeAt(s.era, s.flags, holdX, holdY);
    pending = pl ? { place: pl } : null;
    route = findPath(s.era, s.flags, s, pl ? { x: pl.x, y: pl.y } : { x: holdX, y: holdY });
    target = route.shift() || null;
    return;
  }
  const sc = SCENES[s.sceneId];
  pending = null;
  const [hx, hy] = hikuMae(holdX, holdY);
  const t = clampToBand(sc, hx + sceneCam(sc, s.x), hy, s.flags);
  target = Math.hypot(t.x - s.x, t.y - s.y) < 10 ? null : t;
}

canvas.addEventListener("pointerdown", onDown);
canvas.addEventListener("pointermove", onMove);
window.addEventListener("pointerup", onUp);
window.addEventListener("pointercancel", onUp);
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

function arrive() {
  const p = pending;
  target = null;
  pending = null;
  moving = false;
  if (!p) return;
  if (p.place) {
    if (Math.hypot(p.place.x - s.x, p.place.y - s.y) <= p.place.r + 12) {
      sfx(isAfloat() ? "fune" : "walk");
      enterScene(p.place.scene[s.era]);
    }
  } else if (p.obj) {
    if (Math.abs(p.obj.x - s.x) <= 90) runner.start(EVENTS[p.obj.event]);
  } else if (p.exit) {
    if (Math.abs(p.exit.x - s.x) <= 20) exitTo(p.exit);
  }
}

function update(dt) {
  // 渡りの前半は、前の景色の絵だけを歪ませている。新しい場面の時計は、現れるところから動かす（先に人が歩きだしてしまわないように）
  const mada = watari && watari.t < DERU && !matsuE;
  if (!mada) time += dt;
  const bid = battle && runner.view && runner.view.kind === "battle" ? runner.view.id : null;
  // 音の消えた場面（8章の夕方）
  const here = screen === "play" && s.mode === "scene" ? SCENES[s.sceneId] : null;
  setHush(here && isHush(here, s.flags));
  const q = {
    title: screen === "title",
    battleId: bid,
    rec: bid ? BATTLES[bid].rec : 0,
    win: !!bid && !!battle.report,
    lose: !!bid && battle.battle.result === "lose",
    over: roll ? roll.bgm : runner.bgm,
    pic: runner.pic,
    quiet: here && isQuiet(here, s.flags),
    sceneId: here ? s.sceneId : null,
    map: s.mode === "map",
    sea: !!sea || (!!s.seaAt && runner.busy),
    era: s.era,
    flags: s.flags,
  };
  setBgm(bgmFor(q));
  setAmb(roll && roll.bgm ? null : ambFor(q));
  updateSound();
  if (toast && (toast.t -= dt) <= 0) toast = null;
  if (screen !== "play") return;
  if (yomi) return void yomi.update(dt); // 開いているあいだは、話も戦いも待つ
  if (watari) {
    watari.susumu(dt, matsuE);
    if (watari.owari()) watari = null;
    else if (mada) return;
  }
  if (melt && (melt.t += dt) >= melt.dur) melt = null;
  if (nami && (nami.t += dt) >= nami.dur) nami = null;
  if (matsuE) return; // 絵がまだ届いていない。黒い画面のうちに、話や戦いだけが進まないように
  const gap = runner.view && runner.view.kind === "ma" ? runner.view : null; // 間のあいだは、窓が無いので下げる
  const rise = s.mode === "scene" && runner.busy && !battle && !fighting ? (gap ? gap.up : talkUp(SCENES[s.sceneId])) : 0;
  up = Math.abs(rise - up) < 0.5 ? rise : up + (rise - up) * (1 - Math.exp(-dt * 9));
  yoru = Math.abs(rise - up) > 7;
  if (!watari) runner.tick(dt * 1000); // 景色がほどけきるまで、せりふは待つ
  tatsuKoma(dt);
  yoriKoma(dt);
  tekiKoma(dt);
  const iu = runner.view && runner.view.kind === "say" ? runner.view : null;
  if (s.mode === "scene" && !battle) {
    const sc = SCENES[s.sceneId], c = sceneCam(sc, s.x);
    susumuHigoro({ scene: sc, flags: s.flags, x: sentouX(), t: time, dt, mado: [c - HL - 150, c + 1280 + HL + 150], hanashi: runner.busy, hanasu, yobu: pending && pending.obj ? pending.obj.id : null, ugo: ugokiAt(s.sceneId, time) });
  }
  susumuMiburi(iu, time, runner.busy && !battle, !yoru && !(iu && Math.abs(tachiba.nokori(dare(iu))) > 10), sentouX());
  if (runner.view && runner.view.kind === "say" && runner.view !== yomiAto) {
    yomiAto = runner.view;
    kioku.add(yomiAto.who, yomiAto.text, bashoNa());
  }
  wasureru();
  // 字が出るたびに小さく鳴らす（3字に1回）
  if (runner.view && runner.view.kind === "say" && runner.view.typed) {
    runner.view.typed = false;
    if (runner.view.shown % 3 === 1) {
      const v = voiceOf(runner.view.who);
      sfx("type", { rate: v.rate * (0.97 + Math.random() * 0.06), vol: v.vol });
    }
  }
  if (runner.view && runner.view.kind === "battle") {
    if (!battle) {
      battle = createSession(s, runner.view.id, !!fighting || LEAVE_OK.has(runner.view.id));
      sfx("encounter");
      hikae();
      nami = { t: 0, dur: 0.7 };
      melt = null;
    }
    if (!nami || nami.t > 0.5) battle.update(dt * 1000); // 波が過ぎるまで、だれも動かない
    if (battle.done === "win" || battle.done === "leave") {
      leftFight = battle.done === "leave";
      battle = null;
      nami = null;
      hikae();
      melt = { t: 0, dur: 0.5 };
      // 調べて始まる強い相手から引き返したときは、出来事ごとやめる（倒したことにしない）
      if (leftFight && !fighting) {
        leftFight = false;
        runner.abort();
      } else runner.resolve("win");
    }
  } else battle = null;
  // 店を開く時に要る絵を、1コマに1つずつ作っておく。まだ届いていない絵を使う物は、後回し
  const saki = miseSaki.length && !battle ? miseSaki.findIndex(([e]) => !e || todoita(e)) : -1;
  if (saki >= 0) miseSaki.splice(saki, 1)[0][1]();
  if (runner.view && runner.view.kind === "shop") {
    if (!shop) shop = createShop(s, runner.view.id);
    if (shop.closed) {
      shop = null;
      runner.resolve("close");
    }
  } else shop = null;
  if (runner.view && runner.view.kind === "sea") {
    if (!sea) {
      sea = createSea(s);
      sfx("open");
    }
    sea.update(dt);
    if (sea.closed) {
      s.seaDest = sea.dest;
      sfx(sea.dest === sea.here ? "close" : "splash");
      sea = null;
      runner.resolve("close");
    }
  } else sea = null;
  if (runner.view && runner.view.kind === "beat") {
    if (!beat) beat = createBeat(runner.view.id, { snd: (n, o) => sfx(n, o) });
    beat.update(dt * 1000);
    if (beat.done) {
      beat = null;
      runner.resolve("close");
    }
  } else beat = null;
  if (runner.view && runner.view.kind === "roll") {
    if (!roll) roll = createRoll(s, { ready: () => songReady("owari"), pos: () => songPos("owari") });
    roll.update(dt, time);
    if (roll.done) {
      roll = null;
      endMovie();
      black(1.8);
      runner.resolve("close");
    }
  } else roll = null;
  if (wasBusy && !runner.busy) {
    wasBusy = false;
    const sc = s.mode === "scene" && SCENES[s.sceneId];
    if (sc) ugokiOwari(time, [...visibleObjs(sc, s.flags), ...visibleHito(sc, s.flags)]);
    if (fighting) {
      if (!leftFight) fighting.dead = true;
      fighting = null;
      safeT = leftFight ? 3.5 : 1.5;
      leftFight = false;
    }
    const key = s.mode + "/" + s.sceneId + "/" + s.era;
    // 場面が替わった話でも、跡があれば、その場面で歩いた跡（前の場面の跡は wasureru が消している）。仲間の並びを、急に戻さない
    afterArrive(key === busyKey || (s.mode === "scene" && trail.length > 0));
  }
  if (runner.busy && !wasBusy) busyKey = s.mode + "/" + s.sceneId + "/" + s.era;
  wasBusy = runner.busy;
  for (const n of ugokiKatazuke(time, s.mode === "scene" ? s.sceneId : null, runner.busy)) Array.isArray(n) ? sfx(...n) : sfx(n);
  if (s.mode === "scene" && !battle) tsunagu(SCENES[s.sceneId]); // 台本の動きが終わって列にもどる人も、いまいる所から歩く
  nomiOto();
  uchiOto();
  if (runner.walk) {
    if (runner.busy) return stepWalk(dt);
    if (!target) target = { x: runner.walk.x, y: s.y }; // 話が先に終わったら、残りはふつうに歩く
    runner.walk = null;
  }
  if (runner.busy) mure.hanashi(s);
  else syncRoam();
  if (runner.busy || watari || menuOpen || bag) {
    moving = false;
    return;
  }
  const roamers = mure.mieru(s);
  safeT = Math.max(0, safeT - dt);
  const hit =
    s.mode === "map"
      ? stepMap(roamers, s.flags, s.x, s.y, dt, safeT > 0, isAfloat())
      : stepScene(roamers, s.flags, s.x, s.y, dt, safeT > 0);
  if (hit && BATTLES[hit.battle]) {
    fighting = hit;
    target = null;
    pending = null;
    moving = false;
    holding = false;
    runner.start([["battle", hit.battle]]);
    return;
  }
  const pd = padNow();
  if (pd.x || pd.y) {
    pending = null;
    route = [];
    let t;
    if (s.mode === "map") t = nearestWalkable(s.era, s.flags, s.x + pd.x * 30, s.y + pd.y * 30);
    else t = clampToBand(SCENES[s.sceneId], s.x + pd.x * 120, s.y + pd.y * 80, s.flags);
    target = Math.hypot(t.x - s.x, t.y - s.y) < 3 ? null : t;
    padWalk = true;
  } else if (padWalk) {
    padWalk = false;
    target = null;
  }
  if (holding) steer(dt);
  if (!target) {
    moving = false;
    return;
  }
  moving = true;
  narabu();
  if (Math.abs(target.x - s.x) > 2) face = target.x > s.x ? 1 : -1;
  if (s.mode === "map") {
    let left = (holding || padWalk ? 300 : 210) * dt;
    while (target && left > 0) {
      const dx = target.x - s.x;
      const dy = target.y - s.y;
      const d = Math.hypot(dx, dy);
      if (d <= left) {
        s.x = target.x;
        s.y = target.y;
        left -= d;
        if (route.length) target = route.shift();
        else arrive();
      } else {
        s.x += (dx / d) * left;
        s.y += (dy / d) * left;
        left = 0;
      }
    }
  } else {
    const speed = (holding || padWalk ? 430 : 290) * dt;
    const dx = target.x - s.x;
    const dy = target.y - s.y;
    const d = Math.hypot(dx, dy);
    if (d <= speed) {
      s.x = target.x;
      s.y = target.y;
      arrive();
    } else {
      s.x += (dx / d) * speed;
      s.y += (dy / d) * speed;
    }
  }
  if (s.mode === "scene" && !runner.busy) {
    const sc = SCENES[s.sceneId];
    // 歩いている向きの先を広く見せる（止まっているあいだは動かさない）
    const goal = face * 230;
    const step = 300 * dt;
    lead += Math.max(-step, Math.min(step, goal - lead));
    setLead(lead);
    // 押しっぱなしで端の出口まで歩いたら、そのまま出る（札を押し直さなくてよい）
    if ((holding || padWalk) && !pending && target) {
      const e = nearExit(sc, s.flags, s.x, 22);
      const edge = e && (e.x < 320 ? -1 : e.x > sc.width - 320 ? 1 : 0);
      if (edge && face === edge && (target.x - s.x) * edge >= 0) {
        target = null;
        moving = false;
        holding = false;
        holdId = null;
        exitTo(e);
        return;
      }
    }
  }
  nokosu();
}

// 後ろの人は、先頭の歩いた道をたどる。同じ長さごとに控えるので、歩く速さや画面の速さが変わっても、間は変わらない
function narabu() {
  // 場面に入ってすぐは、左に並んでいる
  if (!trail.length) for (let k = 0; k < 90; k++) trail.push({ x: s.x - k * (s.mode === "map" ? 1.4 : 3), y: s.y });
}
// 場面が替わったら、前の場面で歩いた跡は忘れる（仲間が、前の場面の居場所に置き去りにならないように）
let trailAt = "";
function wasureru() {
  const at = s.mode + "/" + s.sceneId;
  if (at !== trailAt) trail = [];
  trailAt = at;
}
function nokosu() {
  if (!trail.length) return; // 出口をくぐって、場面が替わったところ
  const step = s.mode === "map" ? 3.5 : 3.4;
  let p = trail[0];
  for (let n = 0; n < 700; n++) {
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < step) break;
    p = { x: p.x + ((s.x - p.x) / d) * step, y: p.y + ((s.y - p.y) / d) * step };
    trail.unshift(p);
  }
  if (trail.length > 160) trail.length = 160;
}

// 話の中で歩く（@walk）
function stepWalk(dt) {
  narabu();
  const { x, v } = runner.walk;
  const d = x - s.x;
  const step = v * dt;
  if (d) face = d > 0 ? 1 : -1;
  moving = Math.abs(d) > step;
  s.x = moving ? s.x + face * step : x;
  if (!moving) runner.walk = null;
  nokosu();
}

// 並んで歩く人の、歩いた跡の上の居場所（先頭が最初）。i＝何番目か
const aida = (sc) => (s.mode === "map" ? 10 : Math.round(20 * ((sc && sc.big) || 1))); // 人を大きく描く部屋では、間も広く
function retsu(sc) {
  const gap = aida(sc), away = sc ? hiddenIds(sc, s.flags) : [];
  // 終章には、歩く顔ぶれの決まっている場面と、その場に立っている仲間がいる
  const walk = (sc && castOf(sc, s.flags)) || s.team;
  const tsuna = sc && tsunaHito(sc, s.flags, runner.busy); // 鐘の綱を引いている人は、別に描く（kane.js）
  return [...walk, ...(sc ? tsureOf(sc, s.flags, walk) : [])]
    .filter((id) => !away.includes(id))
    .map((id, i) => {
      const p = i === 0 ? s : (trail.length > i * gap ? trail[i * gap] : null) || { x: s.x - i * (s.mode === "map" ? 14 : 60 * ((sc && sc.big) || 1)), y: s.y };
      return { id, i, x: p.x, y: p.y };
    })
    .filter((v) => v.id !== tsuna);
}

// ---- 話のあいだの立ち位置（計算は tachiba.js）----
// at どの場面か、n 決めてから何コマか、t 場面が替わってからの秒、sugu 場面が替わったばかり（歩かずに、はじめからそこに立つ）、hito この話で話す人、moto 調べている物・話しかけた人の居場所
// mada 話し手がまだ歩いている（立ち止まったら、もう一度見る）
let hanasu = new Set(); // いまの話に出る人（場面の id と、人の名）
const tatsu = { at: "", x: 0, n: 0, t: 9, view: null, hajime: true, hito: [], moto: null, mada: false, mae: null, owari: true };
const sentou = () => (s.mode === "scene" ? tachiba.zure((retsu(SCENES[s.sceneId]).find((v) => v.i === 0) || {}).id) : 0);
const sentouX = () => s.x + sentou(); // 先頭の人が、いま立っている所
function tatsuKoma(dt) {
  const sc = s.mode === "scene" && !battle ? SCENES[s.sceneId] : null, ugo = sc && ugokiAt(s.sceneId, time);
  const betsu = (v) => ugo && ugo.has("@" + v.id); // 台本の動き（ugoki.js）で、別に描いている人
  tsunagu(sc);
  tatsuUgoku(dt);
  tatsu.mae = sc && (runner.busy || ugo) ? { at: s.sceneId, x: s.x, X: new Map(retsu(sc).map((v) => [v.id, betsu(v) ? (dokoni(v.id) || {}).x : v.x + tachiba.zure(v.id)])) } : null;
}
// 話の中で顔ぶれや並びが変わったら、前のコマに見えていた所から、歩いて新しい所へ行く（仲間に加わった人が、ぱっと列に移らないように）
function tsunagu(sc) {
  const M = tatsu.mae;
  if (!M || !sc || M.at !== s.sceneId || Math.abs(M.x - s.x) > 30) return;
  const ugo = ugokiAt(s.sceneId, time);
  for (const v of retsu(sc)) {
    if (!v.i || (ugo && ugo.has("@" + v.id))) continue; // 先頭の人は、遊ぶ人が動かす
    const x = M.X.has(v.id) ? M.X.get(v.id) : (dokoni(v.id) || {}).x, d = x === undefined ? 0 : x - v.x - tachiba.zure(v.id);
    if (Math.abs(d) <= 30 || Math.abs(d) >= 640) continue;
    tachiba.zurasu(v.id, d);
    Object.assign(tatsu, { n: 0, hajime: true }); // 並びが変わったので、立つ所も決めなおす
  }
}
function tatsuUgoku(dt) {
  const sc = s.mode === "scene" ? SCENES[s.sceneId] : null, at = s.mode + "/" + s.sceneId;
  tatsu.t += dt;
  if (at !== tatsu.at || (Math.abs(s.x - tatsu.x) > 60 && !runner.walk && runner.busy)) {
    tachiba.wasure();
    Object.assign(tatsu, { at, n: 0, t: wasBusy ? 0 : 9, view: null, hajime: true });
  }
  tatsu.x = s.x;
  if (!runner.busy) {
    if (tachiba.yoketeiru()) {
      if (!tatsu.owari) tachinaoru(sc);
      else tachiba.susumu(dt); // まだ歩いている途中だった人は、着くまで歩く
      if (tachiba.tsuita()) tachiba.wasure();
    }
    return void Object.assign(tatsu, { n: 0, view: null, hajime: true, x: s.x, owari: true });
  }
  tatsu.owari = false;
  if (!sc || battle || !tatsu.hito.length) return;
  const view = runner.view && runner.view.kind === "say" && runner.view.who ? runner.view : null;
  if (runner.walk) {
    // 話の中で歩くあいだは、跡の上にもどる。着いたら、立ち位置を決めなおす
    tachiba.modosu();
    Object.assign(tatsu, { n: 0, view: null, hajime: true });
  } else {
    if (view && view !== tatsu.view) Object.assign(tatsu, { n: 0, view, mada: false });
    if (++tatsu.n === 2 && (view || tatsu.hajime)) tatsuBasho(sc, view); // 1コマ描いて、場面の人の居場所が分かってから。語りの文から始まる話でも、すぐに動きだす
    else if (view && tatsu.mada && !aruite(view)) tatsuBasho(sc, view);
  }
  tachiba.susumu(dt);
}
// 話のあいだ、並んだ人の近くにいる敵は、すっと消しておく（人に重ねない。話が終わったとたんに触れない）。終わったら、少し離れた所にもどす
function tekiKoma(dt) {
  const roamers = s.mode === "scene" ? mure.mieru(s) : [];
  if (!roamers.length) return;
  const sc = SCENES[s.sceneId], hanasu = runner.busy && !battle && tatsu.hito.length > 0;
  const X = hanasu ? retsu(sc).flatMap((v) => [v.x + tachiba.zure(v.id), v.x + tachiba.mezasu(v.id)]) : [];
  for (const r of roamers) {
    const a = r.a ?? 1;
    if (X.some((x) => Math.abs(x - r.x) < 130 * (sc.big || 1))) r.a = Math.max(0, a - dt / 0.25);
    else if (a < 1) {
      if (!hanasu) {
        if (a <= 0) hanareru(r, s.x, 260);
        safeT = Math.max(safeT, 1.2);
      }
      r.a = Math.min(1, a + dt / 0.5);
    }
  }
}
const aruite = (view) => { const id = dare(view), p = id && dokoni(id, view.who); return !!p && p.aruku; }; // 話し手は、いま歩いているか
function tatsuBasho(sc, view) {
  tatsu.mada = !!view && aruite(view);
  const ugo = ugokiAt(s.sceneId, time), R = retsu(sc).filter((v) => !ugo || !ugo.has("@" + v.id));
  if (!R.length) return;
  const wide = sc.big || 1, cam = sceneCam(sc, s.x), y = tachi(sc);
  // 話す人の居場所。並んで歩いている人・歩いている最中の人・ずっと奥や手前にいる人は、よける相手にしない
  const chikai = (p) => !R.some((v) => p.key === "pc_" + v.id) && Math.abs(p.y - y) < 100 * wide;
  const basho = (h) => {
    const p = dokoni(h.id, h.who);
    return p && !p.aruku && chikai(p) ? p.x : null;
  };
  const id = view && dare(view), ima = id ? basho({ id, who: view.who }) : null;
  const L = R.map((v) => v.x + (tatsu.hajime ? 0 : tachiba.mezasu(v.id)));
  // 2行目からは、話し手がだれかの後ろに隠れる時だけ、動く
  if (!tatsu.hajime && (ima === null || L.every((x) => Math.abs(x - ima) > 54 * wide))) return;
  const hito = [...new Set(tatsu.hito.map(basho).filter((x) => x !== null))];
  const to = tachiba.tatsuTokoro(L, hito, ima, {
    lo: Math.max(clampToBand(sc, -1e6, y, s.flags).x, cam - OX + 34),
    hi: Math.min(clampToBand(sc, 1e6, y, s.flags).x, cam + W + OX - 34),
    kao: cam + ui.sayMado().x + 6 + KAO_W + 34, // 窓の大きな顔に、かからない所
    wide,
    moto: tatsu.moto,
    hoka: minna().filter((p) => chikai(p) && !hito.includes(p.x)).map((p) => p.x),
  });
  R.forEach((v, k) => tachiba.kimeru(v.id, to[k] - v.x, tatsu.t < 0.5 || !!runner.pic));
  tatsu.hajime = false;
}
// 話が終わったら、いま立っている所を、歩いた跡の上の居場所にする（もとの所へ、急に戻らないように）
function tachinaoru(sc) {
  const R = retsu(sc).map((v) => ({ i: v.i, id: v.id, x: v.x + (v.i ? tachiba.mezasu(v.id) : tachiba.zure(v.id)), y: v.y, ato: v.i ? -tachiba.nokori(v.id) : 0 })), gap = aida(sc), z = sentou();
  tachiba.wasure();
  for (const v of R) if (Math.abs(v.ato) > 2) tachiba.zurasu(v.id, v.ato);
  let a = { i: 0, x: s.x + z, y: s.y };
  const T = [{ x: a.x, y: a.y }];
  for (const b of R) {
    const n = (b.i - a.i) * gap;
    for (let k = 1; k <= n; k++) T.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
    if (n) a = b;
  }
  trail = T;
  lead -= z; // 画面は動かさない
  setLead(lead);
  s.x += z;
  if (Math.abs(z) > 60) safeT = Math.max(safeT, 1.2);
}

// ---- 話の山場の寄り（計算は yori.js）----
const yori = createYori();
const yo = { mae: null, at: "" }; // さいごに従った命令と、その場面
// だれ（人の名。a+b なら、まんなか）・物の id・場面の x の、いまの居場所。歩いている人は、歩いている所
function yoriX(who) {
  const sc = SCENES[s.sceneId], ugo = ugokiAt(s.sceneId, time), oni = (retsu(sc).find((v) => v.i === 0) || {}).id;
  const L = String(who ?? "").split("+").map((w) => {
    if (/^\d+$/.test(w)) return Number(w);
    const u = ugo && (ugo.get(w) || ugo.get("@" + w));
    if (u) return u.x;
    if (w === oni) return sentouX();
    if (w === tsunaHito(sc, s.flags, runner.busy)) return tsunaX(sc, s.flags, time, sentouX());
    const p = [...visibleObjs(sc, s.flags), ...visibleHito(sc, s.flags)].find((o) => o.id === w) || dokoni(w);
    return p ? p.x : null;
  }).filter((x) => x !== null);
  return L.length ? L.reduce((a, x) => a + x, 0) / L.length : null;
}
function yoriKoma(dt) {
  const at = s.mode === "scene" && !battle && !fighting ? s.sceneId : "";
  if (at !== yo.at) {
    yori.yame();
    Object.assign(yo, { at, mae: null });
  }
  const y = at ? runner.yori : null;
  if (y !== yo.mae) {
    yo.mae = y;
    const x = y && (() => yoriX(y.who) ?? sentouX()); // 組に入っていなくて姿の見えない仲間の時は、先頭の人へ寄る
    if (y && !y.hiku) yori.yoru({ ...y, x });
    else {
      if (y && y.bai) yori.oku({ ...y, x });
      yori.hiku(y ? y.sec : 1.3);
    }
  }
  yori.susumu(dt);
}
// いまの画面の置き方 { S 倍, ox・oy ずらし, up 場面を上へずらしている長さ }
function yoriIma() {
  const sc = s.mode === "scene" && !battle ? SCENES[s.sceneId] : null, u = Math.round(up * dpr) / dpr;
  return { ...(sc ? yori.ima(sceneCam(sc, s.x), u) : { S: 1, ox: 0, oy: 0 }), up: u };
}
// 画面をそのとおりに置く。背景の奥行き（relief.js）にも知らせる
function utsusu(c, { S, ox, oy, up: u }) {
  c.translate(ox, oy);
  c.scale(S, S);
  c.translate(0, -u);
  setYori(S, ox, oy + u * (1 - S));
}
// 押した所を、寄る前の画面の点に直す（話が終わって、引いているあいだに歩きだす時）
function hikuMae(x, y) {
  const { S, ox, oy } = yoriIma();
  return [(x - ox) / S, (y - oy) / S];
}

// 足音。足が地面に着いた知らせ（motion.js）を受けて、その場所の地面の音を鳴らす。一枚絵や海の図が場面をおおっている時と、戦いの時は鳴らさない
const fumi = new Map(); // 人 → さいごに足を着いた時刻
setFumu((id, x, y, foot, size, soroe, t, mizu) => {
  const aida = t - (fumi.get(id) ?? -9);
  fumi.set(id, t);
  if (battle || fighting || sea || runner.pic || (runner.view && runner.view.kind === "flash")) return;
  const sc = s.mode === "scene" ? SCENES[s.sceneId] : null;
  const g = !sc ? jimenMap(s.era, s.flags, x, y) : mizu ? "mizu" : jimenAt(sc, x, y, s.flags);
  const sentou = id === (retsu(sc).find((v) => v.i === 0) || {}).id;
  const q = g && tsuyosa({ sentou, dx: sentou ? 0 : x - sentouX(), aida, foot, soroe, chizu: !sc });
  if (q) ashi(g, { ...q, rate: OMOSA[id.replace(/^u_|\d$/g, "")] });
});

function actors() {
  const list = [];
  if (battle) return list; // 戦闘中は battleui が描く
  if (isAfloat()) return [{ x: s.x, y: s.y, boat: true, dir: face, moving }];
  const sc = s.mode === "scene" ? SCENES[s.sceneId] : null;
  // 手前（画面の下）に立って話し始めると、体がせりふの窓に隠れる。話のあいだだけ、少し奥に立っているように描く
  const lift = sc ? Math.max(0, Math.min(1, up / talkUp(sc))) : 0;
  const rise = (y) => y - lift * Math.max(0, y - (sc ? tachi(sc) : 636));
  for (const { id, i, x: x0, y: y0 } of retsu(sc)) {
    const x = x0 + (sc ? tachiba.zure(id) : 0), y = rise(y0), ato = sc ? tachiba.nokori(id) : 0; // 話のあいだは、横へも少しよける
    const dir = !sc ? face : Math.abs(ato) > 30 ? Math.sign(ato) : mukau(id, x, face, moving); // 話している人のほうを向く
    if (i === 0) face = dir;
    list.push({ x, y, color: CHARA[id] || "#888", moving: moving || Math.abs(ato) > 2 || (yoru && y0 - y > 4), id, dir });
  }
  if (sc) for (const [id, x, dir, y] of standOf(sc, s.flags)) list.push({ x, y: rise(y ?? Math.max(604, sc.band[0] + 4)), color: CHARA[id] || "#888", moving: false, id, dir: dir || 1 });
  return list.reverse();
}

// ---- 場面の溶け替え ----
// 前の場面を控えの紙に描いておき、新しい場面の上で薄くしていく（入力は止めない）
function black(dur) {
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.fillStyle = "#05070d";
  sctx.fillRect(0, 0, snap.width, snap.height);
  melt = { t: 0, dur };
  seen = null;
}
function watchScene() {
  const sc = s.mode === "scene" ? SCENES[s.sceneId] : null;
  const alt = sc && (sc.bgAlt || []).find((v) => test(v.when, s.flags));
  const key = sc ? s.sceneId + "/" + (alt ? alt.name + "/" + (alt.tint || "") : "") : "map/" + s.era;
  const old = seen;
  if (battle) return;
  // 話の中で場面が替わったら、歩いていた向きのずらしは持ちこさない
  if (old && old.sc !== sc && runner.busy) lead = 0;
  seen = { key, sc, alt, x: s.x, lead, yo: yoriIma(), era: s.era };
  setLead(lead);
  if (!old || watari || mieruMae() || runner.pic || old.key === key) return;
  if (old.era !== s.era) {
    if (!maeAri) hikaeru(canvas, W / 2, H / 2); // 控えが無い時は、さいごに見えていた画面のまま
    maeAri = false;
    watari = createWatari(mukiOf(old.era, s.era));
    melt = null;
    sfx("era");
    if (sc) wantBg(bgOf(sc));
    return;
  }
  if (old.sc && sc) {
    // 話の途中で替わることがあるので、窓の入らない絵を描き直して控える
    sctx.setTransform(dpr, 0, 0, dpr, OX * dpr, 0);
    utsusu(sctx, old.yo);
    setLead(old.lead);
    drawScene(sctx, s, { ...old.sc, bgAlt: old.alt ? [{ ...old.alt, when: null }] : [] }, time, old.sc === sc ? actors() : [], old.x, false, [], runner.busy, old.x + (old.sc === sc ? sentou() : 0));
    setLead(lead);
    setYori();
    orikaesu(sctx, snap);
  } else {
    sctx.setTransform(1, 0, 0, 1, 0, 0);
    sctx.drawImage(canvas, 0, 0);
  }
  melt = { t: 0, dur: (old.sc === sc && alt && alt.melt) || 0.45 };
}
// ほかの時代が見えているあいだか（いまの時代の flash は、ただの光）
const mieruMae = () => !!runner.view && runner.view.kind === "flash" && runner.view.era !== s.era;
// 時代が替わる前に、いまの景色を、人も入れて、窓やボタンは入れずに控える。歪みの中心は、先頭の人
let maeAri = false;
function hikaeMae() {
  if (screen !== "play" || battle || roll || runner.pic || (seen && seen.era !== s.era)) return;
  sctx.setTransform(dpr, 0, 0, dpr, OX * dpr, 0);
  sctx.globalAlpha = 1;
  sctx.save();
  utsusu(sctx, yoriIma());
  drawWorld(s.era, sctx);
  setYori();
  sctx.restore();
  orikaesu(sctx, snap);
  hikaeru(snap, ...sentouGamen());
  maeAri = true;
}
// 先頭の人の胸のあたりが、画面のどこにあるか
function sentouGamen() {
  if (s.mode !== "scene") return [s.x, s.y];
  const { S, ox, oy, up: u } = yoriIma();
  return [(sentouX() - sceneCam(SCENES[s.sceneId], s.x)) * S + ox, (s.y - 90 - u) * S + oy];
}
// いま見えている画面を、控えの紙に写す
function hikae() {
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.globalAlpha = 1;
  sctx.drawImage(canvas, 0, 0);
}
// 波の先が左から右へ走り、通ったあとが戦いの場になる
function drawNami() {
  if (!nami) return;
  const k = nami.t / nami.dur;
  const e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2;
  const x0 = -190 - OX + e * (W + 2 * OX + 330);
  const saki = [];
  for (let y = -20; y <= H + 20; y += 20) saki.push([x0 + (H - y) * 0.13 + Math.sin(y / 74 + nami.t * 9) * 22 + Math.sin(y / 31 - nami.t * 13) * 7, y]);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(W + OX + 400, -20);
  for (const [x, y] of saki) ctx.lineTo(x, y);
  ctx.lineTo(W + OX + 400, H + 20);
  ctx.closePath();
  ctx.clip();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(snap, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.lineJoin = "round";
  for (const [haba, zure, iro] of [[120, -70, "rgba(70,140,175,0.30)"], [64, -38, "rgba(143,211,238,0.42)"], [22, -8, "rgba(233,248,255,0.75)"], [6, 0, "#ffffff"]]) {
    ctx.strokeStyle = iro;
    ctx.lineWidth = haba;
    ctx.beginPath();
    for (const [x, y] of saki) ctx.lineTo(x + zure, y);
    ctx.stroke();
  }
  // しぶき
  ctx.fillStyle = "rgba(240,250,255,0.85)";
  for (let i = 0; i < 26; i++) {
    const [x, y] = saki[(i * 7) % saki.length];
    const u = (i * 0.37 + nami.t * 2.2) % 1;
    ctx.beginPath();
    ctx.arc(x + 10 + u * (50 + (i % 5) * 16), y + ((i % 7) - 3) * 9 + u * u * 40, (1 - u) * (3 + (i % 3) * 2), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
function drawMelt() {
  if (!melt) return;
  const k = melt.t / melt.dur;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1 - k * k * (3 - 2 * k);
  ctx.drawImage(snap, 0, 0);
  ctx.restore();
}

// 話のあいだは、せりふの窓に人が隠れないよう、場面を上へずらして見せる。手前に立つ場面ほど、大きくずらす
const AMARI = 80; // 背景の絵の、下の余り
const tachi = (sc) => Math.max(Math.min(636, (sc.footY || 568) + 16), sc.band[0] + 10); // 話のあいだ、手前の人が立つ所
const talkUp = (sc) => Math.max(AMARI, Math.min(132, tachi(sc) + 8 - 512)); // 足もとが、せりふの窓（上のはし 512）に隠れないように
let up = 0;
let yoru = false; // 話しはじめと終わりに、立つ所へ寄っているあいだ
// 絵の余りより大きくずらした時は、いちばん下の地面を折り返して、すき間をうめる
function orikaesu(c, el) {
  const n = Math.round((up - AMARI) * dpr);
  if (n <= 0 || s.mode !== "scene") return;
  const y = el.height - n; // 絵の下のはし（画面の高さ720のうち）
  c.save();
  c.setTransform(1, 0, 0, -1, 0, 2 * y);
  c.drawImage(el, 0, y - n, el.width, n, 0, y - n, el.width, n);
  c.restore();
}
function drawWorld(era, c = ctx) {
  // era が今と違うとき（flash）は、同じ場所のその時代を見せる
  if (s.mode === "map" || era !== s.era) {
    if (s.mode === "scene") {
      const place = PLACES.find((p) => p.id === SCENES[s.sceneId].place);
      const other = place && place.scene[era] && SCENES[place.scene[era]];
      if (other) {
        const x = (s.x * other.width) / SCENES[s.sceneId].width;
        drawScene(c, s, other, time, [], x, false, [], true); // 札や名札は出さない（歪みの中の景色なので）
        return other.title;
      }
      // 入り江の外で、その時代の場面が無いとき（船ごと渡る光）は、いまの場面のまま
      if (place && place.far) {
        drawScene(c, s, SCENES[s.sceneId], time, [], s.x, false, [], true);
        return SCENES[s.sceneId].title;
      }
    }
    if (battle && s.mode === "map") {
      drawScene(c, s, SCENES.sea_past, time, [], 400, true);
      return SCENES.sea_past.title;
    }
    drawMap(c, s, era, time, era === s.era ? actors() : [], era === s.era ? roamView() : []);
    return "潮待の入り江";
  }
  const sc = SCENES[s.sceneId];
  drawScene(c, s, sc, time, actors(), s.x, !!battle, battle ? [] : roamView(), runner.busy || !!bag || !!watari || c !== ctx, sentouX());
  return sc.title;
}

function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, OX * dpr, 0); // 原点は、まんなかの枠（1280×720）の左上
  matsuE = false;
  if (screen === "title") {
    ui.drawTitle(ctx, time, savedExists, VERSION, ask, (c) => drawTitleArt(c, time, cleared), eveThere, ask === "fresh" && nokoru(storage));
    yose(-1, () => drawSndBtn(ctx, SND_TITLE));
    if (!ask) yose(1, () => ui.drawHikaeBtn(ctx, hikaeToki, hizuke(hikaeToki.t)));
    return;
  }
  if (roll) {
    roll.draw(ctx, time);
    if (gpUsed) drawPadUi();
    return;
  }
  watchScene();
  if (watari && watari.t < SHITAKU) {
    // 前の景色だけが見えている。新しい場面は、まだ描かない。
    // ただ、はじめて描く時は絵の用意に時間がかかるので、渦が動きだす前に、1度だけ下に描いておく（とちゅうで引っかからないように）
    if (!watari.shitagaki) {
      watari.shitagaki = true;
      ctx.save();
      drawWorld(s.era);
      ctx.restore();
    }
    egakuWatari(ctx, watari, W / 2, H / 2);
    return;
  }
  const flash =
    runner.view && runner.view.kind === "flash" ? runner.view : null;
  // ほかの時代が見える：輪がひらく → 見えている → 閉じる。閉じる時は、見えていた景色を控えてから、いまの景色を描く
  mie = flash && mieruMae() ? (mie && mie.view === flash ? mie : { view: flash, ura: false }) : null;
  if (mie && !mie.ura && mieNo(flash.t, flash.ms).ura) {
    ctx.save();
    utsusu(ctx, yoriIma());
    drawWorld(flash.era);
    setYori();
    ctx.restore();
    orikaesu(ctx, canvas);
    hikaeru(canvas, ...sentouGamen());
    mie.ura = true;
  }
  const era = mie && !mie.ura ? flash.era : s.era;
  ctx.save();
  utsusu(ctx, yoriIma());
  const title = drawWorld(era);
  setYori();
  ctx.restore();
  orikaesu(ctx, canvas);
  if (battle) {
    // 戦いのあいだは下に窓が出るので、場面を上へずらして地面を見せる
    ctx.save();
    battle.yoru(ctx);
    ctx.translate(0, -fightUp(s.mode === "scene" ? SCENES[s.sceneId] : null));
    drawWorld(era);
    ctx.restore();
  }
  drawMelt();
  for (const n of takeSnd()) sfx(n); // 場面の中の動き（butai.js）に合わせた音
  // 一枚絵（動く）。消えるときは場面へ溶ける
  const saying = runner.view && runner.view.kind === "say" ? runner.view : null;
  const movie = drawMovie(ctx, runner.pic, time, saying ? saying.text : "", s.flags, runner.view);
  ctx.globalAlpha = 1;
  // いちばん上に見えている絵が、まだ届いていないか（一枚絵・海の図のあいだは、後ろの場面を待たない）
  const ooi = !!runner.pic || !!sea || (!!s.seaAt && runner.busy);
  matsuE = runner.pic ? coming(runner.pic) && waitBg(ctx, time, kuraE) : !ooi && kurai(time);
  if (!matsuE) liftDark(ctx, time, kuraE);
  miete(!ooi);
  if (mie) {
    maeAri = false;
    egakuMie(ctx, flash.t, flash.ms, mukiOf(s.era, flash.era));
  } else if (flash) {
    // いまの時代のままの flash は、ただの光（雷など）
    const k = Math.min(1, flash.t / 300, (flash.ms - flash.t) / 300);
    ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - Math.max(0, k))})`;
    nuru(ctx);
  }
  if (watari) {
    egakuWatari(ctx, watari, ...sentouGamen());
    matsuJi(ctx, time, watari.t <= DERU ? (watari.machi - 1.2) / 0.6 : 0, 640); // 絵が届くのを、時の流れの中で待っている
    return; // 窓もボタンも、景色がほどけきってから
  }
  if (matsuE) return void (yomi && yomi.draw(ctx, time)); // 窓もボタンも、絵が届いてから
  const here = s.mode === "scene" ? SCENES[s.sceneId] : null;
  const eraName = era === s.era ? eraNameOf(here, ERA_NAME[era]) : ERA_NAME[era];
  const oou = bag || shop; // 画面いっぱいの窓を開いているあいだは、下の札やボタンを描かない
  if (!movie && !oou && !(mie && (mie.ura || mieNo(flash.t, flash.ms).ana < 1))) yose(-1, () => ui.drawLabel(ctx, `${eraName}　${title}`, VERSION));
  if (s.flags.watch && !runner.busy && !yomi && !oou) yose(1, () => ui.drawWatch(ctx, s, time, eraName));
  if (menuOpen) yose(1, () => ui.drawMenu(ctx, s));
  if (!runner.busy && !menuOpen && !yomi && !oou) {
    yose(-1, () => {
      drawBagBtn(ctx);
      drawTeamBtn(ctx, s);
      drawBeadBtn(ctx, s);
      drawMapBtn(ctx);
      drawSndBtn(ctx, SND_PLAY);
      drawYomiBtn(ctx, YOMI_BTN);
    });
  }
  if (battle) battle.draw(ctx, time);
  drawNami();
  // まんなかでの会話のあいだは、海の図を後ろに出したままにする
  if (sea) sea.draw(ctx, time);
  else if (s.seaAt && runner.busy) {
    if (!seaStill) seaStill = createSea(s);
    seaStill.draw(ctx, time, true);
  } else seaStill = null;
  if (oou) drawOou(oou);
  else oouMae = null;
  if (beat) beat.draw(ctx, time);
  if (saying) {
    // 終章の一枚絵（x_）の上では、せりふの窓を使う（だれが話しているか分かるように）
    if (movie && !(runner.pic && runner.pic.startsWith("x_"))) drawCaption(ctx, saying, time);
    else ui.drawSay(ctx, saying, time, !!movie);
    if (yomiMado()) drawYomiBtn(ctx, YOMI_SAY, true);
  }
  if (runner.view && runner.view.kind === "choice") ui.drawChoice(ctx, runner.view);
  if (yomi) yomi.draw(ctx, time);
  if (toast) ui.drawToast(ctx, toast.text);
  drawPadUi();
}

// 画面いっぱいの窓（店・もちもの・なかま・結び玉）。開く時は、下からふわっと出す
let oouMae = null;
let oouT = 0;
function drawOou(m) {
  if (m !== oouMae) {
    oouMae = m;
    oouT = time;
  }
  const k = Math.min(1, (time - oouT) / 0.18);
  if (k >= 1) return void m.draw(ctx, time);
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.75 * k;
  ctx.translate(0, 16 * (1 - k) * (1 - k));
  m.draw(ctx, time);
  ctx.restore();
}

// 「決定」の丸、指の十字キー、コントローラで選んでいる所の枠
function drawPadUi() {
  const a = yomi ? null : nearAct();
  if (a) {
    ctx.save();
    ctx.translate(HL, 0);
    ctx.fillStyle = "rgba(16,22,34,0.72)";
    ctx.beginPath();
    ctx.arc(ACT.x, ACT.y, ACT.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e8c56a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "28px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(a.label, ACT.x, ACT.y + 10);
    ctx.restore();
  }
  if (padTouch && screen === "play") {
    const d = padNow();
    const { cx, cy } = padTouch;
    const L = 78;
    const Wd = 46;
    ctx.fillStyle = "rgba(16,22,34,0.45)";
    ctx.beginPath();
    ctx.roundRect(cx - L, cy - Wd / 2, L * 2, Wd, 12);
    ctx.roundRect(cx - Wd / 2, cy - L, Wd, L * 2, 12);
    ctx.fill();
    ctx.fillStyle = "rgba(232,197,106,0.85)";
    if (d.x) {
      ctx.beginPath();
      ctx.roundRect(d.x > 0 ? cx + Wd / 2 : cx - L, cy - Wd / 2, L - Wd / 2, Wd, 12);
      ctx.fill();
    }
    if (d.y) {
      ctx.beginPath();
      ctx.roundRect(cx - Wd / 2, d.y > 0 ? cy + Wd / 2 : cy - L, Wd, L - Wd / 2, 12);
      ctx.fill();
    }
  }
  if (gpUsed) {
    const rects = focusRects();
    const r = rects[Math.min(focus, rects.length - 1)];
    if (r) {
      ctx.strokeStyle = "#ffe08a";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 14);
      ctx.stroke();
    }
  }
}

// コントローラで選べる所の一覧（いまの画面ぶん）
function focusRects() {
  if (screen === "title") {
    const b = ui.TITLE_BTN;
    if (ask) return [b.cont, b.fresh];
    return [savedExists && b.cont, b.fresh, eveThere && b.eve].filter(Boolean);
  }
  if (yomi) return yomi.rects();
  if (watari || matsuE) return [];
  if (runner.busy) {
    if (battle) {
      // 負けたあとの「もう一度／引き返す」
      if (battle.battle.result === "lose") {
        const again = { x: W / 2 - 290, y: 336, w: 270, h: 56 };
        return battle.canLeave ? [again, { x: W / 2 + 20, y: 336, w: 270, h: 56 }] : [again];
      }
      const bt = battle.buttons();
      if (bt.length) return bt;
      const pk = battle.pick;
      const b = battle.battle;
      const box = (q, up) => ({ x: q.x - 60, y: q.y - up - 60, w: 120, h: 120 });
      if (pk && pk.side === "foe") return b.foes.map((f, i) => (f.hp > 0 ? box(battle.foePos(i), 50) : null)).filter(Boolean);
      if (pk) return b.heroes.map((h, k) => box(battle.heroPos(k), 60));
      return [];
    }
    if (roll) return roll.rects();
    if (shop) return shop.rects();
    if (sea) return sea.rects();
    if (runner.view && runner.view.kind === "choice") return runner.view.opts.map((o, i) => ui.choiceRect(runner.view, i));
    return [];
  }
  if (bag) return bag.rects ? bag.rects() : [];
  if (menuOpen) return ui.menuRects().map((b) => ({ ...b, x: b.x + HL }));
  return [];
}

// 読み返し。1枚絵の字幕のあいだは、絵をさえぎらないようにボタンを出さない
const yomiMado = () => !battle && !beat && !roll && !shop && !sea && !(runner.pic && !runner.pic.startsWith("x_"));
function bashoNa() {
  const sc = s.mode === "scene" ? SCENES[s.sceneId] : null;
  return `${eraNameOf(sc, ERA_NAME[s.era])}　${sc ? sc.title : "潮待の入り江"}`;
}
function akeYomi() {
  sfx("open");
  yomi = createYomi(kioku, s.flags);
  target = null;
  pending = null;
  route = [];
}
function tojiYomi() {
  sfx("close");
  yomi = null;
}

function press(px, py) {
  down(px, py, null);
  holding = false;
  holdId = null;
}

// 市販のコントローラを読む（つないでいなければ何もしない）
function pollPad() {
  let gp = null;
  const list = typeof navigator !== "undefined" && navigator.getGamepads ? navigator.getGamepads() : [];
  for (const g of list) if (g && g.connected) { gp = g; break; }
  const r = readPad(gp, gpPrev);
  gpPrev = r;
  gpDir = r.dir;
  if (!gp || hikaeMado) return;
  if (r.a || r.b || r.start || r.bag || r.team || r.bead || r.tap.x || r.tap.y) gpUsed = true;
  if (yomi) {
    if (r.held.y && !yomi.mae) yomi.scroll(-r.held.y * 14);
    if (r.b || r.yomi || (r.a && yomi.mae)) return void tojiYomi();
  } else if (r.yomi && screen === "play" && !watari && !matsuE && !menuOpen && !bag && (!runner.busy || (runner.view && runner.view.kind === "say" && yomiMado()))) return void akeYomi();
  const rects = focusRects();
  const key = [screen, yomi ? "yomi" + yomi.men : "", battle ? battle.page + (battle.pick ? "p" : "") + (battle.battle.result || "") : "", menuOpen, runner.view ? runner.view.kind : "", bag ? "bag" : shop ? "shop" : sea ? "sea" : rects.length].join("/");
  if (key !== focusKey) {
    focusKey = key;
    focus = 0;
  }
  if (rects.length) {
    if (r.tap.x || r.tap.y) focus = nextFocus(rects, focus, r.tap);
    if (r.a) {
      const m = rects[Math.min(focus, rects.length - 1)];
      press(m.x + m.w / 2, m.y + m.h / 2);
      focus = atoFocus(rects, focusRects(), Math.min(focus, rects.length - 1));
    } else if (r.b) {
      if (yomi) tojiYomi();
      else if (bag) {
        bag = null;
        sfx("close");
        save();
      } else if (shop) press(CLOSE.x + CLOSE.w / 2, CLOSE.y + CLOSE.h / 2);
      else if (menuOpen) menuOpen = false;
      else if (battle) battle.tap(4, 4);
      else if (ask) ask = null;
    }
    return;
  }
  if (watari && r.a) watari.isogu();
  if (screen !== "play" || watari || matsuE || yomi) return;
  if (runner.busy) {
    if (r.a && !shop && !sea) press(640, 300); // セリフを送る・戦いの知らせを閉じる
    return;
  }
  if (bag) return;
  // 上のボタン＝もちもの、L＝なかま、R＝結び玉
  if (r.bag || (r.team && hasReserve(s)) || (r.bead && hasBeads(s))) {
    sfx("open");
    bag = r.bag ? createBag(s) : r.team ? createTeam(s) : createBeads(s);
    target = null;
    pending = null;
    return;
  }
  if (r.a) {
    const a = nearAct();
    if (a) {
      sfx("ok");
      doAct(a);
    }
  } else if (r.start && s.flags.watch) {
    sfx("open");
    menuOpen = true;
    target = null;
    pending = null;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); // コマの時刻は、前より少し早いことがある
  last = now;
  // 先に次のコマを頼んでおく。途中で何か落ちても、画面が止まったままにならない
  requestAnimationFrame(frame);
  try {
    pollPad();
    update(dt);
    draw();
  } catch (err) {
    console.error(err);
  }
}
requestAnimationFrame(frame);
checkUpdate(() => screen === "title" && !ask && !hikaeMado); // 読み直してよいのは、題の画面で何も開いていない時だけ
want("title"); // 題の絵を、いちばん先に
if (savedExists) {
  // つづきの場面の絵を、題の画面のうちに読んでおく
  const q = loadFrom(storage);
  if (q && q.mode === "scene") wantBg(bgOf(SCENES[q.sceneId], q.flags));
}
loadArt();
loadMovies();
loadSound();

// 確認用（自動の通し確認で使う）
window.__toki = {
  start: (ev) => runner.start(ev),
  get view() {
    return runner.view;
  },
  tap: () => runner.tap(),
  sound: () => soundState(),
  soundTap: () => soundTap(),
  heard: () => soundHeard(),
  choose: (i) => runner.choose(i),
  get state() {
    return s;
  },
  get busy() {
    return runner.busy;
  },
  get screen() {
    return screen;
  },
  get battle() {
    return battle;
  },
  get bag() {
    return bag;
  },
  get shop() {
    return shop;
  },
  get beat() {
    return beat;
  },
  get roll() {
    return roll;
  },
  get matsuE() {
    return matsuE;
  },
  get watari() {
    return watari;
  },
  get pic() {
    return runner.pic;
  },
  get menuOpen() {
    return menuOpen;
  },
  get roamers() {
    return s ? mure.mieru(s) : [];
  },
  objs: () =>
    s.mode === "scene"
      ? visibleObjs(SCENES[s.sceneId], s.flags).map((o) => o.id)
      : [],
  exits: () =>
    s.mode === "scene"
      ? visibleExits(SCENES[s.sceneId], s.flags).map((e) => e.to)
      : [],
  cam: () => (s.mode === "scene" ? sceneCam(SCENES[s.sceneId], s.x) : 0),
  haba: () => ({ OX, HL, dpr }),
  time: () => time,
  yori: () => yoriIma(),
  yoriX, // 点検用。その名の人が、いまどこにいるか（いなければ null）
  lead0: () => setLead((lead = 0)), // 点検で場面を入れ替える時に、画面のずらしを持ちこさない
};
