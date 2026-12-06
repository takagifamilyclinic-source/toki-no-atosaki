import { test } from "./cond.js";

export function visibleObjs(scene, flags) {
  return (scene.objs || []).filter((o) => test(o.when, flags));
}

export function visibleExits(scene, flags) {
  return (scene.exits || []).filter((e) => test(e.when, flags));
}

export function nearObj(scene, flags, x, range = 60) {
  let best = null;
  for (const o of visibleObjs(scene, flags)) {
    const d = Math.abs(o.x - x);
    if (d <= range && (!best || d < Math.abs(best.x - x))) best = o;
  }
  return best;
}

export function nearExit(scene, flags, x, range = 60) {
  let best = null;
  for (const e of visibleExits(scene, flags)) {
    const d = Math.abs(e.x - x);
    if (d <= range && (!best || d < Math.abs(best.x - x))) best = e;
  }
  return best;
}

// limits＝旗しだいで、ここより先へ歩けない所（水に沈んだ洞の奥など）
export function clampToBand(scene, x, y, flags) {
  let hi = scene.width - 40;
  if (flags) for (const l of scene.limits || []) if (test(l.when, flags)) hi = Math.min(hi, l.max);
  return {
    x: Math.max(40, Math.min(hi, x)),
    y: Math.max(scene.band[0], Math.min(scene.band[1], y)),
  };
}

export function enterEvent(scene, flags) {
  for (const e of scene.enter || []) if (test(e.when, flags)) return e.event;
  return null;
}
