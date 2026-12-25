// 終章を、画面なしで頭から終わりまで通す。試験（tests/core.test.js）と、撮影用の記録づくりの両方で使う
//   node tools/tooshi.mjs <出力先のフォルダ> ['{"ties":["father","misago"],"light":0}']   止まるたびの記録を <番号_場面>.json に書く
import { createRunner } from "../src/events.js";
import { newState } from "../src/state.js";
import { newHero, equipBest, gainExp, expNeed, restAll } from "../src/data/rpg.js";
import { EVENTS } from "../src/data/script.js";
import { SCENES } from "../src/data/scenes.js";
import { enterEvent, visibleObjs, visibleExits } from "../src/scene.js";
import { serialize } from "../src/save.js";

export const ALL = ["nagi", "sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura"];
// 8章を終えた所の記録
export function eve9({ ties = ["father", "misago"], light = 0, lv = 34 } = {}) {
  const s = newState();
  for (const h of ALL) {
    const st = (s.heroes[h] = newHero(h));
    while (st.lv < lv) gainExp(h, st, expNeed(st.lv) - st.exp);
  }
  s.party = ALL.slice();
  s.team = ALL.slice(0, 3);
  for (const f of ["intro", "delivered", "gone", "cord", "wick", "watch", "moonwatch", "arrived_past", "end", "m_cleared", "s_funakui", "t_kage", "k_night", "i_night", "r_ring", "pile", "w_end2", "z_hanashi", "z_modoru", "z_haha", "z_note", "z_iu", "z_end", "q_misago", "q_te", "ch8", "ch9", ...ties.map((t) => "tie_" + t)]) s.flags[f] = true;
  s.visited = ["now", "past", "dusk", "sail", "oya", "kodai", "taiko"];
  s.light = light;
  if (light) s.flags.x_hikari = true;
  s.gold = 500;
  s.items = { ...s.items, onigiri: 3 };
  equipBest(s);
  restAll(s);
  s.mode = "scene";
  s.sceneId = "lhtop_now";
  s.era = "now";
  s.x = 800;
  s.y = 640;
  return s;
}
// どの場面で、だれ（何）に話すか。書いた順に回る。goto＝出口で隣の場面へ
const YORU = ["y_note", "y_mado", "y_akari", ">hill_yoru", "ganji", "tagane", "hakari", ">cellar_yoru", "y_hi", "father", "y_ishi", "homura", ">hill_yoru", ">port_yoru", "shop", "fisher", "granny", "migiwa", "sayo", "misago", "uro", "kane_chiisai", "kane_onna_now", "y_tsuka", "hayase", ">home_yoru", "tsugumi", "y_hashira", "y_neru"];
const ROUTE = {
  lhtop_now: ["#note"],
  lhtop_yoru: YORU,
  kane_x: ["hiwa", "wakamono", "obaba", "hakari", "kane"],
  port_x: ["shop", "fisher", "granny", "kid", "misago", "uro", "mother", "hakari", "hiwa", "kane_onna_now", "atosaki_p"],
  shimai: ["kai1", "kai2", "kai3", "kai4", "father_ito"],
  kuchi: ["father", "k_hashira", "mother"],
};
// opts：state 記録／pick 選択肢の選び方 (問い, 札の数)→番号／at 止まるたび (s, 場面, 直前の話)／say せりふごと／view 戦い・一拍など
export function through(opts = {}) {
  const s = opts.state || eve9(opts);
  const log = [];
  let kept = null;
  let cleared = false;
  const r = createRunner(s, { keep: () => (kept = serialize(s)), clear: () => (cleared = true) });
  const pick = opts.pick || (() => 0);
  const play = (id, cmds) => {
    if (!r.start(cmds || EVENTS[id])) throw new Error("始まらない " + id);
    log.push(id);
    for (let i = 0; i < 4000 && r.busy; i++) {
      const v = r.view;
      if (!v) throw new Error("止まった " + id);
      if (opts.view) opts.view(v, r, s, id);
      if (v.kind === "say") r.tap();
      else if (v.kind === "choice") r.choose(pick(v.prompt, v.opts.length, id));
      else if (v.kind === "flash") r.tick(v.ms + 1);
      else r.resolve(v.kind === "battle" ? "win" : "close");
    }
    if (r.busy) throw new Error("終わらない " + id);
    if (opts.at) opts.at(s, s.sceneId, id);
  };
  // 入った時の出来事が無くなるまで進める
  const settle = () => {
    for (let i = 0; i < 40; i++) {
      const ev = s.mode === "scene" && enterEvent(SCENES[s.sceneId], s.flags);
      if (!ev) return;
      play(ev);
    }
    throw new Error("入った時の出来事が、くり返している " + s.sceneId);
  };
  const go = (step) => {
    const sc = SCENES[s.sceneId];
    if (step[0] === ">") {
      const e = visibleExits(sc, s.flags).find((q) => q.to === step.slice(1));
      if (!e) throw new Error(`${s.sceneId} から ${step} へ出られない`);
      s.sceneId = e.to;
      s.era = SCENES[e.to].era;
      s.x = e.tx ?? SCENES[e.to].entryX ?? 200;
      if (opts.at) opts.at(s, s.sceneId, step);
    } else if (step[0] === "#") play(step.slice(1));
    else {
      const o = visibleObjs(sc, s.flags).find((q) => q.id === step);
      if (!o) return; // 紐しだいで居ない人
      s.x = o.x + (s.x < o.x ? -70 : 70);
      play(o.event);
    }
    settle();
  };
  settle();
  const seen = [];
  for (let i = 0; i < 60 && !s.flags.x_end; i++) {
    const at = s.sceneId;
    const steps = opts.route && opts.route[at] ? opts.route[at] : ROUTE[at];
    seen.push(at);
    if (steps) {
      for (const st of steps) {
        const here = s.sceneId;
        go(st);
        if (s.sceneId !== here && st[0] !== ">") break; // 話の中で場面が替わった
      }
    } else {
      // 朝からは、その場にいる人みんなに話してから、先へ
      const done = new Set();
      for (let j = 0; j < 40 && s.sceneId === at && !s.flags.x_end; j++) {
        const o = visibleObjs(SCENES[at], s.flags).find((q) => !done.has(q.id + q.event));
        if (!o) break;
        done.add(o.id + o.event);
        go(o.id);
      }
      if (s.sceneId === at && !s.flags.x_end) {
        const e = visibleExits(SCENES[at], s.flags);
        const n = e.length ? e[seen.filter((q) => q === at).length % e.length] : null;
        if (!n) throw new Error("先へ進めない " + at);
        go(">" + n.to);
      }
    }
  }
  return { s, log, seen, kept, cleared, end: !!s.flags.x_end };
}

if (process.argv[1] && import.meta.url.endsWith("tooshi.mjs") && process.argv[1].endsWith("tooshi.mjs")) {
  const fs = await import("node:fs");
  const [dir, o = "{}"] = process.argv.slice(2);
  fs.mkdirSync(dir, { recursive: true });
  let n = 0;
  const res = through({ ...JSON.parse(o), at: (s, id, ev) => fs.writeFileSync(`${dir}/${String(n++).padStart(3, "0")}_${id}_${String(ev).replace(/[^\w]/g, "")}.json`, serialize(s)) });
  console.log("終わり", res.end, "控え", !!res.kept, "印", res.cleared, "場面", res.seen.join(">"));
  console.log(res.log.join(" "));
}
