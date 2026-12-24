import { SCENES } from "./data/scenes.js";
import { PLACES } from "./data/world.js";
import { nearestWalkable } from "./overworld.js";
import { ERAS } from "./state.js";
import { test } from "./cond.js";

export const MAP_ERAS = ["now", "past", "dusk"]; // 入り江の全体図がある時代

export const WHY_TEXT = {
  same: "いまいる時代",
  unvisited: "まだ渡ったことがない",
  indoor: "ここからは浜へ下りられない。外へ出れば渡れる",
  nowatch: "月盤を持っていない",
  far: "この土地からは、まだ渡れない",
  stuck: "いまは渡れない", // 一覧に出す短い訳。押すと場面ごとの訳（text）を言う
};

export function canSwitch(s, toEra) {
  if (!s.flags.watch) return { ok: false, why: "nowatch" };
  if (!ERAS.includes(toEra) || !s.visited.includes(toEra))
    return { ok: false, why: "unvisited" };
  if (toEra === s.era) return { ok: false, why: "same" };
  // 事故で落ちた時代：帰り道が見つかるまで、月盤は利かない
  if (s.mode === "scene") {
    const st = SCENES[s.sceneId].stuck;
    if (st && !test(st.unless, s.flags))
      return { ok: false, why: "stuck", text: st.why };
  }
  // 知っている時代へは、訳が言えてから渡る（場面ごとの lock）
  if (s.mode === "scene") {
    // 1つでも、順に見る並びでもよい（「まだ訳が無い」「もう過ぎた」のように、止める訳が変わる所）
    for (const lk of [].concat((SCENES[s.sceneId].lock || {})[toEra] || []))
      if (!test(lk.unless, s.flags))
        return { ok: false, why: "stuck", text: lk.why };
  }
  if (s.mode === "scene" && !SCENES[s.sceneId].outdoor)
    return { ok: false, why: "indoor" };
  if (s.mode === "scene") {
    const place = PLACES.find((p) => p.id === SCENES[s.sceneId].place);
    if (place && place.far && !place.scene[toEra])
      return { ok: false, why: "far" };
    // 全体図の無い時代（帆の時代）へは、その時代の場面がある土地からだけ
    if (!MAP_ERAS.includes(toEra) && !(place && place.scene[toEra]))
      return { ok: false, why: "far" };
  } else if (!MAP_ERAS.includes(toEra)) {
    // 全体図からは渡れない時代。入り江の20年前に用があるあいだは、渡り口を教える
    const port = toEra === "oya" && s.flags.z_hanashi && !s.flags.z_modoru;
    return { ok: false, why: "far", ...(port ? { text: "20年前へは、港の浜から渡る。" } : {}) };
  }
  return { ok: true };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// 同じ地点の別の時代へ。立てない所なら最寄りの立てる所へ。
export function switchEra(s, toEra) {
  if (s.mode === "map") {
    s.era = toEra;
    const p = nearestWalkable(toEra, s.flags, s.x, s.y);
    s.x = p.x;
    s.y = p.y;
    return;
  }
  const from = SCENES[s.sceneId];
  const place = PLACES.find((p) => p.id === from.place);
  const toId = place && place.scene[toEra];
  const to = toId && SCENES[toId];
  s.era = toEra;
  if (to && to.outdoor) {
    s.sceneId = to.id;
    s.x = clamp((s.x * to.width) / from.width, 40, to.width - 40);
    s.y = clamp(s.y, to.band[0], to.band[1]);
    return;
  }
  s.mode = "map";
  s.sceneId = null;
  const p = nearestWalkable(
    toEra,
    s.flags,
    place ? place.x : s.x,
    place ? place.y + 50 : s.y,
  );
  s.x = p.x;
  s.y = p.y;
}
