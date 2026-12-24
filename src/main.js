import { newState, ERA_NAME } from "./state.js";
import { saveTo, loadFrom, hasSave } from "./save.js";
import { SCENES } from "./data/scenes.js";
import { PLACES, SEA_ROAM, W, H } from "./data/world.js";
import { EVENTS } from "./data/script.js";
import { placeAt, nearestWalkable, findPath, afloat } from "./overworld.js";
import { spawn, alive, stepScene, stepMap } from "./roam.js";
import { BATTLES } from "./battle.js";
import { canSwitch, switchEra, WHY_TEXT, MAP_ERAS } from "./era.js";
import { createRunner } from "./events.js";
import {
  nearObj,
  nearExit,
  clampToBand,
  enterEvent,
  visibleObjs,
  visibleExits,
  hiddenIds,
  isHush,
  isQuiet,
} from "./scene.js";
import { drawMap, drawScene, sceneCam, setLead, CHARA } from "./render.js";
import * as ui from "./ui.js";
import { VERSION, checkUpdate } from "./update.js";
import { createSession } from "./battleui.js";
import { loadArt } from "./art.js";
import { loadMovies, drawMovie, drawTitleArt, drawCaption } from "./opening.js";
import { createBag, createShop, hitBagBtn, drawBagBtn } from "./menu.js";
import { createTeam, hitTeamBtn, drawTeamBtn, hasReserve } from "./team.js";
import { createBeads, hitBeadBtn, drawBeadBtn, hasBeads } from "./beads.js";
import { createSea } from "./sea.js";
import { unlock, loadSound, sfx, setBgm, setAmb, setHush, updateSound, preload, pinBgm, toggleMute, isMuted, soundState, soundTap, soundHeard } from "./sound.js";
import { bgmFor, ambFor, battleTune, songsIn, voiceOf } from "./data/tunes.js";
import { dir8, nextFocus, readPad, DEAD } from "./pad.js";
import { KOKORO_OPEN } from "./data/kokoro.js";
import { CH8_OPEN } from "./data/ch8.js";

// 音を消す・鳴らすボタン（タイトルは右上、遊んでいるあいだは「もちもの」の右）
const SND_TITLE = { x: W - 108, y: 24, w: 84, h: 54 };
const SND_PLAY = { x: 184, y: 76, w: 84, h: 50 };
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
    return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } };
  }
}
const storage = getStorage();
const GUARD = {
  guardMs: 280,
  typing: true,
  snd: (name, force) => sfx(name, { force }),
  begin: (cmds) => preload(...songsIn(cmds, s.flags, (id) => (BATTLES[id] ? BATTLES[id].rec : 0))),
};

let s = newState();
let runner = createRunner(s, GUARD);
let savedExists = hasSave(storage);
let confirmFresh = false; // 「はじめから」の確かめ
let holdId = null; // 早歩きに使っている指
let screen = "title";
let target = null; // {x,y}
let pending = null; // {obj}|{exit}|{place}
let route = []; // 全体図で、これから通る点
let menuOpen = false;
let toast = null; // {text, t}
let fade = null; // {t, dur}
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
let sea = null; // 内海の図を開いているあいだ
let seaStill = null; // 会話の後ろに出す、動かない海の図
let roamers = []; // いまの場面を歩いている敵
let roamKey = "";
// 負けたときに「引き返す」を選べる、調べて始まる戦い（戦いの後にしか旗が立たない出来事）
const LEAVE_OK = new Set(["kogashira", "nushi", "kure", "mio_kui", "kagiban", "funakui", "kagenui", "hainushi", "kuzurenushi", "izuminushi", "uronushi", "tsuribikui", "hari_nushi", "kane_hari"]);
let fighting = null; // 触れて戦っている相手
let safeT = 0; // この時間は敵が寄ってこない（入った直後・勝った直後）
let face = 1; // 向き
let leftFight = false; // 負けて引き返した

function syncRoam() {
  const key = s.mode + "/" + s.sceneId + "/" + s.era;
  if (key === roamKey) return;
  roamKey = key;
  roamers = spawn(s.mode === "scene" ? SCENES[s.sceneId].roam : SEA_ROAM[s.era]);
  fighting = null;
  safeT = 1.2;
}
const isAfloat = () => s.mode === "map" && afloat(s.era, s.flags, s.x, s.y);
const partyLv = () => Math.max(1, ...s.team.map((id) => (s.heroes[id] ? s.heroes[id].lv : 1)));
function roamView() {
  const lv = partyLv();
  return alive(roamers, s.flags).map((r) => {
    const rec = (BATTLES[r.battle] && BATTLES[r.battle].rec) || 0;
    return { ...r, rec, hard: rec > lv + 1 };
  });
}

function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * scale) + "px";
  canvas.style.height = Math.floor(H * scale) + "px";
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  snap.width = canvas.width;
  snap.height = canvas.height;
}
window.addEventListener("resize", resize);
window.addEventListener("orientationchange", resize);
resize();

function toLogical(ev) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((ev.clientX - r.left) * W) / r.width,
    y: ((ev.clientY - r.top) * H) / r.height,
  };
}

function save() {
  if (saveTo(storage, s)) savedExists = true;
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

// 場面や時代に着いた直後に呼ぶ：保存し、入ったときの出来事を起こす
function afterArrive(keepTrail = false) {
  if (keepTrail) {
    route = [];
    target = null;
    pending = null;
    moving = false;
  } else resetTrail();
  save();
  if (s.mode === "scene") {
    const ev = enterEvent(SCENES[s.sceneId], s.flags);
    if (ev) runner.start(EVENTS[ev]);
  }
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
  roamKey = "";
  afterArrive();
}

// 場面の中から、全体図へひと押しで戻るボタン（入り江の外の土地には全体図が無いので出さない）
function mapBtn() {
  if (!s || s.mode !== "scene") return null;
  const sc = SCENES[s.sceneId];
  const place = sc && PLACES.find((p) => p.id === sc.place);
  if (!place || place.far || !MAP_ERAS.includes(sc.era)) return null; // 20年前の入り江にも、全体図は無い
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
  sctx.setTransform(1, 0, 0, 1, 0, 0);
  sctx.drawImage(canvas, 0, 0);
  switchEra(s, era);
  sfx("era");
  fade = { t: 0, dur: 0.8 };
  menuOpen = false;
  afterArrive();
}

function begin(fresh) {
  s = fresh ? newState() : loadFrom(storage);
  // 心残り（寄り道）が開いている版かどうか。版が変われば付け直す
  if (KOKORO_OPEN) s.flags.kokoro = true;
  else delete s.flags.kokoro;
  if (CH8_OPEN) s.flags.ch8 = true;
  else delete s.flags.ch8;
  // 7: 地形が変わった後の古い記録でも、立てる所から始める
  if (s.mode === "map") {
    const p = nearestWalkable(s.era, s.flags, s.x, s.y);
    s.x = p.x;
    s.y = p.y;
  }
  runner = createRunner(s, GUARD);
  confirmFresh = false;
  battle = null;
  bag = null;
  shop = null;
  sea = null;
  screen = "play";
  menuOpen = false;
  wasBusy = false;
  fade = null;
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
    if (inBtn(SND_TITLE, px, py)) {
      toggleMute();
      sfx("ok");
      return;
    }
    sfx("ok");
    if (confirmFresh) {
      if (ui.hitBtn(ui.TITLE_BTN.cont, px, py)) begin(true);
      else confirmFresh = false;
    } else if (savedExists && ui.hitBtn(ui.TITLE_BTN.cont, px, py)) begin(false);
    else if (ui.hitBtn(ui.TITLE_BTN.fresh, px, py)) {
      if (savedExists) confirmFresh = true;
      else begin(true);
    }
    return;
  }
  if (fade) return;
  if (runner.busy) {
    if (battle) battle.tap(px, py);
    else if (shop) shop.tap(px, py);
    else if (sea) sea.tap(px, py);
    else if (runner.view && runner.view.kind === "choice") {
      const i = ui.hitChoice(runner.view, px, py);
      if (i >= 0) {
        sfx("ok");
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
    const era = ui.hitMenu(px, py);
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
  if (inBtn(SND_PLAY, px, py)) {
    toggleMute();
    sfx("ok");
    return;
  }
  if (hitBeadBtn(s, px, py)) {
    sfx("open");
    bag = createBeads(s);
    target = null;
    pending = null;
    return;
  }
  if (hitTeamBtn(s, px, py)) {
    sfx("open");
    bag = createTeam(s);
    target = null;
    pending = null;
    return;
  }
  const mb = mapBtn();
  if (mb && px >= mb.x && px <= mb.x + mb.w && py >= mb.y && py <= mb.y + mb.h) {
    target = null;
    pending = null;
    exitTo({ to: "map" });
    return;
  }
  if (hitBagBtn(px, py)) {
    sfx("open");
    bag = createBag(s);
    target = null;
    pending = null;
    return;
  }
  if (s.flags.watch && ui.hitWatch(px, py)) {
    sfx("open");
    menuOpen = true;
    target = null;
    pending = null;
    return;
  }
  const act = nearAct();
  if (act && Math.hypot(px - ACT.x, py - ACT.y) <= ACT.r + 6) {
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
  const wx = px + sceneCam(sc, s.x);
  return !!((py > 330 && nearObj(sc, s.flags, wx, 70)) || (py > 300 && nearExit(sc, s.flags, wx, 110)));
}

// いま「決定」で起きること。近くに何も無ければ null
function nearAct() {
  if (screen !== "play" || runner.busy || fade || menuOpen || bag || battle || shop || sea) return null;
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
  const t = clampToBand(sc, holdX + sceneCam(sc, s.x), holdY, s.flags);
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
  time += dt;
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
    over: runner.bgm,
    pic: runner.pic,
    quiet: here && isQuiet(here, s.flags),
    sceneId: here ? s.sceneId : null,
    map: s.mode === "map",
    sea: !!sea || (!!s.seaAt && runner.busy),
    era: s.era,
    flags: s.flags,
  };
  setBgm(bgmFor(q));
  setAmb(ambFor(q));
  updateSound();
  if (toast && (toast.t -= dt) <= 0) toast = null;
  if (screen !== "play") return;
  if (fade && (fade.t += dt) >= fade.dur) fade = null;
  runner.tick(dt * 1000);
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
    }
    battle.update(dt * 1000);
    if (battle.done === "win" || battle.done === "leave") {
      leftFight = battle.done === "leave";
      battle = null;
      // 調べて始まる強い相手から引き返したときは、出来事ごとやめる（倒したことにしない）
      if (leftFight && !fighting) {
        leftFight = false;
        runner.abort();
      } else runner.resolve("win");
    }
  } else battle = null;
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
  if (wasBusy && !runner.busy) {
    wasBusy = false;
    if (fighting) {
      if (!leftFight) fighting.dead = true;
      fighting = null;
      safeT = leftFight ? 3.5 : 1.5;
      leftFight = false;
    }
    const key = s.mode + "/" + s.sceneId + "/" + s.era;
    afterArrive(key === busyKey);
  }
  if (runner.busy && !wasBusy) busyKey = s.mode + "/" + s.sceneId + "/" + s.era;
  wasBusy = runner.busy;
  if (runner.busy || fade || menuOpen || bag) {
    moving = false;
    return;
  }
  syncRoam();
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
  trail.unshift({ x: s.x, y: s.y });
  if (trail.length > 80) trail.length = 80;
}

function actors() {
  const gap = s.mode === "map" ? 10 : 20;
  const list = [];
  if (battle) return list; // 戦闘中は battleui が描く
  if (isAfloat()) return [{ x: s.x, y: s.y, boat: true, dir: face, moving }];
  const away = s.mode === "scene" ? hiddenIds(SCENES[s.sceneId], s.flags) : [];
  s.team.filter((id) => !away.includes(id)).forEach((id, i) => {
    const p =
      i === 0
        ? s
        : (trail.length > i * gap ? trail[i * gap] : null) || {
            x: s.x - i * (s.mode === "map" ? 14 : 60),
            y: s.y,
          };
    list.push({ x: p.x, y: p.y, color: CHARA[id] || "#888", moving, id, dir: face });
  });
  return list.reverse();
}

function drawWorld(era) {
  // era が今と違うとき（flash）は、同じ場所のその時代を見せる
  if (s.mode === "map" || era !== s.era) {
    if (s.mode === "scene") {
      const place = PLACES.find((p) => p.id === SCENES[s.sceneId].place);
      const other = place && place.scene[era] && SCENES[place.scene[era]];
      if (other) {
        const x = (s.x * other.width) / SCENES[s.sceneId].width;
        drawScene(ctx, s, other, time, [], x);
        return other.title;
      }
      // 入り江の外で、その時代の場面が無いとき（船ごと渡る光）は、いまの場面のまま
      if (place && place.far) {
        drawScene(ctx, s, SCENES[s.sceneId], time, [], s.x);
        return SCENES[s.sceneId].title;
      }
    }
    if (battle && s.mode === "map") {
      drawScene(ctx, s, SCENES.sea_past, time, [], 400, true);
      return SCENES.sea_past.title;
    }
    drawMap(ctx, s, era, time, era === s.era ? actors() : [], era === s.era ? roamView() : []);
    return "潮待の入り江";
  }
  const sc = SCENES[s.sceneId];
  drawScene(ctx, s, sc, time, actors(), s.x, !!battle, battle ? [] : roamView());
  return sc.title;
}

function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (screen === "title") {
    ui.drawTitle(ctx, time, savedExists, VERSION, confirmFresh, (c) => drawTitleArt(c, time));
    drawSndBtn(ctx, SND_TITLE);
    return;
  }
  const flash =
    runner.view && runner.view.kind === "flash" ? runner.view : null;
  const era = flash ? flash.era : s.era;
  const title = drawWorld(era);
  if (battle) {
    // 戦いのあいだは下に窓が出るので、場面を上へずらして地面を見せる
    ctx.save();
    ctx.translate(0, -100);
    drawWorld(era);
    ctx.restore();
  }
  // 導入の一枚絵（動く）。消えるときは場面へ溶ける
  const movie = drawMovie(ctx, runner.pic, time);
  ctx.globalAlpha = 1;
  if (flash) {
    const k = Math.min(1, flash.t / 300, (flash.ms - flash.t) / 300);
    ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - Math.max(0, k))})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (fade) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1 - fade.t / fade.dur;
    ctx.drawImage(snap, 0, 0);
    ctx.restore();
    ctx.fillStyle = `rgba(140,210,240,${0.35 * Math.sin((fade.t / fade.dur) * Math.PI)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (!movie) ui.drawLabel(ctx, `${ERA_NAME[era]}　${title}`, VERSION);
  if (s.flags.watch && !runner.busy) ui.drawWatch(ctx, s, time);
  if (menuOpen) ui.drawMenu(ctx, s);
  if (!runner.busy && !menuOpen) {
    drawBagBtn(ctx);
    drawTeamBtn(ctx, s);
    drawBeadBtn(ctx, s);
    drawMapBtn(ctx);
    drawSndBtn(ctx, SND_PLAY);
  }
  if (battle) battle.draw(ctx, time);
  // まんなかでの会話のあいだは、海の図を後ろに出したままにする
  if (sea) sea.draw(ctx, time);
  else if (s.seaAt && runner.busy) {
    if (!seaStill) seaStill = createSea(s);
    seaStill.draw(ctx, time, true);
  } else seaStill = null;
  if (shop) shop.draw(ctx, time);
  if (bag) bag.draw(ctx, time);
  if (runner.view && runner.view.kind === "say") {
    if (movie) drawCaption(ctx, runner.view, time);
    else ui.drawSay(ctx, runner.view, time);
  }
  if (runner.view && runner.view.kind === "choice") ui.drawChoice(ctx, runner.view);
  if (toast) ui.drawToast(ctx, toast.text);
  drawPadUi();
}

// 「決定」の丸、指の十字キー、コントローラで選んでいる所の枠
function drawPadUi() {
  const a = nearAct();
  if (a) {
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
    return confirmFresh || savedExists ? [b.cont, b.fresh] : [b.fresh];
  }
  if (fade) return [];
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
    if (shop) return shop.rects();
    if (sea) return sea.rects();
    if (runner.view && runner.view.kind === "choice") return runner.view.opts.map((o, i) => ui.choiceRect(runner.view, i));
    return [];
  }
  if (bag) return bag.rects ? bag.rects() : [];
  if (menuOpen) return ui.menuRects();
  return [];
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
  if (!gp) return;
  if (r.a || r.b || r.start || r.bag || r.team || r.bead || r.tap.x || r.tap.y) gpUsed = true;
  const rects = focusRects();
  const key = [screen, battle ? battle.page + (battle.pick ? "p" : "") + (battle.battle.result || "") : "", menuOpen, runner.view ? runner.view.kind : "", bag ? "bag" : shop ? "shop" : sea ? "sea" : rects.length].join("/");
  if (key !== focusKey) {
    focusKey = key;
    focus = 0;
  }
  if (rects.length) {
    if (r.tap.x || r.tap.y) focus = nextFocus(rects, focus, r.tap);
    if (r.a) {
      const m = rects[Math.min(focus, rects.length - 1)];
      press(m.x + m.w / 2, m.y + m.h / 2);
    } else if (r.b) {
      if (bag) {
        bag = null;
        sfx("close");
        save();
      } else if (shop) press(W - 107, 51);
      else if (menuOpen) menuOpen = false;
      else if (battle) battle.tap(4, 4);
      else if (confirmFresh) confirmFresh = false;
    }
    return;
  }
  if (screen !== "play" || fade) return;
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
  const dt = Math.min(0.05, (now - last) / 1000);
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
checkUpdate();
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
  get menuOpen() {
    return menuOpen;
  },
  get roamers() {
    return roamers;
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
};
