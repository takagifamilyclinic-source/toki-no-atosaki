import { newState, ERAS } from "./state.js";
import { SCENES } from "./data/scenes.js";
import { newHero, HERO_BASE, GEAR, BEADS, FUTA, beadSlots, giveBead } from "./data/rpg.js";

// 育ちの記録を整える（前の版の記録には無いので足す。おかしな値は作り直す）
function fixHeroes(s) {
  if (!isObj(s.heroes)) s.heroes = {};
  // 連れて歩く組：仲間のうちから3人まで。ナギは必ず先頭
  const team = Array.isArray(s.team) ? s.team.filter((id, i, a) => s.party.includes(id) && a.indexOf(id) === i) : s.party.slice();
  s.team = ["nagi", ...team.filter((id) => id !== "nagi")].slice(0, 3);
  if (!Number.isFinite(s.gold) || s.gold < 0) s.gold = 30;
  const seen = new Set();
  for (const id of s.party) {
    if (!HERO_BASE[id]) continue;
    const h = s.heroes[id];
    const ok =
      isObj(h) &&
      Number.isInteger(h.lv) &&
      h.lv >= 1 &&
      Number.isFinite(h.exp) &&
      Number.isFinite(h.hp) &&
      Number.isFinite(h.tp) &&
      (h.weapon === null || !!GEAR[h.weapon]) &&
      (h.armor === null || !!GEAR[h.armor]) &&
      (h.charm === undefined || h.charm === null || !!GEAR[h.charm]);
    if (!ok) s.heroes[id] = newHero(id);
    else if (h.charm === undefined) h.charm = null;
    if (!isObj(s.heroes[id].plus)) s.heroes[id].plus = {};
    // 結び玉：知らない玉・穴より多い玉・2つめの同じ玉は落とす
    const hh = s.heroes[id];
    if (hh.futa !== undefined && !(FUTA[hh.futa] && FUTA[hh.futa].hero === id)) delete hh.futa;
    hh.beads = (Array.isArray(hh.beads) ? hh.beads : [])
      .filter((b) => isObj(b) && BEADS[b.id] && !seen.has(b.id) && seen.add(b.id))
      .map((b) => ({ id: b.id, pts: Number.isFinite(b.pts) && b.pts > 0 ? Math.floor(b.pts) : 0 }))
      .slice(0, beadSlots(hh.lv));
  }
  s.beadBox = (Array.isArray(s.beadBox) ? s.beadBox : [])
    .filter((b) => isObj(b) && BEADS[b.id] && !seen.has(b.id) && seen.add(b.id))
    .map((b) => ({ id: b.id, pts: Number.isFinite(b.pts) && b.pts > 0 ? Math.floor(b.pts) : 0 }));
  // 玉の場面を足す前に先まで進めていた記録には、通った所の玉を渡す
  for (const [id, flag] of Object.entries(BEAD_AT)) if (s.flags[flag]) giveBead(s, id);
  if (s.flags.end) s.flags.b_kai = true;
  return s;
}

// 玉と、それを手に入れる場面を過ぎた印
export const BEAD_AT = { kai: "end", issen: "m_cleared", kugi: "s_funakui", suzu: "t_kage", yuno: "k_night", neishi: "i_night", shio: "r_ring" };

export const KEY = "toki.save.v1";

export function serialize(s) {
  return JSON.stringify(s);
}

function isObj(o) {
  return !!o && typeof o === "object" && !Array.isArray(o);
}

// 記録として使える形か
export function yoi(s) {
  return (
    isObj(s) &&
    s.v === 1 &&
    ERAS.includes(s.era) &&
    (s.mode === "map" || s.mode === "scene") &&
    Number.isFinite(s.x) &&
    Number.isFinite(s.y) &&
    isObj(s.flags) &&
    isObj(s.items) &&
    Array.isArray(s.visited) &&
    Array.isArray(s.party) &&
    (s.mode === "map" ||
      (typeof s.sceneId === "string" &&
        !!SCENES[s.sceneId] &&
        SCENES[s.sceneId].era === s.era))
  );
}

export function deserialize(str) {
  try {
    const s = JSON.parse(str);
    return yoi(s) ? fixHeroes(s) : newState();
  } catch {
    return newState();
  }
}

export function saveTo(storage, s) {
  try {
    storage.setItem(KEY, serialize(s));
    return true;
  } catch {
    return false;
  }
}

// 「前の日」の控え。結末のあとからでも、支度の前へ戻れる
export const EVE_KEY = "toki.eve.v1";
export function keepEve(storage, s) {
  try {
    storage.setItem(EVE_KEY, serialize(s));
    return true;
  } catch {
    return false;
  }
}
export function loadEve(storage) {
  try {
    const str = storage.getItem(EVE_KEY);
    const s = str ? deserialize(str) : null;
    return s && s.flags.z_end ? s : null; // こわれた控えは、無いものとして扱う
  } catch {
    return null;
  }
}
// 結末まで見た印。題の画面の灯台に、灯がともる
export const CLEAR_KEY = "toki.clear.v1";
export function markClear(storage, s) {
  try {
    storage.setItem(CLEAR_KEY, JSON.stringify({ light: s.light || 0, waits: s.waits || 0 }));
    return true;
  } catch {
    return false;
  }
}
export function clearInfo(storage) {
  try {
    const o = JSON.parse(storage.getItem(CLEAR_KEY));
    return isObj(o) ? o : null;
  } catch {
    return null;
  }
}

export function hasSave(storage) {
  try {
    return !!storage.getItem(KEY);
  } catch {
    return false;
  }
}

export function loadFrom(storage) {
  try {
    const str = storage.getItem(KEY);
    return str ? deserialize(str) : newState();
  } catch {
    return newState();
  }
}
