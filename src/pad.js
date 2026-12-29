// 十字キーとコントローラ。計算だけを置く（画面にも端末にも触らない）。
// ・指の十字キー：左半分に指を置くと、その場所を中心に出る。指を中心からずらした向きへ歩く
// ・市販のコントローラ：ブラウザの標準（Gamepad API）で読む。十字／左スティック＝歩く・選ぶ、
//   下のボタン＝決定、右のボタン＝もどる、スタート＝月盤

export const DEAD = 18; // 指をこれだけずらすまでは、向きなし

// ずれ（dx,dy）から8方向へ。{x:-1|0|1, y:-1|0|1}
export function dir8(dx, dy, dead = DEAD) {
  const d = Math.hypot(dx, dy);
  if (d < dead) return { x: 0, y: 0 };
  const a = Math.atan2(dy, dx);
  const k = Math.round(a / (Math.PI / 4));
  const T = [
    [1, 0],
    [1, 1],
    [0, 1],
    [-1, 1],
    [-1, 0],
    [-1, -1],
    [0, -1],
    [1, -1],
  ];
  const [x, y] = T[((k % 8) + 8) % 8];
  return { x, y };
}

const mid = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

// 押せる所の一覧の中で、いまの所（cur）から向き dir にある、いちばん近い所の番号。無ければ cur
// まん中どうしではなく、ふちとふちの間で測る（幅の広い段と小さいボタンが混ざっても、見たとおりに動く）
export function nextFocus(rects, cur, dir) {
  if (!rects.length) return -1;
  if (cur < 0 || cur >= rects.length) return 0;
  if (!dir.x && !dir.y) return cur;
  const a = rects[cur], c = mid(a);
  const naname = dir.x && dir.y;
  const hiroi = (r) => (dir.x ? r.w : r.h); // 進む向きの大きさ
  let best = cur;
  let bestScore = Infinity;
  for (let i = 0; i < rects.length; i++) {
    if (i === cur) continue;
    const r = rects[i], m = mid(r);
    const dx = m.x - c.x;
    const dy = m.y - c.y;
    const along = dx * dir.x + dy * dir.y; // 向きに沿った進み
    if (along <= 4) continue;
    const zure = Math.abs(dx * dir.y - dy * dir.x); // 横へのずれ
    let score = along + zure * 2.5;
    if (!naname) {
      const saki = along - (hiroi(a) + hiroi(r)) / 2; // ふちとふちの間。重なっていればマイナス
      if (saki < -0.75 * Math.min(hiroi(a), hiroi(r))) continue; // 先ではなく、横や上下にある物
      const yoko = Math.max(0, zure - (dir.x ? a.h + r.h : a.w + r.w) / 2);
      score = Math.max(0, saki) + yoko * 2.5 + zure * 0.2;
    }
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

// 押したあとの選び枠。mae・ato は、押す前と後の一覧。
// 品（shina）を選んだら、金のボタン（kin）へ移る。押した所が無くなったら、いちばん近い所へ（最後の「とじる」へは、勝手に行かない）
export function atoFocus(mae, ato, cur) {
  const m = mae[cur];
  if (!m || !ato.length) return 0;
  const kin = ato.findIndex((r) => r.kin);
  if (m.shina && kin >= 0) return kin;
  const onaji = ato.findIndex((r) => r.x === m.x && r.y === m.y && r.w === m.w && r.h === m.h);
  if (onaji >= 0) return onaji;
  const c = mid(m), tooi = (r) => Math.hypot(mid(r).x - c.x, mid(r).y - c.y);
  let best = 0;
  for (let i = 1; i < ato.length - 1; i++) if (tooi(ato[i]) < tooi(ato[best])) best = i;
  return best;
}

// コントローラ1台ぶんを読む。prev は前のコマの結果（押した瞬間を取るため）
// 返す：dir＝いま倒している向き、tap＝このコマで新しく倒した向き、a/b/start＝このコマで押した
export function readPad(gp, prev) {
  const none = { x: 0, y: 0 };
  if (!gp)
    return { dir: none, tap: none, a: false, b: false, start: false, bag: false, team: false, bead: false, yomi: false, held: {} };
  const btn = (i) => !!(gp.buttons && gp.buttons[i] && gp.buttons[i].pressed);
  const ax = (i) =>
    gp.axes && typeof gp.axes[i] === "number" ? gp.axes[i] : 0;
  let x = (btn(15) ? 1 : 0) - (btn(14) ? 1 : 0);
  let y = (btn(13) ? 1 : 0) - (btn(12) ? 1 : 0);
  if (!x && !y) {
    const s = dir8(ax(0), ax(1), 0.45);
    x = s.x;
    y = s.y;
  }
  const held = { a: btn(0), b: btn(1), start: btn(9) || btn(2), bag: btn(3), team: btn(4), bead: btn(5), yomi: btn(8), x, y };
  const p = (prev && prev.held) || {};
  const tap = x !== (p.x || 0) || y !== (p.y || 0) ? { x, y } : { x: 0, y: 0 };
  return {
    dir: { x, y },
    tap,
    a: held.a && !p.a,
    b: held.b && !p.b,
    start: held.start && !p.start,
    bag: held.bag && !p.bag,
    team: held.team && !p.team,
    bead: held.bead && !p.bead,
    yomi: held.yomi && !p.yomi, // SELECT＝読み返し
    held,
  };
}
