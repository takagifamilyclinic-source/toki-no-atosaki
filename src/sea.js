// 内海の図。港を押すと、アトサキ号が航路をたどって進む（入り江の全体図のように自由には歩かない）。
// 出来事の ["sea"] で開き、着いた港を dest に入れて閉じる。そのあと ["seago"] が港の出来事を起こす。
import { drawAmbient } from "./ambient.js";
import { W, H } from "./data/world.js";
import { nuru, kumo } from "./haba.js";
import { SEA_PORTS as PORTS2, SEA_AT } from "./data/ch2.js";
import { CH3_SEA_PORTS } from "./data/ch3.js";
import { CH4_SEA_PORTS, CH4_SEA_AT } from "./data/ch4.js";
import { CH5_SEA_PORTS, CH5_SEA_AT } from "./data/ch5.js";
import { CH6_SEA_PORTS, CH6_SEA_AT } from "./data/ch6.js";
import { CH7_SEA_PORTS, CH7_SEA_AT } from "./data/ch7.js";
import { CH7B_SEA_PORTS, CH7B_SEA_AT } from "./data/ch7b.js";
import { test } from "./cond.js";
import { ART, drawArt } from "./art.js";
import { sfx } from "./sound.js";

const BACK = { x: W - 250, y: 24, w: 226, h: 54 };
const SAIL_S = 2.6; // 1つの航路にかかる秒
const inRect = (r, px, py) =>
  px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;

// 航路は、沖へふくらむ弓なりの線
function along(a, b, k) {
  const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.18;
  const my = (a.y + b.y) / 2 - (b.x - a.x) * 0.18;
  const u = 1 - k;
  return {
    x: u * u * a.x + 2 * u * k * mx + k * k * b.x,
    y: u * u * a.y + 2 * u * k * my + k * k * b.y,
  };
}

export function createSea(s) {
  // 話が進むと港が増える。land: false の所は、着けない（図の上で話すだけ）
  const SEA_PORTS = PORTS2.concat(CH3_SEA_PORTS, CH4_SEA_PORTS, CH5_SEA_PORTS, CH6_SEA_PORTS, CH7_SEA_PORTS, CH7B_SEA_PORTS).filter((p) => test(p.when, s.flags));
  const hereId = s.seaAt || SEA_AT[s.sceneId] || CH4_SEA_AT[s.sceneId] || CH5_SEA_AT[s.sceneId] || CH6_SEA_AT[s.sceneId] || CH7_SEA_AT[s.sceneId] || CH7B_SEA_AT[s.sceneId] || "mio";
  const here = SEA_PORTS.find((p) => p.id === hereId) || SEA_PORTS[0];
  const canLand = here.land !== false;
  const m = { closed: false, dest: null, here: here.id };
  let to = null;
  let k = 0;
  let face = 1;

  m.go = (id) => {
    const p = SEA_PORTS.find((q) => q.id === id);
    if (!p || to) return false;
    if (p.id === here.id) {
      if (!canLand) return false;
      m.dest = here.id;
      m.closed = true;
      return true;
    }
    to = p;
    k = 0;
    sfx("fune");
    face = p.x >= here.x ? 1 : -1;
    return true;
  };
  m.rects = () => (to ? [] : [...SEA_PORTS.map((q) => ({ x: q.x - 48, y: q.y - 48, w: 96, h: 96 })), ...(canLand ? [BACK] : [])]);
  m.tap = (px, py) => {
    if (to) return;
    if (canLand && inRect(BACK, px, py)) return void m.go(here.id);
    const p = SEA_PORTS.find((q) => Math.hypot(q.x - px, q.y - py) < 64);
    if (p) m.go(p.id);
  };
  m.update = (dt) => {
    if (!to) return;
    k += dt / SAIL_S;
    if (k >= 1) {
      m.dest = to.id;
      m.closed = true;
    }
  };
  m.draw = (ctx, t, quiet = false) => {
    const im = ART.bg_sea_map;
    if (im && im.complete && im.naturalWidth) {
      ctx.drawImage(im, 0, 4, im.width, im.height - 8, 0, 0, W, H); // 上下のはしの3行は黒いので、使わない
      drawAmbient(ctx, "sea_map", 0, t);
      kumo(ctx, t, im, undefined, 4);
    } else {
      ctx.fillStyle = "#2f6f9c";
      nuru(ctx);
    }
    // 題
    ctx.fillStyle = "rgba(12,17,28,0.72)";
    ctx.beginPath();
    ctx.roundRect(24, 24, 250, 54, 12);
    ctx.fill();
    ctx.fillStyle = "#e8c56a";
    ctx.font = "bold 28px serif";
    ctx.textAlign = "left";
    ctx.fillText("内海の図", 44, 61);
    // 航路（点線）
    if (to) {
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      for (let i = 1; i < 24; i++) {
        const p = along(here, to, i / 24);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // 港
    for (const p of SEA_PORTS) {
      const isHere = p.id === here.id;
      const pulse = 1 + 0.12 * Math.sin(t * 3 + p.x);
      ctx.strokeStyle = isHere
        ? "rgba(255,255,255,0.9)"
        : "rgba(232,197,106,0.95)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 22 * (to ? 1 : pulse), 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = isHere
        ? "rgba(255,255,255,0.35)"
        : "rgba(232,197,106,0.3)";
      ctx.fill();
      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      const tw = ctx.measureText(p.name).width + 24;
      const ly = p.y + 34;
      ctx.fillStyle = "rgba(12,17,28,0.8)";
      ctx.beginPath();
      ctx.roundRect(p.x - tw / 2, ly, tw, 32, 8);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.fillText(p.name, p.x, ly + 23);
    }
    // 船
    const pos = to ? along(here, to, Math.min(1, k)) : { x: here.x, y: here.y };
    const bob = Math.sin(t * 2.4) * 3;
    if (!drawArt(ctx, "obj_atosaki", pos.x, pos.y + 14 + bob, 84, face < 0)) {
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.moveTo(pos.x - 18, pos.y + bob);
      ctx.lineTo(pos.x + 18, pos.y + bob);
      ctx.lineTo(pos.x, pos.y - 30 + bob);
      ctx.closePath();
      ctx.fill();
    }
    if (quiet) return;
    // 案内
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(12,17,28,0.72)";
    ctx.beginPath();
    ctx.roundRect(W / 2 - 250, H - 62, 500, 42, 10);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "20px sans-serif";
    ctx.fillText(to ? to.name + "へ……" : "行き先の港を押そう", W / 2, H - 34);
    if (canLand && !to) {
      ctx.fillStyle = "rgba(12,17,28,0.8)";
      ctx.beginPath();
      ctx.roundRect(BACK.x, BACK.y, BACK.w, BACK.h, 12);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "22px sans-serif";
      ctx.fillText("港へ戻る", BACK.x + BACK.w / 2, BACK.y + 35);
    }
  };
  return m;
}
