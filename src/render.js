// 仮の絵。色と形だけ。本番の絵は後で差し替える。
import { test } from "./cond.js";
import { LAND, PLACES, SHAPES, W, H } from "./data/world.js";
import { visibleObjs, visibleHito, visibleExits, labelOf } from "./scene.js";
import { drawChika } from "./miseba.js";
import { drawKane, drawHamabe, hamaPeople, hamaOnly, tsunaPerson, tsunaTe, drawKoOnna, drawKoKane } from "./kane.js";
import { drawWakare, wakarePeople, isWakare } from "./wakare.js";
import { drawButai, drawKiri, drawTomoshi, butaiPeople, ageta } from "./butai.js";
import { drawArt, drawBg, setShade, shadeNow, KAGE_IRO, ART, coming, bgComing, want } from "./art.js";
import { soroeru, okuNo, arukiKata, migiE } from "./noteki.js";
import { hitoMai, mazu } from "./hito.js";
import { migimuki } from "./data/hone_hito.js";
import { koreha, korede, zurashi } from "./miburi.js";
import { ugokiAt } from "./ugoki.js";
import { shiftAt, setU } from "./relief.js";
import { OX, HL, SUNA, nuru, kumo } from "./haba.js";
import { drawAmbient } from "./ambient.js";
import { isFune, placeOf, inFront, drawFune, drawKobune } from "./fune.js";

// 場面にいる人の絵（objs の id → 絵の名前）
const NPC_ART = {
  ishigashira: "npc_ishigashira",
  nazuna: "npc_nazuna",
  urui: "npc_urui",
  yadori: "npc_yadori",
  murako: "npc_murako",
  soma: "npc_soma",
  toyo: "npc_toyo",
  misago: "npc_misago",
  wataribaba: "npc_wataribaba",
  watariko: "npc_watariko",
  homura: "npc_homura",
  omori: "npc_omori",
  miyakobito: "npc_miyakobito",
  nazunako: "npc_nazunako",
  tagane: "npc_tagane",
  sumi: "npc_sumi",
  touryou: "npc_touryou",
  osa: "npc_osa",
  kajika: "npc_kajika",
  ko: "npc_ko",
  toumoku: "npc_toumoku",
  obaba: "npc_obaba",
  hiwa: "npc_hiwa",
  funadaiku: "npc_funadaiku",
  hakari: "npc_hakari",
  wakamono: "npc_wakamono",
  migiwa: "walk_migiwa",
  aratame: "npc_aratame",
  ninai: "npc_ninai",
  urite: "npc_urite",
  foe_funakui: "foe_funakui",
  sakaba: "npc_sakaba",
  mizusaki: "npc_mizusaki",
  shoki: "npc_shoki",
  uriko: "npc_uriko",
  machiko: "npc_machiko",
  kagiban: "npc_kagiban",
  foe_kagiban: "foe_kagiban",
  foe_kui: "foe_tatemochi",
  kashira: "npc_kashira",
  uro: "npc_uro",
  tsugumi: "npc_tsugumi",
  foe_kure: "foe_kuregui",
  father: "npc_father",
  father_ito: "npc_father_ito", // 両手に糸を巻いて、はだし
  father_te: "npc_father_te", // 糸をはなしたあと
  mother: "npc_mother",
  shop: "npc_shop",
  fisher: "npc_fisher",
  granny: "npc_granny",
  kid: "npc_kid",
  peddler: "npc_peddler",
  guard: "npc_guard",
  sayo: "walk_sayo",
  hayase: "walk_hayase",
  ganji: "walk_ganji",
  foe_nushi: "foe_shinhami",
  foe_kogashira: "foe_kogashira",
  // 8章：20年前の港の人は、今ある町の人の絵を使う。昔のツグミとナズナも同じ
  itahagi: "npc_ninai",
  takidashi: "npc_uriko",
  kage_tsugumi: "npc_tsugumi",
  kage_nazuna: "npc_nazunako",
  hakari16: "mu_hakari_kome", // 米袋をかついでいる
  touma_waka: "npc_touma",
  seri_waka: "npc_seri",
  kane_onna: "npc_kane",
  kane_onna_now: "npc_kane2",
};
// 立っている人の絵の高さ（書いていない人は 132）
const NPC_H = { watariko: 100, wataribaba: 128, ko: 86, nazunako: 96, kage_nazuna: 96, toumoku: 126, foe_funakui: 250, foe_kagiban: 235, machiko: 100, foe_kure: 270, tsugumi: 104, kage_tsugumi: 104, foe_nushi: 230, foe_kogashira: 190, kid: 100, hiwa: 98, murako: 94, soma: 138 };
import { FIELD_H } from "./roam.js";
import { drawCel, walkCel, idleCel, breath, ashidori } from "./motion.js";
import { drawHama } from "./isari.js";

export const NOMI_SEC = 1.05; // 石工の頭が、槌を打つ間
// 槌を打っている人 [ずれ, 間]。音（main.js の uchiOto）も、この時刻に合わせる
export const UCHI = { iwa2: [0.4, 1.27], senzo: [0.2, 1.16], mukashi6: [0.7, 1.33], deshi: [0.3, 0.86] };
const horu = (n, [z, sec] = UCHI[n]) => (t) => ((t + z) % sec < 0.18 ? `mu_${n}_w2` : `mu_${n}_w1`); // 座って、石にのみを入れている人
// 話の進みで、持ち物や形が変わる人と物（先に合った物を使う）
const KAWARI = {
  guard: [[{ all: ["n_ban", { not: "n_end" }] }, "npc_guard_abura"]], // 火の番を引いて、油の壺を提げている
  ido: [["well", "obj_ido_futa"]], // 蓋をした。鈴は butai.js で
  ishigashira: [[undefined, (t) => (t % NOMI_SEC < 0.17 ? "mu_ishigashira_w2" : "mu_ishigashira_w1")]], // 座って、石にのみを当てている
  iwa2: [[undefined, horu("iwa2")]], // 里の石工も
  senzo: [[undefined, horu("senzo")]], // 150年前に、家の印を彫る人たち
  mukashi6: [[undefined, horu("mukashi6")]],
  mukashi7: [[undefined, horu("mukashi6", [0.1, 1.21])]],
  deshi: [[undefined, horu("deshi")]], // 舟釘を打つ、舟大工の弟子
};
const kawari = (o, flags, art, t) => {
  if (o.art) return o.art; // 場面の表で、姿を決めてある人
  const v = (KAWARI[o.id] || []).find(([w]) => test(w, flags))?.[1] || art;
  return typeof v === "function" ? v(t) : v;
};
const MUKANU = /^mu_(deshi_w|tsuchi|yumi$|ura[0-9]|homura_s$|kishi|hidoko|tsutsumi|yari|ishigashira_w|iwa2_w|mukashi6_w|senzo_w|tsuru|kaname|ishi|kaeshi|iwabune|saku|nabe_|kama$|kantera|homura_tsuri)/; // 主人公のほうを向かない絵
const MONO = /^(obj_|mu_(kaitate|kainagare|shichirin|tsuchi|yumi$|ura[0-9]|kishi|hidoko|tsutsumi|yari|tsuru|kaname|ishi[0-9]|kaeshi|iwabune|saku|nabe_|kama$|kantera))/; // 人ではなく、物
const daRe = (o) => o.id + "@" + o.x; // 場面の中の、どの1人か
// 奥の段にいる人は小さく。oku＝[[足もとのy, 大きさ], …]（手前から奥へ）
const okuK = (scene, y) => {
  const O = scene.oku;
  if (!O || y >= O[0][0]) return 1;
  for (let i = 1; i < O.length; i++) if (y >= O[i][0] || i === O.length - 1) return O[i][1] + (O[i - 1][1] - O[i][1]) * Math.max(0, (y - O[i][0]) / (O[i - 1][0] - O[i][0]));
  return 1;
};
// 場面に置く物の絵（objs の id → [絵の名前, 高さ]）
const THING_ART = { kai1: ["obj_kai", 40, 604], kai2: ["obj_kai2", 36, 598], kai3: ["obj_kai", 36, 606], kai4: ["obj_kai2", 40, 600], ashita: ["obj_ashita", 330, 492], nabe: ["mu_nabe_futa", 118], ashita_o: ["obj_ashita", 190, 378], kane_chiisai: ["obj_kane", 176], atosaki_d: ["obj_atosaki", 330, 492], atosaki_k: ["obj_atosaki", 360, 560], atosaki_s: ["obj_atosaki", 300, 580], atosaki_i: ["obj_atosaki", 300, 580], atosaki_r: ["obj_atosaki", 300, 580], atosaki_m: ["obj_atosaki", 280, 578, 522], atosaki_p: ["obj_atosaki", 380, 604, 528], kusu: ["obj_kusu", 640], z_kusu: ["obj_kusu", 560], nae: ["obj_nae", 150], ido: ["obj_ido", 176], bangi: ["obj_bangi", 150, 470], fune: ["obj_fune", 128], atosaki_w: ["obj_atosaki", 190, 534, 516], shimabune: ["mu_iwabune2", 196, 622] };

// 歩いている敵の名札（推奨Lvつき。手ごわい相手は赤）
function roamTag(ctx, r, x, top) {
  const text = r.label + (r.rec ? "　推奨Lv" + r.rec : "");
  ctx.font = "20px sans-serif";
  ctx.textAlign = "center";
  const tw = ctx.measureText(text).width + 22;
  ctx.fillStyle = r.hard ? "rgba(150,30,30,0.85)" : "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.roundRect(x - tw / 2, top - 32, tw, 30, 8);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.fillText(text, x, top - 11);
}
function blob(ctx, x, y, h, t) {
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(x, y, h * 0.4, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#7a4c7c";
  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.45 + Math.sin(t * 6) * 2, h * 0.38, h * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
}

export const PAL = {
  now: {
    sky1: "#8ec9ee",
    sky2: "#e6f4fb",
    sea: "#3d8fc4",
    land: "#9ccb7a",
    land2: "#7fb364",
    ground: "#c9b88a",
    far: "#7aa7c2",
    build: "#f4efe4",
    roof: "#c7553f",
    ink: "#24384a",
  },
  past: {
    sky1: "#b9c7a2",
    sky2: "#eef0da",
    sea: "#4f8f8a",
    land: "#8aa25a",
    land2: "#6f8a48",
    ground: "#a98f62",
    far: "#7f916e",
    build: "#8a6a45",
    roof: "#5b4630",
    ink: "#2e2a1e",
  },
  dusk: {
    sky1: "#5a3d7a",
    sky2: "#f0a24a",
    sea: "#8b6a4a",
    land: "#7a5f52",
    land2: "#65493f",
    ground: "#8f6f55",
    far: "#4b3558",
    build: "#4a3a44",
    roof: "#3a2c36",
    ink: "#1d1422",
  },
};

export const CHARA = { touma: "#2f4a80", homura: "#d08a3a", tsugumi: "#b98a92", migiwa: "#c9a23a", nagi: "#2f6fd0", sayo: "#e0603a", hayase: "#3f8a4f", ganji: "#7d8590" };

function poly(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
}

function sky(ctx, p, era) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.sky1);
  g.addColorStop(0.75, p.sky2);
  ctx.fillStyle = g;
  nuru(ctx);
  if (era === "dusk") {
    ctx.fillStyle = "#ffd08a";
    ctx.beginPath();
    ctx.arc(900, 430, 90, Math.PI, 0);
    ctx.fill();
  }
}

export function person(ctx, x, y, color, t, moving, scale = 1) {
  const bob = moving ? Math.sin(t * 12) * 3 : 0;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-20, -78 + bob, 40, 70, 14);
  ctx.fill();
  ctx.fillStyle = "#f3d9bd";
  ctx.beginPath();
  ctx.arc(0, -98 + bob, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- 全体図 ----
export function drawMap(ctx, s, era, t, actors, roamers = []) {
  const p = PAL[era];
  const sheet = era === "now" && s.flags.pile ? "bg_map_now_pile" : "bg_map_" + era;
  const im = ART[sheet];
  if (!im && coming(sheet) && waitBg(ctx, t)) return;
  if (im) {
    ctx.drawImage(im, 0, 0, W, H);
    if (era === "now" || era === "past") drawAmbient(ctx, "map_" + era, 0, t);
    kumo(ctx, t, im, era === "dusk" ? SUNA : undefined);
  } else {
    // 絵がまだ読めていないあいだの仮の形
    ctx.fillStyle = era === "dusk" ? "#6b4a5a" : p.sea;
    nuru(ctx);
    for (const key of ["WEST", "EAST"]) {
      ctx.fillStyle = p.land;
      poly(ctx, SHAPES[key]);
      ctx.fill();
    }
  }
  // 300年前：一番杭を打ったあとは、橋の西のたもとに杭が1本立っている
  if (era === "past" && s.flags.pile) {
    ctx.fillStyle = "#3f3122";
    ctx.fillRect(506, 322, 7, 30);
    ctx.fillStyle = "#6d5539";
    ctx.fillRect(498, 330, 23, 5);
  }
  // 入れる土地：足もとに光の輪、上に名札
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  for (const pl of PLACES) {
    if (pl.far || !pl.scene[era]) continue;
    const near = Math.hypot(pl.x - s.x, pl.y - s.y) < 110;
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.4 + pl.x * 0.01);
    ctx.strokeStyle = "rgba(255,236,170," + (0.55 + 0.35 * pulse) + ")";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(pl.x, pl.y, 24 + pulse * 5, 10 + pulse * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(255,236,170,0.16)";
    ctx.fill();
    const name = pl.label[era] || "";
    if (!name) continue;
    ctx.font = (near ? "bold 22px" : "20px") + " sans-serif";
    const tw = ctx.measureText(name).width + 28;
    // 画面の上のほうの土地は、ボタンに隠れないよう名札を下に出す
    const ly = pl.y < 230 ? pl.y + 52 : pl.y - 58;
    ctx.fillStyle = near ? "rgba(10,14,24,0.92)" : "rgba(10,14,24,0.72)";
    ctx.beginPath();
    ctx.roundRect(pl.x - tw / 2, ly - 24, tw, 34, 9);
    ctx.fill();
    ctx.strokeStyle = near ? "rgba(232,197,106,0.95)" : "rgba(232,197,106,0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = near ? "#f3e2ad" : "#e6e9ef";
    ctx.fillText(name, pl.x, ly);
  }
  // 舟の道（点線）
  for (const l of LAND[era] || []) {
    if (!l.sea || !test(l.when, s.flags)) continue;
    ctx.strokeStyle = "rgba(255,255,255,0.6)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 10]);
    ctx.beginPath();
    ctx.moveTo(l.poly[0][0] + 30, (l.poly[0][1] + l.poly[2][1]) / 2);
    ctx.lineTo(l.poly[1][0] - 30, (l.poly[0][1] + l.poly[2][1]) / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const teki = soroeru(ctx, roamers.map((r, i) => ({ key: "umi" + i, art: "foe_" + r.foe, h: (FIELD_H[r.foe] || 100) * 0.42, q: arukiKata(1.4 * Math.hypot(r.x - s.x, r.y - s.y)) })), t);
  for (const [i, r] of roamers.entries()) {
    const h = (FIELD_H[r.foe] || 100) * 0.42;
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 20 + Math.sin(t * 3) * 3, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (!okuNo(ctx, teki, "umi" + i, r.x, r.y + 4, r.dir > 0) && !drawArt(ctx, "foe_" + r.foe, r.x, r.y + 4, h, r.dir > 0 !== migiE(r.foe)) && !coming("foe_" + r.foe)) blob(ctx, r.x, r.y, h, t);
    if (Math.hypot(r.x - s.x, r.y - s.y) < 150) roamTag(ctx, r, r.x, r.y - h - 4);
  }
  for (const a of actors) {
    if (a.boat) {
      const by = a.y + Math.sin(t * 3) * 2;
      ctx.fillStyle = "#6b4a2c";
      poly(ctx, [
        [a.x - 26, by - 6],
        [a.x + 26, by - 6],
        [a.x + 18, by + 8],
        [a.x - 18, by + 8],
      ]);
      ctx.fill();
      ctx.fillStyle = "#efe6cf";
      poly(ctx, [
        [a.x, by - 40],
        [a.x + 18 * a.dir, by - 12],
        [a.x, by - 10],
      ]);
      ctx.fill();
      ctx.fillStyle = "#3a2a1a";
      ctx.fillRect(a.x - 1.5, by - 42, 3, 38);
    } else {
      // 足もとの影と、小さくした仲間の絵
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath();
      ctx.ellipse(a.x, a.y + 2, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      const bob = a.moving ? Math.abs(Math.sin(t * 11 + a.x * 0.05)) * 3 : 0;
      const mh = a.id === "tsugumi" ? 46 : 58;
      if (!a.id || !(drawCel(ctx, "pc_" + a.id, walkCel(a.id, a.x, a.y, a.moving, t, 58), a.x, a.y + 4, mh, a.dir < 0) || drawArt(ctx, "walk_" + a.id, a.x, a.y + 4 - bob, mh, a.dir < 0))) if (!coming("pc_" + a.id) && !coming("walk_" + a.id)) person(ctx, a.x, a.y, a.color, t, a.moving, 0.42);
    }
  }
  liftDark(ctx, t);
}

// ---- 場面 ----
function prop(ctx, pr, p, cam, era, t) {
  const par = pr.par ?? 1;
  const x = (pr.x ?? 0) - cam * par;
  const gy = 540;
  switch (pr.t) {
    case "sea":
      ctx.fillStyle = p.sea;
      nuru(ctx, 400, 160);
      break;
    case "drysea":
      ctx.fillStyle = p.sea;
      nuru(ctx, 420, 140);
      break;
    case "house":
    case "hut": {
      const w = pr.w || 160;
      const h = pr.h || 130;
      ctx.fillStyle = p.build;
      ctx.fillRect(x - w / 2, gy - h, w, h);
      ctx.fillStyle = p.roof;
      poly(ctx, [
        [x - w / 2 - 16, gy - h],
        [x, gy - h - 70],
        [x + w / 2 + 16, gy - h],
      ]);
      ctx.fill();
      break;
    }
    case "tower": {
      ctx.fillStyle = p.build;
      if (pr.broken) {
        poly(ctx, [
          [x - 60, gy],
          [x - 46, gy - 230],
          [x + 10, gy - 180],
          [x + 40, gy - 260],
          [x + 60, gy],
        ]);
        ctx.fill();
      } else {
        poly(ctx, [
          [x - 60, gy],
          [x - 40, gy - 400],
          [x + 40, gy - 400],
          [x + 60, gy],
        ]);
        ctx.fill();
        ctx.fillStyle = p.roof;
        ctx.fillRect(x - 52, gy - 440, 104, 40);
        ctx.fillStyle = "#3a3f4a";
        ctx.fillRect(x - 30, gy - 432, 60, 26);
      }
      break;
    }
    case "fort": {
      const w = pr.w || 400;
      ctx.fillStyle = p.build;
      ctx.fillRect(x - w / 2, gy - 220, w, 220);
      for (let i = 0; i < w; i += 60)
        ctx.fillRect(x - w / 2 + i, gy - 250, 34, 30);
      ctx.fillStyle = p.roof;
      ctx.fillRect(x - 40, gy - 110, 80, 110);
      break;
    }
    case "palisade":
      ctx.fillStyle = p.roof;
      for (let i = 0; i < 8; i++)
        (poly(ctx, [
          [x + i * 30, gy],
          [x + i * 30, gy - 90],
          [x + i * 30 + 11, gy - 110],
          [x + i * 30 + 22, gy - 90],
          [x + i * 30 + 22, gy],
        ]),
          ctx.fill());
      break;
    case "tree":
      ctx.fillStyle = "#5b4630";
      ctx.fillRect(x - 12, gy - 120, 24, 120);
      ctx.fillStyle = p.land2;
      ctx.beginPath();
      ctx.arc(x, gy - 170, 80, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "deck":
      if (drawKobune(ctx, t)) break;
      ctx.fillStyle = "#6b4a2c";
      ctx.beginPath();
      ctx.roundRect(x - 230, gy - 16, 560, 150, 18);
      ctx.fill();
      ctx.fillStyle = "#8a6238";
      ctx.fillRect(x - 214, gy - 6, 528, 122);
      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.lineWidth = 2;
      for (let i = 1; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 214, gy - 6 + i * 20);
        ctx.lineTo(x + 314, gy - 6 + i * 20);
        ctx.stroke();
      }
      break;
    case "boat":
      ctx.fillStyle = p.roof;
      poly(ctx, [
        [x - 90, gy - 30],
        [x + 90, gy - 30],
        [x + 60, gy + 6],
        [x - 60, gy + 6],
      ]);
      ctx.fill();
      break;
    case "pier":
      ctx.fillStyle = "#7a6248";
      ctx.fillRect(x - 120, gy - 14, 240, 14);
      break;
    case "bridge":
      ctx.fillStyle = "#d8d2c4";
      ctx.fillRect(x - 40, gy - 60, 420, 30);
      for (let i = 0; i < 4; i++) ctx.fillRect(x + i * 110, gy - 60, 26, 80);
      ctx.fillStyle = "#5b4630";
      ctx.fillRect(x + 8, gy - 30, 10, 50);
      break;
    case "hull":
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 8;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath();
        ctx.moveTo(x + i * 36, gy + 10);
        ctx.quadraticCurveTo(x + i * 50, gy - 120, x + i * 30, gy - 170);
        ctx.stroke();
      }
      break;
    case "shrinegate":
      ctx.fillStyle = "#b5442e";
      ctx.fillRect(x - 70, gy - 170, 16, 170);
      ctx.fillRect(x + 54, gy - 170, 16, 170);
      ctx.fillRect(x - 96, gy - 190, 192, 18);
      ctx.fillRect(x - 80, gy - 150, 160, 12);
      break;
    case "mio": {
      // 水門の前に並ぶ澪標（横木つきの杭）。水路図が残った歴史でだけ立っている
      // 格子は上がっている：門の中を暗く塗り、上のはしに格子の下端だけ残す
      ctx.fillStyle = "#0d1418";
      ctx.beginPath();
      ctx.moveTo(x - 86, 470);
      ctx.lineTo(x - 86, 300);
      ctx.quadraticCurveTo(x - 86, 222, x, 218);
      ctx.quadraticCurveTo(x + 98, 222, x + 98, 300);
      ctx.lineTo(x + 98, 470);
      ctx.fill();
      ctx.fillStyle = "#3a3f44";
      for (let k = -3; k <= 4; k++) ctx.fillRect(x + k * 22 - 3, 226 + Math.abs(k) * 5, 6, 30 - Math.abs(k) * 4);
      ctx.fillStyle = "rgba(60,110,100,0.5)";
      ctx.fillRect(x - 86, 452, 184, 18);
      for (let k = -2; k <= 2; k++) {
        if (k === 0) continue;
        const px = x + k * 120;
        ctx.fillStyle = "#5b4630";
        ctx.fillRect(px - 6, 392, 12, 126);
        ctx.fillStyle = "#3f3122";
        ctx.fillRect(px - 6, 392, 4, 126);
        ctx.fillStyle = "#6d5539";
        ctx.fillRect(px - 26, 404, 52, 9);
        ctx.fillStyle = "rgba(210,230,220,0.35)";
        ctx.fillRect(px - 12, 514 + Math.sin(t * 2 + k) * 1.5, 24, 3);
      }
      break;
    }
    case "flood": {
      // 水に沈んだ洞の奥。水際から右へ、だんだん暗い水に沈んでいく
      const g = ctx.createLinearGradient(x - 60, 0, x + 300, 0);
      g.addColorStop(0, "rgba(6,26,38,0)");
      g.addColorStop(0.35, "rgba(6,26,38,0.62)");
      g.addColorStop(1, "rgba(3,14,24,0.95)");
      ctx.fillStyle = g;
      ctx.fillRect(x - 60, 0, W + OX - x + 80, H);
      ctx.strokeStyle = "rgba(190,230,235,0.5)";
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        const wx = x - 20 + k * 26 + Math.sin(t * 1.4 + k) * 6;
        ctx.beginPath();
        ctx.moveTo(wx, 600 + k * 34);
        ctx.quadraticCurveTo(wx + 26, 592 + k * 34, wx + 60, 602 + k * 34);
        ctx.stroke();
      }
      break;
    }
    case "room":
    case "cellar":
      ctx.fillStyle = pr.t === "room" ? "#e9dcc3" : "#3b3a40";
      nuru(ctx);
      ctx.fillStyle = pr.t === "room" ? "#d2c19e" : "#2c2b31";
      nuru(ctx, 0, 120);
      break;
    case "table":
      ctx.fillStyle = "#8a6a45";
      ctx.fillRect(x - 130, gy - 60, 260, 18);
      ctx.fillRect(x - 110, gy - 42, 14, 60);
      ctx.fillRect(x + 96, gy - 42, 14, 60);
      ctx.fillStyle = "#fff";
      for (const dx of [-70, 0, 70]) {
        ctx.beginPath();
        ctx.ellipse(x + dx, gy - 64, 24, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case "pillar":
      ctx.fillStyle = "#7a5c3c";
      ctx.fillRect(x - 16, 120, 32, gy - 100);
      break;
    case "hook":
      ctx.strokeStyle = "#c9a15a";
      ctx.lineWidth = 5;
      for (const dx of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, 300);
        ctx.lineTo(x + dx, 380);
        ctx.stroke();
      }
      break;
    case "doorway":
      ctx.fillStyle = "#bfe3f2";
      ctx.fillRect(x - 40, gy - 220, 80, 230);
      break;
    case "wick": {
      ctx.fillStyle = "#55525c";
      ctx.fillRect(x - 50, gy - 200, 100, 210);
      const glow = 0.5 + 0.3 * Math.sin(t * 2);
      ctx.fillStyle = `rgba(230,80,40,${glow})`;
      ctx.beginPath();
      ctx.arc(x, gy - 110, 16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "shelf":
      ctx.fillStyle = "#5b4630";
      ctx.fillRect(x - 80, gy - 150, 160, 12);
      ctx.fillStyle = "#c9a15a";
      ctx.beginPath();
      ctx.arc(x, gy - 172, 20, 0, Math.PI * 2);
      ctx.fill();
      break;
    case "gate": {
      ctx.fillStyle = "#6e6c78";
      ctx.fillRect(x - 80, gy - 260, 160, 270);
      const a = 0.45 + 0.25 * Math.sin(t * 1.5);
      ctx.fillStyle = `rgba(90,190,230,${a})`;
      ctx.fillRect(x - 56, gy - 236, 112, 246);
      break;
    }
    default:
      break;
  }
}

// 進む向きの先を広く見せるための、画面のずらし（main が毎コマ決める）
let lead = 0;
// 足もとの影（立っている所が分かる）
function footShade(ctx, x, y, h) {
  ctx.fillStyle = "rgba(12,14,30,0.26)";
  ctx.beginPath();
  ctx.ellipse(x, y, h * 0.27, h * 0.065, 0, 0, Math.PI * 2);
  ctx.fill();
}

// 日の沈まない夕方の場面：人の影が、手前へ長くのびる。hi＝日の沈む所 [x, 水平線のy]。muki＝影の倒れる向き（日が絵に無い場面）
// tamari＝夕日の当たっている地面 [x, y, 横, 縦, 明るさ]。暗い地面でも、影が見える
const NAGA = {
  port_dusk: { muki: 0.55, koi: 0.66, tamari: [[606, 628, 330, 74, 0.34], [1270, 640, 300, 66, 0.22], [1930, 640, 380, 70, 0.24], [2560, 632, 420, 78, 0.3]] },
  hill_dusk: { muki: 0.55, koi: 0.42 },
  kane_dusk: { hi: [901, 350], koi: 0.46 },
  shrine_dusk: { hi: [930, 350], koi: 0.46 },
};
function hidamari(ctx, q, cam) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const [x, y, rx, ry, a] of q.tamari || []) {
    if (x - cam < -OX - rx || x - cam > W + OX + rx) continue;
    ctx.save();
    ctx.translate(x - cam, y);
    ctx.scale(rx, ry);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(255,150,92,${a})`);
    g.addColorStop(0.55, `rgba(240,120,74,${a * 0.52})`);
    g.addColorStop(1, "rgba(220,90,60,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.restore();
}
function longShade(ctx, q, x, y, cam, fn, koku = 1) {
  const k = q.hi ? Math.max(-1.3, Math.min(1.3, (0.62 * (x + cam - q.hi[0])) / Math.max(60, y - q.hi[1]))) : q.muki;
  ctx.save();
  ctx.translate(x, y + 1);
  ctx.transform(1, 0, -k * 0.6, -0.6, 0, 0);
  ctx.translate(-x, -y - 1);
  ctx.globalAlpha *= Math.min(0.9, q.koi * koku);
  setShade(KAGE_IRO);
  fn();
  ctx.restore();
}

export function setLead(v) {
  lead = v;
}

// 枠の左のはしが、場面のどこか。広げた所（左右に OX）からも、場面の外が見えない所で止める
export function sceneCam(scene, x) {
  if (scene.width < W + 2 * OX) return (scene.width - W) / 2;
  return Math.max(OX, Math.min(scene.width - W - OX, x - W / 2 + lead));
}
// 場面のどのあたりを見ているか（0＝左のはし〜1＝右のはし）。奥行きの動きを決める（relief.js）
export const sceneU = (scene, x) => (scene.width - W > 40 ? Math.max(0, Math.min(1, (x - W / 2 + lead) / (scene.width - W))) : 0.5);

// 同じ場所の絵を、時刻の色で見せる（bgAlt の tint）。mul＝上から下への色（掛け合わせ）／add＝水平線の明るみ／over＝人の上に薄くかける色
export const TINTS = {
  yoake: { mul: ["#27305e", "#4a5a92", "#39466f", "#2a3355"], add: [330, 120, "150,178,214", 0.2], over: "rgba(24,32,74,0.26)" },
  asa: { mul: ["#fff0d8", "#fff4e4", "#fffaf0", "#fff6ea"], add: [300, 170, "255,226,170", 0.2], over: "rgba(255,232,190,0.05)" },
  yu: { mul: ["#f0a27a", "#ffc08a", "#f2a57c", "#b9786c"], add: [320, 150, "255,170,90", 0.22], over: "rgba(214,96,52,0.13)" },
  yuiwa: { mul: ["#f3cdb0", "#ffdcb6", "#f3c7a8", "#c99f94"], add: [280, 170, "255,190,120", 0.1], over: "rgba(214,104,56,0.07)" }, // 磐座の里の夕方（石の色が残るくらい）
  ake: { mul: ["#93a2cf", "#d6bdba", "#bdb2bf", "#9096b2"], add: [330, 170, "255,204,158", 0.2], over: "rgba(255,206,170,0.05)" }, // 夜が明けたところ
  kiri: { mul: ["#3c4a74", "#465680", "#3e4c74", "#2c3758"], add: [300, 190, "120,144,200", 0.08], over: "rgba(16,24,54,0.1)" }, // 霧の夜（色は、上に重ねる霧がつくる）
  // 終章：火の消えた地下／うそ朝（序章と同じ朝なのに、少しだけ白い）
  yami: { mul: ["#3a4468", "#343d60", "#2a3150", "#1c2138"], add: [250, 190, "120,150,220", 0.1], over: "rgba(8,12,34,0.34)" },
  usoasa: { mul: ["#f3ecd8", "#fbf5e6", "#f6efdf", "#e9e0cc"], add: [330, 260, "255,250,226", 0.13], over: "rgba(250,244,222,0.06)", pulse: true },
  kuchi: { mul: ["#c08488", "#d8a8a4", "#b98f9c", "#7c6480"], add: [372, 110, "226,240,255", 0.34], over: "rgba(96,60,92,0.18)", pulse: true },
};
export function wash(ctx, tn, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  tn.mul.forEach((c, i) => g.addColorStop([0, 0.42, 0.66, 1][i], c));
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = g;
  nuru(ctx, 0, H + 100);
  const [y, r, rgb, a] = tn.add;
  const k = tn.pulse ? a * (0.72 + 0.28 * Math.sin(t * 0.9)) : a; // 音の消えた海は、底がゆっくり明るむ
  const b = ctx.createLinearGradient(0, y - r, 0, y + r);
  b.addColorStop(0, `rgba(${rgb},0)`);
  b.addColorStop(0.5, `rgba(${rgb},${k})`);
  b.addColorStop(1, `rgba(${rgb},0)`);
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = b;
  nuru(ctx, y - r, r * 2);
  ctx.globalCompositeOperation = "source-over";
}

// 夜の場面で、人や物にかける光。base＝離れた所の色（掛け合わせ）／at＝灯の当たる所 [左, 右, ぼける幅, 明るさ]
const LIGHT = {
  // 20年前の夜と、1万年前の夜
  kako_oya: { base: "150,146,178", at: [[1040, 1230, 330, 0.62]] },
  kako_oya_ato: { base: "126,134,182", at: [] },
  tou_oya: { base: "128,140,198", at: [] },
  tou_oya_ato: { base: "128,140,198", at: [] },
  uro_oya: { base: "132,150,206", at: [[690, 910, 360, 0.72]] },
  uro_oya_ato: { base: "138,144,178", at: [] },
  nagisa_taiko_yami: { base: "104,112,158", at: [] },
  nagisa_taiko_yoru: { base: "136,152,200", at: [] },
  hill_yoru: { base: "146,156,208", at: [[1820, 1866, 320, 0.6]] },
  port_yoru: { base: "124,132,192", at: [[40, 300, 170, 0.85], [300, 1060, 200, 0.4], [2770, 2830, 230, 0.9], [3043, 3043, 170, 0.75]] },
  port_x: { base: "124,132,192", at: [[40, 300, 170, 0.85], [300, 1060, 200, 0.4], [2610, 3080, 80, 1]] },
  home_yoru: { base: "120,118,160", at: [[600, 880, 330, 0.88]] },
  lhtop_yoru: { base: "120,126,156", at: [[880, 1080, 340, 0.88]] },
  kane_x_yoru: { base: "120,130,188", at: [] },
  wakare: { base: "244,212,196", at: [] }, // 夕日を背にした浜
  yu: { base: "240,196,166", at: [] }, // 夕方の色をかけた場面
  saka_now_asa: { base: "232,214,198", at: [] }, // 沖から朝日
  yuiwa: { base: "250,218,194", at: [] },
  wakare_yoru: { base: "124,134,190", at: [] },
  yami: { base: "92,100,150", at: [] }, // 火の消えた地下
  kiri: { base: "112,126,172", at: [] }, // 霧の夜
  ake: { base: "222,208,216", at: [] },
  hanare: { base: "120,134,180", at: [] },
  shimai: { base: "208,218,242", at: [] },
  shimai_umi: { base: "158,174,220", at: [] },
};
// 背景が届くまでは黒で待ち、届いたら0.4秒で明るくする。20秒待っても来なければ、あきらめて仮の絵
export const newDark = () => ({ since: null, last: 0 });
const dark = newDark(); // 場面の背景の分（一枚絵の分は main.js が持つ）
const MATSU = 20; // 話も待っているので、仮の絵を見せるより、少し長く待つ
export function waitBg(ctx, t, d = dark) {
  if (d.since === null || t - d.last > 1) d.since = t;
  d.last = t;
  if (t - d.since > MATSU) return false;
  ctx.fillStyle = "#05070d";
  nuru(ctx, -200, H + 400);
  const a = Math.min(1, (t - d.since - 1.2) / 0.6);
  if (a > 0) {
    ctx.fillStyle = `rgba(200,212,232,${a * (0.5 + 0.2 * Math.sin(t * 3))})`;
    ctx.font = "24px serif";
    ctx.textAlign = "center";
    ctx.fillText("絵を読んでいます", W / 2, 372);
  }
  return true;
}
// いまのコマ（t）で、黒い画面を出したか。そのあいだは、話も戦いも待つ（main.js）
export const kurai = (t) => dark.since !== null && dark.last === t && t - dark.since <= MATSU;
// 一枚絵などにおおわれて、場面が見えていないあいだは、待った時間に数えない
export const miete = (on) => void (on || (dark.since = null));
export function liftDark(ctx, t, d = dark) {
  if (d.since === null) return;
  const a = 1 - (t - d.last) / 0.4;
  if (a <= 0 || a > 1) return void (d.since = null);
  ctx.fillStyle = `rgba(5,7,13,${a})`;
  nuru(ctx, -200, H + 400);
}
const nearLight = (at, x) => at.reduce((m, [a, b, soft, k]) => Math.max(m, k * Math.max(0, 1 - Math.max(0, a - x, x - b) / soft)), 0);

// talk＝話のあいだ。出口の札・人の印は出さない
// playerX＝画面のまん中を決める居場所、sentouX＝先頭の人が立っている所（話のあいだは、少しずれる。町の人は、こちらを向く）
export function drawScene(ctx, s, scene, t, actors, playerX, bare = false, roamers = [], talk = false, sentouX = playerX) {
  const p = PAL[scene.era];
  const cam = sceneCam(scene, playerX);
  const indoor = !scene.outdoor;
  const alt = (scene.bgAlt || []).find((v) => test(v.when, s.flags));
  const bgName = alt ? alt.name : scene.id;
  setU(sceneU(scene, playerX));
  const painted = drawBg(ctx, "bg_" + bgName, cam, scene.width, t);
  if (!painted && bgComing("bg_" + bgName) && waitBg(ctx, t)) return;
  const foggy = scene.fog && test(scene.fog, s.flags);
  const kiriIro = scene.kiri || (alt && KIRI[alt.tint] ? alt.tint : "hiru");
  // 絵の上の小さな動き（水のきらめき・鳥・灯）。霧の日は出さない
  if (painted && !foggy) drawAmbient(ctx, bgName, cam, t, false, scene.width);
  if (painted) drawKane(ctx, cam, bgName, t);
  if (painted && hamaOnly(scene) && !bare) drawHamabe(ctx, cam, s.flags, t);
  if (painted && scene.id === "shimai" && !bare) drawHama(ctx, cam, s.flags, t);
  if (painted && isWakare(scene)) drawWakare(ctx, cam, s.flags, t, scene.width);
  if (painted && scene.id === "cellar_x" && !bare) drawChika(ctx, cam, s.flags, t);
  if (painted) drawButai(ctx, cam, scene, s.flags, t, bare ? [] : actors);
  if (painted && NAGA[scene.id]) hidamari(ctx, NAGA[scene.id], cam);
  const tint = painted && alt && TINTS[alt.tint];
  if (tint) wash(ctx, tint, t);
  if (painted) drawTomoshi(ctx, t); // 遠くの道をのぼってくる灯
  if (!indoor && !painted) {
    sky(ctx, p, scene.era);
    ctx.fillStyle = p.far;
    for (let i = -1; i < 6; i++) {
      const hx = i * 420 - ((cam * 0.15) % 420);
      poly(ctx, [
        [hx, 420],
        [hx + 210, 250 + (i % 2) * 40],
        [hx + 420, 420],
      ]);
      ctx.fill();
    }
  }
  // 背景の絵があるときは、旗で出たり消えたりする物（杭・橋など）だけを上に描く
  const props = (scene.props || []).filter((pr) => test(pr.when, s.flags) && (!painted || (pr.when && !scene.bgAlt) || pr.t === "deck"));
  for (const pr of props)
    if ((pr.par ?? 1) < 1 || pr.t === "room" || pr.t === "cellar")
      prop(ctx, pr, p, cam, scene.era, t);
  ctx.fillStyle = indoor
    ? scene.era === "now" && scene.id === "home_now"
      ? "#b89868"
      : "#4a4850"
    : scene.water
      ? p.sea
      : p.ground;
  if (!painted) {
    nuru(ctx, 520, 200);
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    nuru(ctx, 520, 14);
  }
  for (const pr of props)
    if ((pr.par ?? 1) >= 1 && pr.t !== "room" && pr.t !== "cellar")
      prop(ctx, pr, p, cam, scene.era, t);

  ctx.textAlign = "center";
  ctx.font = "22px sans-serif";
  for (const e of bare || talk ? [] : visibleExits(scene, s.flags)) {
    const x = e.x - cam + shiftAt(e.x, 590);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.beginPath();
    const w = Math.max(92, ctx.measureText(e.label).width + 26); // 長い行き先でも、文字が札からはみ出さないように
    const lx = Math.max(w / 2 + 8 - HL, Math.min(W + HL - w / 2 - 8, x)); // 場面の端では、札を内へ寄せる
    if (x < -OX - w / 2 || x > W + OX + w / 2) continue;
    const ly = e.ly || (e.x < 500 ? (scene.footY || 568) - 172 : 470); // 札の高さ。左の端では人の頭より上、右の端では丸いボタンより下
    ctx.roundRect(lx - w / 2, ly, w, 36, 10);
    ctx.fill();
    ctx.fillStyle = "#24384a";
    ctx.fillText(e.label, lx, ly + 26);
  }
  const lamp = painted && ((alt && LIGHT[alt.tint]) || LIGHT[bgName]);
  if (foggy) {
    // 船は霧の向こう。人のうしろは深く、手前はうすく
    if (painted && !bare && placeOf(scene)) for (const o of visibleObjs(scene, s.flags)) if (isFune(o)) drawFune(ctx, scene, o, cam, t, lamp, alt && alt.tint);
    fog(ctx, t, kiriIro);
  }
  if (foggy) drawKiri(ctx, cam, scene, s.flags, t, false);
  const drawables = [];
  // bare＝戦いのあいだ。場面の人や物、出口の札は描かない
  const here = bare ? [] : visibleObjs(scene, s.flags);
  const ugo = bare ? null : ugokiAt(scene.id, t); // 話の中で、歩いて来る・去る人
  const foot0 = scene.footY || 568;
  const dare = (id) => here.find((o) => o.id === id) || (scene.objs || []).find((o) => o.id === id) || { id: id.replace("@", "") };
  if (ugo) for (const p of ugo.values()) if (!p.gone) drawables.push({ y: p.id[0] === "@" ? p.y - 8 : 560 + p.y - foot0, p, o: dare(p.id) });
  if (!bare)
    for (const o of visibleHito(scene, s.flags))
      if (!ugo || !ugo.has(o.id)) {
        const y = o.y || foot0;
        drawables.push({ y: 560 + y - foot0, p: { id: o.id, x: o.x, y, a: 1, wade: 0, face: o.muki || 0, art: o.art, h: o.h, k: 0 }, o });
      }
  for (const o of here) if (!ugo || !ugo.has(o.id)) drawables.push({ y: o.kind === "person" ? 560 + (o.y || foot0) - foot0 : painted && isFune(o) ? (inFront(scene) ? 900 : isWakare(scene) ? 300 : 556) : 556, o }); // 物（船など）は、人の後ろに
  for (const a of actors) if (!ugo || !ugo.has("@" + a.id)) drawables.push({ y: a.y, a });
  for (const [i, r] of roamers.entries()) drawables.push({ y: r.y, r, i });
  if (painted && hamaOnly(scene)) for (const q of hamaPeople(ctx, cam, s.flags, t, sentouX, bare)) drawables.push({ y: q.y, q });
  const tsuna = painted && !bare && tsunaPerson(ctx, cam, scene, s.flags, t, sentouX, talk);
  if (tsuna) drawables.push({ y: tsuna.y, q: tsuna });
  if (painted && !bare) for (const q of butaiPeople(ctx, cam, scene, s.flags, t, sentouX)) drawables.push({ y: q.y, q });
  if (painted && isWakare(scene)) for (const q of wakarePeople(ctx, cam, s.flags, t, inWater)) drawables.push({ y: q.y, q });
  drawables.sort((a, b) => a.y - b.y);
  const marks = [];
  const light = (x) => setShade(lamp ? lamp.base : null, lamp ? nearLight(lamp.at, x) : 0);
  if (scene.maku && painted) film(ctx, scene.maku - cam, t, 1);
  const big1 = scene.big || 1; // 部屋の家具が大きく描いてある場面は、人も大きく
  const wet = painted && ((alt && alt.wade) || scene.wade); // 膝まで（足首まで）水につかる場面
  const naga = painted && NAGA[scene.id];
  const kage = (x, y, fn, koku) => {
    longShade(ctx, naga, x, y, cam, fn, koku);
    light(x + cam);
  };
  const draw = (x, y, h, fn, oku) => {
    if (wet) return inWater(ctx, x, y, h, wet, t, fn);
    if (naga) {
      // oku＝影だけが残っている所 [x, 足もとのy]（影が付いてこない時）。false＝影が無い
      if (oku === false) return fn();
      if (!oku) kage(x, y, fn);
      else {
        ctx.save();
        ctx.translate(oku[0] - cam - x, oku[1] - 2 - y);
        kage(x, y, fn, 1.4);
        ctx.restore();
      }
    }
    footShade(ctx, x, y, h);
    return fn();
  };
  const uH = (p, o, art) => (p.h || NPC_H[o.id] || NPC_H[(art || "").slice(4)] || 132) * big1 * okuK(scene, p.y);
  // 敵の体は、先にまとめて作っておく（noteki.js）
  const iru = [];
  for (const d of drawables) {
    const x = d.r ? d.r.x : d.p ? d.p.x : d.o ? d.o.x : null;
    if (d.r) mazu(ctx, d.r.foe, FIELD_H[d.r.foe] || 100); // 画面の外にいるうちに、体の絵を用意しておく
    if (x === null || x - cam < -OX - 260 || x - cam > W + OX + 260) continue;
    const art = d.r ? "foe_" + d.r.foe : d.p ? d.p.art || kawari(d.o, s.flags, NPC_ART[d.o.id], t) : d.o.kind === "person" ? kawari(d.o, s.flags, NPC_ART[d.o.id], t) : "";
    if (!art || !art.startsWith("foe_")) continue;
    light(x);
    d.key = d.r ? "no" + d.i : (d.p ? "p" : "o") + d.o.id;
    iru.push({ key: d.key, art, h: d.r ? FIELD_H[d.r.foe] || 100 : d.p ? uH(d.p, d.o, art) : (d.o.h || NPC_H[d.o.id] || 132) * big1, q: d.r ? arukiKata(Math.abs(d.r.x - playerX)) : { aruku: d.p && d.p.moving ? 1 : 0 }, sh: shadeNow(), naga: !!naga });
  }
  const hitobito = hitoMai(); // 会話で身ぶりをしている人
  const teki = iru.length || hitobito.length ? soroeru(ctx, iru, t, hitobito) : null;
  for (const d of drawables) {
    if (d.q) {
      light(d.q.x);
      if (d.q.bare) d.q.draw();
      else draw(d.q.x - cam, d.q.y + 6, d.q.h, d.q.draw);
      continue;
    }
    if (d.a) {
      const bob = d.a.moving ? Math.abs(Math.sin(t * 12)) * 5 : 0;
      const id = d.a.id;
      const ah = (id === "tsugumi" ? 102 : 128) * big1;
      if (id) koreha("pc_" + id, "pc_" + id, d.a.x, d.a.moving, d.a.y);
      const ax = d.a.x - cam + (id ? zurashi("pc_" + id, ah, d.a.dir >= 0) : 0);
      light(d.a.x);
      const cel = id && walkCel(id, d.a.x, d.a.y, d.a.moving, t);
      if (!id || !draw(ax, d.a.y + 6, ah, () => drawCel(ctx, "pc_" + id, cel, ax, d.a.y + 8, ah, d.a.dir < 0) || drawArt(ctx, "walk_" + id, ax, d.a.y + 8 - bob, ah, d.a.dir < 0)))
        if (!coming("pc_" + id) && !coming("walk_" + id)) person(ctx, d.a.x - cam, d.a.y, d.a.color, t, d.a.moving);
      korede();
      continue;
    }
    if (d.r) {
      const r = d.r, koi = r.a ?? 1; // 話のあいだ、人の近くの敵は消しておく（main.js の tekiKoma）
      if (koi <= 0) continue;
      ctx.save();
      ctx.globalAlpha *= koi;
      const x = r.x - cam;
      const h = FIELD_H[r.foe] || 100;
      const hop = Math.abs(Math.sin(t * 7 + r.home)) * 4;
      light(r.x);
      if (!draw(x, r.y + 4, h, () => okuNo(ctx, teki, d.key, x, r.y + 6, r.dir > 0) || drawArt(ctx, "foe_" + r.foe, x, r.y + 6 - hop, h, r.dir > 0 !== migiE(r.foe), breath(t, r.home, 0.03))) && !coming("foe_" + r.foe)) blob(ctx, x, r.y, h, t);
      if (!talk && Math.abs(r.x - playerX) < 420) roamTag(ctx, r, x, r.y - h - 8);
      ctx.restore();
      continue;
    }
    const o = d.o;
    if (d.p) {
      const p = d.p;
      const art = p.art || kawari(o, s.flags, NPC_ART[o.id], t);
      const h = uH(p, o, art);
      const right = p.face ? p.face > 0 : sentouX > p.x;
      const pal = art && art.startsWith("walk_") ? "pc_" + art.slice(5) : art; // 仲間になる人は、仲間のコマで描く
      if (art) koreha(pal, p.oj > 0.01 ? "" : daRe(o), p.x, p.moving, p.y); // 頭を下げている時は、その動きだけにする
      light(p.x);
      const sora = p.up > 0 || (o.koshi && Math.hypot(p.x - o.x, p.y - o.y) < 3); // 跳んでいる人・腰かけている人の下に、影は出さない
      drawUgoku(ctx, p, o, art, p.x - cam + (art ? zurashi(pal, h, right) : 0), h, t, right, (x, y, hh, fn) => (sora ? fn() : p.wade > 3 ? inWater(ctx, x, y, hh, p.wade, t, fn) : draw(x, y, hh, fn, p.kage)), naga && kage, d.key && ((X, Y, flip) => okuNo(ctx, teki, d.key, X, Y, flip)));
      korede();
      continue;
    }
    // 絵の中に描いてある物（壁の道具など）の印は、奥行きで動いた絵に合わせる
    const x = o.x - cam + (o.kind === "person" || THING_ART[o.id] ? 0 : shiftAt(o.x, 570));
    const foot = (o.kind === "person" && o.y) || foot0; // 町の人の足もとの高さ（絵の床に合わせる。y＝段や船べりにいる人）
    light(o.x);
    if (o.mise && painted) {
      // 動きのある人は、別に描いてある（kane.js）。ここでは印だけ
    } else if (o.kind === "person") {
      const art = kawari(o, s.flags, NPC_ART[o.id], t);
      const big = (o.h || NPC_H[o.id] || 132) * big1;
      const flip = art && !MUKANU.test(art) && (migimuki(art) ? sentouX < o.x : sentouX > o.x);
      const pal = art && art.startsWith("walk_") ? art.slice(5) : null; // 仲間になる人は、町に立っているときも同じコマで動く
      if (art) koreha(pal ? "pc_" + pal : art, daRe(o), o.x, false, o.y || foot0);
      const xm = x + (art ? zurashi(pal ? "pc_" + pal : art, big, sentouX > o.x) : 0); // 身ぶりで、前へ出る・下がる
      // 村の子は3人でひと組（同じ名で呼ばれて、3人とも振り向く）
      if (o.id === "murako") {
        koreha(art, "hoka", 1e6); // 身ぶりをするのは、話しているまんなかの子だけ
        drawArt(ctx, art, x - 46, foot - 4, 84, flip, breath(t, 1));
        drawArt(ctx, art, x + 44, foot - 2, 102, flip, breath(t, 2));
        koreha(art, daRe(o), o.x, false, o.y || foot0);
      }
      if (painted && tsunaTe(scene, o, sentouX, t) && draw(x, foot - 2, big, () => drawKoOnna(ctx, x, foot, big, t))) ;
      else if (!art || !(o.koshi ? (a, b, c, fn) => fn() : draw)(xm, foot - 2, Math.min(big, 200 * big1), () => (pal && drawCel(ctx, "pc_" + pal, idleCel(pal, t), xm, foot, big, flip)) || okuNo(ctx, teki, d.key, x, foot, flip) || drawArt(ctx, art, xm, foot, big, flip, breath(t, o.x)))) if (!art || (want(art), !coming(art))) person(ctx, x, foot - 8, o.color, t, false);
      korede();
    }
    else if (foggy && painted && isFune(o) && placeOf(scene)) ; // もう描いた
    else if (painted && isFune(o) && placeOf(scene)) drawFune(ctx, scene, o, cam, t, lamp, alt && alt.tint); // 水ぎわや地面に合わせて置く（fune.js）
    else if (THING_ART[o.id]) {
      // [絵, 高さ, 足もとの高さ, ここより下は描かない（岸壁の向こうに泊まる船）]
      const [an0, ah, ay, clipY] = THING_ART[o.id];
      const an = kawari(o, s.flags, an0, t);
      if (clipY) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-OX, 0, W + 2 * OX, clipY);
        ctx.clip();
      }
      const onna = o.id === "kane_chiisai" && here.find((v) => tsunaTe(scene, v, sentouX, t));
      if (o.id === "shimabune") ageta(ctx, x, ay, ah);
      else if (o.id === "kane_chiisai" && drawKoKane(ctx, x, foot + 6, ah, t, onna && [onna.x - cam, foot, 132 * big1])) ;
      else drawArt(ctx, an, x, ay || foot + 6, ah);
      if (clipY) ctx.restore();
    }
    if (talk) continue;
    const mono = THING_ART[o.id];
    // 背の高い人の印が、顔に重ならないように
    const tall = Math.min(NPC_H[o.id] || 132, 200);
    const top = o.kind === "person" ? foot - (o.suwaru ? 132 : tall < 98 ? 126 : Math.max(168, tall + 28)) * big1 : mono ? Math.max(430, (mono[2] || foot) - mono[1] - 36) : 430 - (big1 - 1) * 130; // 小さい物の印は、物のすぐ上に
    marks.push({ o, x, top, d: Math.abs(o.x - playerX) });
  }
  setShade(null);
  if (scene.maku && painted) film(ctx, scene.maku - cam, t, 0.45);
  // 人より手前を漂うもの（ちり・雪・灰）
  if (painted && !foggy) drawAmbient(ctx, bgName, cam, t, true, scene.width);
  // 人にも、同じ時刻の色を薄くかける
  if (tint) {
    ctx.fillStyle = tint.over;
    nuru(ctx, 0, H + 100);
  }
  if (foggy) fog(ctx, t, kiriIro, 0.36);
  if (foggy) drawKiri(ctx, cam, scene, s.flags, t, true);
  // 印と名札は、霧より手前に。近い人から順に置き、名札どうしが重なる時は上へよける
  ctx.font = "22px sans-serif";
  ctx.textAlign = "center";
  const put = [];
  marks.sort((a, b) => a.d - b.d);
  for (const { o, x, top, d } of marks) {
    const near = d < 240;
    const bounce = near ? Math.sin(t * 5) * 5 : 0;
    ctx.fillStyle = near ? "#ffd24a" : "rgba(255,255,255,0.7)";
    poly(ctx, [
      [x - 14, top + bounce],
      [x + 14, top + bounce],
      [x, top + 20 + bounce],
    ]);
    ctx.fill();
    if (!near) continue;
    const name = labelOf(o, s.flags);
    const tw = ctx.measureText(name).width + 24;
    let y = top - 44;
    // 右の丸いボタン（main.js の ACT）と、画面の端をよける
    const naka = () => Math.max(tw / 2 + 8 - HL, Math.min(x, y > 302 && y < 470 ? 1118 + HL - tw / 2 : W + HL - tw / 2 - 8));
    while (put.some((q) => Math.abs(q.y - y) < 36 && Math.abs(q.x - naka()) < (q.w + tw) / 2 + 4)) y -= 38;
    const nx = naka();
    put.push({ x: nx, y, w: tw });
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.beginPath();
    ctx.roundRect(nx - tw / 2, y + bounce, tw, 34, 8);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(name, nx, y + 24 + bounce);
  }
  liftDark(ctx, t);
}
// 歩いて来る・去る人。right＝右を向く。絵は1枚なので、足を運ぶ拍で上下し、わずかに左右へ傾く
function drawUgoku(ctx, p, o, art, x, h, t, right, draw, kage, tai) {
  if (!art) return;
  if (!ART[art]) return void want(art); // 届くまでは出さない
  if (art === "mu_saku") return void drawArt(ctx, art, x + shiftAt(p.x, p.y + 94), p.y, h); // 背景の柵と同じ所に重ねて、うしろの人を隠す
  if (MONO.test(art)) {
    const im = ART[art];
    const w = (h * im.width) / im.height;
    ctx.save();
    ctx.globalAlpha *= p.a;
    if (kage) kage(x, p.y - 6, () => drawArt(ctx, art, x, p.y - 4, h, p.face < 0));
    ctx.fillStyle = "rgba(12,14,30,0.3)";
    ctx.beginPath();
    ctx.ellipse(x, p.y - 2, w * 0.52, h * 0.09 + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    drawArt(ctx, art, x, p.y, h, p.face < 0);
    ctx.restore();
    return;
  }
  const pal = art.startsWith("walk_") ? art.slice(5) : null;
  const flip = !MUKANU.test(art) && (migimuki(art) ? !right : right);
  const step = p.moving ? p.k * 8.4 : 0;
  const up = Math.abs(Math.sin(step)) * h * 0.035;
  if (p.moving && !pal && !p.up && p.a > 0.4 && !art.startsWith("foe_")) ashidori("u_" + o.id, step, p.x, p.y, t, h, p.wade > 3);
  const foot = p.y - (p.up || 0);
  ctx.save();
  ctx.globalAlpha *= p.a;
  draw(x, foot - 2, h, () => {
    if (p.oj > 0.01) return ojigi(ctx, art, x, foot, h, flip, right ? p.oj : -p.oj);
    if (pal && drawCel(ctx, "pc_" + pal, walkCel("u_" + o.id, p.x, p.y, p.moving, t, h), x, foot, h, flip)) return true;
    ctx.save();
    ctx.translate(x, foot);
    ctx.rotate(p.moving ? Math.sin(step) * 0.028 : (p.utsu || 0) * (right ? 0.13 : -0.13));
    if (tai && p.tate < 1) ctx.scale(1, Math.max(0.01, p.tate));
    const ok = (tai && tai(0, 0, flip)) || drawArt(ctx, art, 0, -up, h, flip, tai ? 0 : p.tate < 1 ? p.tate - 1 : p.moving ? 0 : breath(t, p.x));
    ctx.restore();
    return ok;
  });
  ctx.restore();
  if (p.hibi) drawHibi(ctx, x, foot, h, p.hibi, t);
}
// 頭を下げる。腰から上だけを、前へ倒す（k＝-1〜1。正＝右へ）
function ojigi(ctx, art, x, foot, h, flip, k) {
  if (!ART[art]) return false;
  const koshi = foot - h * 0.4;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x - h, koshi - 1, h * 2, h);
  ctx.clip();
  drawArt(ctx, art, x, foot, h, flip);
  ctx.restore();
  ctx.save();
  ctx.translate(x, koshi);
  ctx.rotate(k * 0.6);
  ctx.translate(-x, -koshi);
  ctx.beginPath();
  ctx.rect(x - h, foot - h * 1.3, h * 2, h * 0.9 + 3);
  ctx.clip();
  drawArt(ctx, art, x, foot, h, flip);
  ctx.restore();
  return true;
}
// 石のひびへ、光になって消える（k＝0→1）
function drawHibi(ctx, x, foot, h, k, t) {
  const g = Math.sin(k * Math.PI);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.translate(x, foot - 4);
  ctx.save();
  ctx.scale(1, 0.3);
  const r = ctx.createRadialGradient(0, 0, 4, 0, 0, 100);
  r.addColorStop(0, `rgba(205,232,255,${0.7 * g})`);
  r.addColorStop(1, "rgba(150,200,255,0)");
  ctx.fillStyle = r;
  ctx.fillRect(-100, -100, 200, 200);
  ctx.restore();
  for (let i = 0; i < 12; i++) {
    const u = (k * 1.5 + i * 0.27) % 1;
    const px = Math.sin(i * 5.1) * h * 0.2 * (1 - u * 0.5);
    const py = -h * (0.95 - 0.95 * u) - 4; // 体の高さから、足もとのひびへ落ちていく
    ctx.fillStyle = `rgba(215,238,255,${0.85 * g * Math.sin(u * Math.PI)})`;
    ctx.fillRect(px - 1.5, py - 7, 3, 14);
  }
  ctx.restore();
}
// 夜と夕方の境い目。しゃぼん玉のような薄い膜（丸みは背景 port_x の絵と同じ。半径584）
function film(ctx, x, t, k) {
  if (x > W + OX + 60 || x < -OX - 700) return;
  const cx = x + 580;
  const cy = 370;
  const R = 582;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "butt";
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * (0.76 + 0.48 * (i / 40));
    const b = a + (Math.PI * 0.48) / 40 + 0.004;
    const w = Math.sin(a * 9 + t * 0.8) + Math.sin(a * 5 - t * 0.5);
    ctx.strokeStyle = `hsla(${190 + 85 * w},90%,72%,${(0.3 + 0.1 * w) * k})`;
    ctx.lineWidth = 7 + 2 * w;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 3, a, b);
    ctx.stroke();
    ctx.strokeStyle = `hsla(${200 + 90 * w},90%,70%,${0.07 * k})`;
    ctx.lineWidth = 44;
    ctx.beginPath();
    ctx.arc(cx, cy, R + 18, a, b);
    ctx.stroke();
  }
  // ゆっくり流れる、白い照り
  for (let i = 0; i < 3; i++) {
    const a = Math.PI * (0.78 + 0.44 * ((t * 0.035 + i / 3) % 1));
    ctx.strokeStyle = `rgba(255,255,255,${0.5 * k})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4, a, a + 0.07);
    ctx.stroke();
  }
  ctx.restore();
}
// 水に立っている人の、まわりの輪
// 水につかった人：水面から下はうすく描き、水面に輪を広げる。wet＝足もとから水面までの高さ
export function inWater(ctx, x, y, h, wet, t, fn) {
  const wy = y - wet;
  const a = ctx.globalAlpha;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-W, wy, W * 3, H);
  ctx.clip();
  ctx.globalAlpha = a * 0.22;
  fn();
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.rect(-W, wy - H * 2, W * 3, H * 2);
  ctx.clip();
  const ok = fn();
  ctx.restore();
  ripple(ctx, x, wy, h, t);
  return ok;
}
function ripple(ctx, x, y, h, t) {
  const r = h * 0.24;
  ctx.save();
  for (let i = 0; i < 2; i++) {
    const u = (((t * 0.32 + i / 2 + x * 0.013) % 1) + 1) % 1; // 画面の左の外では x が負になる
    ctx.strokeStyle = `rgba(214,228,255,${0.5 * (1 - u)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, r * (0.9 + u), r * (0.9 + u) * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(230,240,255,0.7)";
  ctx.beginPath();
  ctx.ellipse(x, y, r * 0.82, r * 0.17, 0, 0, Math.PI);
  ctx.stroke();
  ctx.restore();
}
// 霧。絵の上に白いもやを重ね、帯を横へ流す。足もとは少し見える
// 色：[もや, 流れる帯, もやの濃さ, 帯の濃さ]。usui＝背景の絵に、もう霧が描いてある所
const KIRI = { hiru: ["214,220,226", "236,240,244", 1, 0.5], kiri: ["70,84,118", "112,128,166", 0.9, 0.34], usui: ["84,99,128", "124,140,174", 0, 0.2] };
function fog(ctx, t, iro = "hiru", k = 1) {
  const [moya, obi, koi, kobi] = KIRI[iro];
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, `rgba(${moya},${0.9 * koi * k})`);
  g.addColorStop(0.62, `rgba(${moya},${0.78 * koi * k})`);
  g.addColorStop(1, `rgba(${moya},${0.42 * koi * k})`);
  ctx.fillStyle = g;
  nuru(ctx, 0, 820);
  for (let i = 0; i < 5; i++) {
    const w = 760 + i * 90;
    const x = ((t * (9 + i * 4) + i * 420) % (W + 2 * OX + w)) - w - OX;
    const y = 150 + i * 104;
    // 横に長い楕円のもや（円のぼかしを縦に3割へつぶす）
    ctx.save();
    ctx.translate(x + w / 2, y);
    ctx.scale(1, 0.3);
    const b = ctx.createRadialGradient(0, 0, 10, 0, 0, w / 2);
    b.addColorStop(0, `rgba(${obi},${kobi * Math.max(k, 0.6)})`);
    b.addColorStop(1, `rgba(${obi},0)`);
    ctx.fillStyle = b;
    ctx.beginPath();
    ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
// 帆の時代は、現在と同じ昼の色（絵が無いときの下地）
PAL.sail = { ...PAL.now };
PAL.oya = { ...PAL.now };
PAL.kodai = { ...PAL.now };
PAL.taiko = { ...PAL.now };
