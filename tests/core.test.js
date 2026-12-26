import { test as t } from "node:test";
import assert from "node:assert/strict";
import { test } from "../src/cond.js";
import { newState, visit, join, addItem, setFlag } from "../src/state.js";
import { serialize, deserialize, saveTo, loadFrom, KEY } from "../src/save.js";
import {
  walkable,
  stepToward,
  placeAt,
  nearestWalkable,
} from "../src/overworld.js";
import { canSwitch, switchEra, MAP_ERAS } from "../src/era.js";
import { createRunner, KNOWN } from "../src/events.js";
import { EVENTS } from "../src/data/script.js";
import { SCENES } from "../src/data/scenes.js";
import { PLACES } from "../src/data/world.js";
import { nearObj, nearExit, clampToBand, enterEvent, visibleObjs } from "../src/scene.js";
import { HAVE, LATER } from "../src/art.js";

t("cond", () => {
  assert.equal(test(undefined, {}), true);
  assert.equal(test("a", { a: true }), true);
  assert.equal(test("a", {}), false);
  assert.equal(test({ not: "a" }, {}), true);
  assert.equal(test({ all: ["a", { not: "b" }] }, { a: true }), true);
  assert.equal(test({ all: ["a", { not: "b" }] }, { a: true, b: true }), false);
  assert.equal(test({ any: ["a", "b"] }, { b: true }), true);
  assert.equal(test({ any: [{ all: ["a", "b"] }] }, { b: true }), false);
  assert.equal(test({ weird: 1 }, {}), false);
  assert.equal(test(42, {}), false);
});

t("state", () => {
  const s = newState();
  assert.equal(s.era, "now");
  assert.equal(s.sceneId, "home_now");
  assert.deepEqual(s.visited, ["now"]);
  visit(s, "past");
  visit(s, "past");
  visit(s, "nope");
  assert.deepEqual(s.visited, ["now", "past"]);
  join(s, "sayo");
  join(s, "sayo");
  assert.deepEqual(s.party, ["nagi", "sayo"]);
  addItem(s, "acorn", 1);
  assert.equal(s.items.acorn, 1);
});

t("save: 往復と壊れたデータ", () => {
  const s = newState();
  setFlag(s, "pile");
  assert.deepEqual(deserialize(serialize(s)), s);
  const fresh = newState();
  for (const bad of [
    "{{{",
    "null",
    '{"v":99}',
    "[]",
    "",
    JSON.stringify({ ...s, era: "xxx" }),
    JSON.stringify({ ...s, sceneId: "nowhere" }),
    JSON.stringify({ ...s, x: null }),
    JSON.stringify({ ...s, era: "past" }),
  ]) {
    assert.deepEqual(deserialize(bad), fresh, bad);
  }
  const throwing = {
    getItem() {
      throw new Error("x");
    },
    setItem() {
      throw new Error("x");
    },
  };
  assert.deepEqual(loadFrom(throwing), fresh);
  assert.equal(saveTo(throwing, s), false);
  const mem = {
    m: {},
    getItem(k) {
      return this.m[k] ?? null;
    },
    setItem(k, v) {
      this.m[k] = v;
    },
  };
  saveTo(mem, s);
  assert.ok(mem.m[KEY]);
  assert.deepEqual(loadFrom(mem), s);
});

t("全体図: 歩ける所", () => {
  assert.equal(walkable("now", {}, 650, 375), false);
  assert.equal(walkable("now", { pile: true }, 650, 375), true);
  assert.equal(walkable("past", { pile: true }, 650, 375), false);
  assert.equal(walkable("dusk", {}, 650, 375), true);
  assert.equal(walkable("now", {}, -5, 300), false);
  assert.equal(walkable("now", {}, NaN, 300), false);
  // 入り江の外の土地（far）は全体図に無いので除く
  // 20年前の入り江には全体図が無い（浜から渡り、出口を伝って歩く）ので、全体図のある時代だけを見る
  for (const p of PLACES.filter((q) => !q.far))
    for (const era of Object.keys(p.scene).filter((e) => MAP_ERAS.includes(e)))
      assert.equal(walkable(era, {}, p.x, p.y), true, p.id + era);
});

t("全体図: 歩けない所へ向かっても固まらない", () => {
  for (const target of [
    { x: 1000, y: 300 },
    { x: -500, y: -500 },
    { x: 650, y: 375 },
  ]) {
    let pos = { x: 300, y: 300 };
    let arrived = false;
    for (let i = 0; i < 400 && !arrived; i++) {
      const r = stepToward("now", {}, pos, target, 6);
      pos = { x: r.x, y: r.y };
      arrived = r.arrived;
      assert.ok(Number.isFinite(pos.x) && Number.isFinite(pos.y));
      assert.ok(walkable("now", {}, pos.x, pos.y));
    }
    assert.equal(arrived, true);
    assert.ok(pos.x < 560);
  }
  // 橋があれば渡れる
  let pos = { x: 480, y: 375 };
  for (let i = 0; i < 400; i++) {
    const r = stepToward("now", { pile: true }, pos, { x: 900, y: 375 }, 6);
    pos = r;
    if (r.arrived) break;
  }
  assert.ok(pos.x > 880);
});

t("全体図: 場所", () => {
  assert.equal(placeAt("now", {}, 160, 520).id, "home");
  assert.equal(placeAt("past", {}, 160, 520), null);
  assert.equal(placeAt("now", {}, 600, 600), null);
  assert.equal(placeAt("past", {}, 440, 480).id, "port");
});

t("時代: 渡れる条件", () => {
  const s = newState();
  assert.equal(canSwitch(s, "past").why, "nowatch");
  setFlag(s, "watch");
  assert.equal(canSwitch(s, "past").why, "unvisited");
  visit(s, "past");
  assert.equal(canSwitch(s, "past").why, "indoor"); // home_now は屋内
  assert.equal(canSwitch(s, "now").why, "same");
  s.sceneId = "hill_now";
  assert.equal(canSwitch(s, "past").ok, true);
  assert.equal(canSwitch(s, "dusk").why, "unvisited");
  assert.equal(canSwitch(s, "zzz").why, "unvisited");
});

t("時代: 出た先は立てる所", () => {
  const s = newState();
  s.mode = "map";
  s.sceneId = null;
  s.era = "dusk";
  s.x = 650;
  s.y = 375;
  switchEra(s, "now");
  assert.equal(s.era, "now");
  assert.ok(walkable("now", s.flags, s.x, s.y));
  const b = newState();
  Object.assign(b, {
    mode: "map",
    sceneId: null,
    era: "now",
    x: 650,
    y: 375,
    flags: { pile: true },
  });
  switchEra(b, "past");
  assert.ok(walkable("past", b.flags, b.x, b.y));
});

t("時代: 場面から場面へ／場面が無ければ全体図へ", () => {
  const s = newState();
  Object.assign(s, { sceneId: "hill_now", x: 900, y: 600 });
  switchEra(s, "past");
  assert.equal(s.sceneId, "hill_past");
  // 幅のちがう場面へは、同じ割合の位置へ移る
  assert.ok(Math.abs(s.x - (900 * SCENES.hill_past.width) / SCENES.hill_now.width) <= 1);
  const p = newState();
  Object.assign(p, {
    sceneId: "shrine_now",
    x: 500,
    y: 600,
    flags: { pile: true },
  });
  switchEra(p, "past");
  assert.equal(p.mode, "map");
  assert.equal(p.era, "past");
  assert.ok(walkable("past", p.flags, p.x, p.y));
  assert.deepEqual(deserialize(serialize(p)), p);
});

t("出来事: 進み方", () => {
  const s = newState();
  const r = createRunner(s);
  assert.equal(r.start([]), false);
  assert.equal(r.busy, false);
  r.start([
    ["say", "a", "1"],
    ["flag", "f"],
    ["join", "sayo"],
    ["item", "acorn", 2],
    ["visit", "past"],
    ["say", "a", "2"],
  ]);
  assert.equal(r.view.text, "1");
  assert.equal(s.flags.f, undefined);
  assert.equal(r.start([["flag", "zzz"]]), false); // busy 中は無視
  r.tap();
  assert.equal(r.view.text, "2");
  assert.equal(s.flags.f, true);
  assert.deepEqual(s.party, ["nagi", "sayo"]);
  assert.equal(s.items.acorn, 2);
  assert.ok(s.visited.includes("past"));
  r.tap();
  assert.equal(r.busy, false);
  assert.equal(s.flags.zzz, undefined);
  r.tap(); // 終わったあとの tap で落ちない
});

t("出来事: if と flash", () => {
  const s = newState();
  const r = createRunner(s);
  r.start([
    ["if", "x", [["flag", "yes"]], [["flag", "no"]]],
    ["flash", "now", 1000],
    ["say", "", "after"],
  ]);
  assert.equal(s.flags.no, true);
  assert.equal(s.flags.yes, undefined);
  assert.equal(r.view.kind, "flash");
  for (let i = 0; i < 10; i++) r.tap();
  assert.equal(r.view.kind, "flash");
  r.tick(500);
  assert.equal(r.view.kind, "flash");
  r.tick(600);
  assert.equal(r.view.text, "after");
});

t("台本の点検", () => {
  const check = (cmds) => {
    for (const c of cmds) {
      assert.ok(KNOWN.includes(c[0]), "unknown " + c[0]);
      if (c[0] === "goto") assert.ok(SCENES[c[1]], c[1]);
      if (c[0] === "if") {
        check(c[2] || []);
        check(c[3] || []);
      }
    }
  };
  for (const id of Object.keys(EVENTS)) check(EVENTS[id]);
  for (const sc of Object.values(SCENES)) {
    assert.ok(
      PLACES.find((p) => p.id === sc.place),
      sc.id,
    );
    for (const o of sc.objs || []) assert.ok(EVENTS[o.event], o.event);
    for (const e of sc.enter || []) assert.ok(EVENTS[e.event], e.event);
    for (const e of sc.exits || [])
      assert.ok(e.to === "map" || SCENES[e.to], e.to);
  }
  for (const p of PLACES)
    for (const id of Object.values(p.scene)) assert.ok(SCENES[id], id);
});

// 話の中で人が来る・去る命令。いない人を動かしていないか、行き先と速さがおかしくないか
t("台本の点検：来る人・去る人", () => {
  const HERO = ["nagi", "sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura"];
  const iru = new Set(Object.values(SCENES).flatMap((sc) => [...(sc.objs || []), ...(sc.hito || [])].map((o) => o.id)));
  const E = new Set([...HAVE, ...LATER]);
  let n = 0;
  const ten = (p, where) => {
    if (p == null || p === "@") return;
    const [x, y] = Array.isArray(p) ? p : [p];
    assert.ok(x >= -160 && x <= 3260, `${where} x=${x}`);
    if (y != null) assert.ok(y >= 190 && y <= 740, `${where} y=${y}`); // いちばん高い所＝8章の地下の、階段の上
  };
  const e = (name) => E.has(name);
  const check = (cmds, ev, kita) => {
    for (const c of cmds) {
      if (c[0] === "if") for (const q of [c[2], c[3]]) check(q || [], ev, new Set(kita));
      if (c[0] === "choice") for (const q of c[2]) check(q[1], ev, new Set(kita));
      if (!["come", "leave", "hide"].includes(c[0])) continue;
      n += 1;
      const where = `${ev} ${JSON.stringify(c)}`;
      const [k, id] = c;
      const [from, to, v, plus] = k === "come" ? [c[2], c[3], c[4], c[5]] : [null, c[2], c[3], c[4]];
      const q = plus || {};
      if (id[0] === "@") assert.ok(HERO.includes(id.slice(1)), where);
      else assert.ok(iru.has(id) || kita.has(id) || q.art, `いない人 ${where}`);
      if (q.art) kita.add(id);
      for (const a of [q.art, q.ato]) if (a && a !== "moto") assert.ok(e(a), `絵が無い ${a} ${where}`);
      for (const p of [from, to, ...(q.kei || []), ...(q.tsugi ? (Array.isArray(q.tsugi[0]) ? q.tsugi : [q.tsugi]) : []), ...(q.migi ? [q.migi[0], q.migi[1]] : []), ...(q.kage ? [q.kage] : [])]) ten(p, where);
      if (v != null) assert.ok(v > 0 && v <= 420, `速さ ${where}`);
      for (const w of ["wait", "tome"]) if (q[w] != null) assert.ok(q[w] >= 0 && q[w] < 20, where);
    }
  };
  for (const id of Object.keys(EVENTS)) check(EVENTS[id], id, new Set());
  assert.ok(n > 100, `数えた命令 ${n}`);
});

t("台本: 最初から社の実まで通る", () => {
  const s = newState();
  const r = createRunner(s);
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 400 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false);
  };
  const has = (sceneId, objId) =>
    !!nearObj(
      SCENES[sceneId],
      s.flags,
      SCENES[sceneId].objs.find((o) => o.id === objId).x,
      1,
    );
  assert.equal(enterEvent(SCENES.home_now, s.flags), "intro");
  run("intro");
  assert.equal(enterEvent(SCENES.home_now, s.flags), null);
  assert.equal(has("hill_now", "lhdoor"), true);
  run("lhdoor");
  assert.equal(enterEvent(SCENES.home_now, s.flags), "gone");
  run("gone");
  assert.equal(has("home_now", "father"), false);
  run("sayo");
  assert.equal(s.flags.sayo, undefined); // 紐が無いと仲間にならない
  assert.equal(nearExit(SCENES.hill_now, s.flags, 1856), null);
  run("cord");
  run("sayo");
  assert.deepEqual(s.party, ["nagi", "sayo"]);
  assert.equal(nearExit(SCENES.hill_now, s.flags, 1856).to, "hillcellar_now");
  assert.equal(has("hillcellar_now", "gate"), false);
  run("watch");
  run("gate");
  assert.equal(s.sceneId, "hill_past");
  assert.equal(s.era, "past");
  assert.equal(enterEvent(SCENES.hill_past, s.flags), "arrived_past");
  run("arrived_past");
  assert.equal(has("port_past", "pilespot"), false);
  run("hayase");
  assert.equal(s.items.cord, 1);
  run("pile");
  assert.equal(canSwitch(s, "now").ok, true);
  switchEra(s, "now");
  assert.equal(s.sceneId, "hill_now");
  assert.equal(walkable("now", s.flags, 650, 375), true);
  run("bridgefoot");
  run("acorn");
  assert.equal(s.items.acorn, 1);
  assert.equal(has("shrine_now", "acorn"), false);
});

t("場面の小物", () => {
  const sc = SCENES.home_now;
  assert.equal(nearObj(sc, {}, 1076), null); // 紐は gone まで出ない
  assert.equal(nearObj(sc, { gone: true }, 1076).id, "hook");
  assert.deepEqual(clampToBand(sc, -100, 0), { x: 40, y: sc.band[0] });
  assert.deepEqual(clampToBand(sc, 99999, 9999), {
    x: sc.width - 40,
    y: sc.band[1],
  });
  assert.equal(nearExit(sc, {}, 1290).to, "map");
});

t('全体図: 道を探して歩く（橋を回る）', () => {
  const end = (path) => path[path.length - 1];
  // 橋があれば、港から対岸の社まで道がつながる
  const a = findPath('now', { pile: true }, { x: 430, y: 522 }, { x: 1000, y: 260 });
  assert.ok(a.length >= 2);
  assert.ok(Math.hypot(end(a).x - 1000, end(a).y - 260) <= 2);
  for (const p of a) assert.ok(walkable('now', { pile: true }, p.x, p.y));
  // 橋が無ければ、西岸のいちばん近い所で止まる
  const b = findPath('now', {}, { x: 430, y: 522 }, { x: 1000, y: 260 });
  assert.ok(b.length >= 1);
  assert.ok(end(b).x < 560);
  for (const p of b) assert.ok(walkable('now', {}, p.x, p.y));
  // 海の真ん中・画面の外を押しても、落ちずに岸まで
  for (const target of [{ x: 650, y: 375 }, { x: -500, y: -500 }, { x: NaN, y: 5 }]) {
    const c = findPath('now', {}, { x: 300, y: 300 }, target);
    assert.ok(c.length >= 1);
    for (const p of c) assert.ok(Number.isFinite(p.x) && walkable('now', {}, p.x, p.y));
  }
  // 同じ所を押したら、その場
  const d = findPath('now', {}, { x: 300, y: 300 }, { x: 300, y: 300 });
  assert.ok(Math.hypot(end(d).x - 300, end(d).y - 300) <= 2);
});

import { findPath } from "../src/overworld.js";

t('出来事: 出た直後の押しでは送られない（読み飛ばし防止）', () => {
  const s = newState();
  const r = createRunner(s, { guardMs: 280 });
  r.start([['say', '', '1'], ['say', '', '2']]);
  r.tap();
  assert.equal(r.view.text, '1');
  r.tick(100);
  r.tap();
  assert.equal(r.view.text, '1');
  r.tick(200);
  r.tap();
  assert.equal(r.view.text, '2');
  r.tap(); // 2行目も出た直後は送られない
  assert.equal(r.busy, true);
  r.tick(300);
  r.tap();
  assert.equal(r.busy, false);
});

// ---- 戦闘 ----
import { createBattle, tick as btick, commands, act, HEROES, FOES, BATTLES, TRIO_NAME, duoName } from "../src/battle.js";

const seeded = (seed = 1) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

t("戦闘: ゲージがたまった人から命令でき、選ぶあいだ時間は止まる", () => {
  const b = createBattle(["nagi", "sayo"], "cellar", seeded());
  assert.equal(b.active, null);
  for (let i = 0; i < 100 && !b.active; i++) btick(b, 100);
  assert.equal(b.active, "sayo"); // 足の速いサヨが先
  const before = b.foes.map((f) => f.gauge);
  btick(b, 5000);
  assert.deepEqual(b.foes.map((f) => f.gauge), before);
  const hp = b.foes[0].hp;
  act(b, { type: "attack", target: 0 });
  assert.ok(b.foes[0].hp < hp);
  assert.equal(b.active, null);
  assert.equal(b.heroes.find((h) => h.id === "sayo").gauge, 0);
});

t("戦闘: わざ・2人技・3人技の出せる条件", () => {
  const b = createBattle(["nagi", "sayo", "hayase"], "scouts", seeded());
  for (const h of b.heroes) h.gauge = 100;
  btick(b, 1);
  let c = commands(b);
  assert.equal(c.trio, false); // 潮位が足りない
  assert.equal(c.duo.length, 2);
  b.tide = 100;
  c = commands(b);
  assert.equal(c.trio, true);
  assert.equal(typeof TRIO_NAME, "string");
  assert.equal(duoName("nagi", "sayo"), duoName("sayo", "nagi"));
  const total = () => b.foes.reduce((n, f) => n + f.hp, 0);
  const t0 = total();
  act(b, { type: "trio" });
  assert.ok(total() < t0);
  assert.equal(b.tide, 0);
  assert.ok(b.heroes.every((h) => h.gauge === 0));
  // 1人倒れていると3人技は出せない
  for (const h of b.heroes) h.gauge = 100;
  b.tide = 100;
  b.heroes[2].hp = 0;
  b.active = null;
  btick(b, 1);
  assert.equal(commands(b).trio, false);
});

t("戦闘: 満ち旗は立て直し、しぶきは人に強くハミに弱い", () => {
  const b = createBattle(["nagi", "sayo", "hayase"], "scouts", () => 0.5);
  b.heroes[0].hp = 10;
  b.active = "sayo";
  act(b, { type: "tech" });
  assert.ok(b.heroes[0].hp > 10);
  const human = createBattle(["hayase"], "scouts", () => 0.5);
  human.active = "hayase";
  act(human, { type: "tech" });
  const hami = createBattle(["hayase"], "cellar", () => 0.5);
  hami.active = "hayase";
  act(hami, { type: "tech" });
  const lost = (x) => x.foes[0].maxHp - x.foes[0].hp;
  assert.ok(lost(human) > lost(hami) * 2);
});

t("戦闘: ふつうに戦えば勝て、何もしなければ負ける", () => {
  for (const [party, id] of [
    [["nagi", "sayo"], "cellar"],
    [["nagi", "sayo", "hayase"], "scouts"],
  ]) {
    assert.ok(BATTLES[id].foes.every((f) => FOES[f]), id);
    assert.ok(party.every((p) => HEROES[p]));
    const b = createBattle(party, id, seeded(7));
    for (let i = 0; i < 20000 && !b.result; i++) {
      btick(b, 50);
      if (b.active) {
        const c = commands(b);
        const hurt = b.heroes.some((h) => h.hp > 0 && h.hp < h.maxHp * 0.5);
        const target = b.foes.findIndex((f) => f.hp > 0);
        if (c.trio) act(b, { type: "trio" });
        else if (b.active === "sayo" && hurt) act(b, { type: "tech" });
        // わざの力が尽きたら「たたかう」（鯱党の斥候を強くしたので、3回のしぶき打ちでは終わらなくなった）
        else if (b.active === "hayase" && c.techs[0].ok) act(b, { type: "tech" });
        else act(b, { type: "attack", target });
      }
    }
    assert.equal(b.result, "win", id);
    const idle = createBattle(party, id, seeded(7));
    for (let i = 0; i < 20000 && !idle.result; i++) {
      btick(idle, 50);
      if (idle.active) {
        idle.heroes.find((h) => h.id === idle.active).gauge = 0;
        idle.active = null;
      }
    }
    assert.equal(idle.result, "lose", id);
  }
});

t("出来事: battle は勝つまで先へ進まない", () => {
  const s = newState();
  const r = createRunner(s);
  r.start([["battle", "cellar"], ["flag", "won"]]);
  assert.equal(r.view.kind, "battle");
  assert.equal(r.view.id, "cellar");
  r.tap();
  r.tick(99999);
  assert.equal(s.flags.won, undefined);
  r.resolve("lose");
  assert.equal(r.view.kind, "battle");
  r.resolve("win");
  assert.equal(s.flags.won, true);
  assert.equal(r.busy, false);
});

// ---- 育ち・装備・道具・店 ----
import { newHero, statsOf, gainExp, expNeed, techsOf, buy, equipNext, useItem, restAll, GEAR, ITEMS, SHOPS, TECHS } from "../src/data/rpg.js";
import { settle } from "../src/battle.js";

t("育ち: 経験で Lv が上がり、強くなり、わざを覚え、全快する", () => {
  const st = newHero("nagi");
  const before = statsOf("nagi", st);
  assert.equal(techsOf("nagi", st.lv).length, 1);
  st.hp = 1;
  const up = gainExp("nagi", st, expNeed(1) + expNeed(2));
  assert.equal(st.lv, 3);
  assert.equal(up.levels, 2);
  assert.deepEqual(up.learned, ["一閃"]);
  const after = statsOf("nagi", st);
  assert.ok(after.atk > before.atk && after.maxHp > before.maxHp);
  assert.equal(st.hp, after.maxHp);
  assert.equal(techsOf("nagi", st.lv).length, 2);
  for (const id of Object.keys(TECHS)) assert.ok(TECHS[id].length >= 4, id);
});

t("店と装備: 買える・足りない・二重に買えない・付け替えで強くなる", () => {
  const s = newState();
  for (const shop of Object.values(SHOPS)) for (const k of shop.goods) assert.ok(GEAR[k] || ITEMS[k], k);
  s.gold = 150;
  assert.equal(buy(s, "hakuto1"), "ok");
  assert.equal(s.gold, 30);
  assert.equal(buy(s, "hakuto1"), "have");
  assert.equal(buy(s, "yoroi2"), "poor");
  const a0 = statsOf("nagi", s.heroes.nagi).atk;
  equipNext(s, "nagi", "weapon");
  assert.equal(s.heroes.nagi.weapon, "hakuto1");
  assert.equal(statsOf("nagi", s.heroes.nagi).atk, a0 + 6);
  equipNext(s, "nagi", "weapon");
  assert.equal(s.heroes.nagi.weapon, "hakuto0");
});

t("道具と休み", () => {
  const s = newState();
  s.items.hoshiuo = 1;
  assert.equal(useItem(s, "hoshiuo", "nagi"), false); // 満タンには使えない
  s.heroes.nagi.hp = 10;
  assert.equal(useItem(s, "hoshiuo", "nagi"), true);
  assert.equal(s.heroes.nagi.hp, 70);
  assert.equal(s.items.hoshiuo, 0);
  s.heroes.nagi.hp = 5;
  s.heroes.nagi.tp = 0;
  restAll(s);
  assert.equal(s.heroes.nagi.hp, statsOf("nagi", s.heroes.nagi).maxHp);
});

t("戦闘: わざは力を使い、足りなければ出せない。勝つと経験とお金が入る", () => {
  const s = newState();
  join(s, "sayo");
  s.items.hoshiuo = 2;
  const b = createBattle(s.party, "cellar", seeded(3), s.heroes, s.items);
  b.active = "nagi";
  const tp = b.heroes[0].tp;
  assert.equal(act(b, { type: "tech" }), true);
  assert.equal(b.heroes[0].tp, tp - 4);
  b.heroes[0].tp = 0;
  b.active = "nagi";
  assert.equal(act(b, { type: "tech" }), false);
  assert.equal(commands(b).techs[0].ok, false);
  b.heroes[0].hp = 20;
  assert.equal(act(b, { type: "item", key: "hoshiuo", target: 0 }), true);
  assert.equal(b.heroes[0].hp, 80);
  assert.equal(s.items.hoshiuo, 2); // 勝つまで記録は変わらない
  for (const f of b.foes) f.hp = 0;
  b.active = "nagi";
  b.heroes[0].gauge = 100;
  b.foes[0].hp = 1;
  act(b, { type: "attack", target: 0 });
  assert.equal(b.result, "win");
  const gold = s.gold;
  const rep = settle(b, s);
  assert.equal(s.gold, gold + 20);
  assert.equal(s.items.hoshiuo, 1);
  assert.equal(rep.length, 2);
  assert.ok(s.heroes.nagi.exp > 0 || s.heroes.nagi.lv > 1);
});

t("記録: 前の版の記録にも育ちを足して読める", () => {
  const s = newState();
  join(s, "sayo");
  const old = JSON.parse(serialize(s));
  delete old.heroes;
  delete old.gold;
  const back = deserialize(JSON.stringify(old));
  assert.equal(back.heroes.sayo.lv, 1);
  assert.equal(back.gold, 30);
  const bad = JSON.parse(serialize(s));
  bad.heroes.nagi = { lv: "x" };
  assert.equal(deserialize(JSON.stringify(bad)).heroes.nagi.lv, 1);
});

t("出来事: 店は閉じると先へ進み、休むと全快する", () => {
  const s = newState();
  s.heroes.nagi.hp = 1;
  const r = createRunner(s);
  r.start([["shop", "yorozu_now"], ["rest"], ["gold", 50], ["flag", "after"]]);
  assert.equal(r.view.kind, "shop");
  r.tap();
  assert.equal(s.flags.after, undefined);
  r.resolve("close");
  assert.equal(s.flags.after, true);
  assert.equal(s.gold, 80);
  assert.equal(s.heroes.nagi.hp, statsOf("nagi", s.heroes.nagi).maxHp);
  for (const id of Object.keys(EVENTS))
    for (const c of EVENTS[id]) {
      if (c[0] === "battle") assert.ok(BATTLES[c[1]], c[1]);
      if (c[0] === "shop") assert.ok(SHOPS[c[1]], c[1]);
    }
});

t("戦闘: くり返しの相手も、Lv1 の3人で勝てる", () => {
  // hami_pack と shachi_beach は組み合わせを強くして推奨Lv4・3に戻したので、Lv1 で勝てる相手からは外した
  assert.equal(BATTLES.hami_pack.rec, 4);
  assert.equal(BATTLES.shachi_beach.rec, 3);
  for (const id of ["hami_small"]) {
    const b = createBattle(["nagi", "sayo", "hayase"], id, seeded(11));
    for (let i = 0; i < 30000 && !b.result; i++) {
      btick(b, 50);
      if (!b.active) continue;
      const c = commands(b);
      const me = b.heroes.find((h) => h.id === b.active);
      const hurt = b.heroes.some((h) => h.hp > 0 && h.hp < h.maxHp * 0.5);
      if (c.trio) act(b, { type: "trio" });
      else if (me.id === "sayo" && hurt && c.techs[0].ok) act(b, { type: "tech" });
      else act(b, { type: "attack", target: b.foes.findIndex((f) => f.hp > 0) });
    }
    assert.equal(b.result, "win", id);
  }
});

import { equipBest, useItem as useOut } from "../src/data/rpg.js";

t("装備: 武器・身につける物・かざりの3つ。いちばん強い物をまとめて付けられる", () => {
  const s = newState();
  join(s, "sayo");
  for (const k of ["hakuto1", "hakuto2", "yumi1", "yoroi2", "yoroi3", "kazari_ude"]) s.items[k] = 1;
  const before = statsOf("nagi", s.heroes.nagi);
  equipBest(s);
  assert.equal(s.heroes.nagi.weapon, "hakuto2");
  assert.equal(s.heroes.sayo.weapon, "yumi1");
  // 1つしか無い物を2人で取り合わない
  assert.notEqual(s.heroes.nagi.armor, s.heroes.sayo.armor);
  assert.deepEqual([s.heroes.nagi.armor, s.heroes.sayo.armor].sort(), ["yoroi2", "yoroi3"]);
  assert.ok(statsOf("nagi", s.heroes.nagi).atk > before.atk);
  for (const g of Object.values(GEAR)) assert.ok(g.rank >= 1 && g.rank <= 5, g.name);
  // どの人の武器も5段ある
  for (const who of ["nagi", "sayo", "hayase"])
    assert.equal(Object.values(GEAR).filter((g) => g.who === who).length, 5, who);
});

t("道具: 段がある。戦い用の道具は外では使えず、戦いでは効く", () => {
  const ranks = (key) => Object.values(ITEMS).filter((it) => it.eff[key]).map((it) => it.rank);
  assert.ok(ranks("hp").length >= 3 && ranks("tp").length >= 3 && ranks("revive").length >= 2 && ranks("bomb").length >= 2);
  const s = newState();
  join(s, "sayo");
  s.items.kayaku = 1;
  s.items.hamanabe = 1;
  s.items.chikaramizu = 1;
  assert.equal(useOut(s, "kayaku", "nagi"), false);
  s.heroes.nagi.hp = 10;
  s.heroes.sayo.hp = 10;
  assert.equal(useOut(s, "hamanabe", "nagi"), true);
  assert.equal(s.heroes.sayo.hp, statsOf("sayo", s.heroes.sayo).maxHp);
  const b = createBattle(s.party, "cellar", () => 0.5, s.heroes, s.items);
  b.active = "nagi";
  assert.equal(commands(b).items.find((i) => i.key === "kayaku").needsHero, false);
  assert.equal(act(b, { type: "item", key: "kayaku" }), true);
  assert.equal(b.foes[0].hp, 10);
  b.active = "nagi";
  act(b, { type: "item", key: "chikaramizu" });
  assert.equal(b.power, 1.3);
});

t("戦闘: 強い相手は Lv1 では苦しく、育てて装備すれば勝てる", () => {
  const play = (lv, gear) => {
    const s = newState();
    join(s, "sayo");
    join(s, "hayase");
    for (const id of s.party) {
      for (let i = 1; i < lv; i++) gainExp(id, s.heroes[id], expNeed(s.heroes[id].lv));
    }
    for (const k of gear) s.items[k] = 1;
    equipBest(s);
    restAll(s);
    const b = createBattle(s.party, "nushi", seeded(5), s.heroes, s.items);
    for (let i = 0; i < 40000 && !b.result; i++) {
      btick(b, 50);
      if (!b.active) continue;
      const c = commands(b);
      const me = b.heroes.find((h) => h.id === b.active);
      const hurt = b.heroes.some((h) => h.hp < h.maxHp * 0.55);
      const heal = c.techs.filter((x) => x.ok && (x.id === "omichi" || x.id === "michibue")).pop();
      const strong = c.techs.filter((x) => x.ok && x.id !== "michibue" && x.id !== "omichi" && x.id !== "oishio" && x.id !== "niodachi").pop();
      const target = b.foes.findIndex((f) => f.hp > 0);
      if (c.trio) act(b, { type: "trio" });
      else if (me.id === "sayo" && hurt && heal) act(b, { type: "tech", id: heal.id });
      else if (strong) act(b, { type: "tech", id: strong.id, target });
      else act(b, { type: "attack", target });
    }
    return b.result;
  };
  assert.equal(play(1, []), "lose");
  assert.equal(play(8, ["hakuto2", "yumi2", "tsuchi2", "yoroi2", "yoroi3"]), "win");
});

import { toggleTeam } from "../src/state.js";

t("入れ替え: 連れて歩くのは3人まで。ナギは外せない。ひかえにも経験が入る", () => {
  const s = newState();
  join(s, "sayo");
  join(s, "hayase");
  assert.deepEqual(s.team, ["nagi", "sayo", "hayase"]);
  assert.equal(toggleTeam(s, "nagi"), "lead");
  assert.equal(toggleTeam(s, "sayo"), "out");
  assert.deepEqual(s.team, ["nagi", "hayase"]);
  const b = createBattle(s.team, "cellar", seeded(2), s.heroes, s.items);
  assert.equal(b.heroes.length, 2);
  for (const f of b.foes) f.hp = 0;
  b.foes[0].hp = 1;
  b.active = "nagi";
  act(b, { type: "attack", target: 0 });
  settle(b, s);
  assert.ok(s.heroes.sayo.exp > 0);
  assert.equal(toggleTeam(s, "sayo"), "in");
  s.party.push("x");
  assert.equal(toggleTeam(s, "x"), "full");
  // 記録を読み直しても組は保たれ、おかしな組は直る
  const back = deserialize(JSON.stringify({ ...JSON.parse(serialize(s)), party: ["nagi", "sayo", "hayase"], team: ["hayase", "zzz", "hayase"] }));
  assert.deepEqual(back.team, ["nagi", "hayase"]);
});

t("隠し武器: 最初の武器を過去に預けると手もとから消え、現在で上の武器になって戻る", () => {
  const s = newState();
  s.items.hakuto3 = 1;
  const r = createRunner(s);
  const run = (id) => {
    r.start(EVENTS[id]);
    for (let i = 0; i < 100 && r.busy; i++) r.tap();
  };
  assert.equal(s.heroes.nagi.weapon, "hakuto0");
  run("keep_sword");
  assert.equal(s.heroes.nagi.weapon, "hakuto3"); // 代わりに、持っている中でいちばん強い物
  assert.equal(nearObj(SCENES.port_now, s.flags, 120, 1).id, "claim_sword");
  run("claim_sword");
  assert.equal(s.items.hakuto4, 1);
  assert.equal(nearObj(SCENES.port_now, s.flags, 120, 1), null);
  equipBest(s);
  assert.equal(s.heroes.nagi.weapon, "hakuto4");
  // 条件がそろうまで、棚は出ない
  assert.equal(nearObj(SCENES.hill_past, {}, 2090, 1), null);
  assert.equal(nearObj(SCENES.port_past, { pile: true }, 2420, 1), null);
});

t("戦闘: 「まつ」で仲間のゲージを待てば、2人技・3人技が使える（時間は自然に流す）", () => {
  const s = newState();
  join(s, "sayo");
  join(s, "hayase");
  const b = createBattle(s.team, "kogashira", seeded(3), s.heroes, s.items);
  for (const f of b.foes) f.atk = 0; // 待つあいだに倒れないように
  b.tide = 100;
  let trio = false;
  for (let i = 0; i < 4000 && !trio; i++) {
    btick(b, 50);
    if (!b.active) continue;
    const c = commands(b);
    if (c.trio) trio = act(b, { type: "trio" });
    else assert.equal(act(b, { type: "wait" }), true);
  }
  assert.equal(trio, true);
  assert.equal(b.tide, 0);
  assert.ok(b.heroes.every((h) => !h.hold));
  // 1人きりでは待てない
  const solo = createBattle(["nagi"], "cellar", seeded(1), s.heroes, s.items);
  solo.active = "nagi";
  assert.equal(commands(solo).wait, false);
  assert.equal(act(solo, { type: "wait" }), false);
});

t("素早さ: Lv と装備と実で上がり、ゲージが速く満ちる。上がった分は知らせに出る", () => {
  const s = newState();
  const a0 = statsOf("nagi", s.heroes.nagi);
  assert.equal(a0.agi, 10);
  let gain = null;
  for (let i = 1; i < 11; i++) gain = gainExp("nagi", s.heroes.nagi, expNeed(s.heroes.nagi.lv)).gain;
  assert.ok(gain && gain.hp === 14 && gain.atk === 3);
  assert.equal(statsOf("nagi", s.heroes.nagi).agi, 12);
  s.items.kazari_kaze = 1;
  equipBest(s);
  assert.equal(statsOf("nagi", s.heroes.nagi).agi, 16);
  s.items.mi_hayate = 1;
  assert.equal(useOut(s, "mi_hayate", "nagi"), true);
  assert.equal(statsOf("nagi", s.heroes.nagi).agi, 17);
  assert.equal(s.items.mi_hayate, 0);
  // 記録を読み直しても、実の分は残る
  assert.equal(statsOf("nagi", deserialize(serialize(s)).heroes.nagi).agi, 17);
  // 実は戦いの中の道具には出ない。早潮の薬はゲージを速める
  s.items.mi_chikara = 1;
  s.items.hayashio = 1;
  const b = createBattle(s.team, "cellar", seeded(1), s.heroes, s.items);
  b.active = "nagi";
  assert.equal(commands(b).items.some((i) => i.key === "mi_chikara"), false);
  assert.equal(act(b, { type: "item", key: "hayashio" }), true);
  assert.equal(b.haste, 1.3);
});

t("コボレビ: 傷は1ずつ。3回動くと逃げ、逃げたら経験は入らない。倒せば多い", () => {
  const s = newState();
  const b = createBattle(s.team, "kobore", seeded(1), s.heroes, s.items);
  assert.equal(b.reward.exp, 180);
  b.active = "nagi";
  act(b, { type: "attack", target: 0 });
  assert.equal(b.foes[0].hp, 4);
  for (let i = 0; i < 400 && !b.result; i++) {
    btick(b, 50);
    if (b.active) act(b, { type: "wait" }) || (b.heroes[0].gauge = 0, (b.active = null));
  }
  assert.equal(b.result, "win");
  assert.equal(b.foes[0].fled, true);
  assert.equal(b.reward.exp, 0);
  const b2 = createBattle(s.team, "kobore", seeded(1), s.heroes, s.items);
  for (let i = 0; i < 5; i++) {
    b2.active = "nagi";
    act(b2, { type: "attack", target: 0 });
  }
  assert.equal(b2.result, "win");
  assert.equal(b2.reward.exp, 180);
  // まれに、ふつうの群れに混じる
  let seen = 0;
  const r = seeded(7);
  for (let n = 1; n <= 200; n++) if (createBattle(s.team, "hami_pack", r, s.heroes, s.items).foes.some((f) => f.key === "koborebi")) seen++;
  assert.ok(seen > 5 && seen < 80, "seen " + seen);
});

// ---- 敵のくせ（docs/2026-12-06-敵と遭遇-設計.md） ----
import { brute, roles, fight, rate, entryRate, makeParty, KIND } from "../tools/balance.mjs";

const P3 = ["nagi", "sayo", "hayase"];
const mid = () => 0.5; // ゆらぎなし。ねらいは真ん中（サヨ）
// 敵 i に、いますぐ1手打たせる
const foeAct = (b, i) => {
  b.events.length = 0;
  b.foes[i].gauge = 100;
  btick(b, 0);
};
const said = (b) => b.events.filter((e) => e.kind === "name").map((e) => e.text);
const grown = (id, lv) => {
  const st = newHero(id);
  st.lv = lv;
  st.hp = 9999;
  st.tp = 9999;
  return st;
};

t("戦いの表: どの戦いにも推奨Lvがあり、設計書の id がそろっている", () => {
  const ids = ["cellar", "hami_small", "cellar_shell", "cellar_shadow", "cellar_jar", "nushi", "scouts", "shachi_beach", "raid_shield", "raid_drum", "kogashira", "iso_crab", "iso_bird", "hami_pack", "hami_call", "sea_toge", "sea_mix", "dusk_yodomi", "kobore"];
  for (const id of ids) assert.ok(BATTLES[id], id);
  for (const [id, def] of Object.entries(BATTLES)) {
    assert.ok(Number.isInteger(def.rec) && def.rec >= 1, id);
    assert.ok(def.foes.every((k) => FOES[k]), id);
    if (def.rare) assert.ok(FOES[def.rare.key], id);
  }
  for (const id of ["hami_small", "hami_pack", "cellar_shell", "cellar_shadow"]) assert.equal(BATTLES[id].rare.key, "koborebi", id);
  for (const k of ["sunahami", "kagehami", "fujihami", "yuhami", "yobihami", "tsubohami", "shinhami", "koborebi", "scout", "yumimochi", "tatemochi", "kosyu", "kogashira", "isogani", "arashidori", "togeuo", "yodomi"]) assert.ok(FOES[k], k);
});

t("くせ: カゲハミは体力のいちばん低い仲間を、弓持ちは守りのいちばん低い仲間を狙う", () => {
  const b = createBattle(P3, "cellar_shadow", () => 0);
  b.heroes[2].hp = 5; // ハヤセがいちばん低い
  foeAct(b, 0);
  assert.equal(b.heroes[2].hp, 0);
  assert.equal(b.heroes[0].hp, b.heroes[0].maxHp);
  assert.equal(b.heroes[1].hp, b.heroes[1].maxHp);
  const r = createBattle(P3, "raid_shield", () => 0);
  assert.equal(r.foes[1].key, "yumimochi");
  foeAct(r, 1);
  assert.ok(r.heroes[1].hp < r.heroes[1].maxHp); // 守りの低いサヨ
  assert.equal(r.heroes[0].hp, r.heroes[0].maxHp);
  // かばうの人がいれば、そちらへ
  r.heroes[2].guard = 1;
  foeAct(r, 1);
  assert.ok(r.heroes[2].hp < r.heroes[2].maxHp);
});

t("くせ: フジハミとイソガニは硬い。軽い手は弾かれ、守りを通す技は通る", () => {
  const b = createBattle(P3, "cellar_shell", mid);
  assert.equal(b.foes[0].key, "fujihami");
  b.active = "sayo";
  act(b, { type: "attack", target: 0 });
  assert.equal(b.foes[0].maxHp - b.foes[0].hp, 1);
  const c = createBattle(["nagi"], "iso_crab", mid, { nagi: grown("nagi", 12) });
  const atk = c.heroes[0].atk;
  c.active = "nagi";
  act(c, { type: "tech", id: "issen", target: 0 });
  assert.equal(c.foes[0].maxHp - c.foes[0].hp, Math.round(atk * 1.9 - FOES.isogani.def / 2));
  c.active = "nagi";
  act(c, { type: "tech", id: "nagibarai", target: 1 });
  assert.equal(c.foes[1].maxHp - c.foes[1].hp, Math.min(FOES.isogani.hp, atk * 3)); // 守りの分を引かれない
});

t("くせ: ユウハミは3手に1度、仲間の攻めを下げる。2手で戻る", () => {
  // hami_pack の並びが「ユウハミ・カゲハミ×2」になったので、先頭のユウハミを動かす
  const b = createBattle(P3, "hami_pack", mid);
  assert.equal(b.foes[0].key, "yuhami");
  foeAct(b, 0);
  foeAct(b, 0);
  assert.equal(b.heroes[1].atkDown, 0);
  foeAct(b, 0);
  assert.deepEqual(said(b), ["力を吸う"]);
  assert.equal(b.heroes[1].atkDown, 2);
  const hit = () => {
    b.foes[0].hp = b.foes[0].maxHp;
    b.active = "sayo";
    act(b, { type: "attack", target: 0 });
    return b.foes[0].maxHp - b.foes[0].hp;
  };
  const weak1 = hit();
  const weak2 = hit();
  assert.equal(b.heroes[1].atkDown, 0);
  const normal = hit();
  assert.ok(weak1 < normal && weak2 < normal, `${weak1} ${weak2} ${normal}`);
});

t("くせ: ヨビハミは傷ついた味方の敵を癒やす。傷ついた者がいなければ打ってくる", () => {
  const b = createBattle(P3, "hami_call", mid);
  assert.equal(b.foes[1].key, "yobihami");
  b.foes[2].hp -= 120;
  foeAct(b, 1);
  assert.equal(b.foes[2].hp, b.foes[2].maxHp - 120 + FOES.yobihami.heals);
  assert.ok(b.events.some((e) => e.kind === "heal" && e.side === "foe" && e.index === 2 && e.amount === FOES.yobihami.heals));
  assert.ok(b.heroes.every((h) => h.hp === h.maxHp));
  b.foes[2].hp = b.foes[2].maxHp;
  foeAct(b, 1);
  assert.ok(b.events.some((e) => e.kind === "hit" && e.side === "hero"));
});

t("くせ: ツボハミは溜めてから特大の一撃。目くらましで外れ、かばうで半分、遅らせで先延ばし", () => {
  const start = (roster, bag) => {
    const b = createBattle(P3, "cellar_jar", mid, roster, bag);
    assert.equal(b.foes[0].key, "tsubohami");
    foeAct(b, 0); // ふつうの手
    assert.equal(b.foes[0].charging, false);
    const hp = b.heroes.map((h) => h.hp);
    foeAct(b, 0); // 溜め
    assert.equal(b.foes[0].charging, true);
    assert.deepEqual(said(b), ["大口を開けた"]);
    assert.deepEqual(b.heroes.map((h) => h.hp), hp); // 溜めた手では打たない
    return b;
  };
  // そのまま受ける
  const a = start();
  const hpA = a.heroes[1].hp;
  foeAct(a, 0);
  assert.equal(a.foes[0].charging, false);
  const big = Math.round(FOES.tsubohami.atk * FOES.tsubohami.chargeMul - a.heroes[1].def / 2);
  assert.equal(hpA - a.heroes[1].hp, Math.min(hpA, big));
  // 一撃の重さをふつうに戻したので、溜めの倍率は3→1.8。ふつうの手の1.5倍より重いことだけ確かめる
  assert.ok(big > (FOES.tsubohami.atk - a.heroes[1].def / 2) * 1.5);
  // 煙玉で外れる
  const m = start(null, { kemuri: 1 });
  m.active = "nagi";
  assert.equal(act(m, { type: "item", key: "kemuri" }), true);
  const hpM = m.heroes.map((h) => h.hp);
  foeAct(m, 0);
  assert.ok(m.events.some((e) => e.kind === "miss" && e.side === "hero"));
  assert.deepEqual(m.heroes.map((h) => h.hp), hpM);
  assert.equal(m.foes[0].charging, false);
  // かばうでかばえば半分
  const g = start({ nagi: grown("nagi", 5), sayo: grown("sayo", 5), hayase: grown("hayase", 5) });
  g.active = "hayase";
  assert.equal(act(g, { type: "tech", id: "niodachi" }), true);
  const hpG = g.heroes[2].hp;
  const sayoG = g.heroes[1].hp;
  foeAct(g, 0);
  const full = Math.round(FOES.tsubohami.atk * FOES.tsubohami.chargeMul - g.heroes[2].def / 2);
  assert.equal(hpG - g.heroes[2].hp, Math.round(full / 2));
  assert.equal(g.heroes[1].hp, sayoG);
  // 引き波で遅らせても、溜めは解けない（先へ延びるだけ）
  const s = start();
  s.foes[0].gauge = 60;
  s.active = "nagi";
  act(s, { type: "tech", id: "hikinami" });
  assert.equal(s.foes[0].gauge, 20);
  assert.equal(s.foes[0].charging, true);
});

t("くせ: 盾持ちは、立っているあいだ単体攻撃を代わりに受ける。全体技は通る", () => {
  const b = createBattle(P3, "raid_shield", mid);
  assert.equal(b.foes[0].key, "tatemochi");
  assert.equal(b.foes[0].cover, true);
  assert.equal(b.foes[2].cover, false);
  b.active = "hayase";
  b.events.length = 0;
  act(b, { type: "attack", target: 2 });
  assert.equal(b.foes[2].hp, b.foes[2].maxHp);
  assert.ok(b.foes[0].hp < b.foes[0].maxHp);
  assert.ok(b.events.some((e) => e.kind === "hit" && e.side === "foe" && e.index === 0 && e.covered));
  b.active = "hayase";
  act(b, { type: "tech", id: "shibukiuchi" });
  assert.ok(b.foes[1].hp < b.foes[1].maxHp && b.foes[2].hp < b.foes[2].maxHp);
  // 盾持ちが倒れれば、狙った相手に届く
  b.foes[0].hp = 0;
  const hp = b.foes[2].hp;
  b.active = "hayase";
  act(b, { type: "attack", target: 2 });
  assert.ok(b.foes[2].hp < hp);
});

t("くせ: 鼓手は動くたびに味方の敵の攻めと速さを上げる。上限がある", () => {
  const b = createBattle(P3, "raid_drum", mid);
  assert.equal(b.foes[0].key, "kosyu");
  const d = FOES.kosyu.drum;
  foeAct(b, 0);
  assert.deepEqual(said(b), ["攻め太鼓"]);
  assert.ok(Math.abs(b.foes[2].atkMul - (1 + d.atk)) < 1e-9);
  assert.ok(Math.abs(b.foes[2].spdMul - (1 + d.spd)) < 1e-9);
  assert.equal(b.foes[0].atkMul, 1); // 自分は上がらない
  assert.ok(b.heroes.every((h) => h.hp === h.maxHp)); // 叩いているあいだは打ってこない
  for (let i = 0; i < 20; i++) foeAct(b, 0);
  assert.equal(b.foes[1].atkMul, d.maxAtk);
  assert.equal(b.foes[1].spdMul, d.maxSpd);
  // 速さが上がった分、ゲージが速く満ちる
  b.foes[2].gauge = 0;
  btick(b, 300);
  // raid_drum の3人目は斥候→弓持ちに替えた。誰でも同じ式になる
  assert.ok(Math.abs(b.foes[2].gauge - FOES[b.foes[2].key].spd * d.maxSpd * 10) < 1e-6);
  // 味方の敵がいなくなれば、自分で打つ
  b.foes[1].hp = 0;
  b.foes[2].hp = 0;
  foeAct(b, 0);
  assert.ok(b.events.some((e) => e.kind === "hit" && e.side === "hero"));
});

t("くせ: アラシドリには刀と槌の「たたかう」が半分外れる。弓とわざは当たる", () => {
  const low = createBattle(P3, "iso_bird", () => 0.2); // 0.5 より小さい＝外れる目
  assert.equal(low.foes[0].key, "arashidori");
  for (const id of ["nagi", "hayase"]) {
    low.active = id;
    low.events.length = 0;
    assert.equal(act(low, { type: "attack", target: 0 }), true);
    assert.equal(low.foes[0].hp, low.foes[0].maxHp, id);
    assert.ok(low.events.some((e) => e.kind === "miss" && e.side === "foe" && e.index === 0));
  }
  low.active = "sayo";
  act(low, { type: "attack", target: 0 });
  const afterBow = low.foes[0].hp;
  assert.ok(afterBow < low.foes[0].maxHp);
  low.active = "nagi";
  act(low, { type: "tech", id: "hikinami" });
  assert.ok(low.foes[0].hp < afterBow);
  // 蟹には外れない
  low.active = "nagi";
  low.foes[2].def = 0;
  act(low, { type: "attack", target: 2 });
  assert.ok(low.foes[2].hp < low.foes[2].maxHp);
  const high = createBattle(P3, "iso_bird", () => 0.7);
  high.active = "nagi";
  act(high, { type: "attack", target: 0 });
  assert.ok(high.foes[0].hp < high.foes[0].maxHp);
});

t("くせ: トゲウオを刀と槌の「たたかう」で打つと、打った人が傷を負う。弓とわざは安全", () => {
  const b = createBattle(P3, "sea_toge", mid);
  const [nagi, sayo, hayase] = b.heroes;
  b.active = "nagi";
  b.events.length = 0;
  act(b, { type: "attack", target: 0 });
  assert.equal(nagi.maxHp - nagi.hp, FOES.togeuo.thorn);
  assert.ok(b.events.some((e) => e.kind === "hit" && e.side === "hero" && e.index === 0 && e.thorn));
  b.active = "sayo";
  act(b, { type: "attack", target: 0 });
  assert.equal(sayo.hp, sayo.maxHp);
  b.active = "hayase";
  act(b, { type: "tech", id: "shibukiuchi" });
  assert.equal(hayase.hp, hayase.maxHp);
  // とげでは倒れない
  nagi.hp = 5;
  b.active = "nagi";
  act(b, { type: "attack", target: 0 });
  assert.equal(nagi.hp, 1);
  assert.equal(b.result, null);
});

t("くせ: ヨドミは2手に1度、仲間のゲージの進みを少しのあいだ遅らせる", () => {
  const b = createBattle(P3, "dusk_yodomi", mid);
  assert.equal(b.foes[0].key, "yodomi");
  foeAct(b, 0);
  assert.ok(b.heroes.every((h) => h.slowT === 0));
  const hp = b.heroes.map((h) => h.hp);
  foeAct(b, 0);
  assert.deepEqual(said(b), ["よどみ"]);
  assert.deepEqual(b.heroes.map((h) => h.hp), hp);
  assert.ok(b.heroes.every((h) => h.slowT === 4000));
  const nagi = b.heroes[0];
  nagi.gauge = 0;
  btick(b, 600);
  const slow = nagi.gauge;
  assert.equal(nagi.slowT, 3400);
  for (const h of b.heroes) h.slowT = 0;
  nagi.gauge = 0;
  btick(b, 600);
  assert.ok(Math.abs(slow * 2 - nagi.gauge) < 1e-6, `${slow} ${nagi.gauge}`);
});

t("くせ: 頭目の全体攻撃は残る。シンハミはそのうえ溜める", () => {
  const tough = (b) => {
    for (const h of b.heroes) h.hp = h.maxHp = 99999;
    return b;
  };
  const k = tough(createBattle(P3, "kogashira", mid));
  foeAct(k, 1);
  foeAct(k, 1);
  foeAct(k, 1);
  assert.deepEqual(said(k), ["なぎ払い"]);
  assert.equal(k.events.filter((e) => e.kind === "hit" && e.side === "hero").length, 3);
  const n = tough(createBattle(P3, "nushi", mid));
  const seen = [];
  for (let i = 0; i < 6; i++) {
    foeAct(n, 1);
    seen.push(said(n)[0] || "-");
  }
  assert.deepEqual(seen, ["-", "-", "大口", "-", "大口を開けた", "ひと呑み"]);
  assert.equal(n.foes[1].charging, false);
});

// 数字を変えるたびに特定の種の勝ち負けが入れ替わるので、設計書1章と同じく割合で確かめる
t("難しさ: 代表の3戦は、力押し@推奨Lv−2 で3割以下、役割を組めば推奨Lv−2 で7割以上、力押しでも推奨Lvなら7割以上", () => {
  for (const id of ["cellar_jar", "raid_drum", "nushi"]) {
    const rec = BATTLES[id].rec;
    assert.ok(rate(id, rec - 2, brute, 20) <= 0.3, `${id} 力押し Lv${rec - 2}`);
    assert.ok(rate(id, rec - 2, roles, 20) >= 0.7, `${id} 役割 Lv${rec - 2}`);
    assert.ok(rate(id, rec, brute, 20) >= 0.7, `${id} 力押し Lv${rec}`);
  }
});

t("難しさ: 筋の最初の2戦は、Lv1・初期装備・持ち物なしの力押しでも7割以上勝てる", () => {
  for (const id of ["cellar", "scouts"]) assert.ok(entryRate(id, 20) >= 0.7, id);
});

t("一撃の重さ: 推奨Lvの仲間に、雑魚の通常の一撃は2割強まで、強めと頭目は3割強まで、溜めと全体は5割強まで", () => {
  for (const id of Object.keys(KIND)) {
    const rec = BATTLES[id].rec;
    const heroes = makeParty(rec, rec);
    for (const key of BATTLES[id].foes) {
      const f = FOES[key];
      // 相手の種類ごとの上限。頭目（big）と溜める相手は「強め」の幅
      const strong = f.big || (f.pattern && f.pattern.includes("charge"));
      const worst = (mul) => Math.max(...P3.map((p) => {
        const m = statsOf(p, heroes[p]);
        return Math.max(1, Math.round(f.atk * mul - m.def / 2)) / m.maxHp;
      }));
      assert.ok(worst(1) <= (strong ? 0.32 : 0.22), `${id} ${key} 通常 ${worst(1).toFixed(2)}`);
      if (f.pattern && f.pattern.includes("all")) assert.ok(worst(f.allMul || 0.75) <= 0.52, `${id} ${key} 全体`);
      if (f.pattern && f.pattern.includes("charge")) assert.ok(worst(f.chargeMul || 3) <= 0.52, `${id} ${key} 溜め`);
    }
  }
});

t("回復わざ: 覚えた頃のわざの力の最大で、2〜3回しか使えない", () => {
  let seen = 0;
  for (const [who, list] of Object.entries(TECHS))
    for (const tech of list) {
      if (!tech.eff.heal || tech.eff.once) continue; // 1回きりの物（客の握り飯）は別
      seen++;
      const st = newHero(who);
      st.lv = tech.lv;
      const uses = Math.floor(statsOf(who, st).maxTp / tech.tp);
      assert.ok(uses >= 2 && uses <= 3, `${tech.name} Lv${tech.lv} で${uses}回`);
    }
  assert.ok(seen >= 2);
});

t("回復の道具: その時期の雑魚1戦のお金で、店のいちばん安い回復が1個買えるかどうか", () => {
  const heals = (k) => ITEMS[k] && (ITEMS[k].eff.hp || ITEMS[k].eff.allHp);
  // 今の店＝推奨Lv1〜2 の雑魚、過去の店＝推奨Lv3〜5 の雑魚
  const era = { yorozu_now: (rec) => rec <= 2, monouri_past: (rec) => rec >= 3 && rec <= 5 };
  for (const [shop, inEra] of Object.entries(era)) {
    const cheapest = Math.min(...SHOPS[shop].goods.filter(heals).map((k) => ITEMS[k].price));
    const golds = Object.keys(KIND)
      .filter((id) => KIND[id] === "雑魚" && inEra(BATTLES[id].rec))
      .map((id) => BATTLES[id].foes.reduce((n, k) => n + FOES[k].gold, 0));
    assert.ok(golds.length >= 2, shop);
    const avg = golds.reduce((a, b) => a + b, 0) / golds.length;
    assert.ok(Math.max(...golds) >= cheapest, `${shop} いちばん稼げる雑魚でも買えない ${cheapest}`);
    assert.ok(avg < cheapest * 2, `${shop} 1戦で2個買える ${avg} / ${cheapest}`);
  }
  // 起こす物・わざの力を戻す物は、同じ段の体力の道具より高い
  assert.ok(ITEMS.kitsuke.price > ITEMS.shioame.price && ITEMS.shioame.price > ITEMS.hoshiuo.price);
  assert.ok(ITEMS.kitsukezake.price > ITEMS.mitsuame.price && ITEMS.mitsuame.price > ITEMS.yakiuo.price);
});

// ---- 立ち位置で当たる相手が変わるわざ／歩く敵 ----
t("位置: 一列なら線のわざがぜんぶに通り、ばらけなら1体だけ", async () => {
  const B = await import("../src/battle.js");
  const file = B.createBattle(["nagi", "sayo", "hayase"], "scouts", () => 0.5);
  assert.deepEqual(B.reach(file, 0, 0, { line: 1 }).sort(), [0, 1, 2]);
  const wide = B.createBattle(["nagi", "sayo", "hayase"], "sea_mix", () => 0.5);
  assert.deepEqual(B.reach(wide, 0, 0, { line: 1 }), [0]);
  assert.deepEqual(B.reach(wide, 0, 1, { area: 1 }), [1]);
  const clump = B.createBattle(["nagi", "sayo", "hayase"], "sea_toge", () => 0.5);
  assert.deepEqual(B.reach(clump, 1, 1, { area: 1 }).sort(), [0, 1, 2]);
  // 倒れた相手には当たらない
  clump.foes[2].hp = 0;
  assert.deepEqual(B.reach(clump, 1, 1, { area: 1 }).sort(), [0, 1]);
});

t("歩く敵: 寄ってきて触れる。奥行きでよければ触れない。入った直後は寄らない", async () => {
  const R = await import("../src/roam.js");
  const mk = () => R.spawn([{ id: "r1", foe: "sunahami", battle: "hami_small", x: 600, range: 100 }]);
  let list = mk();
  let hit = null;
  for (let i = 0; i < 200 && !hit; i++) hit = R.stepScene(list, {}, 500, 610, 0.05, false);
  assert.ok(hit && hit.id === "r1");
  list = mk();
  hit = null;
  for (let i = 0; i < 60 && !hit; i++) hit = R.stepScene(list, {}, 500, 610, 0.05, true);
  assert.equal(hit, null);
  // 条件つきの敵は、旗が立つまでいない
  const cond = R.spawn([{ id: "r1", foe: "yuhami", battle: "hami_pack", x: 500, when: "hayase" }]);
  assert.equal(R.alive(cond, {}).length, 0);
  assert.equal(R.alive(cond, { hayase: true }).length, 1);
});

t("歩く敵: 場面に置いた戦いの id は、ぜんぶ BATTLES にある", async () => {
  const B = await import("../src/battle.js");
  const { SEA_ROAM } = await import("../src/data/world.js");
  const all = Object.values(SCENES).flatMap((sc) => sc.roam || []).concat(Object.values(SEA_ROAM).flat());
  assert.ok(all.length >= 10);
  for (const r of all) assert.ok(B.BATTLES[r.battle], r.battle);
});

t("選択肢: 選んだ側だけが起き、続きへ進む。台本の中の選択肢も点検する", () => {
  const s = newState();
  const r = createRunner(s);
  r.start([
    ["choice", "どうする？", [["甲", [["flag", "a"]]], ["乙", [["flag", "b"]]]]],
    ["flag", "after"],
  ]);
  assert.equal(r.view.kind, "choice");
  r.tap(); // 押しただけでは進まない
  assert.equal(r.view.kind, "choice");
  r.choose(1);
  assert.equal(s.flags.b, true);
  assert.equal(s.flags.a, undefined);
  assert.equal(s.flags.after, true);
  assert.equal(r.busy, false);
  const check = (cmds) => {
    for (const c of cmds) {
      assert.ok(KNOWN.includes(c[0]), "unknown " + c[0]);
      if (c[0] === "goto") assert.ok(SCENES[c[1]], c[1]);
      if (c[0] === "if") (check(c[2] || []), check(c[3] || []));
      if (c[0] === "choice") for (const o of c[2]) check(o[1]);
    }
  };
  for (const id of Object.keys(EVENTS)) check(EVENTS[id]);
});

t("台本: 楠から序章の結びまで通る", () => {
  const s = newState();
  const r = createRunner(s);
  const run = (id, pick = 0) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 600 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(pick);
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "arrived_past", "hayase", "pile", "sawbridge"]) s.flags[f] = true;
  s.visited = ["now", "past"];
  assert.equal(see("hill_past", "plant"), false);
  run("acorn");
  assert.equal(see("hill_past", "plant"), true);
  assert.equal(see("hill_now", "kusu"), false);
  run("plant");
  assert.equal(see("hill_past", "plant"), false);
  assert.equal(see("hill_past", "nae"), true);
  assert.equal(see("hill_now", "kusu"), true);
  run("ido"); // 帳面を読む前は、頭は取り合わない
  assert.equal(s.flags.well, undefined);
  run("kusu");
  assert.equal(s.sceneId, "lhtop_now");
  run("note");
  // 井戸が残るまで、洞の奥へは歩けない
  assert.equal(clampToBand(SCENES.seto_now, 1400, 600, s.flags).x, 690);
  assert.equal(see("seto_now", "seto_door"), false);
  run("ido");
  assert.equal(s.flags.well, true);
  assert.equal(clampToBand(SCENES.seto_now, 1400, 600, s.flags).x, 1400);
  s.mode = "scene";
  s.sceneId = "seto_now";
  s.era = "now";
  run("seto_door");
  assert.equal(s.era, "dusk");
  assert.equal(s.mode, "map");
  assert.ok(s.visited.includes("dusk"));
  run("foe_kure"); // 舟を見る前は戦いにならない
  assert.equal(s.flags.kure, undefined);
  run("fune", 1);
  assert.equal(s.flags.boat_leave, true);
  assert.equal(s.flags.boat_fix, undefined);
  assert.equal(see("hill_dusk", "uro"), false);
  run("foe_kure");
  assert.equal(s.flags.kure, true);
  assert.equal(see("hill_dusk", "uro"), true);
  run("pillar"); // 渡し守の話の前は、ふつうの柱
  assert.equal(s.flags.end, undefined);
  run("uro");
  run("pillar");
  assert.equal(s.flags.end, true);
});

t("引き返す: 出来事を途中でやめると、戦いの後の旗は立たず、もう一度挑める", () => {
  const s = newState();
  const r = createRunner(s);
  s.flags.boat_seen = true;
  assert.ok(r.start(EVENTS.foe_kure));
  for (let i = 0; i < 50 && r.view.kind !== "battle"; i++) r.tap();
  assert.equal(r.view.kind, "battle");
  r.abort();
  assert.equal(r.busy, false);
  assert.equal(s.flags.kure, undefined);
  assert.ok(r.start(EVENTS.foe_kure));
  // 引き返せる戦いは、どれも戦いの前に旗・持ち物を動かさない
  for (const id of ["foe_kogashira", "foe_nushi", "foe_kure"]) {
    const flat = (cmds) => cmds.flatMap((c) => (c[0] === "if" ? [c, ...flat(c[2] || []), ...flat(c[3] || [])] : [c]));
    const cmds = flat(EVENTS[id]);
    const at = cmds.findIndex((c) => c[0] === "battle");
    assert.ok(at >= 0, id);
    for (const c of cmds.slice(0, at)) assert.ok(["say", "if", "bgm", "snd"].includes(c[0]), id + " " + c[0]);
  }
});

t("1章: 入り江を出てから一の輪・母の紐まで通る。遠い土地では、場面のある時代へだけ渡れる", () => {
  const s = newState();
  const r = createRunner(s);
  const run = (id, pick = 0) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 600 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(pick);
      if (r.view && r.view.kind === "shop") r.resolve("close");
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "arrived_past", "hayase", "pile", "sawbridge"]) s.flags[f] = true;
  join(s, "sayo");
  join(s, "hayase");
  s.visited = ["now", "past", "dusk"];
  assert.equal(see("port_now", "sayobune"), false);
  s.flags.end = true;
  s.flags.cord_a = true;
  assert.equal(see("port_now", "sayobune"), true);
  run("depart");
  assert.ok(s.party.includes("ganji"));
  assert.ok(s.heroes.ganji.lv >= 5);
  assert.equal(s.team.length, 3); // 4人目はひかえに入る
  assert.equal(s.sceneId, "mio_now");
  assert.equal(enterEvent(SCENES.mio_now, s.flags), "m_arrive");
  run("m_arrive");
  // 澪標：300年前へは渡れる。暮れ残りへは届かない。王城の水門からは、どこへも届かない
  assert.deepEqual(canSwitch(s, "past"), { ok: true });
  assert.deepEqual(canSwitch(s, "dusk"), { ok: false, why: "far" });
  s.sceneId = "shiro_now";
  assert.deepEqual(canSwitch(s, "past"), { ok: false, why: "far" });
  s.sceneId = "mio_now";
  switchEra(s, "past");
  assert.equal(s.sceneId, "mio_past");
  assert.equal(s.mode, "scene");
  run("elder");
  run("m_clerk");
  run("m_gate");
  assert.equal(s.sceneId, "mio_past"); // 水路図の前は、水門をくぐれない
  run("m_pilot");
  assert.equal(s.flags.m_chart, undefined); // 杭抜きがいるうちは書かない
  run("m_kui");
  assert.equal(see("mio_past", "foe_kui"), false);
  run("m_pilot");
  assert.equal(s.flags.m_chart, true);
  run("m_gate");
  assert.equal(s.sceneId, "chika_now");
  run("m_tower");
  assert.equal(s.flags.m_ring, undefined); // 鍵番を越えるまで輪は取れない
  run("m_kagiban");
  assert.equal(see("chika_now", "kagiban"), true);
  run("m_tower");
  assert.equal(s.flags.m_ring, true);
  run("elder");
  assert.equal(s.flags.m_end, true);
  // 母：紐を結ぶ相手を選べるのは7章の終わりから。ここでは選びが出ない
  run("mother"); // 先に2章の紐の話が出る
  run("mother");
  assert.equal(s.flags.m_nioi, true);
  assert.equal(s.flags.tie_mother, undefined);
  assert.equal(s.flags.used_a, undefined);
  for (const id of ["m_kui", "m_kagiban"]) {
    const cmds = EVENTS[id];
    const at = cmds.findIndex((c) => c[0] === "battle");
    for (const c of cmds.slice(0, at)) assert.ok(["say", "bgm", "snd"].includes(c[0]), id);
  }
});

t("ガンジ: 石垣は味方の受ける傷を3割減らす。礎は、倒れる傷を体力1で止める", () => {
  const PG = ["nagi", "ganji", "hayase"];
  const roster = { nagi: grown("nagi", 5), ganji: grown("ganji", 9), hayase: grown("hayase", 5) };
  const hurtBy = (b) => {
    const before = b.heroes.map((h) => h.hp);
    foeAct(b, 0);
    return before.reduce((a, v, k) => a + v - b.heroes[k].hp, 0);
  };
  const plain = hurtBy(createBattle(PG, "kogashira", mid, roster, {}));
  const b = createBattle(PG, "kogashira", mid, roster, {});
  b.active = "ganji";
  assert.equal(act(b, { type: "tech", id: "ishigaki" }), true);
  const walled = hurtBy(b);
  assert.ok(plain > 3 && walled < plain && walled >= Math.floor(plain * 0.6), plain + " -> " + walled);
  // 礎：いちばん傷ついた味方に掛かる
  const c = createBattle(PG, "kogashira", mid, roster, {});
  c.heroes[0].hp = 1;
  c.active = "ganji";
  assert.equal(act(c, { type: "tech", id: "ishizue" }), true);
  assert.equal(c.heroes[0].endure, true);
  for (let i = 0; i < 12 && c.heroes[0].endure; i++) for (let k = 0; k < 3; k++) foeAct(c, k);
  assert.equal(c.heroes[0].endure, false);
  assert.equal(c.heroes[0].hp, 1);
});

t("セリフ: 1字ずつ出る。途中で押すと全文、もう一度押すと次へ", () => {
  const s = newState();
  const r = createRunner(s, { typing: true });
  r.start([
    ["say", "", "あいう。えお"],
    ["say", "", "つぎ"],
  ]);
  assert.equal(r.view.full, false);
  r.tick(100);
  assert.equal(r.view.shown, 2);
  r.tick(100); // 「。」のあとは息をつぐ
  assert.equal(r.view.shown, 4);
  r.tick(200);
  assert.equal(r.view.shown, 4);
  r.tap();
  assert.equal(r.view.text, "あいう。えお");
  assert.equal(r.view.full, true);
  r.tap();
  assert.equal(r.view.text, "つぎ");
  r.tick(5000);
  assert.equal(r.view.full, true);
  r.tap();
  assert.equal(r.busy, false);
});

t("店の品ぞろえは、話が進むと増える", async () => {
  const { SHOPS, SHOP_STOCK, stockOf } = await import("../src/data/rpg.js");
  for (const [id, tiers] of Object.entries(SHOP_STOCK)) {
    const all = tiers.flatMap((t) => t.goods);
    assert.deepEqual([...all].sort(), [...SHOPS[id].goods].sort(), id);
  }
  const s = newState();
  const first = stockOf("yorozu_now", s);
  assert.ok(first.length <= 4, "最初は4品まで");
  assert.ok(first.includes("hoshiuo"));
  s.flags.sayo = s.flags.watch = s.flags.hayase = s.flags.sawbridge = true;
  s.party = ["nagi", "sayo", "hayase"];
  assert.equal(stockOf("yorozu_now", s).length, SHOPS.yorozu_now.goods.length);
  // 仲間にいない人の武器は並ばない
  s.party = ["nagi"];
  assert.ok(!stockOf("yorozu_now", s).includes("yumi1"));
});

t("2章: 母の紐→梁の札→150年前→ミギワ→進水→内海の図まで通る", async () => {
  const { trioInfo } = await import("../src/battle.js");
  const { createSea } = await import("../src/sea.js").catch(() => ({}));
  const s = newState();
  const r = createRunner(s);
  const run = (id, pick = 0, port = "mio") => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 900 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(pick);
      if (r.view && r.view.kind === "shop") r.resolve("close");
      if (r.view && r.view.kind === "sea") {
        s.seaDest = port;
        r.resolve("close");
      }
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "end", "m_depart", "m_arrive", "m_elder", "m_ring", "m_end"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji"]) join(s, id);
  s.visited = ["now", "past", "dusk"];
  s.mode = "scene";
  s.sceneId = "mio_now";
  // 紐をもらう前は、酒場で札の話にならない。150年前へも渡れない
  run("elder");
  assert.ok(!s.flags.s_tally);
  assert.equal(canSwitch(s, "sail").ok, false);
  run("mother");
  assert.ok(s.flags.s_cord);
  run("elder");
  assert.ok(s.flags.s_tally);
  assert.deepEqual(canSwitch(s, "sail"), { ok: true });
  // 入り江の場面や全体図からは、150年前へ渡れない
  s.sceneId = "port_now";
  assert.deepEqual(canSwitch(s, "sail"), { ok: false, why: "far" });
  s.mode = "map";
  assert.deepEqual(canSwitch(s, "sail"), { ok: false, why: "far" });
  s.mode = "scene";
  s.sceneId = "mio_now";
  switchEra(s, "sail");
  assert.equal(s.sceneId, "mio_sail");
  run("s_sailseen");
  run("s_aratame"); // ミギワに会う前は、条件を聞けない
  assert.ok(!s.flags.s_terms);
  s.sceneId = "dock_sail";
  assert.deepEqual(canSwitch(s, "now"), { ok: false, why: "far" });
  run("s_migiwa");
  assert.ok(s.flags.s_migiwa && !s.flags.s_join);
  run("s_gate"); // まだ下りられない
  assert.equal(s.sceneId, "dock_sail");
  run("s_aratame");
  assert.ok(s.flags.s_terms);
  run("s_migiwa");
  assert.ok(s.party.includes("migiwa"));
  assert.ok(s.heroes.migiwa.lv >= 8);
  assert.equal(see("dock_sail", "migiwa"), false);
  run("s_ship"); // 底を片づける前は、進水しない
  assert.ok(!s.flags.s_launch);
  run("s_gate");
  assert.equal(s.sceneId, "dock_under");
  run("s_under");
  run("s_funakui");
  assert.ok(s.flags.s_funakui && s.items.ono1 === 1);
  run("s_ship");
  assert.ok(s.flags.s_launch && s.flags.s_end);
  assert.equal(s.sceneId, "mio_now");
  assert.equal(s.era, "now");
  // 小舟はアトサキ号に替わる
  assert.equal(see("mio_now", "mio_boat"), false);
  assert.equal(see("mio_now", "atosaki_m"), true);
  assert.equal(see("port_now", "sayobune"), true); // 小舟は港に残る（3章で消える）
  assert.equal(see("port_now", "atosaki_p"), true);
  // 内海の図：入り江へ／まんなかへ
  run("sea_board", 0, "shio");
  assert.equal(s.sceneId, "port_now");
  s.seaVisits = 0;
  // まんなかは港が無いので、もう一度図に戻る。2度目の行き先で降りる
  assert.ok(r.start(EVENTS.sea_board));
  let hops = 0;
  for (let i = 0; i < 900 && r.busy; i++) {
    if (r.view && r.view.kind === "choice") r.choose(0);
    if (r.view && r.view.kind === "sea") {
      s.seaDest = hops++ === 0 ? "naka" : "mio";
      r.resolve("close");
    }
    r.tap();
    r.tick(5000);
  }
  assert.equal(r.busy, false);
  assert.ok(s.flags.s_naka);
  assert.equal(s.sceneId, "mio_now");
  assert.equal(s.seaAt, null);
  // 3人技の名前は顔ぶれで決まる
  assert.equal(trioInfo(["nagi", "sayo", "migiwa"]).name, "追い風");
  assert.equal(trioInfo(["nagi", "sayo", "hayase"]).name, "海鳴り");
  if (createSea) {
    s.sceneId = "mio_now";
    const sea = createSea(s);
    assert.equal(sea.here, "mio");
    assert.ok(sea.go("shio"));
    for (let i = 0; i < 100 && !sea.closed; i++) sea.update(0.1);
    assert.equal(sea.dest, "shio");
  }
});


t("3章: 暮れ残りに着く→約束→編みかけの紐→母の結び→影→朝→鐘→小舟が消えるまで通る", async () => {
  const B = await import("../src/battle.js");
  const s = newState();
  const r = createRunner(s);
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 900 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(0);
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "end", "m_end", "s_cord", "s_join", "s_end"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji", "migiwa"]) join(s, id);
  s.visited = ["now", "past", "dusk"];
  s.mode = "scene";
  s.sceneId = "port_dusk";
  s.era = "dusk";
  // 船で暮れ残りに入ると、着いた場面が始まる。2度は始まらない
  assert.equal(enterEvent(SCENES.port_dusk, s.flags), "t_arrive");
  run("t_arrive");
  assert.equal(enterEvent(SCENES.port_dusk, s.flags), null);
  assert.equal(see("port_dusk", "atosaki_k"), true);
  // 約束の前は、社のおばばは紐をくれない
  run("t_obaba");
  assert.ok(!s.flags.t_half);
  run("tsugumi");
  assert.ok(s.flags.t_promise);
  run("tsugumi"); // 紐が無いあいだは待っている
  assert.ok(!s.flags.t_kage);
  run("mother"); // 編みかけの紐が無ければ、母は結ばない
  assert.ok(!s.flags.t_cord);
  run("t_obaba");
  assert.ok(s.flags.t_half);
  run("mother");
  assert.ok(s.flags.t_cord);
  // 鐘は、朝を見る前には撞かない
  run("t_kane");
  assert.ok(!s.flags.t_bell);
  run("tsugumi");
  assert.ok(s.flags.t_kage && s.flags.t_morning);
  assert.ok(s.party.includes("tsugumi") || s.heroes.tsugumi);
  assert.ok(s.heroes.tsugumi.lv >= 12);
  assert.equal(s.sceneId, "port_now");
  assert.equal(see("port_dusk", "tsugumi"), false);
  assert.equal(see("port_now", "sayobune"), true);
  assert.equal(enterEvent(SCENES.port_now, s.flags), null);
  run("t_kane");
  assert.ok(s.flags.t_bell && s.items.suzu1 === 1);
  assert.equal(see("port_now", "sayobune"), false);
  assert.equal(see("kane_dusk", "hakari"), false);
  assert.equal(enterEvent(SCENES.port_now, s.flags), "t_gone");
  run("t_gone");
  assert.ok(s.flags.t_end);
  assert.equal(enterEvent(SCENES.port_now, s.flags), null);
  // 凪の型：2人技・3人技の名前
  assert.equal(B.trioInfo(["nagi", "tsugumi", "hayase"]).name, "明けの鐘");
  assert.equal(B.duoName("nagi", "tsugumi"), "凪待ち");
  assert.equal(B.duoName("sayo", "tsugumi"), "夕映え");
  assert.equal(B.duoName("hayase", "tsugumi"), "鐘割り");
});

t("凪: 止め鈴で止まった敵はゲージが進まず、大きな相手には短くしか効かない。影縫いされた仲間も進まない", async () => {
  const B = await import("../src/battle.js");
  const s = newState();
  for (const id of ["sayo", "tsugumi"]) join(s, id);
  s.party = ["nagi", "sayo", "tsugumi"];
  const b = B.createBattle(s.party, "kane_still", () => 0.5, s.heroes);
  const me = b.heroes.find((h) => h.id === "tsugumi");
  me.gauge = 100;
  B.tick(b, 16);
  assert.equal(b.active, "tsugumi");
  assert.ok(B.act(b, { type: "tech", id: "tomesuzu", target: 0 }));
  assert.ok(b.foes[0].stopT > 5000);
  const g0 = b.foes[0].gauge;
  const g1 = b.foes[1].gauge;
  for (const h of b.heroes) h.gauge = 0;
  B.tick(b, 500);
  assert.equal(b.foes[0].gauge, g0);
  assert.ok(b.foes[1].gauge > g1);
  const k = B.createBattle(s.party, "kagenui", () => 0.5, s.heroes);
  const me2 = k.heroes.find((h) => h.id === "tsugumi");
  me2.gauge = 100;
  B.tick(k, 16);
  assert.ok(B.act(k, { type: "tech", id: "tomesuzu", target: 0 }));
  assert.ok(k.foes[0].stopT > 0 && k.foes[0].stopT < 3000);
  k.heroes[0].pinT = 3000;
  k.heroes[0].gauge = 10;
  k.heroes[1].gauge = 10;
  B.tick(k, 500);
  assert.equal(k.heroes[0].gauge, 10);
  assert.ok(k.heroes[1].gauge > 10);
});

t("4章: 逆潮の浜→長に止められる→300年前で石垣→現在が変わる→火口→20年前の夜→二の輪→ハカリが去るまで通る", async () => {
  const s = newState();
  const r = createRunner(s);
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 900 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(0);
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  const exits = (sceneId) => (SCENES[sceneId].exits || []).filter((e) => test(e.when, s.flags)).map((e) => e.to);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "end", "m_end", "s_end", "t_end"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji", "migiwa", "tsugumi"]) join(s, id);
  s.visited = ["now", "sail", "past", "dusk"];
  s.mode = "scene";
  s.sceneId = "saka_now";
  s.era = "now";
  assert.equal(enterEvent(SCENES.saka_now, s.flags), "k_arrive");
  run("k_arrive");
  assert.equal(enterEvent(SCENES.saka_now, s.flags), null);
  // 長に止められているあいだは、火口へ上がれない
  run("k_osa");
  assert.ok(s.flags.k_osa);
  assert.deepEqual(exits("saka_now"), []);
  assert.equal(see("saka_now", "hakari"), true);
  // 300年前へは、この浜から渡れる。20年前へは、まだ渡れない
  assert.deepEqual(canSwitch(s, "past"), { ok: true });
  assert.equal(canSwitch(s, "oya").ok, false);
  switchEra(s, "past");
  assert.equal(s.sceneId, "saka_past");
  assert.equal(enterEvent(SCENES.saka_past, s.flags), "k_past");
  run("k_past");
  run("k_toumoku"); // カジカに会う前は、頭目は口をきかない
  assert.ok(!s.flags.k_toumoku);
  run("k_kajika");
  run("k_kajika"); // 頭目を止める前は、石垣の話にならない
  assert.ok(!s.flags.k_dan);
  run("k_toumoku");
  assert.ok(s.flags.k_wish);
  run("k_kajika");
  assert.ok(s.flags.k_dan);
  switchEra(s, "now");
  assert.equal(s.sceneId, "saka_now");
  run("k_osa");
  assert.ok(s.flags.k_osa2);
  assert.deepEqual(exits("saka_now"), ["kako_now"]);
  assert.equal(see("saka_now", "hakari"), false);
  s.sceneId = "kako_now";
  run("k_lake"); // ひびに引っぱられて、20年前へ落ちる
  assert.ok(s.flags.k_lake && s.visited.includes("oya"));
  assert.equal(s.sceneId, "kako_oya");
  assert.equal(s.era, "oya");
  assert.equal(enterEvent(SCENES.kako_oya, s.flags), "k_oya");
  run("k_oya");
  assert.equal(enterEvent(SCENES.kako_oya, s.flags), null);
  // 20年前の目盛り（二の輪）が手に入るまでは、帰れない
  assert.equal(canSwitch(s, "now").why, "stuck");
  assert.ok(canSwitch(s, "now").text);
  run("k_hakari3"); // 夜を見る前は、誰もいない
  assert.ok(!s.flags.k_end);
  run("k_night");
  assert.ok(s.flags.k_night && s.flags.k_ring);
  assert.deepEqual(canSwitch(s, "now"), { ok: true });
  assert.equal(see("kako_oya", "hakari"), true);
  run("k_hakari3");
  assert.ok(s.flags.k_end);
  assert.equal(s.sceneId, "saka_now"); // 浜へ下りて帰る
  assert.equal(s.era, "now");
  // 帰ってからは、火口の湖からなら20年前へ渡れる。浜からは渡れない
  assert.deepEqual(canSwitch(s, "oya"), { ok: false, why: "far" });
  s.sceneId = "kako_now";
  assert.deepEqual(canSwitch(s, "oya"), { ok: true });
  assert.equal(see("saka_now", "kobune"), true); // 小舟は返してある
  s.sceneId = "saka_now";
  run("k_kobune");
  run("k_osa");
  // 内海の図：逆潮の浜に着ける。磐座は見えるが着けない
  const { createSea } = await import("../src/sea.js");
  s.sceneId = "saka_now";
  const sea = createSea(s);
  assert.equal(sea.here, "saka");
  assert.ok(sea.go("iwa"));
});

t("5章: 磐座の里→頭は口をきかない→150年前で印を彫る→現在が変わる→塔のいただき→20年前の夜→三の輪と紐→頭の一言まで通る", async () => {
  const s = newState();
  const r = createRunner(s);
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 900 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(0);
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  const exits = (sceneId) => (SCENES[sceneId].exits || []).filter((e) => test(e.when, s.flags)).map((e) => e.to);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "end", "m_end", "s_end", "t_end", "k_end"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji", "migiwa", "tsugumi"]) join(s, id);
  s.visited = ["now", "oya", "sail", "past", "dusk"];
  // 内海の図から磐座へ着ける
  const { createSea } = await import("../src/sea.js");
  s.mode = "scene";
  s.sceneId = "saka_now";
  s.era = "now";
  const sea0 = createSea(s);
  assert.ok(sea0.go("iwa"));
  s.sceneId = "iwa_now";
  assert.equal(enterEvent(SCENES.iwa_now, s.flags), "i_arrive");
  run("i_arrive");
  assert.equal(enterEvent(SCENES.iwa_now, s.flags), null);
  assert.equal(see("iwa_now", "hakari"), true);
  run("i_kashira");
  run("i_tagane");
  run("i_hakari");
  run("i_hakari");
  assert.ok(s.flags.i_kashira && s.flags.i_tagane && s.flags.i_hakari);
  assert.deepEqual(exits("iwa_now"), []); // 道は石で埋まっている
  // 里からは150年前へ渡れる。300年前と20年前へは渡れない
  assert.deepEqual(canSwitch(s, "sail"), { ok: true });
  assert.equal(canSwitch(s, "past").ok, false);
  assert.equal(canSwitch(s, "oya").ok, false);
  switchEra(s, "sail");
  assert.equal(s.sceneId, "iwa_sail");
  assert.equal(enterEvent(SCENES.iwa_sail, s.flags), "i_sail");
  run("i_sail");
  run("i_touryou"); // スミに聞く前は、棟梁は相手にしない
  assert.ok(!s.flags.i_touryou);
  run("i_sumi");
  run("i_sumi"); // 棟梁が折れる前は、彫れない
  assert.ok(!s.flags.i_shirushi);
  run("i_touryou");
  assert.ok(s.flags.i_root);
  run("i_touryou");
  run("i_sumi");
  assert.ok(s.flags.i_shirushi);
  run("i_sumi");
  run("i_touryou");
  switchEra(s, "now");
  assert.equal(s.sceneId, "iwa_now");
  assert.deepEqual(exits("iwa_now"), ["tou_now"]);
  run("i_kashira");
  assert.ok(s.flags.i_kashira2);
  run("i_kashira");
  run("i_tagane");
  s.sceneId = "tou_now";
  run("i_tou");
  assert.ok(s.flags.i_tou);
  assert.deepEqual(canSwitch(s, "oya"), { ok: true });
  switchEra(s, "oya");
  assert.equal(s.sceneId, "tou_oya");
  const cords = s.items.cord || 0;
  run("i_night");
  assert.ok(s.flags.i_night && s.flags.i_ring && s.flags.i_end);
  assert.equal((s.items.cord || 0) - cords, 1); // ガンジの予備の紐
  assert.equal(s.sceneId, "iwa_now");
  assert.equal(s.era, "now");
  run("i_night");
  run("i_kashira");
  run("i_tagane");
  run("i_hakari");
  s.sceneId = "tou_now";
  run("i_tou");
  // 内海の図：磐座に着ける。涸れ海は見えるが着けない
  s.sceneId = "iwa_now";
  const sea = createSea(s);
  assert.equal(sea.here, "iwa");
  assert.ok(sea.go("kare"));
});

t("寄り道: 武器の出来事（サヨの手紙・ガンジの要の石・ツグミの対の鈴・ミギワの竜骨・ハヤセの焼かれた橋）", () => {
  const s = newState();
  const r = createRunner(s);
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 900 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(0);
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  const has = (k) => (s.items[k] || 0) > 0;
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "end", "m_end", "s_end", "pile", "r_nushi"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji", "migiwa", "tsugumi"]) join(s, id);
  s.mode = "scene";
  // ツグミ：3章が済むまで、友だちは出ない
  assert.equal(see("port_now", "nazuna"), false);
  s.flags.t_end = true;
  assert.equal(see("port_now", "nazuna"), true);
  s.sceneId = "port_now";
  run("tg_ko");
  assert.ok(s.flags.tg_end && has("suzu2"));
  run("tg_nazuna");
  run("tg_ko");
  assert.equal(s.items.suzu2, 1);
  // ハヤセ：槌を預け、輪を見る。まだ取らない
  s.sceneId = "port_past";
  run("keep_hammer");
  assert.ok(s.flags.kept_hammer);
  s.sceneId = "port_now";
  run("claim_hammer");
  assert.ok(s.flags.h_seen && !has("tsuchi4"));
  run("claim_hammer");
  assert.ok(!s.flags.got_hammer);
  assert.equal(see("port_past", "kajika"), false); // 石垣の前は、カジカは来ない
  s.flags.k_dan = true;
  assert.equal(see("port_past", "kajika"), true);
  run("h_ishi");
  assert.equal(see("port_past", "kajika"), false);
  run("claim_hammer");
  assert.ok(s.flags.got_hammer && has("tsuchi4"));
  assert.equal(see("port_now", "claim_hammer"), false);
  // ミギワ：石垣のあとの頭目
  s.sceneId = "saka_past";
  run("k_toumoku");
  assert.ok(s.flags.mg_end && has("ono3"));
  run("k_toumoku");
  assert.equal(s.items.ono3, 1);
  // サヨ：4章の終わりに、小舟の袋から手紙
  assert.equal(see("mio_sail", "y_kado"), false);
  s.flags.k_end = true;
  s.sceneId = "saka_now";
  run("k_kobune");
  assert.ok(s.flags.y_letter);
  run("k_kobune");
  assert.equal(see("mio_sail", "y_kado"), true);
  s.sceneId = "mio_sail";
  run("y_kado");
  assert.ok(s.flags.y_end && has("yumi4"));
  assert.equal(see("mio_sail", "y_kado"), false);
  // ガンジ：5章が済むまでは、頭はいつもどおり
  s.sceneId = "iwa_now";
  s.flags.i_shirushi = true;
  s.flags.i_kashira2 = true;
  run("i_kashira");
  assert.ok(!s.flags.g_end);
  s.flags.i_end = true;
  run("i_kashira");
  assert.ok(s.flags.g_end && has("tsuru3"));
  run("i_kashira");
  assert.equal(s.items.tsuru3, 1);
});

t("6章: 涸れ海→塔船の字→3000年前→ホムラ→都の学び舎→船腹に刻む→現在が変わる→泉の主→四の輪→ホムラが加わるまで通る", async () => {
  const s = newState();
  const r = createRunner(s);
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 900 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(0);
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  const exits = (sceneId) => (SCENES[sceneId].exits || []).filter((e) => test(e.when, s.flags)).map((e) => e.to);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "end", "m_end", "s_end", "t_end", "k_end", "i_end"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji", "migiwa", "tsugumi"]) join(s, id);
  s.visited = ["now", "oya", "sail", "past", "dusk"];
  const { createSea } = await import("../src/sea.js");
  s.mode = "scene";
  s.sceneId = "iwa_now";
  s.era = "now";
  assert.ok(createSea(s).go("kare"));
  s.sceneId = "kare_now";
  assert.equal(enterEvent(SCENES.kare_now, s.flags), "r_arrive");
  run("r_arrive");
  run("r_fune"); // ウルイに会う前は、船を眺めるだけ
  assert.ok(!s.flags.r_fune);
  assert.equal(see("kare_now", "izumi"), false);
  run("r_urui");
  run("r_urui");
  run("r_izumi"); // ふさいである
  assert.ok(!s.flags.r_ring);
  assert.equal(canSwitch(s, "kodai").ok, false); // 字を読むまでは渡れない
  run("r_fune");
  assert.ok(s.flags.r_fune);
  assert.deepEqual(canSwitch(s, "kodai"), { ok: true });
  assert.equal(canSwitch(s, "oya").ok, false); // この章に20年前の夜は無い
  switchEra(s, "kodai");
  assert.equal(s.sceneId, "kare_kodai");
  assert.deepEqual(canSwitch(s, "now"), { ok: true }); // 6章は、いつでも帰れる
  assert.equal(enterEvent(SCENES.kare_kodai, s.flags), "r_kodai");
  run("r_kodai");
  assert.equal(see("kare_kodai", "omori"), false);
  run("r_homura");
  run("r_homura");
  assert.deepEqual(exits("kare_kodai"), []);
  run("r_omori");
  run("r_omori");
  assert.ok(!s.flags.r_kizami);
  assert.deepEqual(exits("kare_kodai"), ["hinowa"]);
  s.sceneId = "hinowa";
  assert.equal(enterEvent(SCENES.hinowa, s.flags), "r_miyako");
  run("r_miyako");
  run("r_yuri");
  run("r_yuri");
  run("r_hito");
  run("r_hito");
  run("r_fuda");
  run("r_fuda");
  assert.ok(s.flags.r_fuda);
  assert.equal(canSwitch(s, "now").ok, false); // 都は古代にしか無い
  s.sceneId = "kare_kodai";
  run("r_homura");
  run("r_omori");
  assert.ok(s.flags.r_kizami);
  run("r_omori");
  run("r_homura");
  assert.ok(!s.party.includes("homura")); // 輪を取るまでは来ない
  switchEra(s, "now");
  assert.equal(s.sceneId, "kare_now");
  assert.equal(enterEvent(SCENES.kare_now, s.flags), "r_now2");
  run("r_now2");
  run("r_izumi"); // ウルイが開けるまでは下りられない
  assert.ok(!s.flags.r_ring);
  run("r_urui");
  run("r_fune");
  run("r_izumi");
  assert.ok(s.flags.r_ring);
  run("r_izumi");
  run("r_urui");
  switchEra(s, "kodai");
  const cord = s.items.cord || 0;
  run("r_homura");
  assert.ok(s.flags.r_end);
  assert.ok(s.party.includes("homura"));
  assert.ok(s.heroes.homura.lv >= 20);
  assert.equal(s.items.cord || 0, cord); // 決まっている5本目。選べる紐は減らない
  assert.equal(see("kare_kodai", "homura"), false);
  switchEra(s, "now");
  run("r_urui");
  // 内海の図：常磐の森は見えるが、まだ着けない
  s.sceneId = "kare_now";
  assert.ok(createSea(s).go("toki"));
});

t("ホムラ: 光の技はすぐ次が打て、ハミによく効き、使った回数が記録に残って、あとの相手を育てる", async () => {
  const { isariGrowth, LIGHT_STEP, LIGHT_MAX } = await import("../src/battle.js");
  const s = newState();
  join(s, "homura");
  s.heroes.homura.lv = 20;
  const b = createBattle(["nagi", "homura"], "kare_heat", () => 0.5, s.heroes, s.items);
  const me = b.heroes.find((h) => h.id === "homura");
  me.gauge = 100;
  b.active = me.id;
  const hp0 = b.foes[0].hp;
  assert.ok(act(b, { type: "tech", id: "hibana", target: 0 }));
  assert.ok(me.gauge >= 60); // 待ち時間がほとんど無い
  assert.equal(b.light, 1);
  const lightHit = hp0 - b.foes[0].hp;
  me.gauge = 100;
  b.active = me.id;
  const hp1 = b.foes[1].hp;
  assert.ok(act(b, { type: "tech", id: "hikaki", target: 1 }));
  assert.equal(me.gauge, 0); // 槍は、ふつうに待つ
  assert.equal(b.light, 1);
  assert.ok(lightHit > (hp1 - b.foes[1].hp) * 1.5);
  // 2人技の相手にはならない
  assert.equal(duoName("homura", "nagi"), null);
  // 勝つと回数が残る
  for (const f of b.foes) f.hp = 0;
  b.result = "win";
  settle(b, s);
  assert.equal(s.light, 1);
  assert.equal(isariGrowth(0).stage, 0);
  assert.equal(isariGrowth(LIGHT_STEP).stage, 1);
  assert.equal(isariGrowth(9999).stage, LIGHT_MAX);
  assert.ok(isariGrowth(9999).mul <= 1.4 + 1e-9); // 育っても4割増しまで。勝てなくはしない
  // 記録に残る
  assert.equal(deserialize(serialize(s)).light, 1);
});

t("台本に出てくる一枚絵は、ぜんぶ読みこみ表にある（五人版も四人版も）", async () => {
  const { HAVE, LATER } = await import("../src/art.js");
  const { GENTOU } = await import("../src/gentou.js"); // コードで描く一枚絵（終章）
  const { book } = await import("../src/data/script.js");
  const names = new Set();
  const walk = (v) => {
    if (!Array.isArray(v)) return;
    if (v[0] === "pic" && typeof v[1] === "string") names.add(v[1]);
    for (const x of v) walk(x);
  };
  walk(Object.values(EVENTS));
  walk(book(true));
  walk(book(false));
  assert.ok(names.has("op_3b") && names.has("bk_king"));
  for (const n of names) assert.ok(HAVE.includes(n) || LATER.includes(n) || GENTOU[n], n);
  const text = (b) => JSON.stringify(b);
  assert.ok(text(book(true)).includes("四人") && !text(book(true)).includes("五人"));
  assert.ok(text(book(false)).includes("五人") && !text(book(false)).includes("四人"));
  assert.ok(!text(book(true)).includes("灯台守のむすこ"));
});

t("7章前半: 常磐の森→束ね→ハカリの問い→訳が言えてから150年前→伐り跡に植える→現在が変わる→うろ→20年前の夜→五の輪まで通る", async () => {
  const s = newState();
  const r = createRunner(s);
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 900 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(0);
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  const exits = (sceneId) => (SCENES[sceneId].exits || []).filter((e) => test(e.when, s.flags)).map((e) => e.to);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "end", "m_end", "s_end", "t_end", "k_end", "i_end", "r_end"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura"]) join(s, id);
  s.visited = ["now", "oya", "sail", "past", "dusk", "kodai"];
  const { createSea } = await import("../src/sea.js");
  s.mode = "scene";
  s.sceneId = "kare_now";
  s.era = "now";
  assert.ok(createSea(s).go("toki"));
  s.sceneId = "toki_now";
  assert.equal(enterEvent(SCENES.toki_now, s.flags), "w_arrive");
  run("w_arrive");
  assert.equal(see("toki_now", "hakari"), false); // 束ねに会うまで、ハカリは出ない
  run("w_ko");
  assert.ok(!s.flags.w_tane);
  run("w_osa");
  run("w_osa");
  assert.equal(see("toki_now", "hakari"), true);
  // 訳が言えるまでは、150年前へ渡れない（目盛りはあっても）
  assert.equal(canSwitch(s, "sail").ok, false);
  assert.equal(canSwitch(s, "sail").why, "stuck");
  run("w_ko"); // ハカリの問いの前は、名前の話だけ
  assert.ok(!s.flags.w_tane);
  run("w_hakari");
  assert.equal(see("toki_now", "hakari"), false);
  assert.equal(canSwitch(s, "sail").ok, false);
  run("w_ko");
  assert.ok(s.flags.w_tane);
  assert.deepEqual(canSwitch(s, "sail"), { ok: true });
  assert.deepEqual(exits("toki_now"), []); // うろは村の寝床。まだ上がれない
  switchEra(s, "sail");
  assert.equal(s.sceneId, "toki_sail");
  assert.equal(enterEvent(SCENES.toki_sail, s.flags), "w_sail");
  run("w_sail");
  assert.equal(see("toki_sail", "kirikabu"), false);
  run("w_soma"); // 娘に会う前は、どけと言われるだけ
  assert.ok(!s.flags.w_soma);
  run("w_toyo");
  run("w_toyo");
  run("w_soma");
  assert.ok(s.flags.w_soma);
  run("w_soma");
  assert.equal(see("toki_sail", "kirikabu"), true);
  run("w_ueru");
  assert.ok(s.flags.w_ueru);
  run("w_ueru");
  run("w_toyo");
  run("w_soma");
  switchEra(s, "now");
  assert.equal(s.sceneId, "toki_now");
  assert.equal(enterEvent(SCENES.toki_now, s.flags), "w_now2");
  run("w_now2");
  run("w_ko");
  assert.deepEqual(exits("toki_now"), []);
  run("w_osa");
  assert.ok(s.flags.w_osa2);
  run("w_osa");
  assert.deepEqual(exits("toki_now"), ["uro_now"]);
  s.sceneId = "uro_now";
  assert.equal(canSwitch(s, "oya").ok, false); // 火の跡を見るまでは渡らない
  assert.equal(canSwitch(s, "sail").ok, false); // うろに150年前の場面は無い
  run("w_uro");
  assert.deepEqual(canSwitch(s, "oya"), { ok: true });
  run("w_uro");
  switchEra(s, "oya");
  assert.equal(s.sceneId, "uro_oya");
  assert.equal(see("uro_oya", "hakari"), false);
  run("w_night");
  assert.ok(s.flags.w_ring);
  run("w_night");
  assert.equal(see("uro_oya", "hakari"), true);
  run("w_hakari3");
  assert.ok(s.flags.w_end1);
  assert.equal(s.sceneId, "toki_now"); // 現在の森へ戻って終わる
  assert.equal(s.era, "now");
  run("w_osa");
  s.sceneId = "uro_now";
  run("w_uro");
  // 台本の人物は、口調表にある名前だけ
  const who = new Set();
  const walk = (cs) => {
    for (const c of cs) {
      if (c[0] === "say") who.add(c[1]);
      if (c[0] === "if") {
        walk(c[2] || []);
        walk(c[3] || []);
      }
    }
  };
  for (const id of Object.keys(EVENTS).filter((k) => k.startsWith("w_"))) walk(EVENTS[id]);
  for (const w of who) assert.ok(["", "てびき", "ナギ", "サヨ", "ハヤセ", "ガンジ", "ミギワ", "ツグミ", "ホムラ", "ハカリ", "ヤドリ", "枝の上の年寄り", "村の子", "杣の頭", "トヨ", "樹の前の娘"].includes(w), w);
});

t("十字キー: 指のずれから8方向。中心のそばは向きなし", async () => {
  const { dir8, nextFocus, readPad } = await import("../src/pad.js");
  assert.deepEqual(dir8(5, 5), { x: 0, y: 0 });
  assert.deepEqual(dir8(40, 2), { x: 1, y: 0 });
  assert.deepEqual(dir8(-40, 3), { x: -1, y: 0 });
  assert.deepEqual(dir8(2, -40), { x: 0, y: -1 });
  assert.deepEqual(dir8(30, 30), { x: 1, y: 1 });
  assert.deepEqual(dir8(-30, 28), { x: -1, y: 1 });
  // 選ぶ所の移動：2列×3段のボタン（戦いの最初の窓と同じ並び）
  const rects = [0, 1, 2, 3, 4].map((i) => ({ x: (i % 2) * 202, y: Math.floor(i / 2) * 48, w: 194, h: 44 }));
  assert.equal(nextFocus(rects, 0, { x: 1, y: 0 }), 1);
  assert.equal(nextFocus(rects, 0, { x: 0, y: 1 }), 2);
  assert.equal(nextFocus(rects, 3, { x: 0, y: 1 }), 4); // 右の列の下は無いので、いちばん近い下の段へ
  assert.equal(nextFocus(rects, 0, { x: -1, y: 0 }), 0); // 行き止まりは動かない
  assert.equal(nextFocus([], 0, { x: 1, y: 0 }), -1);
  // コントローラ：押した瞬間だけ a が立つ。十字が無ければスティックを読む
  const gp = (b, axes = [0, 0]) => ({ buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: b.includes(i) })), axes });
  const r1 = readPad(gp([0]), null);
  assert.equal(r1.a, true);
  const r2 = readPad(gp([0]), r1);
  assert.equal(r2.a, false); // 押しっぱなしでは立たない
  const r3 = readPad(gp([15]), r2);
  assert.deepEqual(r3.dir, { x: 1, y: 0 });
  assert.deepEqual(r3.tap, { x: 1, y: 0 });
  assert.deepEqual(readPad(gp([15]), r3).tap, { x: 0, y: 0 });
  assert.deepEqual(readPad(gp([], [0, -0.9]), null).dir, { x: 0, y: -1 });
  assert.deepEqual(readPad(gp([], [0.2, 0.1]), null).dir, { x: 0, y: 0 });
  assert.deepEqual(readPad(null, null).dir, { x: 0, y: 0 });
});

t("結び玉: 通す・外す・穴の数・効き目・育ち・古い記録", async () => {
  const R = await import("../src/data/rpg.js");
  const s = newState();
  join(s, "sayo");
  join(s, "hayase");
  assert.equal(R.beadSlots(1), 2);
  assert.equal(R.beadSlots(12), 3);
  assert.equal(R.beadSlots(24), 4);
  // 手に入れる。同じ玉は1つきり
  assert.equal(R.giveBead(s, "kai"), true);
  assert.equal(R.giveBead(s, "kai"), false);
  for (const id of ["kugi", "issen", "s_michi", "s_hiki", "neishi"]) R.giveBead(s, id);
  // 貝の玉：体力の上限が8%伸びる。外すと戻り、いまの体力も上限におさまる
  const base = statsOf("nagi", s.heroes.nagi).maxHp;
  assert.equal(R.putBead(s, "nagi", "kai"), "ok");
  assert.equal(statsOf("nagi", s.heroes.nagi).maxHp, Math.round(base * 1.08));
  s.heroes.nagi.hp = statsOf("nagi", s.heroes.nagi).maxHp;
  assert.equal(R.takeBead(s, "nagi", "kai"), "ok");
  assert.equal(s.heroes.nagi.hp, base);
  // 穴は2つ。3つめは通らない
  R.putBead(s, "nagi", "kai");
  assert.equal(R.putBead(s, "nagi", "kugi"), "ok");
  assert.equal(R.putBead(s, "nagi", "neishi"), "full");
  // わざ玉：サヨが一閃を使える。ナギはもとから知っているので増えない
  const before = techsOf("sayo", 1, s.heroes.sayo).length;
  assert.equal(R.putBead(s, "sayo", "issen"), "ok");
  const st = techsOf("sayo", 1, s.heroes.sayo);
  assert.equal(st.length, before + 1);
  assert.ok(st.some((x) => x.name === "一閃"));
  // 潮玉：自分と同じ型は通らない。2つめの潮玉も通らない
  assert.equal(HEROES.sayo.type, "michi");
  R.takeBead(s, "sayo", "issen");
  assert.equal(R.putBead(s, "sayo", "s_michi"), "same");
  assert.equal(R.putBead(s, "sayo", "s_hiki"), "ok");
  assert.equal(R.putBead(s, "sayo", "s_michi"), "same");
  assert.deepEqual(statsOf("sayo", s.heroes.sayo).types, ["michi", "hiki"]);
  // 戦い：船釘の玉でゲージ30から。潮玉で2人技が増える
  const b = createBattle(["nagi", "sayo", "hayase"], "cellar", () => 0.5, s.heroes, s.items);
  assert.equal(b.heroes[0].gauge, 30);
  assert.equal(b.heroes[1].gauge, 0);
  for (const h of b.heroes) h.gauge = 100;
  b.active = "nagi";
  const duo = commands(b).duo.filter((d) => d.partner === "sayo");
  assert.deepEqual(duo.map((d) => d.key).sort(), ["hiki+hiki", "hiki+michi"]);
  assert.equal(duo[0].key, "hiki+michi"); // もとの型どうしが先
  assert.equal(act(b, { type: "duo", partner: "sayo", key: "hiki+hiki" }), true);
  assert.ok(b.events.some((e) => e.kind === "name" && e.text === "二枚潮"));
  // 勝つと、通している玉だけが育つ
  for (const f of b.foes) f.hp = 0;
  b.result = "win";
  settle(b, s);
  assert.equal(s.heroes.nagi.beads.find((x) => x.id === "kai").pts, 1);
  assert.equal(s.beadBox.find((x) => x.id === "issen").pts, 0);
  assert.equal(R.beadStage(11), 0);
  assert.equal(R.beadStage(12), 1);
  assert.equal(R.beadStage(36), 2);
  // 記録：玉が残る。古い記録（玉の欄が無い）も読める。おかしな玉は落とす
  const back = deserialize(serialize(s));
  assert.deepEqual(back.heroes.sayo.beads.map((x) => x.id), ["s_hiki"]);
  assert.equal(back.beadBox.length, s.beadBox.length);
  const old = JSON.parse(serialize(s));
  delete old.beadBox;
  for (const id of Object.keys(old.heroes)) delete old.heroes[id].beads;
  const o2 = deserialize(JSON.stringify(old));
  assert.deepEqual(o2.beadBox, []);
  assert.deepEqual(o2.heroes.nagi.beads, []);
  const bad = JSON.parse(serialize(s));
  bad.beadBox.push({ id: "kai", pts: 3 }, { id: "nai", pts: 1 });
  const b2 = deserialize(JSON.stringify(bad));
  assert.equal(b2.beadBox.filter((x) => x.id === "kai").length, 0); // ナギが通しているので箱の写しは落とす
  assert.ok(!b2.beadBox.some((x) => x.id === "nai"));
});

t("結び玉: 根石の玉は溜めた一撃を減らす。湯の花の玉は番が来ると戻る", async () => {
  const R = await import("../src/data/rpg.js");
  const mk = (bead) => {
    const s = newState();
    if (bead) {
      R.giveBead(s, bead);
      R.putBead(s, "nagi", bead);
    }
    s.heroes.nagi.lv = 20;
    s.heroes.nagi.hp = 100;
    return createBattle(["nagi"], "cellar", () => 0.5, s.heroes, s.items);
  };
  const hurt = (b) => {
    const f = b.foes[0];
    f.charging = true;
    f.gauge = 100;
    const was = b.heroes[0].hp;
    btick(b, 1);
    return was - b.heroes[0].hp;
  };
  const plain = hurt(mk(null));
  const braced = hurt(mk("neishi"));
  assert.ok(plain > 5, "溜めた一撃が当たっている " + plain);
  assert.equal(braced, Math.max(1, Math.round(plain * 0.8)));
  const b = mk("yuno");
  b.heroes[0].gauge = 100;
  for (const f of b.foes) f.gauge = 0;
  btick(b, 1);
  assert.equal(b.active, "nagi");
  assert.equal(b.heroes[0].hp, 100 + Math.round(b.heroes[0].maxHp * 0.03));
});

t("結び玉: 場面で手に入る。母が通す。進んだ記録には通った所の玉が渡る", async () => {
  const R = await import("../src/data/rpg.js");
  const { BEAD_AT } = await import("../src/save.js");
  // 母の場面：紐を取ったあとに話すと、貝の玉がナギの紐に通る。2度目は出ない
  const s = newState();
  setFlag(s, "gone");
  setFlag(s, "cord");
  const run = (ev) => {
    const r = createRunner(s, {});
    r.start(EVENTS[ev]);
    const said = [];
    for (let i = 0; i < 400 && r.busy; i++) {
      if (r.view && r.view.kind === "say" && said[said.length - 1] !== r.view.text) said.push(r.view.text);
      r.tap();
      
    }
    return said.join("/");
  };
  assert.match(run("mother"), /貝の玉を手に入れた/);
  assert.deepEqual(s.heroes.nagi.beads.map((b) => b.id), ["kai"]);
  assert.doesNotMatch(run("mother"), /貝の玉/);
  // 玉を渡す印は、どれも台本のどこかで立つ。玉の名も台本に出る
  const all = JSON.stringify(EVENTS);
  for (const [id, flag] of Object.entries(BEAD_AT)) {
    assert.ok(R.BEADS[id], id);
    if (id !== "kai") assert.ok(all.includes('["flag","' + flag + '"]'), flag);
    assert.ok(all.includes('["bead","' + id + '"'), id + " を渡す場面");
    assert.ok(all.includes(R.BEADS[id].name + "を手に入れた"), id + " の知らせ");
  }
  // 進んだ記録：4章の夜まで終えていれば、そこまでの玉が箱にある
  const old = newState();
  for (const f of ["end", "m_cleared", "s_funakui", "t_kage", "k_night"]) setFlag(old, f);
  const back = deserialize(serialize(old));
  assert.deepEqual(back.beadBox.map((b) => b.id).sort(), ["issen", "kai", "kugi", "suzu", "yuno"]);
  assert.equal(back.flags.b_kai, true);
  // 読み直しても増えない
  assert.equal(deserialize(serialize(back)).beadBox.length, 5);
});

t("心残り: 4本とも最初から最後まで流れる。二つ名が付き、閉じているあいだは始まらない", async () => {
  const R = await import("../src/data/rpg.js");
  const { test: cond } = await import("../src/cond.js");
  const K = await import("../src/data/kokoro.js");
  const mk = (flags) => {
    const s = newState();
    for (const id of ["sayo", "hayase", "ganji", "migiwa", "tsugumi"]) s.heroes[id] = R.newHero(id);
    for (const f of flags) setFlag(s, f);
    return s;
  };
  // 出来事を流す。選ぶ所は pickAt 番目、戦いは勝ったことにする
  const run = (s, ev, pickAt = 0) => {
    const r = createRunner(s, {});
    r.start(EVENTS[ev]);
    const said = [];
    for (let i = 0; i < 900 && r.busy; i++) {
      const v = r.view;
      if (!v) break;
      if (v.kind === "say") {
        said.push((v.who || "") + ":" + v.text);
        r.tap();
      } else if (v.kind === "choice") r.choose(pickAt);
      else if (v.kind === "battle") {
        assert.ok(BATTLES[v.id], v.id);
        r.resolve("win");
      } else break;
    }
    assert.equal(r.busy, false, ev + " が終わらない");
    return said.join("/");
  };
  const base = ["kokoro", "i_end", "k_end", "t_end", "tg_end", "mg_end", "g_end", "k_dan", "well", "i_shirushi"];

  // 閉じているあいだ（kokoro の印が無い）：どの入口も立たない
  const shut = mk(base.filter((f) => f !== "kokoro"));
  assert.equal(cond(K.KOKORO_ENTER.port_now[0].when, shut.flags), false);
  for (const objs of Object.values(K.KOKORO_OBJS)) for (const o of objs) assert.equal(cond(o.when, shut.flags), false, o.id);
  assert.doesNotMatch(run(shut, "tg_ko"), /心残り/);
  assert.doesNotMatch(run(shut, "i_tagane"), /心残り/);

  // ナギ
  let s = mk(base);
  assert.equal(cond(K.KOKORO_ENTER.port_now[0].when, s.flags), true);
  assert.match(run(s, "n_kiri"), /誰も歌えない3番/);
  assert.equal(cond(K.KOKORO_FOG.port_now, s.flags), true);
  run(s, "n_board");
  assert.equal(cond(K.KOKORO_FOG.port_now, s.flags), false);
  assert.match(run(s, "guard"), /夜明けにゃ鍵を/);
  assert.match(run(s, "kid"), /ヒワだよ/);
  assert.match(run(s, "n_hiwa"), /板と歌との　あいだを通れ/);
  assert.equal(s.flags.n_end, undefined);
  assert.doesNotMatch(run(s, "fisher", 1), /おわり/); // 「まだ」
  assert.match(run(s, "fisher", 0), /心残り「誰も歌えない3番」　おわり/);
  assert.equal(s.flags.n_end, true);
  assert.equal(s.heroes.nagi.futa, "toudaimori");
  assert.equal(s.sceneId, "hill_now");
  assert.equal(cond(K.KOKORO_FOG.hill_now, s.flags), false);
  // 板を見に行かないまま8章へ進んだら、8章の話の前に霧が晴れる。心残りの続きは、そのあとでもできる
  s = mk([...base, "ch8", "w_end2"]);
  run(s, "n_kiri");
  assert.equal(cond(K.KOKORO_FOG.port_now, s.flags), true);
  assert.match(run(s, "granny"), /霧は晴れていた。.*浜の子が、絵本をかかえて/);
  assert.equal(cond(K.KOKORO_FOG.port_now, s.flags), false);
  assert.equal(cond(K.KOKORO_FOG.hill_now, s.flags), false);
  assert.match(run(s, "n_board"), /間（ま）があった/);
  assert.equal(s.flags.n_ban, true);

  // ツグミ
  s = mk(base);
  assert.match(run(s, "tg_ko"), /鳴らす相手のいない鈴/);
  assert.match(run(s, "ido"), /兵隊が、いちばん出来ん約束/);
  assert.match(run(s, "tg_ko"), /じゅんばん/);
  assert.match(run(s, "u_dusk"), /役のとちゅう/); // ナギの心残りを済ませていないとき
  assert.match(run(s, "tg_ko", 1), /おわり/);
  assert.equal(s.heroes.tsugumi.futa, "yunagi");
  assert.match(run(s, "tg_ko"), /まってる日/);

  // ミギワ
  s = mk(base);
  assert.match(run(s, "mk_daiku"), /黙って継がれた斧/);
  assert.match(run(s, "k_toumoku"), /受けるほうに言わせる/);
  assert.match(run(s, "s_aratame"), /茶が、2つ出てきた/);
  assert.match(run(s, "mk_daiku"), /おわり/);
  assert.equal(s.heroes.migiwa.futa, "sendou");

  // ガンジ
  s = mk(base);
  assert.match(run(s, "i_tagane"), /塔を、もう一度倒す/);
  assert.match(run(s, "i_sumi"), /てめえの石はてめえで彫らせろ/);
  assert.match(run(s, "i_tagane", 1), /おわり/);
  assert.equal(s.heroes.ganji.futa, "ishikugashira");

  // 社で選び直せる。武器の出来事を前の版で済ませた人は、社で初めて選ぶ
  setFlag(s, "y_end");
  run(s, "futa_shrine", 0);
  assert.equal(s.heroes.ganji.futa, "hashimori");
  assert.equal(s.heroes.sayo.futa, "mizusaki");

  // 二つ名の効き目：伸び1つ・わざ1つ・構え1つ。人違いは付かない。こわれた記録は落とす
  for (const [id, f] of Object.entries(R.FUTA)) {
    const st = R.newHero(f.hero);
    st.lv = 20;
    const before = R.statsOf(f.hero, st);
    const n0 = R.techsOf(f.hero, 20, st).length;
    st.futa = id;
    const after = R.statsOf(f.hero, st);
    const key = Object.keys(f.pct)[0];
    const map = { hp: "maxHp", tp: "maxTp", atk: "atk", def: "def", spd: "spd" };
    assert.ok(after[map[key]] > before[map[key]], id + " の伸び");
    assert.equal(R.techsOf(f.hero, 20, st).length, n0 + 1, id + " のわざ");
    assert.ok(Object.values(R.beadFx(st)).some((v) => typeof v === "number" && v > 0), id + " の構え");
    assert.ok(f.note.includes(f.tech.name), id);
  }
  assert.equal(R.setFuta(s, "nagi", "sendou"), false);
  s.heroes.nagi.futa = "sendou";
  assert.equal(deserialize(serialize(s)).heroes.nagi.futa, undefined);
  assert.equal(deserialize(serialize(s)).heroes.ganji.futa, "hashimori");

  // 新しい人の名は、口調表にある
  const fs = await import("node:fs");
  const table = fs.readFileSync(new URL("../docs/世界設定.md", import.meta.url), "utf8");
  for (const who of ["ヒワ", "逆潮の舟大工", "砦の兵"]) assert.ok(table.includes("| " + who), who);
});

t("寄り道「300年取りに来ない客」: 300年前→150年前→現在。潮玉4つと笛の玉が手に入る", async () => {
  const R = await import("../src/data/rpg.js");
  const { test: cond } = await import("../src/cond.js");
  const T = await import("../src/data/tsutsumi.js");
  const s = newState();
  for (const id of ["sayo", "hayase"]) s.heroes[id] = R.newHero(id);
  const run = (ev) => {
    const r = createRunner(s, {});
    r.start(EVENTS[ev]);
    const said = [];
    for (let i = 0; i < 400 && r.busy; i++) {
      const v = r.view;
      if (!v || v.kind !== "say") break;
      said.push(v.text);
      r.tap();
    }
    assert.equal(r.busy, false, ev);
    return said.join("/");
  };
  const has = (id) => [...s.beadBox, ...Object.values(s.heroes).flatMap((h) => h.beads)].some((b) => b.id === id);
  // 閉じているあいだは出ない
  setFlag(s, "i_end");
  for (const objs of Object.values(T.TSUTSUMI_OBJS)) for (const o of objs) assert.equal(cond(o.when, s.flags), false);
  assert.doesNotMatch(run("m_pilot"), /シオジ/);
  setFlag(s, "kokoro");
  assert.equal(cond(T.TSUTSUMI_OBJS.port_now[0].when, s.flags), true);
  assert.equal(cond(T.TSUTSUMI_OBJS.hill_past[0].when, s.flags), false);
  assert.match(run("tz_tana"), /300年取りに来ない客/);
  assert.match(run("tz_tana"), /片方を持った者が来るまで/);
  assert.doesNotMatch(run("m_pilot"), /シオジ/); // 札を預かる前
  assert.match(run("tz_hako"), /河口の、シオジ/);
  assert.match(run("m_pilot"), /岬の結びの者が届けた/);
  assert.match(run("tz_hako"), /預かり物に預かり物で返された/);
  assert.doesNotMatch(run("s_ninai"), /半分の札/); // 帳を見る前
  assert.match(run("tz_tana"), /岬の結びの者へ/);
  assert.equal(has("s_michi"), false);
  assert.match(run("s_ninai"), /満ちの潮玉を手に入れた/);
  for (const id of ["s_michi", "s_hiki", "s_shibuki", "s_nagi"]) assert.ok(has(id), id);
  assert.doesNotMatch(run("s_ninai"), /潮玉/); // 2度は出ない
  assert.match(run("tz_tana"), /笛の玉を手に入れた/);
  assert.ok(has("fue"));
  assert.match(run("tz_tana"), /空いたままにしてある/);
});

t("7章後半: 沈塔→糸→刻みを読むまで1万年前へ渡れない→渚→ミサゴ→夜→口→ハカリと手を結ぶ→帳面と紐→糸に結ぶ", async () => {
  const s = newState();
  const r = createRunner(s);
  let pick = 0;
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    for (let i = 0; i < 900 && r.busy; i++) {
      if (r.view && r.view.kind === "battle") r.resolve("win");
      if (r.view && r.view.kind === "choice") r.choose(pick);
      r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
  };
  const see = (sceneId, objId) => visibleObjs(SCENES[sceneId], s.flags).some((o) => o.id === objId);
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "end", "m_end", "s_end", "t_end", "k_end", "i_end", "r_end", "w_end1"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura"]) join(s, id);
  s.visited = ["now", "oya", "sail", "past", "dusk", "kodai"];
  s.items.cord = 2;
  s.mode = "scene";
  s.sceneId = "chinto_now";
  s.era = "now";
  assert.equal(enterEvent(SCENES.chinto_now, s.flags), "q_arrive");
  run("q_arrive");
  s.sceneId = "shin_now";
  run("q_shin");
  run("q_ito"); // ハカリと話す前は、見るだけ
  assert.ok(!s.flags.q_ito);
  assert.equal(see("shin_now", "kabekizami"), false);
  run("q_hakari");
  run("q_ito");
  assert.ok(s.flags.q_ito);
  s.sceneId = "chinto_now";
  assert.equal(canSwitch(s, "taiko").ok, false); // 目盛りも訳も、まだ無い
  run("q_kizami");
  assert.deepEqual(canSwitch(s, "taiko"), { ok: true });
  assert.equal(canSwitch({ ...s, sceneId: "shin_now" }, "taiko").ok, false); // 塔の中からは渡れない
  switchEra(s, "taiko");
  assert.equal(s.sceneId, "nagisa_taiko");
  run("q_taiko");
  assert.equal(see("nagisa_taiko", "misago"), false);
  run("q_baba"); // ミサゴに会う前は、夜を待てない
  assert.ok(!s.flags.q_yoru);
  run("q_ko");
  assert.equal(see("nagisa_taiko", "misago"), true);
  run("q_misago");
  pick = 1;
  run("q_baba"); // 「まだ」
  assert.ok(!s.flags.q_yoru);
  pick = 0;
  run("q_baba");
  assert.ok(s.flags.q_yoru);
  assert.equal(see("nagisa_taiko", "okinohi"), true);
  run("q_hitohaku");
  assert.ok(s.flags.q_kuchi);
  assert.equal(see("nagisa_taiko", "hakari"), true);
  run("q_misago"); // 手を結ぶ前は、岩かげを見てこいと言うだけ
  assert.ok(!s.flags.q_cho);
  run("q_te");
  pick = 1; // いまは結ばない
  run("q_misago");
  assert.ok(s.flags.q_cho);
  assert.equal(s.items.mizucho, 1);
  assert.equal(s.items.cord, 2);
  assert.ok(!s.flags.tie_misago);
  pick = 0; // あとから結ぶ
  run("q_misago");
  assert.ok(s.flags.tie_misago);
  assert.equal(s.items.cord, 1);
  assert.equal(see("nagisa_taiko", "misago"), false);
  assert.equal(see("chinto_now", "misago"), true);
  switchEra(s, "now");
  assert.equal(s.sceneId, "chinto_now");
  s.sceneId = "shin_now";
  run("q_ito");
  assert.ok(s.flags.w_end2);
  const B = await import("../src/battle.js");
  assert.equal(B.trioInfo(["nagi", "sayo", "hayase"], s.items).name, "届け先");
  assert.equal(B.trioInfo(["nagi", "sayo", "migiwa"], s.items).name, "追い風");
  assert.equal(B.trioInfo(["nagi", "sayo", "hayase"], {}).name, "海鳴り");
});

// ---- 人物のコマと、合体技の連携 ----
t("人物のコマ: 7人の歩き・待ち・攻撃がそろい、絵の大きさが表と合う。どの時刻でもコマ番号が絵の中に収まる", async () => {
  const fs = await import("node:fs");
  const { HAVE } = await import("../src/art.js");
  const { SHEETS } = await import("../src/data/sheets.js");
  const M = await import("../src/motion.js");
  const count = { pc: 18, st: 8, at: 10 };
  // 客（その戦いだけ加わる人）は、絵ができるまでは描いた形で出す
  for (const id of Object.keys(HEROES).filter((h) => !HEROES[h].guest || HAVE.includes("hero_" + h)))
    for (const [k, n] of Object.entries(HEROES[id].guest ? { st: 8, at: 10 } : count)) {
      const name = `${k}_${id}`;
      const m = SHEETS[name];
      assert.ok(m, name + " が表に無い");
      assert.ok(HAVE.includes(name), name + " を読みこんでいない");
      const b = fs.readFileSync(new URL(`../assets/${name}.webp`, import.meta.url));
      const vp8x = b.toString("latin1", 12, 16) === "VP8X";
      const w = vp8x ? b.readUIntLE(24, 3) + 1 : (b.readUInt32LE(21) & 0x3fff) + 1;
      const h = vp8x ? b.readUIntLE(27, 3) + 1 : ((b.readUInt32LE(21) >> 14) & 0x3fff) + 1;
      assert.equal(w, m.cols * m.cw, name + " の幅");
      assert.ok((h / m.ch) * m.cols >= n, `${name} のコマが足りない（高さ ${h}）`);
    }
  for (let u = 0; u < 20; u += 0.037) {
    const i = M.idleCel("nagi", u);
    assert.ok(i >= 8 && i <= 17);
    const w = M.walkCel("test", u * 100, 600, true, u);
    assert.ok(w >= 0 && w <= 7);
  }
  for (let ms = 0; ms < 1200; ms += 7) {
    const c = M.blowCel(ms, 300);
    assert.ok(c >= 0 && c <= 9);
  }
});

t("合体技の連携: 顔ぶれが順に打ち、最後に決まる。踏みこんだ人は必ず元の場所へ戻る", async () => {
  const L = await import("../src/linkfx.js");
  for (const ids of [["nagi", "sayo"], ["sayo", "tsugumi"], ["ganji", "migiwa", "homura"]])
    for (const aim of [{ x: 700, y: 480 }, null]) {
      const st = { t: 0, ...L.linkPlan(ids, aim) };
      assert.deepEqual(st.runs.map((r) => r.id), ids);
      st.runs.forEach((r, k) => k && assert.ok(r.hit > st.runs[k - 1].hit));
      assert.ok(st.at > st.runs.at(-1).hit && st.dur > st.at && st.dur < 3000, "長さ " + st.dur);
      for (const r of st.runs) {
        assert.equal(r.tx === null, !aim || L.SHOOT.has(r.id));
        for (st.t = 0; st.t <= st.dur; st.t += 5) {
          const c = L.runCel(r, st);
          assert.ok(c >= -1 && c <= 9 && Number.isInteger(c));
          const q = L.runRate(r, st);
          assert.ok(q >= 0 && q <= 1);
        }
        st.t = st.dur;
        assert.equal(L.runRate(r, st), 0, r.id + " が戻っていない");
      }
    }
});

t("合体技の演出: 2人技も3人技も最後まで流れて次の番が来る。押すと早く終わり、傷の量は変わらない", async () => {
  const { createSession } = await import("../src/battleui.js");
  const play = (type, fast) => {
    const s = newState();
    for (const id of ["nagi", "sayo", "hayase"]) s.heroes[id] = newHero(id);
    s.party = s.team = ["nagi", "sayo", "hayase"];
    const rnd = Math.random;
    Math.random = () => 0.5;
    try {
      const ses = createSession(s, "scouts");
      const b = ses.battle;
      for (const f of b.foes) { f.maxHp *= 40; f.hp = f.maxHp; f.gauge = -1e9; }
      const press = (f) => { const k = ses.buttons().find(f); assert.ok(k, type + " のボタンが無い"); ses.tap(k.x + 5, k.y + 5); };
      for (let i = 0; i < 600 && !(b.active && ses.buttons().length); i++) ses.update(16);
      for (const h of b.heroes) h.gauge = 100;
      if (type === "trio") b.tide = 100;
      press((k) => k.go === "link");
      press((k) => k.cmd && k.cmd.type === type);
      if (ses.pick && ses.pick.side === "foe") ses.tap(ses.foePos(0).x, ses.foePos(0).y - 50);
      assert.equal(ses.buttons().length, 0, "演出のあいだは選べない");
      if (fast) ses.tap(640, 200);
      let ms = 0;
      while (!(b.active && ses.buttons().length) && ms < 12000) { ses.update(16); ms += 16; }
      assert.ok(ms < 12000, type + " のあと、番が来ない");
      return { ms, hp: b.foes.map((f) => f.maxHp - f.hp) };
    } finally {
      Math.random = rnd;
    }
  };
  for (const type of ["duo", "trio"]) {
    const a = play(type, false);
    const q = play(type, true);
    assert.ok(a.hp.some((n) => n > 0), type + " が当たっていない");
    assert.deepEqual(q.hp, a.hp);
    assert.ok(q.ms <= a.ms, `${type} 早送り ${q.ms} / ふつう ${a.ms}`);
  }
});

t("合体技で倒した敵: 当たる瞬間までは画面に立っていて、当たったあとに消える。計算の結果は変わらない", async () => {
  const { createSession } = await import("../src/battleui.js");
  for (const [team, hp] of [[["nagi", "sayo", "hayase"], 1], [["sayo", "tsugumi", "nagi"], 9999]]) {
  const s = newState();
  for (const id of team) s.heroes[id] = newHero(id);
  s.party = s.team = team;
  const ses = createSession(s, "scouts");
  const b = ses.battle;
  for (const f of b.foes) { f.maxHp = Math.max(f.maxHp, hp); f.hp = hp; f.gauge = -1e9; }
  const press = (f) => { const k = ses.buttons().find(f); ses.tap(k.x + 5, k.y + 5); };
  for (let i = 0; i < 600 && !(b.active && ses.buttons().length); i++) ses.update(16);
  for (const h of b.heroes) h.gauge = 100;
  // 名前を書いた敵の数を、画面に出ている敵の数とみなす
  const seen = (word = b.foes[0].name) => {
    const words = [];
    const grad = { addColorStop() {} };
    const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : k === "fillText" ? (w) => words.push(w) : k === "measureText" ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => grad : () => {}), set: (o, k, v) => ((o[k] = v), true) });
    ses.draw(ctx, 0);
    return words.filter((w) => w === word).length;
  };
  assert.equal(seen(), 3);
  press((k) => k.go === "link");
  press((k) => k.cmd && k.cmd.type === "duo");
  if (ses.pick && ses.pick.side === "foe") ses.tap(ses.foePos(0).x, ses.foePos(0).y - 50);
  if (hp > 1) {
    // 夕映え：敵を遅らせる。「遅れ」の札も、決まる瞬間まで出ない
    ses.update(16);
    assert.ok(b.foes.every((f) => f.slowT > 0));
    assert.equal(seen("遅れ"), 0, "決まる前に札が出ている");
    assert.ok(b.foes.every((f) => f.slowT > 0), "描いたあと、遅れが消えている");
    for (let i = 0; i < 110; i++) ses.update(16);
    assert.equal(seen("遅れ"), 3);
    continue;
  }
  assert.equal(b.result, "win");
  ses.update(16);
  assert.equal(seen(), 3, "打つ前に消えている");
  assert.equal(b.result, "win", "描いたあと、結果が戻っていない");
  assert.ok(b.heroes.every((h) => Number.isFinite(h.gauge)), "描いたあと、ゲージが壊れている");
  assert.ok(b.foes.every((f) => f.hp <= 0));
  for (let i = 0; i < 150; i++) ses.update(16);
  assert.equal(seen(), 0, "当たったのに残っている");
  }
});

t("奥行きの背景: 一覧の絵がそろっていて、人の立つ高さはずれず、遠い物ほど遅く動く。使えない端末では平らなまま", async () => {
  const fs = await import("node:fs");
  const { DEPTHS } = await import("../src/data/depths.js");
  const { HAVE: H0, LATER } = await import("../src/art.js");
  const HAVE = H0.concat(LATER);
  const { place, viewOf, relief, shiftAt } = await import("../src/relief.js");
  // 地図のほかは、どの背景にも奥行きがある（新しい背景を足したら tools/depth.py をかける）
  for (const n of HAVE.filter((x) => /^bg_/.test(x) && !/_map/.test(x))) assert.ok(DEPTHS.includes(n.slice(3)), n + " に奥行きの絵が無い");
  for (const n of DEPTHS) {
    assert.ok(HAVE.includes("bg_" + n), n + " の背景が一覧に無い");
    for (const k of ["dp_", "bk_"]) assert.ok(fs.existsSync(new URL("../assets/" + k + n + ".webp", import.meta.url)), k + n);
  }
  // 足もと（r=0）は、どこへ歩いても今までと同じ所に出る
  for (const x of [0, 700, 1800]) assert.equal(place(900, x, 0, viewOf(3080, x, 5)), 900 - x);
  // 同じだけ歩いたとき、遠い物は小さく、近い物は大きく動く
  const go = (r) => place(1500, 700, r, viewOf(3080, 700, 0)) - place(1500, 1000, r, viewOf(3080, 1000, 0));
  assert.ok(go(-0.115) < go(0) && go(0) < go(0.08), [go(-0.115), go(0), go(0.08)].join());
  assert.equal(relief({}, null, null, 3080, 0), null);
  assert.equal(shiftAt(500, 500), 0);
});

t("重い端末への備え: 速ければそのまま、重ければ粗く、まだ重ければ平らに。元から30コマの端末では下げない", async () => {
  const { createGovernor } = await import("../src/relief.js");
  const run = (cost) => { const g = createGovernor(); for (let i = 0; i < 600; i++) g.push(cost[g.level]); return g.level; };
  assert.equal(run([16.7, 16.7, 16.7]), 0);
  assert.equal(run([40, 20, 16.7]), 1);
  assert.equal(run([60, 50, 16.7]), 2);
  assert.equal(run([33.3, 33.3, 33.3]), 0);
});

// ---- 名札と、8章 ----
t("名札: 名のる前は見たままの呼び方、名のったあとは名前で出る。表の旗は、どれも本当に立つ", async () => {
  const { KNOWN_AS } = await import("../src/data/known.js");
  const { labelOf } = await import("../src/scene.js");
  const raised = new Set();
  const walk = (cmds) => {
    for (const c of cmds || []) {
      if (c[0] === "flag") raised.add(c[1]);
      if (c[0] === "if") { walk(c[2]); walk(c[3]); }
      if (c[0] === "choice") for (const o of c[2]) walk(o[1]);
    }
  };
  Object.values(EVENTS).forEach(walk);
  const people = Object.values(SCENES).flatMap((sc) => (sc.objs || []).filter((o) => o.kind === "person"));
  for (const [id, [flag, name]] of Object.entries(KNOWN_AS)) {
    assert.ok(raised.has(flag), flag);
    const o = people.find((p) => p.id === id);
    assert.ok(o, id);
    assert.equal(labelOf(o, {}), o.label);
    assert.equal(labelOf(o, { [flag]: true }), name);
  }
  // 名札（しゃべる人）と、頭の上の名前がそろう
  const said = new Set();
  const says = (cmds) => {
    for (const c of cmds || []) {
      if (c[0] === "say" && c[1]) said.add(c[1]);
      if (c[0] === "if") { says(c[2]); says(c[3]); }
      if (c[0] === "choice") for (const o of c[2]) says(o[1]);
    }
  };
  Object.values(EVENTS).forEach(says);
  for (const [, name] of Object.values(KNOWN_AS)) assert.ok(said.has(name), name);
});

// 8章を、はじめから終わりまで歩く。tell＝若い父に「言う」か
async function walkCh8(tell, light = false) {
  const { hiddenIds, isHush, isQuiet } = await import("../src/scene.js");
  const { teamFor } = await import("../src/battle.js");
  const s = newState();
  const heard = [];
  const r = createRunner(s, { snd: (n) => heard.push(n) });
  const said = [];
  const teams = {};
  let pick = 0;
  const run = (id) => {
    assert.ok(r.start(EVENTS[id]), id);
    const from = said.length;
    let last = null;
    for (let i = 0; i < 1500 && r.busy; i++) {
      if (r.view && r.view !== last && r.view.kind === "say") said.push(`${r.view.who}：${r.view.text}`);
      last = r.view;
      if (r.view && r.view.kind === "battle") {
        teams[r.view.id] = teamFor(s, r.view.id);
        if (r.view.id === "hari_nushi" && light) s.flags.z_hikari = true;
        r.resolve("win");
      } else if (r.view && r.view.kind === "choice") r.choose(pick);
      else r.tap();
      r.tick(5000);
    }
    assert.equal(r.busy, false, id);
    return said.slice(from).join("\n");
  };
  const see = (id) => visibleObjs(SCENES[s.sceneId], s.flags).some((o) => o.id === id);
  const go = (id) => { s.sceneId = id; s.era = SCENES[id].era; };
  // 着いたとたんに起きる出来事を、起きなくなるまで進める
  const settleIn = () => {
    const out = [];
    for (let i = 0; i < 6; i++) {
      const ev = enterEvent(SCENES[s.sceneId], s.flags);
      if (!ev) break;
      out.push(ev);
      run(ev);
    }
    return out;
  };
  for (const f of ["intro", "gone", "cord", "sayo", "watch", "hayase", "pile", "end", "m_end", "s_end", "t_end", "t_promise", "t_bell", "k_end", "i_end", "r_end", "w_end1", "q_cho", "kokoro", "ch8", "kure", "uro", "note"]) s.flags[f] = true;
  for (const id of ["sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura"]) join(s, id);
  s.team = ["nagi", "sayo", "tsugumi"];
  s.visited = ["now", "oya", "sail", "past", "dusk", "kodai", "taiko"];
  s.items.cord = 2;
  s.mode = "scene";
  go("port_now");
  return { s, r, run, see, go, settleIn, said, heard, teams, setPick: (n) => (pick = n), hidden: () => hiddenIds(SCENES[s.sceneId], s.flags), hush: () => isHush(SCENES[s.sceneId], s.flags), quiet: () => isQuiet(SCENES[s.sceneId], s.flags), tell };
}

for (const tell of [true, false])
  t(`8章: 絵本の話→20年前の夜明け前→朝→昼→夕方→音の無い浜→現在→帳面→ハカリ（父に${tell ? "言う" : "言わない"}）`, async () => {
    const w = await walkCh8(tell, !tell);
    const { s, run, see, go, settleIn } = w;
    // 7章の終わりを見るまで、話は始まらない。訳が無いうちは渡れない
    assert.doesNotMatch(run("kid"), /つぎの日は/);
    assert.equal(canSwitch(s, "oya").ok, false);
    s.flags.w_end2 = true;
    assert.match(run("kid"), /つぎの日は/);
    assert.ok(s.flags.z_hanashi);
    assert.deepEqual(canSwitch(s, "oya"), { ok: true });
    s.sceneId = "hill_now";
    assert.match(canSwitch(s, "oya").text, /港の浜から/); // はじめて渡るのは港から
    s.sceneId = "port_now";
    switchEra(s, "oya");
    assert.equal(s.sceneId, "port_oya");
    assert.deepEqual(settleIn(), ["z_tsuku"]);
    assert.deepEqual(w.hidden(), []); // 夜明け前は、だれも起きていない
    go("hill_oya");
    assert.deepEqual(settleIn(), ["z_oka"]);
    go("hillcellar_oya");
    assert.equal(see("touma_waka"), false);
    assert.deepEqual(settleIn(), ["z_utsushi", "z_asa"]); // 見終わると、朝の丘へ出る
    assert.equal(s.sceneId, "hill_oya");
    assert.ok(w.heard.includes("kane"));
    go("port_oya");
    assert.deepEqual(settleIn(), ["z_hiru"]);
    assert.deepEqual(w.hidden().sort(), ["ganji", "homura", "tsugumi"]);
    assert.equal(see("seri_waka"), false); // 子どもの影ふみと、ハカリに会ってから
    for (const id of ["z_otoko", "z_takidashi", "z_nabe", "z_neya", "z_yoro", "z_tsuka", "z_hakari16", "z_nazuna"]) run(id);
    assert.equal(see("hakari16"), false);
    assert.equal(see("seri_waka"), true);
    run("z_meshi");
    assert.equal(see("itahagi"), false); // 夕方は、みんな家の中
    assert.equal(visibleExits8("hill_oya", s).includes("hillcellar_oya"), true);
    go("hill_oya");
    assert.deepEqual(settleIn(), ["z_yuoka"]);
    go("hillcellar_oya");
    assert.deepEqual(settleIn(), []);
    assert.equal(w.hidden().length, 6); // ナギひとりで下りる
    assert.equal(w.quiet(), false);
    w.setPick(tell ? 0 : 1);
    run("z_touma");
    assert.deepEqual(w.teams.hari_nushi, ["nagi", "touma"]);
    assert.ok(tell ? s.flags.z_iu && !s.flags.z_iwanai : s.flags.z_iwanai && !s.flags.z_iu);
    assert.ok([...s.beadBox, ...Object.values(s.heroes).flatMap((h) => h.beads)].some((b) => b.id === "kagi"));
    assert.ok(w.heard.includes("hush"));
    assert.equal(s.sceneId, "hill_oya");
    assert.deepEqual(settleIn(), ["z_shizuka"]); // 外へ出ると、音が無い
    assert.equal(w.hush(), true);
    go("port_oya");
    assert.deepEqual(settleIn(), []);
    assert.equal(w.hush(), true);
    go("kane_oya");
    assert.deepEqual(settleIn(), ["z_hama"]);
    assert.equal(canSwitch(s, "now").ok, false); // 鐘が鳴るまで帰れない
    const talk = run("z_kane");
    assert.ok(!w.teams.kane_hari.includes("tsugumi"));
    assert.equal(w.teams.kane_hari.length, 3);
    assert.match(talk, /「?あしたも、撞いてね/);
    assert.equal(s.sceneId, "port_now"); // 現在の港へ帰る
    assert.equal(w.hush(), false);
    assert.equal(canSwitch(s, "oya").ok, false); // もう過ぎた日
    assert.equal(see("kane_onna_now"), true);
    assert.match(run("z_haha"), /ツグミ。……いい名だね/);
    go("lhtop_now");
    const note = run("note");
    assert.match(note, /おれだった/);
    assert.match(note, tell ? /帰るまで、番をする/ : /何か言いかけて、やめた/);
    assert.match(note, tell ? /願わずに済んだ夜。1つ/ : /願った数は、もう数えない/); // 父が芯に願ったかどうか
    go("kane_dusk");
    assert.equal(see("hakari"), true);
    assert.match(run("z_hakari"), tell ? /恨む相手が、また1人、減りました/ : /言わなくて、正解です/);
    assert.ok(s.flags.z_end);
    // 言わなかったことが、言った時だけの行に混ざらない
    assert.equal(w.said.some((x) => /undefined/.test(x)), false);
  });

const visibleExits8 = (id, s) => (SCENES[id].exits || []).filter((e) => test(e.when, s.flags)).map((e) => e.to);

t("8章: 紐は、4人のうち2人まで。結んだ人が、その場所に現れる", async () => {
  for (const [a, b] of [["mother", "uro"], ["father", "misago"], ["mother", "father"], ["uro", "misago"]]) {
    const w = await walkCh8(true);
    const { s, run, see, go } = w;
    for (const f of ["w_end2", "z_hanashi", "z_modoru", "z_haha", "z_note", "z_end", "q_misago", "q_te"]) s.flags[f] = true;
    const at = { mother: ["home_now", "mother"], father: ["lhtop_now", "isu"], uro: ["hill_dusk", "uro"], misago: ["nagisa_taiko", "q_misago"] };
    w.setPick(0);
    for (const k of [a, b]) {
      go(at[k][0]);
      run(at[k][1]);
      assert.ok(s.flags["tie_" + k], k);
    }
    assert.equal(s.items.cord || 0, 0, `${a}・${b}`);
    // 3人めには、結ぶかどうかを聞かれない
    for (const k of Object.keys(at).filter((x) => x !== a && x !== b)) {
      go(at[k][0]);
      run(at[k][1]);
      assert.ok(!s.flags["tie_" + k], k);
    }
    go("lhtop_now");
    assert.equal(see("father"), !!s.flags.tie_father);
    go("port_now");
    assert.equal(see("uro"), !!s.flags.tie_uro);
    assert.equal(s.r, undefined);
  }
});

t("8章の戦い: 殻は「潮あかり」で割れて、しばらくすると張り直す。父の握り飯は1度きり。父の光は、ホムラの回数に足さない", async () => {
  const B = await import("../src/battle.js");
  const s = newState();
  while (s.heroes.nagi.lv < 30) { s.heroes.nagi.lv += 1; }
  s.heroes.nagi.hp = 9999;
  s.heroes.nagi.tp = 999;
  const b = B.createBattle(["nagi", "touma"], "hari_nushi", () => 0.5, s.heroes, s.items);
  const f = b.foes[0];
  assert.equal(f.shellOn, true);
  const [nagi, touma] = b.heroes;
  assert.equal(touma.id, "touma");
  assert.ok(Math.abs(touma.lv - 30) <= 2);
  const turn = (h, cmd) => { b.active = h.id; return B.act(b, cmd); };
  // 殻のあいだは、はじかれる。光はもっと通らない
  f.def = 0;
  const hit = (h, cmd) => { const was = f.hp; h.tp = 99; assert.ok(turn(h, cmd)); return was - f.hp; };
  const kaminari = { type: "tech", id: touma.techs.find((x) => x.eff.light).id, target: 0 };
  const shut = [hit(nagi, { type: "attack", target: 0 }), hit(touma, kaminari)];
  f.shellOn = false;
  const open = [hit(nagi, { type: "attack", target: 0 }), hit(touma, kaminari)];
  f.shellOn = true;
  assert.ok(shut[0] < open[0] * 0.5, "殻にはじかれる");
  assert.ok(shut[1] < open[1] * 0.15, "光は、殻に吸われる");
  assert.equal(b.light || 0, 0);
  assert.equal(b.guestLight, "z_hikari");
  // 握り飯は1度きり
  const nigiri = touma.techs.find((x) => x.eff.once);
  nagi.hp = 1;
  assert.ok(turn(touma, { type: "tech", id: nigiri.id }));
  assert.ok(nagi.hp > 1);
  b.active = "touma";
  assert.equal(B.commands(b).techs.find((x) => x.id === nigiri.id).ok, false);
  assert.equal(B.act(b, { type: "tech", id: nigiri.id }), false);
  // 「潮あかり」で割れる
  nagi.gauge = 100;
  touma.gauge = 100;
  b.active = "nagi";
  const duo = B.commands(b).duo.find((d) => d.partner === "touma" && d.name === "潮あかり");
  assert.ok(duo);
  assert.ok(B.act(b, { type: "duo", partner: "touma", key: duo.key }));
  assert.equal(f.shellOn, false);
  // 張り直す
  for (const h of b.heroes) { h.maxHp = h.hp = 1e6; }
  for (let i = 0; i < 40000 && !f.shellOn; i++) { b.active = null; for (const h of b.heroes) h.gauge = 0; B.tick(b, 100); }
  assert.equal(f.shellOn, true);
  assert.equal(b.result, null);
  // 勝つと、記録には「父が芯に願った」ことだけが残る
  f.hp = 0;
  b.result = "win";
  B.settle(b, s);
  assert.equal(s.light || 0, 0);
  assert.equal(s.flags.z_hikari, true);
  assert.equal(s.heroes.touma, undefined);
});

// ---- 音 ----
t("sound: every song, ambience and effect that is asked for exists", async () => {
  const { existsSync, readdirSync, readFileSync } = await import("node:fs");
  const { BGM, AMB, SE: SE0 } = await import("../src/data/sounds.js");
  const { SE_TSUKURU } = await import("../src/sound.js");
  const SE = { ...SE0, ...Object.fromEntries(SE_TSUKURU.map((n) => [n, [0, 0]])) }; // 計算で作る音も
  const T = await import("../src/data/tunes.js");
  const { BATTLES } = await import("../src/battle.js");
  const { CUE_MISSED } = await import("../src/data/script.js");
  const { CUES } = await import("../src/data/cues.js");
  assert.deepEqual(CUE_MISSED, [], "合図の出だしが、台本と合わない");
  // 場面・図・題
  const used = new Set();
  const want = (q) => {
    const n = T.bgmFor({ flags: {}, ...q });
    if (n !== null) {
      assert.ok(BGM[n], n + " " + JSON.stringify(q));
      used.add(n);
    }
    const a = T.ambFor(q);
    if (a) assert.ok(AMB[a], a);
  };
  want({ title: true });
  for (const [id, sc] of Object.entries(SCENES)) want({ sceneId: id, era: sc.era });
  for (const era of ["now", "oya", "sail", "past", "kodai", "taiko", "dusk"]) for (const k of ["map", "sea"]) want({ [k]: true, era });
  // 戦い
  for (const [id, b] of Object.entries(BATTLES)) {
    want({ battleId: id, rec: b.rec });
    want({ battleId: id, rec: b.rec, win: true });
    assert.equal(T.bgmFor({ battleId: id, rec: b.rec, lose: true }), null);
  }
  for (const id of T.BOSS) assert.ok(BATTLES[id], id);
  // 話の中の曲と音
  for (const L of Object.values(CUES)) for (const [, bgm, se] of L) {
    if (bgm) used.add(bgm);
    assert.ok(!bgm || BGM[bgm], bgm);
    assert.ok(!se || SE[se], se);
  }
  const walk = (cmds) => {
    for (const c of cmds || []) {
      if (c[0] === "snd") assert.ok(SE[c[1]], c[1]);
      if (c[0] === "bgm" && c[1]) assert.ok(BGM[c[1]], c[1]);
      if (c[0] === "if") { walk(c[2]); walk(c[3]); }
      if (c[0] === "choice") for (const o of c[2]) walk(o[1]);
    }
  };
  Object.values(EVENTS).forEach(walk);
  // 戦いの音
  for (const v of [...Object.values(T.HIT_SE), ...Object.values(T.KIND_SE), ...Object.keys(T.LEAD)]) assert.ok(!v || SE[v], v);
  // 画面の音（コードの中の sfx("…")）
  for (const f of readdirSync("src").filter((n) => n.endsWith(".js"))) {
    const src = readFileSync("src/" + f, "utf8");
    for (const m of src.matchAll(/\b(?:sfx|ring)\("([a-z0-9]+)"/g)) assert.ok(SE[m[1]], f + " " + m[1]);
  }
  // ファイルと、くり返す所
  for (const [n, b] of Object.entries(BGM)) {
    assert.ok(existsSync(`assets/bgm_${n}.mp3`), n);
    assert.ok(b.title, n);
    if (b.loop) assert.ok(b.loop[0] >= 0 && b.loop[1] > b.loop[0] + 5 && b.loop[1] <= b.sec, n);
  }
  for (const [n, a] of Object.entries(AMB)) {
    assert.ok(existsSync(`assets/amb_${n}.mp3`), n);
    assert.ok(a.loop[1] > a.loop[0] + 5, n);
  }
  assert.ok(existsSync("assets/se.mp3"));
  const S = Object.values(SE0).sort((a, b) => a[0] - b[0]);
  for (let i = 1; i < S.length; i++) assert.ok(S[i][0] >= S[i - 1][0] + S[i - 1][1], "効果音が重なっている");
});

t("sound: a cue changes the song at its line and the scene's song comes back", async () => {
  const { bgmFor, songsIn } = await import("../src/data/tunes.js");
  const s = newState();
  const heard = [];
  const r = createRunner(s, { snd: (n) => heard.push(n) });
  // 地下で、はじめて獣に会う所
  assert.ok(r.start(EVENTS.watch));
  const at = {};
  for (let i = 0; i < 200 && r.busy; i++) {
    if (r.view.kind === "say") at[r.view.text.slice(0, 8)] = r.bgm;
    if (r.view.kind === "battle") r.resolve("win");
    else r.tap();
  }
  assert.equal(at["棚に、円い盤が置"], undefined);
  assert.equal(at["ナギ、うしろ！"], "kage");
  assert.equal(at["なんだ、今の。"], undefined);
  assert.equal(r.bgm, undefined);
  assert.deepEqual(songsIn(EVENTS.watch, {}, () => 1), ["kage", "battle"]);
  // 父が消えた家は、波の音だけ
  assert.equal(bgmFor({ sceneId: "home_now", era: "now", flags: {} }), "port");
  assert.equal(bgmFor({ sceneId: "home_now", era: "now", flags: { gone: true } }), null);
  assert.equal(bgmFor({ sceneId: "home_now", era: "now", flags: { gone: true, cord: true } }), "port");
  // 話の中の無音は、場面の曲より強い
  assert.equal(bgmFor({ sceneId: "home_now", era: "now", over: null }), null);
});

// ---- 終章 ----
t("終章: 前の晩から後日談まで、紐の結び方と光の有り無しがどうでも通る", async () => {
  const { through } = await import("../tools/tooshi.mjs");
  const who = ["mother", "father", "uro", "misago"];
  const pairs = [[], ...who.map((a) => [a]), ...who.flatMap((a, i) => who.slice(i + 1).map((b) => [a, b]))];
  const back = [];
  for (const ties of pairs)
    for (const light of [0, 23]) {
      const at = `紐${ties.join("と") || "なし"}・光${light}`;
      const kinds = {};
      const res = through({ ties, light, view: (v) => (kinds[v.kind] = (kinds[v.kind] || 0) + 1) });
      assert.ok(res.end, at + " 終わりまで行かない");
      assert.ok(res.kept, at + " 終章の前の控えが残らない");
      assert.ok(res.cleared, at + " 終えた印が付かない");
      assert.equal(kinds.beat, 2, at + " 一拍は2回");
      assert.equal(kinds.roll, 1, at + " 名前の流れは1回");
      back.push(res.s.flags);
    }
  // 控えは、終章に入る前の晩より前の記録
  const { deserialize } = await import("../src/save.js");
  const one = through({ ties: ["mother"] });
  const eve = deserialize(one.kept);
  assert.ok(eve && !eve.flags.x_yu && !eve.flags.x_end, "控えから、終章を頭からやり直せる");
  // ウロは、紐を結んだ時だけ岸に残る（結ばなければ、鐘といっしょに沖へ帰る）
  assert.ok(back.every((f) => f.x_kane && f.x_kie && f.x_isari));
});

t("終章: 選択肢を何度も断っても、のどの奥に何度とどまっても、先へ進める", async () => {
  const { through } = await import("../tools/tooshi.mjs");
  // 札が2つ以上ある時は、はじめの3回は「やめておく」側（いちばん下）を選ぶ
  const seen = {};
  const res = through({
    pick: (q, n, id) => {
      const k = id + q;
      seen[k] = (seen[k] || 0) + 1;
      return seen[k] <= 3 ? n - 1 : 0;
    },
    route: null,
  });
  assert.ok(res.end, "断ってから進んでも終わる " + res.seen.join(">"));
});

t("イサリ: みんなで背を向けると口が開く。見ていた人だけが引かれる。光は餌になる", async () => {
  const { createBattle, tick, act, commands, ISARI } = await import("../src/battle.js");
  const make = (o) => createBattle(["nagi", "ganji", "homura"], "isari", () => 0.5, null, null, o);
  const toGlow = (b) => {
    for (let i = 0; i < 4000 && !b.foes[0].glow; i++) {
      tick(b, 50);
      if (b.active && !b.foes[0].glow && !act(b, { type: "wait" })) act(b, { type: "attack", target: 0 });
      for (const h of b.heroes) h.hp = h.maxHp;
    }
    assert.ok(b.foes[0].glow, "灯が明るくなる");
    for (const h of b.heroes) h.gauge = 100;
    b.events.length = 0;
  };
  const answer = (b, faces) => {
    for (let i = 0; i < 4000 && b.foes[0].glow; i++) {
      tick(b, 50);
      if (!b.active || !b.foes[0].glow) continue;
      assert.ok(commands(b).back, "灯が明るいあいだは、背を向けられる");
      if (faces.includes(b.active)) assert.ok(act(b, { type: "attack", target: 0 }));
      else act(b, { type: "back" });
    }
  };
  // 全員が背を向ける
  const a = make();
  assert.ok(!commands(a).back);
  toGlow(a);
  for (const h of a.heroes) h.hp = Math.round(h.maxHp * 0.5);
  const hp = a.heroes.map((h) => h.hp);
  answer(a, []);
  assert.ok(a.foes[0].openT > 0, "口が開く");
  assert.ok(a.events.some((e) => e.text === "トウマが、糸を引いた！"));
  assert.ok(a.heroes.every((h, i) => h.hp > hp[i] && !h.back), "息がととのい、向き直る");
  // 口が開いているあいだは、同じ一撃が3倍ほど通る
  const blow = (open) => {
    const b = make();
    b.foes[0].openT = open ? 9999 : 0;
    b.active = "nagi";
    b.heroes[0].gauge = 100;
    const before = b.foes[0].hp;
    act(b, { type: "attack", target: 0 });
    return before - b.foes[0].hp;
  };
  assert.ok(blow(true) > blow(false) * 2, `開いた口 ${blow(true)}／閉じた口 ${blow(false)}`);
  // ひとりだけ見ていた
  const c = make();
  toGlow(c);
  const full = c.heroes.map((h) => h.hp);
  answer(c, ["ganji"]);
  assert.ok(!(c.foes[0].openT > 0), "見ている人がいると、口は開かない");
  assert.deepEqual(c.heroes.map((h, i) => h.hp < full[i]), [false, true, false], "傷つくのは、見ていた人だけ");
  // 光は餌
  const d = make();
  d.foes[0].hp = Math.round(d.foes[0].maxHp * 0.5);
  const was = d.foes[0].hp;
  const homura = d.heroes[2];
  const light = homura.techs.find((q) => q.eff.light && (q.eff.one || q.eff.all));
  assert.ok(light, "ホムラの光の技");
  homura.gauge = 100;
  homura.tp = 999;
  d.active = "homura";
  act(d, { type: "tech", id: light.id, target: 0 });
  assert.ok(d.foes[0].hp > was, "光の技では、傷つかずに太る");
  // 使ってきた光の数だけ大きく、負けた数だけ手ごころ
  assert.ok(make({ light: 40 }).foes[0].maxHp > make().foes[0].maxHp);
  assert.ok(make({ tries: 3 }).foes[0].maxHp < make().foes[0].maxHp && make({ tries: 3 }).foes[0].atk < make().foes[0].atk);
  assert.ok(make({ tries: 99 }).foes[0].maxHp >= make().foes[0].maxHp * 0.6, "手ごころには底がある");
  assert.equal(ISARI.water.length, 3);
});

t("終章の相手は、続けて足を止められると慣れる。自分の番が来れば元に戻る", async () => {
  const { createBattle, tick, act } = await import("../src/battle.js");
  const b = createBattle(["tsugumi", "hayase", "migiwa"], "x_kane", () => 0.5, null, null, {});
  const suzu = b.heroes[0].techs.find((q) => q.eff.stop);
  if (!suzu) return;
  const one = () => {
    for (const f of b.foes) f.stopT = 0;
    b.heroes[0].gauge = 100;
    b.heroes[0].tp = 99;
    b.active = "tsugumi";
    act(b, { type: "tech", id: suzu.id, target: 1 });
    return Math.max(...b.foes.map((f) => f.stopT || 0));
  };
  const first = one();
  const second = one();
  const third = one();
  assert.ok(first > second && second > third, `止まる長さ ${first} ${second} ${third}`);
  for (const f of b.foes) f.stopT = 0;
  for (let i = 0; i < 400 && b.foes.some((f) => f.worn); i++) {
    b.active = null;
    for (const h of b.heroes) h.gauge = 0;
    for (const h of b.heroes) h.hp = h.maxHp;
    tick(b, 60);
  }
  assert.ok(b.foes.every((f) => !f.worn), "番が来れば、慣れは消える");
});

t("一拍: 早いと「まだ」、来た時に押せば通る。逃しても何度でも来て、だんだん待ってくれる", async () => {
  const { createBeat } = await import("../src/beat.js");
  for (const id of ["ishi", "ne"]) {
    const said = [];
    const b = createBeat(id, { snd: (n) => said.push(n), rng: () => 0.5 });
    const until = (phase, limit = 60000) => {
      for (let t = 0; t < limit && b.phase !== phase && !b.done; t += 16) b.update(16);
      assert.equal(b.phase, phase, id + " " + phase + " が来ない");
    };
    b.tap(); // 前の話を送った指では、失敗にしない
    assert.equal(b.phase, "wait");
    for (let t = 0; t < 700; t += 16) b.update(16);
    b.tap();
    assert.equal(b.phase, "early", id);
    assert.ok(b.msg.text);
    const wide = [];
    for (let k = 0; k < 6; k++) {
      until("cue");
      let n = 0;
      while (b.phase === "cue") {
        b.update(16);
        n += 16;
      }
      assert.equal(b.phase, "late");
      wide.push(n);
    }
    assert.ok(wide[5] > wide[0], id + " 失敗を重ねると、待ってくれる長さが延びる " + wide.join());
    until("cue");
    b.tap();
    assert.equal(b.phase, "hit");
    for (let t = 0; t < 2000; t += 16) b.update(16);
    assert.equal(b.done, "ok");
    assert.ok(said.length >= 4);
  }
});

t("名前の流れ: 曲の長さで終わり、とばせる。音が無くても進む", async () => {
  const { barAt, createRoll, LAST, ROLL_ART } = await import("../src/roll.js");
  let was = -1;
  for (let i = 1; i <= 64; i++) {
    assert.ok(barAt(i) > was, "小節の時刻は、先へ進む");
    was = barAt(i);
  }
  assert.ok(barAt(64) < LAST && barAt(64) > LAST - 6, "最後の小節は、曲の終わりのそば " + barAt(64).toFixed(1));
  const s = newState();
  const r = createRoll(s, { ready: () => true, pos: () => null });
  let t = 0;
  let song = 0;
  while (r.T < LAST - 1 && t < 400) {
    r.update(1 / 20, t);
    t += 1 / 20;
    if (r.bgm === "owari") song += 1;
  }
  assert.ok(song > 3000, "歌が流れる");
  assert.equal(r.done, false, "歌の途中では終わらない");
  r.tap(100, 100);
  for (let i = 0; i < 40; i++) r.update(1 / 20, (t += 1 / 20));
  assert.equal(r.done, true, "題が出たあとは、どこを押しても終わる");
  // 途中でとばす：1回目は札が出るだけ
  const q = createRoll(s, { ready: () => true, pos: () => null });
  for (let i = 0; i < 400; i++) q.update(1 / 20, i / 20);
  q.tap(100, 100);
  q.update(1 / 20, 21);
  assert.ok(!q.done && q.rects().length === 1, "まず札が出る");
  const b = q.rects()[0];
  q.tap(b.x + 5, b.y + 5);
  for (let i = 0; i < 40; i++) q.update(1 / 20, 21 + i / 20);
  assert.equal(q.done, true);
  // 使う絵が、ぜんぶ読みこみ表にある
  const { HAVE, LATER } = await import("../src/art.js");
  const known = new Set([...HAVE, ...LATER]);
  assert.deepEqual([...new Set(ROLL_ART())].filter((n) => !known.has(n)), []);
});

t("絵の読みこみ表: 書いてある絵は、ぜんぶ置き場にある", async () => {
  const fs = await import("node:fs");
  const { HAVE, LATER, fileOf } = await import("../src/art.js");
  const dir = new URL("../assets/", import.meta.url);
  const files = new Set(fs.readdirSync(dir));
  assert.deepEqual([...HAVE, ...LATER].filter((n) => !files.has(fileOf(n))), []);
  assert.equal(new Set([...HAVE, ...LATER]).size, HAVE.length + LATER.length, "二重に書いていない");
});

t("終章の場面: 立っている人・ついて来る人の絵があり、出入りの名が正しい", async () => {
  const { visibleExits } = await import("../src/scene.js");
  const { NPC_ART } = await import("../src/render.js");
  const { HAVE, LATER } = await import("../src/art.js");
  const known = new Set([...HAVE, ...LATER]);
  for (const id of ["lhtop_yoru", "hill_yoru", "cellar_yoru", "port_yoru", "home_yoru", "port_yu", "kane_x", "port_kiku", "cellar_x", "port_x", "shimai", "kuchi", "hama_yoake", "hama_asa", "home_asa", "port_asa", "port_saigo", "ato_hashi", "ato_mio", "ato_iwa", "ato_akari"]) {
    const sc = SCENES[id];
    assert.ok(sc, id);
    for (const e of sc.exits || []) assert.ok(e.to === "map" || SCENES[e.to], `${id} の出口 ${e.to}`);
    for (const o of sc.objs || []) {
      assert.ok(EVENTS[o.event], `${id} の ${o.id} の出来事 ${o.event}`);
      assert.ok(o.x >= 0 && o.x <= sc.width, `${id} の ${o.id} の場所`);
      if (o.kind === "person" && NPC_ART && NPC_ART[o.id]) assert.ok(known.has(NPC_ART[o.id]), `${id} の ${o.id} の絵 ${NPC_ART[o.id]}`);
    }
    for (const v of sc.bgAlt || []) assert.ok(known.has("bg_" + v.name), `${id} の背景 ${v.name}`);
    assert.ok(visibleExits);
  }
});
