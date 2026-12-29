// 鐘の浜。鐘と綱は背景から外してあり（tools/yoru.py）、鐘の音が鳴るたびに、ここで揺らす。
// 8章の山場では、女・子ども・獣・岩のかげのみんなを、旗が立ってからの時間で動かす。
import { ART, drawArt, setShade, want } from "./art.js";
import { drawCel, walkCel, idleCel, breath } from "./motion.js";
import { since } from "./isari.js";
import { awase, ichi, shiftAt } from "./relief.js";

const PI2 = Math.PI * 2;
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (x) => {
  const v = cl(x);
  return v * v * (3 - 2 * v);
};
const rnd = (i) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// ---- 鐘と綱 ----
const KN = { kane_dusk: "kn_dusk", kane_oya: "kn_dusk", kane_x_umi: "kn_dusk", kane_x_yoru: "kn_yoru", kane_x_asa: "kn_asa" };
const PX = 1183; // 鐘を吊る所（画面の高さ8）
const PY = 8;
let tolls = []; // 鳴った時刻
export const toll = (t) => {
  tolls = tolls.filter((v) => t >= v && t - v < 12).concat(t);
};
const lastToll = (t) => (tolls.length && t >= tolls[tolls.length - 1] ? t - tolls[tolls.length - 1] : 99);
const swing = (t) => tolls.reduce((m, v) => (t < v ? m : m + 0.24 * Math.exp(-(t - v) / 2.6) * Math.sin(((t - v) * PI2) / 1.6)), 0);
// 綱を引く深さ（0〜1）
const pull = (v) => (v < 0.13 ? v / 0.13 : v < 0.45 ? 1 : v < 1.1 ? 1 - ease((v - 0.45) / 0.65) : 0);

export function drawKane(ctx, cam, bg, t) {
  const name = KN[bg];
  if (!name) return;
  want(name);
  const im = ART[name];
  if (!im) return;
  // 梁の所と、綱の下のはし。鐘の口のあたりは、すきまの空の奥行きになるので、梁の奥行きに合わせる
  const [ux, uy, um] = ichi(PX, PY + 100, 0, PX, 280), [lx, ly, lm] = ichi(1190, 500, 0, 1190, 600);
  const top = ux - PX;
  const low = lx - 1190;
  const th = swing(t);
  const v = lastToll(t);
  const p = 13 * pull(v);
  const c = Math.cos(th);
  const n = Math.sin(th);
  ctx.save();
  ctx.translate(-cam, 0);
  // 綱：短く切って、上は鐘の口に、下は握る手に付いて動く
  const dx = 7 * c - 106 * n - 7;
  const dy = 7 * n + 106 * c - 106;
  for (let i = -2; i < 41; i++) {
    const y = i * 10;
    const u = cl(y / 400);
    const hum = 5 * Math.exp(-v / 0.9) * Math.sin(u * 9 - v * 17) * Math.sin(Math.PI * u);
    const Y = 122 + y + p + dy * (1 - u), m = um * (1 - u) + lm * u;
    ctx.drawImage(im, 114, i < 0 ? 20 + y + 20 : y, 24, 10, 1180 + top * (1 - u) + low * u + dx * (1 - u) ** 1.7 + hum, (uy + (Y - PY) * um) * (1 - u) + (ly + (Y - 400) * lm) * u, 24 * m, 10 * m + 0.6);
  }
  ctx.save();
  ctx.translate(ux, uy);
  ctx.scale(um, um);
  ctx.rotate(th);
  ctx.drawImage(im, 0, 0, 112, 118, -55, 4, 112, 118);
  ctx.restore();
  // 鳴った音の輪
  if (v < 2.4) {
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 3; i++) {
      const u = (v - i * 0.22) / 1.7;
      if (u <= 0 || u >= 1) continue;
      ctx.strokeStyle = `rgba(255,228,176,${0.4 * (1 - u) ** 2})`;
      ctx.lineWidth = 5 - 3 * u;
      ctx.beginPath();
      ctx.arc(ux, uy + 76, 60 + 760 * (1 - (1 - u) ** 1.6), 0, PI2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

// ---- 港の小さな鐘 ----
// 枠・鐘・綱を分けて描く。鳴ると鐘が揺れ、綱は、そばに立つ女の手までつながる
let ko = [];
export const tollKo = (t) => {
  ko = ko.filter((v) => t >= v && t - v < 8).concat(t);
};
const lastKo = (t) => (ko.length && t >= ko[ko.length - 1] ? t - ko[ko.length - 1] : 99);
// 女が綱を握っているか（鐘を背にして話す時は、手を離して、綱はまっすぐ下がる）
export const tsunaTe = (scene, o, playerX, t) => (scene.id === "port_now" || scene.id === "port_yu") && o.id === "kane_onna_now" && (playerX < o.x || lastKo(t) < 1.6);
export function drawKoOnna(ctx, x, foot, h, t) {
  const p = pull(lastKo(t));
  want("npc_kane2_te");
  ctx.save();
  ctx.translate(x, foot);
  ctx.rotate(-0.05 * p);
  ctx.scale(1 + 0.02 * p, 1 - 0.055 * p);
  const ok = drawArt(ctx, "npc_kane2_te", 0, 0, h, true, p ? 0 : breath(t, 2));
  ctx.restore();
  return ok;
}
// hand＝綱を握っている人の足もと [x, y, 背の高さ]
export function drawKoKane(ctx, x, foot, h, t, hand) {
  for (const n of ["obj_kane_waku", "obj_kane_tsuri", "obj_kane_tsuna"]) want(n);
  if (!ART.obj_kane_waku || !ART.obj_kane_tsuri || !ART.obj_kane_tsuna) return false;
  const k = h / 208;
  const th = -ko.reduce((m, v) => (t < v ? m : m + 0.26 * Math.exp(-(t - v) / 1.5) * Math.sin(((t - v) * PI2) / 0.95)), 0);
  drawArt(ctx, "obj_kane_waku", x, foot, h);
  const py = foot - h + 54 * k;
  const ax = x - 98 * k * Math.sin(th); // 舌の先
  const ay = py + 98 * k * Math.cos(th);
  const p = pull(lastKo(t));
  let bx = x - 60 * k * Math.sin(th * 0.7);
  let by = ay + 46 * k;
  let sag = 0;
  if (hand) {
    bx = hand[0] - 0.167 * hand[2];
    by = hand[1] - hand[2] * (0.62 - 0.04 * p);
    sag = 15 * (1 - p) + 1;
  }
  const mx = (ax + bx) / 2;
  const my = (ay + by) / 2 + 2 * sag;
  const n = Math.max(2, Math.round((Math.hypot(bx - ax, by - ay) + sag) / (7 * k)));
  let lx = ax;
  let ly = ay;
  for (let i = 1; i <= n; i++) {
    const u = i / n;
    const qx = (1 - u) ** 2 * ax + 2 * u * (1 - u) * mx + u * u * bx;
    const qy = (1 - u) ** 2 * ay + 2 * u * (1 - u) * my + u * u * by;
    ctx.save();
    ctx.translate((lx + qx) / 2, (ly + qy) / 2);
    ctx.rotate(Math.atan2(qy - ly, qx - lx) - Math.PI / 2);
    drawArt(ctx, "obj_kane_tsuna", 0, 4.4 * k, 8.8 * k);
    ctx.restore();
    lx = qx;
    ly = qy;
  }
  ctx.save();
  ctx.translate(x, py);
  ctx.rotate(th);
  drawArt(ctx, "obj_kane_tsuri", 0, 102 * k, 104 * k);
  ctx.restore();
  return true;
}

// ---- 綱を引く人 ----
// 話のあいだ、綱のそばまで歩いて行って握る。鐘が鳴るたびに、体ごと沈む。x＝立つ所（絵の手が、綱の所へ来る）
const HIKU = {
  kane_dusk: { id: "tsugumi", x: 1170, y: 604, h: 102, now: (f, busy) => busy && f.t_tsuna && !f.t_bell, from: "t_tsuna" },
  kane_x: { id: "tsugumi", x: 1170, y: 604, h: 102, now: (f, busy) => busy && f.x_tsuna, from: "x_tsuna" },
  hama_asa: { id: "hakari", x: 1219, y: 606, h: 132, now: (f) => !f.x_yonda0 },
};
const deta = {};
// いま綱を引いている人（列や、町に立つ人からは外す）
export const tsunaHito = (scene, flags, busy) => {
  const q = HIKU[scene.id];
  return q && q.now(flags, busy) ? q.id : null;
};
// その人の居場所。綱のそばまで歩いてから握る人は、歩いている所
export function tsunaX(scene, flags, t, playerX) {
  const q = HIKU[scene.id];
  if (!q.from) return q.x;
  const x0 = (deta[scene.id] ??= Math.min(q.x, playerX + 24));
  return Math.min(q.x, x0 + 150 * since(flags, q.from, t));
}
export function tsunaPerson(ctx, cam, scene, flags, t, playerX, busy) {
  if (!tsunaHito(scene, flags, busy)) {
    delete deta[scene.id];
    return null;
  }
  const q = HIKU[scene.id];
  const art = `npc_${q.id}_te`;
  want(art);
  const x = tsunaX(scene, flags, t, playerX);
  if (x < q.x) return { x, y: q.y, h: q.h, draw: () => drawCel(ctx, "pc_" + q.id, walkCel(q.id + "9", x, q.y, true, t, q.h), x - cam, q.y + 8, q.h, false) };
  const v = lastToll(t);
  const p = pull(v);
  const dir = q.id === "hakari" ? -1 : 1; // 綱のある側
  return {
    x,
    y: q.y,
    h: q.h,
    draw: () => {
      ctx.save();
      ctx.translate(x - cam, q.y + 8);
      ctx.rotate(-0.07 * p * dir);
      ctx.scale(1 + 0.02 * p, 1 - 0.07 * p);
      const ok = drawArt(ctx, art, 0, 0, q.h, false, p ? 0 : breath(t, 5));
      ctx.restore();
      return ok;
    },
  };
}

// ---- 8章の浜：背景のすぐ上に描く物（白い筋・戸の灯） ----
const DOOR = { x: 326, y: 440, w: 52, h: 106 };
const suji = (x) => 366 + 76 * (1 - ((x - 760) / 900) ** 2); // 沖の筋の高さ
// 海の見えている所。[左, 右, 切り抜く形]
const UMI = [
  [-20, 164, [[-20, 340], [164, 340], [160, 500], [-20, 500]]],
  [440, 466, [[440, 340], [462, 340], [462, 500], [426, 500]]],
  [796, 1062, [[798, 340], [1064, 340], [1053, 434], [1004, 462], [1003, 500], [812, 500], [812, 480], [797, 420]]],
  [1300, 1620, [[1300, 340], [1620, 340], [1620, 500], [1368, 500], [1358, 462], [1318, 434]]],
];
function line(ctx, pts, k, w = 1) {
  for (const [lw, a, c] of [[16, 0.1, "150,196,255"], [7, 0.26, "190,220,255"], [2.6, 0.95, "250,253,255"]]) {
    ctx.strokeStyle = `rgba(${c},${a * k})`;
    ctx.lineWidth = lw * w;
    ctx.beginPath();
    pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
}

export function drawHamabe(ctx, cam, flags, t) {
  const S = (f) => since(flags, f, t);
  const oki = S("z_suji");
  const nuke = [S("z_nuke1"), S("z_nuke2"), S("z_nuke3")]; // 岬・社の森・港
  const suna = S("z_suna");
  const to = S("z_to");
  if (S("z_kieta") >= 0) return;
  ctx.save();
  ctx.translate(-cam, 0);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // 沖の底を、端から端まで走る筋。鐘が鳴るたびに、右から順にはずれる
  if (oki >= 0) {
    const head = -60 + 1720 * ease(oki / 1.3);
    UMI.forEach(([x0, x1, clip], g) => {
      const off = nuke[[2, 2, 1, 0][g]];
      const k = off < 0 ? 1 : cl(1 - off / 1.5);
      if (k <= 0 || head < x0) return;
      ctx.save();
      ctx.beginPath();
      clip.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
      ctx.clip();
      ctx.globalCompositeOperation = "lighter";
      const pts = [];
      const slack = off < 0 ? 0 : ease(off / 1.2);
      for (let x = x0; x <= Math.min(x1, head); x += 6) pts.push([x, suji(x) + 1.6 * Math.sin(x * 0.06 - t * 5) + slack * (26 * Math.sin(x * 0.021 + off * 3) + 30)]);
      if (pts.length > 1) line(ctx, pts, k * (0.86 + 0.14 * Math.sin(t * 4 + g)));
      // 走る頭と、はずれた所から立つ光の粒
      if (head > x0 && head < x1 + 30) {
        const q = ctx.createRadialGradient(head, suji(head), 0, head, suji(head), 46);
        q.addColorStop(0, "rgba(240,248,255,0.9)");
        q.addColorStop(1, "rgba(150,196,255,0)");
        ctx.fillStyle = q;
        ctx.fillRect(head - 46, suji(head) - 46, 92, 92);
      }
      ctx.restore();
    });
    ctx.globalCompositeOperation = "lighter";
    nuke.forEach((off, i) => {
      if (off < 0 || off > 2.6) return;
      const [x0, x1] = [[1320, 1600], [810, 1040], [0, 150]][i];
      for (let j = 0; j < 26; j++) {
        const v = (off - rnd(j) * 0.9) / 1.6;
        if (v <= 0 || v >= 1) continue;
        const x = x0 + (x1 - x0) * rnd(j + 40);
        ctx.fillStyle = `rgba(226,240,255,${0.85 * (1 - v)})`;
        ctx.fillRect(x + 10 * Math.sin(v * 6 + j), suji(x) - 120 * v * (0.4 + rnd(j + 80)), 3, 3);
      }
    });
    ctx.globalCompositeOperation = "source-over";
  }
  // 砂の下で、浜を囲む筋
  if (suna >= 0) {
    const k = ease(suna / 0.9) * (0.8 + 0.2 * Math.sin(t * 5)) * (to >= 0 ? 1.3 : 1);
    const half = ease(suna / 1.1);
    const y = (x) => 520 + 158 * Math.sqrt(Math.max(0, 1 - ((x - 760) / 800) ** 2));
    ctx.globalCompositeOperation = "lighter";
    for (const s of [-1, 1]) {
      const pts = [];
      for (let q = 1; q >= 1 - half; q -= 0.012) pts.push([760 + s * 800 * q, y(760 + s * 800 * q) + 2 * Math.sin(q * 60 - t * 6)]);
      if (pts.length > 1) line(ctx, pts, 0.8 * k, 1.5);
      for (let j = 0; j < 20; j++) {
        const v = (t * 0.9 + rnd(j + s * 7)) % 1;
        const q = 1 - half * rnd(j + 30);
        const x = 760 + s * 800 * q;
        ctx.fillStyle = `rgba(255,240,214,${0.6 * k * (1 - v)})`;
        ctx.fillRect(x + (rnd(j + 60) - 0.5) * 30 * v, y(x) - 34 * v * (0.4 + rnd(j + 90)), 3, 3);
      }
    }
    ctx.globalCompositeOperation = "source-over";
  }
  // 端の家の戸が開く
  if (to >= 0) awase(ctx, 352, 600, 0, () => {
    const k = ease(to / 0.22);
    const x = DOOR.x + shiftAt(352, 600);
    ctx.globalAlpha = k;
    const g = ctx.createLinearGradient(0, DOOR.y, 0, DOOR.y + DOOR.h);
    g.addColorStop(0, "#ffe6a4");
    g.addColorStop(0.6, "#ffcf7a");
    g.addColorStop(1, "#e79a52");
    ctx.fillStyle = g;
    ctx.fillRect(x, DOOR.y, DOOR.w, DOOR.h);
    // 中の卓と、湯気の立つ椀
    ctx.fillStyle = "#8a4c30";
    ctx.fillRect(x + 22, DOOR.y + 72, 30, 5);
    ctx.fillRect(x + 26, DOOR.y + 77, 4, 26);
    ctx.fillStyle = "#fff6dc";
    ctx.fillRect(x + 30, DOOR.y + 65, 11, 7);
    ctx.fillRect(x + 34, DOOR.y + 54 - ((t * 9) % 8), 3, 6);
    // 内がわへ開いた戸
    ctx.fillStyle = "#4a2622";
    ctx.fillRect(x, DOOR.y, 9, DOOR.h);
    ctx.fillStyle = "#2c1618";
    ctx.fillRect(x + 9, DOOR.y, 3, DOOR.h);
    ctx.globalCompositeOperation = "lighter";
    const h = ctx.createRadialGradient(x + 30, 500, 10, x + 30, 510, 190);
    h.addColorStop(0, "rgba(255,196,110,0.5)");
    h.addColorStop(1, "rgba(255,150,70,0)");
    ctx.fillStyle = h;
    ctx.fillRect(x - 160, 320, 380, 380);
    ctx.fillStyle = "rgba(255,190,104,0.3)";
    ctx.beginPath();
    ctx.moveTo(x, 548);
    ctx.lineTo(x + DOOR.w, 548);
    ctx.lineTo(x + DOOR.w + 74, 640);
    ctx.lineTo(x - 26, 640);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  });
  ctx.restore();
}

// ---- 8章の浜：人と同じ順（手前ほど後）に描く物 ----
const ONNA = 1164; // 綱を握る女の立つ所
const RUN = 340; // 子どもの足の速さ
const MACHI = 1092; // 子どもが、女の前で止まる所
const IWA_X = 1349;
const KEMONO = [[1244, 584], [832, 606], [722, 618]]; // 女の足もとに1匹、みんなのうしろに2匹
export const hamaOnly = (scene) => scene.id === "kane_oya";

export function hamaPeople(ctx, cam, flags, t, playerX, bare) {
  const S = (f) => since(flags, f, t);
  const out = [];
  const put = (x, y, h, draw, bare) => out.push({ x, y, h, draw, bare });
  const cel = (id, name, i, x, y, h, dir) => drawCel(ctx, name + id, i, x - cam, y + 8, h, dir < 0);
  const mori = S("z_moriagari");
  const ke = S("z_kemono");
  const iwa = S("z_iwa");
  const naru = S("z_kane");
  const ko = S("z_hashiru");
  const ie = S("z_ie");
  const sode = S("z_sode");
  const to = S("z_to");
  const kieta = S("z_kieta");
  const deru = S("z_deru");
  const harau = S("z_harau");
  const saru = S("z_saru");
  const furu = S("z_furu");

  // 岩。人は、この後ろへ回れる
  want("obj_iwa");
  put(IWA_X, 597, 0, () => {
    const im = ART.obj_iwa;
    if (!im) return;
    const x = 1254 - cam;
    ctx.drawImage(im, x, 608 - im.height);
    if (naru < 0 && flags.z_touma) {
      // 音の無い夕方の、くすんだ色
      ctx.save();
      ctx.globalAlpha = 0.34;
      setShade("120,84,120");
      drawArt(ctx, "obj_iwa", IWA_X - cam, 608, im.height);
      setShade(null);
      ctx.restore();
    }
  }, true);
  if (bare) return out; // 戦いのあいだは、岩だけ

  // 砂から上がってくる獣
  if (mori >= 0 && iwa < 0)
    KEMONO.forEach(([x0, y], i) => {
      const a = i ? ke - 0.12 * i : mori; // 1つめは、女の足もとで先に盛り上がる
      if (a < 0) return;
      const up = ke < 0 ? 0 : ease((ke - 0.12 * i) / 0.8);
      const go = (x0 < ONNA ? 16 : -26) * ease((ke - 0.9) / 2.4);
      const x = x0 + go;
      put(x, y, 0, () => {
        const X = x - cam;
        const m = ease(a / 0.5) * (1 - 0.55 * up);
        if (up > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(X - 130, y - 160, 260, 164);
          ctx.clip();
          drawArt(ctx, "foe_harihami", X, y + 6 + 96 * (1 - up), 96, x0 < ONNA, breath(t, i, 0.03));
          ctx.restore();
        }
        // 盛り上がった砂。まわりの砂と同じ明るさにして、下も丸める（平らに切ると、板を置いたように見える）
        for (const [w, h, c] of [[62, 21, "#3f2629"], [56, 17, "#573634"], [40, 10, "#6d443a"]]) {
          ctx.fillStyle = c;
          ctx.beginPath();
          ctx.ellipse(X, y + 6, w, h * m + 1, 0, Math.PI, PI2);
          ctx.ellipse(X, y + 6, w, h * 0.3 * m + 1, 0, 0, Math.PI);
          ctx.fill();
        }
        for (let j = 0; j < 14; j++) {
          const v = (t * 1.3 + rnd(j + i * 20)) % 1;
          const s = rnd(j + 50) * 2 - 1;
          ctx.fillStyle = `rgba(214,164,104,${0.8 * (1 - v) * cl(a / 0.3) * (1 - 0.6 * up)})`;
          ctx.fillRect(X + s * (26 + 40 * v), y - 6 - 54 * m * Math.sin(Math.PI * v) * (0.4 + rnd(j + 70)), 4, 4);
        }
      }, true);
    });

  // 鐘撞きの女
  if (!flags.z_modoru) {
    let x = ONNA;
    let dir = playerX < x ? -1 : 1;
    let art = "npc_kane_te";
    let step = false;
    let p = 0;
    let hop = 0;
    let far = 1; // 遠ざかるほど小さい
    let usui = 1;
    if (mori >= 0) dir = 1;
    if (iwa >= 0) dir = -1;
    if (naru >= 0) {
      dir = 1;
      p = pull(lastToll(t));
      hop = naru < 0.16 ? 14 * Math.sin((Math.PI * naru) / 0.16) : 0;
    }
    if (ko > (MACHI - 340) / RUN) dir = -1;
    if (ie > 1.3) dir = 1;
    if (to >= 0) {
      dir = -1;
      x -= 44 * ease(to / 0.8);
      step = to < 0.8;
      p = 0;
    }
    if (kieta >= 0) {
      x = ONNA - 44;
      art = "npc_kane";
      dir = deru > 1.1 ? 1 : -1;
      step = false;
    }
    let lean = -0.07 * p;
    if (harau >= 0 && harau < 2.6) lean = 0.07 * Math.sin((Math.PI * harau) / 2.6);
    if (saru >= 0) {
      // 港のほうへ、浜ぞいに遠ざかる。1度だけふり返る
      const a = 3.6;
      const rest = 1.8;
      const go = saru < a ? saru : saru < a + rest ? a : saru - rest;
      step = !(saru >= a && saru < a + rest);
      dir = step ? -1 : 1;
      far = 1 / (1 + 0.052 * go);
      x = 800 + (ONNA - 44 - 800 - 118 * go) * far;
      usui = 1 - ease(S("z_mienai") / 2.1); // 見えなくなる
    }
    want(art);
    want("npc_kane");
    if (x > -80 && usui > 0)
      put(x, 355 + 249 * far, 128 * far, () => {
        ctx.save();
        ctx.globalAlpha = usui;
        ctx.translate(x - cam, 355 + 255 * far - hop - (step ? 4 * far * Math.abs(Math.sin(t * 8)) : 0));
        ctx.rotate(lean + (step ? 0.022 * Math.sin(t * 8) : 0));
        ctx.scale(far * (1 + 0.02 * p), far * (1 - 0.055 * p));
        const ok = drawArt(ctx, art, 0, 0, 132, dir < 0, p || step ? 0 : breath(t, 3));
        ctx.restore();
        return ok;
      });
    // 髪から払う砂
    if (harau >= 0.3 && harau < 3)
      put(x + 66, 611, 0, () => {
        for (let j = 0; j < 22; j++) {
          const v = (harau - 0.3 - rnd(j) * 1.6) / 0.9;
          if (v <= 0 || v >= 1) continue;
          ctx.fillStyle = `rgba(240,200,140,${0.9 * (1 - v)})`;
          ctx.fillRect(x + 66 - cam + (rnd(j + 20) - 0.5) * 44, 514 + 84 * v * v, 3, 3);
        }
      }, true);
  }

  // 走ってくる子ども
  if (ko >= 0 && kieta < 0) {
    const at = (v) => Math.min(MACHI, 40 + RUN * v);
    let x = at(ko);
    let y = 604;
    let dir = 1;
    let run = x < MACHI;
    if (ie >= 0) {
      const k = to >= 0 ? 3 : 1; // 戸が開くまでに、かならず着く
      x = Math.max(352, at(ko - ie) - RUN * (ie + (to >= 0 ? to * (k - 1) : 0)));
      run = x > 352;
      dir = -1;
      y = 604 - 44 * ease((470 - x) / 118);
    }
    const gone = to < 0 ? 0 : ease((to - 0.5) / 0.5);
    put(x, y, 102, () => {
      ctx.save();
      ctx.globalAlpha = 1 - 0.15 * gone;
      const ok = cel("tsugumi", "pc_", run ? walkCel("ko8", x, y, true, t, 102) : idleCel("ko8", t), x, y - 6 * gone, 102, dir);
      ctx.restore();
      return ok;
    });
  }

  // 岩のかげの、みんな
  if (iwa >= 0 && !flags.z_modoru) {
    for (const [id, x, y] of [["sayo", 1394, 590], ["hayase", 1450, 602], ["ganji", 1498, 598], ["homura", 1542, 604], ["migiwa", 1582, 600]]) put(x, y, 128, () => cel(id, "pc_", idleCel(id, t), x, y, 128, -1));
    // 飛び出そうとするナギの、袖をつかむ
    const nx = 1348 - (sode < 0 ? 0 : 46 * ease(sode / 0.2) - 18 * ease((sode - 0.45) / 0.5));
    put(nx, 590, 128, () => cel("nagi", "pc_", sode >= 0 && sode < 0.2 ? walkCel("nagi8", nx, 590, true, t) : idleCel("nagi", t), nx, 590, 128, -1));
    // いまのツグミ。浜が消えたあと、岩のかげから出る
    const k = deru < 0 ? 0 : cl((deru * 92) / 116);
    const x = 1302 - 116 * k;
    const y = 588 + 17 * ease(k * 2.4);
    const walk = k > 0 && k < 1;
    put(x, y, 102, () => (furu >= 0 ? cel("tsugumi", "at_", [1, 2, 3, 4, 5, 4, 3, 2][Math.floor(furu * 7) % 8], x, y, 102, -1) : cel("tsugumi", "pc_", walk ? walkCel("tsugumi8", x, y, true, t, 102) : idleCel("tsugumi", t), x, y, 102, -1)));
  }
  return out;
}
