import { newHero } from "./data/rpg.js";
import { KOKORO_OPEN } from "./data/kokoro.js";

export const ERAS = ["now", "oya", "sail", "past", "kodai", "dusk"];
export const ERA_NAME = { now: "現在", oya: "20年前", sail: "150年前", past: "300年前", kodai: "3000年前", dusk: "暮れ残り" };

export const TEAM_MAX = 3;

// 連れて歩く組に入れる／ひかえにする。できなければ理由を返す
export function toggleTeam(s, id) {
  if (!s.party.includes(id)) return "none";
  if (id === "nagi") return "lead";
  const i = s.team.indexOf(id);
  if (i >= 0) {
    s.team.splice(i, 1);
    return "out";
  }
  if (s.team.length >= TEAM_MAX) return "full";
  s.team.push(id);
  return "in";
}

export function newState() {
  return {
    v: 1,
    era: "now",
    mode: "scene",
    sceneId: "home_now",
    x: 300,
    y: 660,
    flags: KOKORO_OPEN ? { kokoro: true } : {},
    visited: ["now"],
    party: ["nagi"], // 仲間になった全員
    team: ["nagi"], // いま連れて歩く組（3人まで。ナギは外せない）
    items: {},
    cords: 3,
    light: 0, // ホムラの光の技を使った回数。多いほどイサリが育つ
    gold: 30,
    beadBox: [], // 持っていて、誰の紐にも通していない結び玉
    heroes: { nagi: newHero("nagi") },
  };
}

export function setFlag(s, name) {
  s.flags[name] = true;
}

export function visit(s, era) {
  if (ERAS.includes(era) && !s.visited.includes(era)) s.visited.push(era);
}

export function join(s, id) {
  if (!s.party.includes(id)) s.party.push(id);
  if (!s.heroes[id]) s.heroes[id] = newHero(id);
  if (!s.team.includes(id) && s.team.length < TEAM_MAX) s.team.push(id);
}

export function addItem(s, id, n = 1) {
  s.items[id] = (s.items[id] || 0) + n;
}
