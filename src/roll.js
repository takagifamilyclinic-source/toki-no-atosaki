// 名前の流れ（結末）。灯台の光が、1万年前から今まで、時代をなでていく。
// 曲「灯台守の数え歌（1万年ぶん）」（192秒）が時代を渡るのに合わせて、その時代の人と名前を出す。
// 場面の替わる時刻は、曲の小節から決める（楽譜は tools/music/score_e.py の owari）。
import { ART, drawArt, drawBg, want, wantBg } from "./art.js";
import { drawAmbient } from "./ambient.js";
import { breath, drawCel, idleCel } from "./motion.js";
import { akezora, drawGentou, hirogeru, HS, SORA, todai } from "./gentou.js";
import { OX, kari, nuru } from "./haba.js";
import { FUTA } from "./data/rpg.js";
import { W, H } from "./data/world.js";
import { TITLE_MAIN, TITLE_SUB } from "./ui.js";
import { TINTS, wash } from "./render.js";
import { setU } from "./relief.js";

const SONG = "owari";
const TEMPO = [
  [1, 88],
  [12.6, 88],
  [12.95, 80],
  [13, 92],
  [28.4, 92],
  [28.95, 66],
  [29.05, 74],
  [36.5, 75],
  [36.95, 66],
  [37.05, 78],
  [44, 80],
  [44.95, 64],
  [45.05, 82],
  [52.4, 82],
  [56, 78],
  [56.95, 58],
  [57.05, 66],
  [61, 60],
  [63, 50],
];
// 小節の頭の時刻（秒）。区間ごとに、テンポはまっすぐ動く
export function barAt(bar) {
  let t = 0;
  for (let i = 0; i < TEMPO.length; i++) {
    const [b0, v0] = TEMPO[i];
    const [b1, v1] = TEMPO[i + 1] || [Infinity, v0];
    const d = (Math.min(bar, b1) - b0) * 4;
    if (d <= 0) break;
    const ve = b1 === Infinity ? v0 : v0 + (v1 - v0) * (d / ((b1 - b0) * 4));
    t +=
      Math.abs(ve - v0) < 1e-6
        ? (60 * d) / v0
        : (60 * d * Math.log(ve / v0)) / (ve - v0);
  }
  return t;
}
export const LAST = 192.4; // 曲の長さ

const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = (x) => {
  const v = cl(x);
  return v * v * (3 - 2 * v);
};
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const rgb = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

// ---- 時代ごとの幕 ----
// bar＝はじまる小節／bg・w＝背景と場面の幅／cam＝目の動き（左はしの位置）／z＝寄り／foot＝足もと
// who＝[絵, x, 名, {h 高さ, y 足もと, flip, up 名を頭の上に, n 並べる数}]
const NOT_MISAGO = (f) => !f.tie_misago;
const CUTS = [
  {
    bar: 1,
    era: "1万年前",
    place: "はじまりの渚",
    bg: "nagisa_taiko",
    w: 1600,
    cam: [140, 330],
    z: 1.25,
    foot: 610,
    who: [
      ["npc_watariko", 640, "渚の子", { h: 100 }],
      ["npc_wataribaba", 860, "渡りの年寄り", { h: 128 }],
      ["npc_misago", 1090, "ミサゴ", { h: 134, when: NOT_MISAGO }],
    ],
  },
  {
    bar: 5,
    era: "3000年前",
    place: "海のあった所",
    bg: "kare_kodai",
    w: 1600,
    cam: [330, 120],
    z: 1.2,
    foot: 640,
    who: [["npc_omori", 860, "オモリ"]],
  },
  {
    bar: 9,
    place: "常昼の都　日輪",
    bg: "hinowa",
    w: 1600,
    cam: [120, 300],
    z: 1.2,
    foot: 640,
    who: [["npc_miyakobito", 960, "都の人"]],
  },
  {
    bar: 13,
    era: "300年前",
    place: "砦",
    bg: "hill_past",
    w: 2960,
    cam: [900, 1080],
    z: 1.2,
    foot: 612,
    who: [
      ["npc_guard", 1300, "砦の兵"],
      ["npc_kashira", 1530, "砦の頭", { h: 138 }],
      ["npc_peddler", 1760, "砦の物売り"],
    ],
  },
  {
    bar: 16,
    place: "河口の集落",
    bg: "mio_past",
    w: 1600,
    cam: [300, 190],
    z: 1.2,
    foot: 612,
    who: [["npc_mizusaki", 900, "水先の年寄り"]],
  },
  {
    bar: 18.5,
    place: "鯱党の根城",
    bg: "saka_past",
    w: 1600,
    cam: [200, 330],
    z: 1.2,
    foot: 620,
    who: [
      ["npc_kajika", 720, "カジカ"],
      ["npc_ko", 850, "カジカの子", { h: 86 }],
      ["npc_toumoku", 1090, "鯱党の頭目", { h: 130 }],
    ],
  },
  {
    bar: 21,
    era: "150年前",
    place: "帆の時代の澪標",
    bg: "mio_sail",
    w: 1600,
    cam: [130, 300],
    z: 1.2,
    foot: 632,
    who: [
      ["npc_aratame", 620, "検め役"],
      ["npc_ninai", 850, "荷運びの若い衆"],
      ["npc_urite", 1090, "物売り"],
    ],
  },
  {
    bar: 24,
    place: "常磐の森　帆柱の伐り場",
    bg: "toki_sail",
    w: 1600,
    cam: [320, 200],
    z: 1.2,
    foot: 640,
    who: [
      ["npc_soma", 760, "杣の頭", { h: 138 }],
      ["npc_toyo", 1040, "トヨ"],
    ],
  },
  {
    bar: 26.5,
    place: "磐座の里",
    bg: "iwa_sail",
    w: 1600,
    cam: [180, 300],
    z: 1.2,
    foot: 640,
    who: [
      ["npc_touryou", 780, "塔の棟梁"],
      ["npc_sumi", 1030, "スミ"],
    ],
  },
  {
    bar: 29,
    era: "20年前",
    place: "港町　潮待",
    bg: "port_oya",
    w: 3080,
    cam: [880, 1240],
    z: 1.2,
    foot: 618,
    tint: "yu",
    who: [
      ["npc_tsugumi", 1290, "影をふむ子たち", { h: 104, lx: 1342 }],
      ["npc_nazunako", 1400, "", { h: 96, flip: true }],
      ["npc_seri", 1700, "若いセリ"],
      ["npc_touma", 1920, "若いトウマ"],
    ],
  },
  {
    bar: 33,
    place: "鐘の浜",
    bg: "kane_x_asa",
    w: 1600,
    cam: [330, 130],
    z: 1.25,
    foot: 626,
    tint: "yu",
    nabe: 800,
    who: [["npc_kane_oro", 940, "鐘撞きの女"]],
  },
  {
    bar: 37,
    era: "いま",
    place: "港町　潮待　朝",
    bg: "port_now_pile",
    w: 3080,
    cam: [0, 1800],
    z: 1.2,
    foot: 566,
    tint: "asa",
    line: [
      ["npc_shop", "よろず屋"],
      ["npc_fisher", "漁師のおやじ"],
      ["npc_granny", "網を繕うばあさん"],
      ["npc_kid", "浜の子", { h: 100 }],
      ["npc_nazuna", "ナズナ"],
      ["npc_nazunako", "ナズナの子", { h: 96 }],
      ["npc_sakaba", "酒場のおやじ"],
      ["npc_machiko", "水路の子", { h: 100 }],
      ["npc_uriko", "物売り"],
      ["npc_shoki", "評定衆の書記"],
      ["npc_kagiban", "鍵番"],
      ["npc_osa", "島の長"],
      ["npc_funadaiku", "舟大工"],
      ["npc_tagane", "タガネ"],
      ["npc_ishigashira", "石工の頭"],
      ["npc_murako", "枝の村の子たち", { h: 94, n: 3 }],
      ["npc_yadori", "ヤドリ"],
      ["npc_urui", "ウルイ"],
      ["npc_hiwa", "ヒワ", { h: 98, front: true }], // 履物の山の前
      ["npc_wakamono", "鐘の浜の若者"],
      ["npc_obaba", "社のおばば"],
      ["npc_uro", "ウロ"],
      ["npc_kane2", "鐘撞きの女"],
      ["npc_misago", "ミサゴ", { h: 134, when: (f) => !!f.tie_misago }],
      ["npc_mother", "セリ"],
      ["npc_father", "トウマ"],
    ],
  },
];
// 仲間。夜明けの色の順に、1小節に1人
const PAL = [
  ["hakari", "ハカリ", "こいあい"],
  ["nagi", "ナギ", "るり"],
  ["ganji", "ガンジ", "ぎんねず"],
  ["hayase", "ハヤセ", "あさぎ"],
  ["tsugumi", "ツグミ", "とき"],
  ["sayo", "サヨ", "あけぼの"],
  ["homura", "ホムラ", "だいだい"],
  ["migiwa", "ミギワ", "こがね"],
];
const B_PAL = 45;
const B_ASA = 53;
const B_YORU = 57;
const B_YOU = 60;
const B_TITLE = 62;
const STAFF = [
  [57.2, "企画", "灯台守"],
  [57.9, "物語・音・しくみ", "Claude"],
  [58.6, "絵", "Gemini と Claude"],
  [59.3, "楽器の音の材料（CC0）", "VSCO 2 Community Edition・VCSL"],
];
// その幕の人の並び（いまの港は、手前と奥の2列に並べる）
function people(cut, flags) {
  if (cut.who)
    return cut.who.filter((p) => !p[3] || !p[3].when || p[3].when(flags));
  const l = cut.line.filter((p) => !p[2] || !p[2].when || p[2].when(flags));
  return l.map(([art, name, o = {}], i) => {
    const front = i % 2 === 1 || !!o.front;
    return [art, 190 + i * 104, name, { ...o, y: front ? 628 : 556, up: !front }];
  });
}

export function createRoll(s, { ready = () => true, pos = () => null } = {}) {
  const at = CUTS.map((c) => barAt(c.bar));
  const T0 = {
    pal: barAt(B_PAL),
    asa: barAt(B_ASA),
    yoru: barAt(B_YORU),
    you: barAt(B_YOU),
    title: barAt(B_TITLE),
  };
  const palAt = PAL.map((_, i) => barAt(B_PAL + i));
  const flags = s.flags || {};
  const r = {
    done: false,
    bgm: null, // 灯が来るまでは、波の音だけ
    T: -1, // 曲の頭からの秒。まだなら負
    skip: 0, // 「とばす」の札が出ている残りの秒
  };
  let held = 0;
  let out = 0; // とばした時の、暗くなる進み
  let asked = -1;
  for (const c of CUTS) for (const p of people(c, flags)) want(p[0]);
  [
    "obj_nabe",
    "npc_hakari",
    "gt_todai",
    "gt_hoshi",
    "gt_kumo",
    "gt_hama_y",
    "gt_hama_a",
    "gt_suwaru",
  ].forEach(want);

  // 灯がこちらを向く時（向かい合う2本のすじの、どちらか）
  const facing = (t) => Math.abs(Math.sin(t * 0.62));

  r.update = (dt, t) => {
    if (r.done) return;
    if (r.skip > 0) r.skip -= dt;
    if (out > 0) {
      out += dt;
      if (out > 0.8) r.done = true;
      return;
    }
    if (r.T < 0) {
      held += dt;
      wantBg("bg_" + CUTS[0].bg);
      // ひと息おいて、灯がこちらを向いた時に、歌が始まる
      if (held > 1.4 && facing(t) > 0.985 && (ready() || held > 9)) {
        r.T = 0;
        r.bgm = SONG;
        held = 0;
      }
      return;
    }
    // 曲に合わせる。鳴り始めを少し待ち、ずれたら静かに寄せる（音を消している時は、時計だけで進む）
    const p = pos();
    if (p === null && r.T === 0 && (held += dt) < 0.6) return;
    r.T += dt;
    if (r.T > LAST + 0.5) r.bgm = null; // 歌が終わったら、また波の音
    if (p !== null && p < LAST) {
      const d = p - r.T;
      r.T += Math.abs(d) > 1.2 ? d : cl(d, -dt * 0.5, dt * 0.5);
    }
    // 次の幕の背景を、先に読んでおく
    const n = at.findIndex((a) => a > r.T);
    if (n >= 0 && n !== asked && at[n] - r.T < 8) {
      asked = n;
      wantBg("bg_" + CUTS[n].bg);
    }
  };
  // 押すと「とばす」の札。もう一度、札を押すと終わる。題が出たあとは、どこを押しても終わる
  r.tap = (x, y) => {
    if (r.done || out > 0) return;
    if (r.T >= T0.title + 3.5) out = 0.001;
    else if (r.skip > 0 && hit(SKIP, x, y)) out = 0.001;
    else r.skip = 4;
  };
  r.rects = () =>
    r.skip > 0 && out === 0 && r.T < T0.title + 3.5 ? [SKIP] : [];

  r.draw = (ctx, t) => {
    ctx.save();
    if (r.T < 0) {
      hirogeru(ctx, "x_todai", () => todai(ctx, t, 1));
      const f = held > 1.4 ? cl((facing(t) - 0.9) / 0.085) : 0;
      if (rising(t)) veil(ctx, 0.9 * f * f);
    } else if (r.T < T0.pal + 0.85) drawEras(ctx, t);
    else if (r.T < T0.yoru + 1) drawPal(ctx, t);
    else drawEnd(ctx, t);
    ctx.restore();
    bars(ctx);
    if (r.skip > 0 && r.T < T0.title + 3.5) button(ctx, cl(r.skip / 0.4));
    if (out > 0) {
      ctx.fillStyle = `rgba(3,5,12,${cl(out / 0.7)})`;
      nuru(ctx);
    }
  };
  const rising = (t) => facing(t + 0.05) >= facing(t);

  // ---- 時代 ----
  function drawEras(ctx, t) {
    let i = 0;
    while (i + 1 < at.length && r.T >= at[i + 1]) i++;
    const end = i + 1 < at.length ? at[i + 1] : T0.pal;
    // 光のすじが、となりの幕との境目を右から左へなでる
    const S = 1.7;
    const p = (r.T - (end - S * 0.5)) / S;
    const q = (r.T - (at[i] - S * 0.5)) / S;
    if (i > 0 && q < 1) {
      cutAt(ctx, i - 1, t);
      wipe(ctx, q, () => cutAt(ctx, i, t));
    } else if (p > 0 && i + 1 < at.length) {
      cutAt(ctx, i, t);
      wipe(ctx, p, () => cutAt(ctx, i + 1, t));
    } else {
      cutAt(ctx, i, t);
      if (p > 0) wipe(ctx, p, () => drawPal(ctx, t)); // いま → 夜明けの空
    }
    if (i === 0) veil(ctx, 0.95 * (1 - ease(r.T / 1.6)));
  }
  function cutAt(ctx, i, t) {
    const c = CUTS[i];
    const soto = OX;
    const ox = Math.max(0, Math.ceil((W / 2 + OX) / 1.2 - W / 2)); // 1.2倍に寄るので、枠の外は、これだけ映る
    const a = at[i] - 0.85;
    const b = (i + 1 < at.length ? at[i + 1] : T0.pal) + 0.85;
    const u = cl((r.T - a) / (b - a));
    // 長い港は、終わりの家族の前で、ゆっくり止まる
    const go = !c.line ? u : u < 0.8 ? u / 0.9 : 1 - (1 - u) ** 2 / 0.36;
    const [c0, c1] = c.cam.map((v) => cl(v, ox, c.w - W - ox)); // 絵の外が見えない所まで
    const cam = c0 + (c1 - c0) * go;
    const z = c.z;
    const dy = 604 - (c.line ? 632 : c.foot) * z;
    ctx.save();
    ctx.translate(W / 2, dy);
    ctx.scale(z, z);
    ctx.translate(-W / 2, 0);
    setU(null);
    const ok = kari(ox, () => drawBg(ctx, "bg_" + c.bg, cam, c.w, t));
    if (!ok) {
      ctx.fillStyle = "#141a2c";
      nuru(ctx, -100, H + 200);
    }
    if (ok) kari(ox, () => drawAmbient(ctx, c.bg, cam, t, false, c.w));
    if (ok && c.tint) wash(ctx, TINTS[c.tint], t);
    if (c.nabe) {
      drawArt(ctx, "obj_nabe", c.nabe - cam, c.foot + 2, 128);
      steam(ctx, c.nabe - cam, c.foot - 104, t);
    }
    const list = people(c, flags);
    const order = list
      .slice()
      .sort((p, q) => ((p[3] || {}).y || c.foot) - ((q[3] || {}).y || c.foot));
    for (const [art, x, , o = {}] of order) {
      const sx = x - cam;
      if (sx < -80 || sx > W + 80) continue;
      const y = o.y || c.foot;
      const h = o.h || 132;
      ctx.fillStyle = "rgba(12,14,30,0.28)";
      ctx.beginPath();
      ctx.ellipse(sx, y - 2, h * 0.27, h * 0.065, 0, 0, Math.PI * 2);
      ctx.fill();
      if (o.n === 3) {
        drawArt(
          ctx,
          art,
          sx - 38,
          y - 6,
          h * 0.88,
          false,
          breath(t, x + 1, 0.02),
        );
        drawArt(
          ctx,
          art,
          sx + 36,
          y - 4,
          h * 1.06,
          true,
          breath(t, x + 2, 0.02),
        );
      }
      drawArt(ctx, art, sx, y, h, !!o.flip, breath(t, x * 0.1, 0.018));
    }
    if (ok) kari(ox, () => drawAmbient(ctx, c.bg, cam, t, true, c.w));
    if (c.tint) {
      ctx.fillStyle = TINTS[c.tint].over;
      ctx.fillRect(-W, -200, W * 3, H * 2);
    }
    ctx.restore();
    // 足もとを少し沈めて、字を読みやすく
    const g = ctx.createLinearGradient(0, 560, 0, 674);
    g.addColorStop(0, "rgba(6,8,18,0)");
    g.addColorStop(1, "rgba(6,8,18,0.62)");
    ctx.fillStyle = g;
    nuru(ctx, 560, 120);
    for (const [, x, name, o = {}] of list) {
      const sx = ((o.lx || x) - cam - W / 2) * z + W / 2;
      const y = o.up
        ? ((o.y || c.foot) - (o.h || 132)) * z + dy - 14
        : ((o.y || c.foot) + 28) * z + dy;
      const k = cl((sx + soto - 30) / 130) * cl((W + soto - 30 - sx) / 130);
      if (k > 0 && name) label(ctx, name, sx, y, 25, k);
    }
    // 時代の名。同じ時代の、2つめからの幕では、場所だけ替わる
    const first = CUTS.slice(0, i + 1)
      .reverse()
      .find((q) => q.era);
    const come = ease((r.T - at[i] - 0.5) / 0.9);
    const gone = 1 - ease((r.T - b + 1.7) / 0.8);
    const same = CUTS[i + 1] && !CUTS[i + 1].era; // 次の幕も、同じ時代
    const v = come * gone;
    const e = (c.era ? come : 1) * (same ? 1 : gone);
    const g2 = ctx.createLinearGradient(0, 46, 0, 230);
    g2.addColorStop(0, `rgba(6,8,18,${0.42 * Math.max(v, e)})`);
    g2.addColorStop(1, "rgba(6,8,18,0)");
    ctx.fillStyle = g2;
    nuru(ctx, 46, 184);
    ctx.textAlign = "left";
    label(ctx, first.era, 84, 126, 50, e, "left", "#fff6dc");
    label(ctx, c.place, 88, 170, 28, v, "left", "#ffe6ae");
  }

  // ---- 仲間と、夜明けの色 ----
  function dawnSky(ctx, n, k, t) {
    hirogeru(ctx, "x_sora" + n, () => dawnNaka(ctx, n, k, t));
  }
  function dawnNaka(ctx, n, k, t) {
    const { hz } = akezora(ctx, n, k, t);
    const g = ctx.createLinearGradient(0, 488, 0, 700);
    g.addColorStop(0, rgb(mix([10, 12, 26], hz, 0.2)));
    g.addColorStop(1, rgb(mix([5, 6, 14], hz, 0.05)));
    ctx.fillStyle = g;
    ctx.fillRect(0, 492, W, H - 492);
    // なぎさの白い線
    ctx.fillStyle = rgb(mix(hz, [255, 255, 255], 0.4), 0.5);
    for (let x = 0; x < W; x += 8) {
      const y =
        492 +
        Math.sin(x * 0.012 + t * 0.8) * 5 +
        Math.sin(x * 0.031 - t * 0.6) * 2;
      ctx.fillRect(x, Math.round(y / 2) * 2, 8, 2);
    }
  }
  function drawPal(ctx, t) {
    const T = r.T;
    if (T < T0.asa) {
      let i = 0;
      while (i + 1 < PAL.length && T >= palAt[i + 1]) i++;
      const u = T - palAt[i];
      const len = (i + 1 < PAL.length ? palAt[i + 1] : T0.asa) - palAt[i];
      dawnSky(ctx, i + 1, ease(u / 1.1), t);
      card(ctx, i, ease(u / 0.5) * (1 - ease((u - len + 0.35) / 0.35)), u, t);
      return;
    }
    const u = T - T0.asa;
    if (u < 1.6) dawnSky(ctx, 9, ease((1.2 + u) / 5), t);
    drawGentou(ctx, "x_sora9", 1.2 + u, t, ease(u / 1.6), u);
    const a = 1 - ease((T - T0.yoru + 0.9) / 0.9);
    const g = ctx.createLinearGradient(0, 0, 760, 0);
    g.addColorStop(0, `rgba(24,40,92,${0.5 * a * ease(u / 1.5)})`);
    g.addColorStop(1, "rgba(24,40,92,0)");
    ctx.fillStyle = g;
    ctx.fillRect(-OX, 46, 760 + OX, 440);
    ctx.textAlign = "left";
    text(
      ctx,
      "おはよういろ",
      86,
      124,
      "bold 46px serif",
      "#fff6dc",
      a * ease((u - 0.5) / 0.9),
    );
    count(
      ctx,
      "待った回数",
      String(s.waits || 0) + " 回",
      190,
      a * ease((u - 3) / 0.8),
    );
    // 光の技の数は、ホムラが言わないと決めた（使わなかった人にだけ、0 と出る）
    const none = !(s.light > 0);
    count(
      ctx,
      "光の技",
      none ? "0 回" : "ホムラだけが、知っている",
      306,
      a * ease((u - 5.4) / 0.8),
      none,
    );
    if (T > T0.yoru) {
      // 夜の灯台へ、ゆっくり溶ける
      ctx.save();
      ctx.globalAlpha = 1;
      drawGentou(ctx, "x_todai", 9, t, ease((T - T0.yoru) / 1), 9);
      ctx.restore();
    }
  }
  function card(ctx, i, k, u, t) {
    const [id, name, col] = PAL[i];
    if (k <= 0) return;
    const left = i % 2 === 0;
    const x = left ? 392 : 888;
    const c = SORA[i + 1];
    const h = id === "tsugumi" ? 262 : id === "homura" ? 292 : 330;
    const foot = 604;
    const dx = (1 - k) * (left ? -26 : 26);
    ctx.save();
    ctx.globalAlpha = k;
    // うしろの明るみ
    ctx.globalCompositeOperation = "lighter";
    const g = ctx.createRadialGradient(
      x,
      foot - h * 0.5,
      0,
      x,
      foot - h * 0.5,
      330,
    );
    g.addColorStop(0, rgb(mix(c, [255, 255, 255], 0.2), 0.5));
    g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 330, foot - h * 0.5 - 330, 660, 660);
    ctx.globalCompositeOperation = "source-over";
    const fig = (y, hh) => {
      const cel = idleCel(id, t);
      if (
        id === "hakari" ||
        !drawCel(ctx, "pc_" + id, cel, x + dx, y, hh, !left)
      )
        drawArt(
          ctx,
          id === "hakari" ? "npc_hakari" : "walk_" + id,
          x + dx,
          y,
          hh,
          !left,
          breath(t, 3, 0.014),
        );
    };
    // ぬれた砂に映る
    ctx.save();
    ctx.globalAlpha = 0.2 * k;
    ctx.translate(0, foot * 2 - 4);
    ctx.scale(1, -1);
    fig(foot, h);
    ctx.restore();
    ctx.fillStyle = "rgba(4,6,16,0.5)";
    ctx.beginPath();
    ctx.ellipse(x + dx, foot - 3, h * 0.24, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    fig(foot, h);
    ctx.restore();
    // 名と色
    const st = s.heroes && s.heroes[id];
    const fu = st && st.futa && FUTA[st.futa] ? FUTA[st.futa].name : "";
    const tx = left ? 660 : 620;
    ctx.textAlign = left ? "left" : "right";
    const slide = (1 - ease(u / 0.8)) * (left ? 30 : -30);
    ctx.fillStyle = rgb(c, 0.95 * k);
    ctx.fillRect(left ? tx + 4 : tx - 268, 400, 264, 5);
    text(ctx, name, tx + slide, 380, "bold 92px serif", "#ffffff", k);
    text(
      ctx,
      col,
      tx + 4 * (left ? 1 : -1) + slide * 0.6,
      446,
      "34px serif",
      rgb(mix(c, [255, 255, 255], 0.62)),
      k,
    );
    if (fu)
      text(
        ctx,
        fu,
        tx + 4 * (left ? 1 : -1) + slide * 0.8,
        276,
        "30px serif",
        "#f3e2ad",
        k,
      );
  }
  function count(ctx, head, val, y, k, num = true) {
    text(ctx, head, 90, y, "28px serif", "#f3e2ad", k);
    text(
      ctx,
      val,
      90,
      y + 54,
      num ? "bold 46px serif" : "36px serif",
      "#ffffff",
      k,
    );
  }

  // ---- 灯台の夜と、題 ----
  function drawEnd(ctx, t) {
    hirogeru(ctx, "x_todai", () => todai(ctx, t, 1));
    const T = r.T;
    ctx.textAlign = "left";
    const off = 1 - ease((T - T0.you + 0.9) / 0.8);
    if (off > 0) {
      const g = ctx.createLinearGradient(0, 0, 800, 0);
      g.addColorStop(0, `rgba(4,6,18,${0.42 * off})`);
      g.addColorStop(1, "rgba(4,6,18,0)");
      ctx.fillStyle = g;
      ctx.fillRect(-OX, 46, 800 + OX, 628);
      STAFF.forEach(([bar, a, b], i) => {
        const k = off * ease((T - barAt(bar)) / 0.9);
        text(ctx, a, 96, 132 + i * 92, "24px serif", "#e8c56a", k);
        text(ctx, b, 96, 170 + i * 92, "32px serif", "#ffffff", k);
      });
    }
    const you = ease((T - T0.you) / 1) * (1 - ease((T - T0.title + 1) / 0.9));
    ctx.textAlign = "center";
    text(ctx, "あそんでくれた人", 470, 200, "30px serif", "#e8c56a", you);
    text(ctx, "あなた", 470, 286, "bold 72px serif", "#ffffff", you);
    const k = ease((T - T0.title) / 1.8);
    if (k > 0) {
      const g = ctx.createLinearGradient(0, 120, 0, 220);
      g.addColorStop(0, "#ffffff");
      g.addColorStop(0.55, "#fff6dc");
      g.addColorStop(1, "#e8c56a");
      text(ctx, TITLE_MAIN, 474, 204, "bold 104px serif", g, k, 18);
      ctx.save();
      ctx.globalAlpha = k;
      ctx.fillStyle = "#e8c56a";
      ctx.fillRect(194, 234, 260, 2);
      ctx.fillRect(494, 234, 260, 2);
      ctx.translate(474, 235);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-6, -6, 12, 12);
      ctx.restore();
      text(
        ctx,
        TITLE_SUB,
        474,
        286,
        "34px serif",
        "#fff6dc",
        ease((T - T0.title - 0.9) / 1.6),
      );
    }
    if (T > T0.title + 6 && Math.sin(t * 4) > -0.2) {
      ctx.fillStyle = "rgba(255,250,238,0.8)";
      ctx.beginPath();
      ctx.moveTo(W - 96, H - 82);
      ctx.lineTo(W - 72, H - 82);
      ctx.lineTo(W - 84, H - 66);
      ctx.fill();
    }
  }
  return r;
}

// ---- 部品 ----
const SKIP = { x: W - 226, y: H - 126, w: 176, h: 62 };
const hit = (b, x, y) =>
  x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
function button(ctx, k) {
  ctx.save();
  ctx.globalAlpha = k;
  ctx.fillStyle = "rgba(16,22,34,0.82)";
  ctx.beginPath();
  ctx.roundRect(SKIP.x, SKIP.y, SKIP.w, SKIP.h, 14);
  ctx.fill();
  ctx.strokeStyle = "#e8c56a";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = "26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("とばす", SKIP.x + SKIP.w / 2, SKIP.y + 40);
  ctx.restore();
}
function bars(ctx) {
  ctx.fillStyle = "#05070d";
  nuru(ctx, 0, 46);
  nuru(ctx, H - 46, 46);
}
function veil(ctx, a) {
  if (a <= 0) return;
  ctx.fillStyle = `rgba(255,246,214,${a})`;
  nuru(ctx);
}
function text(ctx, str, x, y, font, col, a, blur = 9) {
  if (a <= 0 || !str) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = font;
  ctx.shadowColor = "rgba(0,0,0,0.75)";
  ctx.shadowBlur = blur;
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
  ctx.restore();
}
function label(ctx, str, x, y, size, a, align = "center", col = "#ffffff") {
  if (a <= 0) return;
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `bold ${size}px serif`;
  ctx.textAlign = align;
  ctx.lineJoin = "round";
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(8,10,22,0.8)";
  ctx.strokeText(str, x, y);
  ctx.fillStyle = col;
  ctx.fillText(str, x, y);
  ctx.restore();
}
// 灯のすじ（ななめ）が、右から左へ通りすぎる。通ったあとは、次の幕
function wipe(ctx, p, next) {
  const v = cl(p);
  const x = W + OX + 420 - (W + 2 * OX + 840) * (0.5 - 0.5 * Math.cos(v * Math.PI));
  const lean = 150;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x + lean, 0);
  ctx.lineTo(W + OX + 600, 0);
  ctx.lineTo(W + OX + 600, H);
  ctx.lineTo(x - lean, H);
  ctx.closePath();
  ctx.clip();
  next();
  ctx.restore();
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.transform(1, 0, (-2 * lean) / H, 1, lean, 0);
  const g = ctx.createLinearGradient(x - 340, 0, x + 340, 0);
  g.addColorStop(0, "rgba(255,226,160,0)");
  g.addColorStop(0.3, "rgba(255,230,170,0.22)");
  g.addColorStop(0.46, "rgba(255,244,210,0.86)");
  g.addColorStop(0.54, "rgba(255,248,224,0.95)");
  g.addColorStop(0.7, "rgba(255,230,170,0.3)");
  g.addColorStop(1, "rgba(255,226,160,0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 340, -10, 680, H + 20);
  ctx.restore();
}
function steam(ctx, x, y, t) {
  for (let i = 0; i < 9; i++) {
    const v = (t * 0.22 + i / 9) % 1;
    const w = 12 + 38 * v;
    const px = x + Math.sin(v * 5 + i * 1.7) * 18 * v;
    const py = y - v * 100;
    const q = ctx.createRadialGradient(px, py, 0, px, py, w);
    q.addColorStop(0, `rgba(255,250,240,${0.32 * Math.sin(Math.PI * v)})`);
    q.addColorStop(1, "rgba(255,250,240,0)");
    ctx.fillStyle = q;
    ctx.fillRect(px - w, py - w, w * 2, w * 2);
  }
}
export const ROLL_ART = () =>
  CUTS.flatMap((c) => [
    "bg_" + c.bg,
    ...people(c, { tie_misago: true })
      .concat(people(c, {}))
      .map((p) => p[0]),
  ]);
export const rollMissing = () => ROLL_ART().filter((n) => !ART[n]);
