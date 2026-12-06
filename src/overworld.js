import { test } from "./cond.js";
import { LAND, PLACES, HOME, W, H } from "./data/world.js";

function inPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

export function walkable(era, flags, x, y) {
  if (!(x >= 0 && x <= W && y >= 0 && y <= H)) return false;
  const lands = LAND[era] || [];
  return lands.some((l) => test(l.when, flags) && inPoly(l.poly, x, y));
}

// 舟の上か（陸ではなく、舟の道の上）
export function afloat(era, flags, x, y) {
  const lands = (LAND[era] || []).filter((l) => test(l.when, flags));
  if (lands.some((l) => !l.sea && inPoly(l.poly, x, y))) return false;
  return lands.some((l) => l.sea && inPoly(l.poly, x, y));
}

// 目標へ dist だけ歩く。歩けない所の手前で止まる（軸ごとにすべる）。
export function stepToward(era, flags, pos, target, dist) {
  let { x, y } = pos;
  let left = dist;
  while (left > 0) {
    const dx = target.x - x;
    const dy = target.y - y;
    const d = Math.hypot(dx, dy);
    if (!(d > 0.5)) return { x, y, arrived: true };
    const step = Math.min(4, left, d);
    const nx = x + (dx / d) * step;
    const ny = y + (dy / d) * step;
    if (walkable(era, flags, nx, ny)) {
      x = nx;
      y = ny;
    } else if (
      Math.abs(dx) > 0.5 &&
      walkable(era, flags, x + Math.sign(dx) * step, y) &&
      Math.abs(dx) >= Math.abs(dy) * 0.3
    ) {
      x += Math.sign(dx) * step;
    } else if (
      Math.abs(dy) > 0.5 &&
      walkable(era, flags, x, y + Math.sign(dy) * step) &&
      Math.abs(dy) >= Math.abs(dx) * 0.3
    ) {
      y += Math.sign(dy) * step;
    } else {
      return { x, y, arrived: true };
    }
    left -= step;
  }
  return { x, y, arrived: Math.hypot(target.x - x, target.y - y) <= 0.5 };
}

export function placeAt(era, flags, x, y) {
  for (const p of PLACES) {
    if (!p.scene[era]) continue;
    if (p.when && !test(p.when[era], flags)) continue;
    if (Math.hypot(p.x - x, p.y - y) <= p.r) return p;
  }
  return null;
}

export function nearestWalkable(era, flags, x, y) {
  if (walkable(era, flags, x, y)) return { x, y };
  for (let r = 8; r <= 600; r += 8) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const nx = x + Math.cos(a) * r;
      const ny = y + Math.sin(a) * r;
      if (walkable(era, flags, nx, ny)) return { x: nx, y: ny };
    }
  }
  return { ...HOME };
}

// 道を探す。16px のます目で幅優先に広げ、目標に着けなければ、着ける所のうち目標にいちばん近い所まで。
const CELL = 16;
const COLS = Math.ceil(W / CELL);
const ROWS = Math.ceil(H / CELL);
const NEIGHBORS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function findPath(era, flags, from, to) {
  const start = nearestWalkable(era, flags, Number.isFinite(from.x) ? from.x : HOME.x, Number.isFinite(from.y) ? from.y : HOME.y);
  const tx = Number.isFinite(to.x) ? to.x : start.x;
  const ty = Number.isFinite(to.y) ? to.y : start.y;
  const center = (c, r) => ({ x: c * CELL + CELL / 2, y: r * CELL + CELL / 2 });
  const ok = (c, r) => {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return false;
    const p = center(c, r);
    return walkable(era, flags, p.x, p.y);
  };
  // 出発のます目（中心が歩けなければ、まわりの歩けるます目）
  let sc = Math.floor(start.x / CELL);
  let sr = Math.floor(start.y / CELL);
  if (!ok(sc, sr)) {
    let found = null;
    for (let d = 1; d <= 3 && !found; d++) {
      for (let dc = -d; dc <= d && !found; dc++) for (let dr = -d; dr <= d && !found; dr++) if (ok(sc + dc, sr + dr)) found = [sc + dc, sr + dr];
    }
    if (!found) return [{ x: start.x, y: start.y }];
    [sc, sr] = found;
  }
  const idx = (c, r) => r * COLS + c;
  const prev = new Int32Array(COLS * ROWS).fill(-2);
  const queue = [idx(sc, sr)];
  prev[idx(sc, sr)] = -1;
  let best = idx(sc, sr);
  let bestD = Infinity;
  for (let qi = 0; qi < queue.length; qi++) {
    const cur = queue[qi];
    const c = cur % COLS;
    const r = (cur - c) / COLS;
    const p = center(c, r);
    const d = Math.hypot(p.x - tx, p.y - ty);
    if (d < bestD) {
      bestD = d;
      best = cur;
    }
    for (const [dc, dr] of NEIGHBORS) {
      const nc = c + dc;
      const nr = r + dr;
      if (!ok(nc, nr)) continue;
      // 斜めは、角を突っ切らないよう両隣も歩けるときだけ
      if (dc !== 0 && dr !== 0 && !(ok(c + dc, r) && ok(c, r + dr))) continue;
      const ni = idx(nc, nr);
      if (prev[ni] !== -2) continue;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  const cells = [];
  for (let cur = best; cur !== -1; cur = prev[cur]) cells.push(cur);
  cells.reverse();
  const path = cells.map((i) => center(i % COLS, (i - (i % COLS)) / COLS));
  // 目標そのものが歩けて、最後のます目からまっすぐ行けるなら、ぴったりそこまで
  const last = path[path.length - 1];
  if (walkable(era, flags, tx, ty) && Math.hypot(last.x - tx, last.y - ty) <= CELL * 1.5) path.push({ x: tx, y: ty });
  return path;
}
