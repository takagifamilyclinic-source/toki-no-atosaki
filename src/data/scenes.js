import { CH1_SCENES, CH1_OBJS } from "./ch1.js";
import { CH2_SCENES, CH2_OBJS, CH2_HIDE } from "./ch2.js";
import { CH3_SCENES, CH3_OBJS, CH3_HITO, CH3_EXITS, CH3_ENTER } from "./ch3.js";
import { CH4_SCENES } from "./ch4.js";
import { CH5_SCENES } from "./ch5.js";
import { CH6_SCENES } from "./ch6.js";
import { CH7_SCENES } from "./ch7.js";
import { CH7B_SCENES } from "./ch7b.js";
import { CH8_SCENES, CH8_OBJS, CH8_ENTER, CH8_BG, CH8_LOCK, hamanoko8 } from "./ch8.js";
import { CH9_SCENES } from "./ch9.js";
import { CH9B_SCENES } from "./ch9b.js";
import { SIDE_OBJS, SIDE_HITO, SIDE_BG, SIDE_FOG, SIDE_HIDE } from "./side.js";
import { KOKORO_OBJS, KOKORO_ENTER, KOKORO_FOG, KOKORO_SCENES, KOKORO_BG, KOKORO_HITO } from "./kokoro.js";
import { TSUTSUMI_OBJS } from "./tsutsumi.js";
import { FINALE_SCENES, FINALE_OBJS } from "./finale.js";
// 横から見た場面。絵は仮（render.js が props を簡単な形で描く）。
// objs: 押して話す・調べる物。exits: 出入口。enter: 入ったときに起きる出来事。
const BAND = [540, 680];

export const SCENES = {
  home_now: {
    id: "home_now",
    place: "home",
    era: "now",
    outdoor: false,
    width: 1600,
    band: [640, 700], // 絵の床は家具より手前
    footY: 644,
    entryX: 1080,
    title: "ナギの家",
    // 父が消えると、椅子が1つ減る。紐と父の刀を持ち出したあとは、掛け釘だけの壁。柱の傷は src/butai.js
    bgAlt: [
      { when: "cord", name: "home_now_taken" },
      { when: "gone", name: "home_now_gone" },
    ],
    props: [
      { t: "room" },
      { t: "table", x: 520 },
      { t: "pillar", x: 860 },
      { t: "hook", x: 1120 },
      { t: "doorway", x: 1200 },
    ],
    objs: [
      {
        id: "father",
        kind: "person",
        color: "#7a5c3c",
        x: 520,
        label: "トウマ",
        when: { not: "delivered" },
        event: "father",
      },
      {
        id: "mother",
        kind: "person",
        color: "#b0567a",
        x: 860,
        label: "セリ",
        event: "mother",
      },
      { id: "pillar", kind: "thing", x: 936, label: "柱の傷", event: "pillar" },
      { id: "bed", kind: "thing", x: 260, label: "寝床", event: "rest_home" },
      {
        id: "hook",
        kind: "thing",
        x: 1076,
        label: "戸口の紐",
        when: { all: ["gone", { not: "cord" }] },
        event: "cord",
      },
    ],
    exits: [{ x: 1290, label: "外へ", to: "map" }],
    enter: [
      { when: { not: "intro" }, event: "intro" },
      { when: { all: ["delivered", { not: "gone" }] }, event: "gone" },
    ],
  },

  port_now: {
    id: "port_now",
    place: "port",
    era: "now",
    outdoor: true,
    width: 3080,
    // 橋は、過去で杭を打つと現れる。背景も入れ替える
    bgAlt: [
      { when: { all: ["t_kage", { not: "t_dawn" }] }, name: "port_now_dawn" },
      { when: "pile", name: "port_now_pile" },
    ],
    band: BAND,
    entryX: 200,
    title: "港町 潮待",
    props: [
      { t: "sea", par: 0.3 },
      { t: "house", x: 260, w: 220, h: 200, par: 0.7 },
      { t: "house", x: 620, w: 180, h: 240, par: 0.7 },
      { t: "house", x: 980, w: 260, h: 190, par: 0.7 },
      { t: "boat", x: 1500 },
      { t: "pier", x: 1700 },
      { t: "bridge", x: 2100, when: "pile" },
    ],
    objs: [
      {
        id: "shop",
        kind: "person",
        color: "#3d7a7a",
        x: 250,
        label: "よろず屋",
        event: "shop_now",
      },
      {
        id: "fisher",
        kind: "person",
        color: "#5b6b7a",
        x: 640,
        label: "漁師のおやじ",
        event: "fisher",
      },
      {
        id: "granny",
        kind: "person",
        color: "#8a7a9a",
        x: 1000,
        label: "網を繕うばあさん",
        event: "granny",
      },
      {
        id: "kid",
        kind: "person",
        color: "#c9a23a",
        x: 1330,
        label: "浜の子",
        event: "kid",
      },
      { id: "mound", kind: "thing", x: 2180, label: "履物塚", event: "mound" },
      {
        id: "sayo",
        kind: "person",
        color: "#e0603a",
        x: 1620,
        label: "サヨ",
        when: { not: "sayo" },
        event: "sayo",
      },
      {
        id: "bridgefoot",
        kind: "thing",
        x: 2440,
        label: "橋のたもと",
        when: "pile",
        event: "bridgefoot",
      },
    ],
    exits: [{ x: 60, label: "外へ", to: "map" }],
  },

  hill_now: {
    id: "hill_now",
    place: "hill",
    era: "now",
    outdoor: true,
    width: 2840,
    band: BAND,
    entryX: 200,
    title: "灯台の丘",
    props: [
      { t: "sea", par: 0.3 },
      { t: "tower", x: 1300 },
      { t: "tree", x: 620, par: 0.8 },
    ],
    objs: [
      {
        id: "lhdoor",
        kind: "thing",
        x: 1672,
        label: "灯台の戸",
        when: { all: ["intro", { not: "delivered" }] },
        event: "lhdoor",
      },
    ],
    exits: [
      { x: 60, label: "外へ", to: "map" },
      { x: 1856, label: "地下へ", to: "hillcellar_now", tx: 200, when: "sayo" },
    ],
  },

  hillcellar_now: {
    id: "hillcellar_now",
    place: "hill",
    era: "now",
    outdoor: false,
    width: 1600,
    band: BAND,
    entryX: 200,
    title: "灯台の地下",
    props: [
      { t: "cellar" },
      { t: "wick", x: 520 },
      { t: "shelf", x: 800 },
      { t: "gate", x: 1080 },
    ],
    objs: [
      { id: "wick", kind: "thing", x: 525, label: "灯の芯", event: "wick" },
      {
        id: "foe_cellar",
        kind: "person",
        color: "#6a4c8c",
        x: 700,
        label: "スナハミ",
        when: { all: ["watch", { not: "_k_cellar" }] },
        event: "foe_cellar",
      },
      {
        id: "watch",
        kind: "thing",
        x: 1005,
        label: "棚の時計",
        when: { not: "watch" },
        event: "watch",
      },
      {
        id: "gate",
        kind: "thing",
        x: 1330,
        label: "石の扉",
        when: "watch",
        event: "gate",
      },
    ],
    exits: [{ x: 110, label: "上へ", to: "hill_now", tx: 1820 }],
  },

  hill_past: {
    id: "hill_past",
    place: "hill",
    era: "past",
    outdoor: true,
    width: 2960,
    band: BAND,
    oku: [[568, 1], [432, 0.88]], // 奥に立つ人は小さく
    entryX: 200,
    title: "砦",
    props: [
      { t: "sea", par: 0.3 },
      { t: "fort", x: 1200, w: 520 },
      { t: "palisade", x: 500 },
    ],
    objs: [
      { id: "fire", kind: "thing", x: 230, label: "焚き火", event: "rest_fire" },
      {
        id: "peddler",
        kind: "person",
        color: "#7a6a3d",
        x: 1420,
        label: "砦の物売り",
        event: "shop_past",
      },
      {
        id: "guard",
        kind: "person",
        color: "#6b5a4a",
        x: 640,
        label: "砦の兵",
        event: "guard",
      },
      {
        id: "hayase",
        kind: "person",
        color: "#3f8a4f",
        x: 1250,
        label: "若い工兵",
        when: { not: "hayase" },
        event: "hayase",
      },
    ],
    exits: [{ x: 60, label: "外へ", to: "map" }],
    enter: [{ when: { not: "arrived_past" }, event: "arrived_past" }],
  },

  port_past: {
    id: "port_past",
    place: "port",
    era: "past",
    outdoor: true,
    width: 2960,
    band: BAND,
    oku: [[568, 1], [404, 0.8]], // 波打ちぎわにいる人は小さく
    entryX: 200,
    title: "浜",
    props: [
      { t: "sea", par: 0.3 },
      { t: "hut", x: 420, par: 0.7 },
      { t: "palisade", x: 900 },
      { t: "boat", x: 1500 },
    ],
    objs: [
      {
        id: "foe_pack",
        kind: "person",
        color: "#a2567a",
        x: 720,
        label: "ハミの群れ",
        when: { all: ["hayase", { not: "_k_pack" }] },
        event: "foe_pack",
      },
      {
        id: "foe_beach",
        kind: "person",
        color: "#8a3b34",
        x: 1320,
        label: "鯱党の見張り",
        when: { all: ["pile", { not: "_k_beach" }] },
        event: "foe_beach",
      },
      {
        id: "pilespot",
        kind: "thing",
        x: 2300,
        label: "一番杭を打つ場所",
        when: { all: ["hayase", { not: "pile" }] },
        event: "pile",
      },
    ],
    exits: [{ x: 60, label: "外へ", to: "map" }],
  },

  shrine_now: {
    id: "shrine_now",
    place: "shrine",
    era: "now",
    outdoor: true,
    width: 1600,
    band: BAND,
    entryX: 200,
    title: "対岸の社",
    props: [
      { t: "sea", par: 0.3 },
      { t: "shrinegate", x: 900 },
      { t: "tree", x: 400, par: 0.8 },
      { t: "tree", x: 1300, par: 0.8 },
    ],
    objs: [
      {
        id: "acorn",
        kind: "thing",
        x: 1380,
        label: "落ちている実",
        when: { not: "acorn" },
        event: "acorn",
      },
    ],
    exits: [{ x: 60, label: "外へ", to: "map" }],
  },

  port_dusk: {
    id: "port_dusk",
    place: "port",
    era: "dusk",
    outdoor: true,
    width: 2900,
    band: BAND,
    entryX: 200,
    title: "干上がった港",
    props: [
      { t: "drysea", par: 0.3 },
      { t: "hull", x: 1500 },
      { t: "hull", x: 2000 },
    ],
    objs: [],
    exits: [{ x: 60, label: "外へ", to: "map" }],
  },

  hill_dusk: {
    id: "hill_dusk",
    place: "hill",
    era: "dusk",
    outdoor: true,
    width: 1600,
    band: BAND,
    entryX: 200,
    title: "折れた灯台",
    props: [
      { t: "drysea", par: 0.3 },
      { t: "tower", x: 1300, broken: true },
    ],
    objs: [],
    exits: [{ x: 60, label: "外へ", to: "map" }],
  },
};

// ---- 歩いている敵（roam）と、敵の出る場面 ----
// roam: { id, foe(絵), battle(戦いのid), label, x, y?, range?, speed?, when? }
for (const id of ["foe_cellar"]) {
  const o = SCENES.hillcellar_now.objs;
  o.splice(o.findIndex((x) => x.id === id), 1);
}
for (const id of ["foe_pack", "foe_beach"]) {
  const o = SCENES.port_past.objs;
  o.splice(o.findIndex((x) => x.id === id), 1);
}
SCENES.hillcellar_now.roam = [
  { id: "r1", foe: "sunahami", battle: "hami_small", label: "スナハミ", x: 760, range: 120, when: "watch" },
];
SCENES.hillcellar_now.exits.push({ x: 1545, label: "下の層へ", to: "cellar2_now", tx: 160, when: "watch" });
SCENES.port_past.roam = [
  { id: "r1", foe: "yuhami", battle: "hami_pack", label: "ハミの群れ", x: 820, range: 200, when: "hayase" },
  { id: "r2", foe: "scout", battle: "shachi_beach", label: "鯱党の見張り", x: 1560, range: 160, y: 640, when: "pile" },
];
SCENES.port_past.objs.push({ id: "boat", kind: "thing", x: 1830, label: "小舟", when: "hayase", event: "boat_past" });
SCENES.port_dusk.roam = [
  { id: "r1", foe: "yodomi", battle: "dusk_yodomi", label: "ヨドミ", x: 1720, range: 260, speed: 40 },
  { id: "r2", foe: "yodomi", battle: "dusk_yodomi", label: "ヨドミ", x: 2150, range: 260, speed: 40, y: 640 },
];
SCENES.hill_dusk.roam = [
  { id: "r1", foe: "kagehami", battle: "dusk_yodomi", label: "カゲハミ", x: 800, range: 300, speed: 90 },
];

Object.assign(SCENES, {
  cellar2_now: {
    id: "cellar2_now",
    place: "hill",
    era: "now",
    outdoor: false,
    width: 3000,
    band: [616, 680],
    entryX: 160,
    title: "灯台の地下　下の層",
    props: [{ t: "cellar" }, { t: "pillar", x: 500 }, { t: "shelf", x: 1100 }, { t: "pillar", x: 1700 }],
    objs: [
      { id: "chest_c2", kind: "thing", x: 1560, label: "朽ちた棚", when: { not: "c_c2" }, event: "chest_c2" },
    ],
    roam: [
      { id: "r1", foe: "fujihami", battle: "cellar_shell", label: "フジハミ", x: 700, range: 180, speed: 40, y: 634 },
      { id: "r2", foe: "kagehami", battle: "cellar_shadow", label: "カゲハミ", x: 1250, range: 260, speed: 95, y: 650 },
      { id: "r3", foe: "sunahami", battle: "cellar_shell", label: "スナハミ", x: 2150, range: 160, y: 634 },
    ],
    exits: [
      { x: 60, label: "上へ", to: "hillcellar_now", tx: 1470 },
      { x: 2520, label: "底へ", to: "cellar3_now", tx: 160 },
    ],
  },
  cellar3_now: {
    id: "cellar3_now",
    place: "hill",
    era: "now",
    outdoor: false,
    width: 1600,
    band: [590, 680],
    entryX: 160,
    title: "灯台の地下　底",
    props: [{ t: "cellar" }, { t: "pillar", x: 640 }, { t: "wick", x: 1640 }],
    objs: [
      { id: "chest_c3", kind: "thing", x: 1290, label: "古い灯の台", when: { not: "c_c3" }, event: "chest_c3" },
    ],
    roam: [
      { id: "r1", foe: "kagehami", battle: "cellar_shadow", label: "カゲハミ", x: 520, range: 200, speed: 95, y: 624 },
      { id: "r2", foe: "tsubohami", battle: "cellar_jar", label: "ツボハミ", x: 960, range: 140, speed: 36, y: 630 },
    ],
    exits: [{ x: 150, label: "上へ", to: "cellar2_now", tx: 2400 }],
  },
  iso_past: {
    id: "iso_past",
    place: "iso",
    era: "past",
    outdoor: true,
    width: 2490,
    band: BAND,
    entryX: 200,
    title: "磯",
    props: [{ t: "sea", par: 0.3 }, { t: "boat", x: 240 }, { t: "palisade", x: 2100 }],
    objs: [],
    roam: [
      { id: "r1", foe: "isogani", battle: "iso_crab", label: "イソガニ", x: 700, range: 180, speed: 34 },
      { id: "r2", foe: "arashidori", battle: "iso_bird", label: "アラシドリ", x: 1150, range: 300, speed: 100, y: 640 },
      { id: "r3", foe: "tatemochi", battle: "raid_shield", label: "鯱党の盾持ち", x: 1860, range: 200, speed: 50 },
    ],
    exits: [
      { x: 240, label: "舟へ", to: "map" },
      { x: 2290, label: "洞へ", to: "isodo_past", tx: 260 },
    ],
  },
  isodo_past: {
    id: "isodo_past",
    place: "iso",
    era: "past",
    outdoor: false,
    width: 1600,
    band: BAND,
    entryX: 160,
    title: "磯の洞",
    props: [{ t: "cellar" }, { t: "pillar", x: 900 }, { t: "shelf", x: 2000 }],
    objs: [
      { id: "chest_do", kind: "thing", x: 1300, label: "鯱党の隠し荷", when: { not: "c_do" }, event: "chest_do" },
    ],
    roam: [
      { id: "r1", foe: "yobihami", battle: "hami_call", label: "ヨビハミ", x: 560, range: 170, speed: 50 },
      { id: "r2", foe: "kosyu", battle: "raid_drum", label: "鯱党の鼓手", x: 1020, range: 170, speed: 50, y: 640 },
    ],
    exits: [{ x: 150, label: "磯へ", to: "iso_past", tx: 2170 }],
  },
  // 海の上の戦いの背景（入る場面ではない）
  sea_past: {
    id: "sea_past",
    place: "port",
    era: "past",
    outdoor: true,
    water: true,
    width: 1280,
    band: BAND,
    title: "入り江の海",
    props: [{ t: "sea", par: 0.3 }, { t: "deck", x: 300 }],
    objs: [],
    exits: [],
  },
});

// ---- 宝箱と、腕だめしの強い相手（あとから足した分） ----
SCENES.hillcellar_now.objs.push(
  { id: "chest_cellar", kind: "thing", x: 870, label: "木箱", when: { all: ["watch", { not: "c_cellar" }] }, event: "chest_cellar" },
  {
    id: "foe_nushi",
    kind: "person",
    color: "#c0473f",
    x: 360,
    label: "大きな影",
    when: { all: ["sawbridge", { not: "_k_nushi" }] },
    event: "foe_nushi",
  },
);
SCENES.hill_past.objs.push({ id: "chest_fort", kind: "thing", x: 900, label: "木箱", when: { not: "c_fort" }, event: "chest_fort" });
SCENES.shrine_now.objs.push({ id: "chest_shrine", kind: "thing", x: 545, label: "供えの包み", when: { not: "c_shrine" }, event: "chest_shrine" });
SCENES.port_past.objs.push({
  id: "foe_kogashira",
  kind: "person",
  color: "#5a2b4a",
  x: 2020,
  label: "鯱党の小頭（火持ち）",
  when: { all: ["pile", { not: "_k_kogashira" }] },
  event: "foe_kogashira",
});

// ---- 隠し武器「預かり物」。強い相手に勝って代わりの武器を得たあとにだけ、棚や杭が押せるようになる ----
SCENES.hill_past.objs.push({
  id: "keep_sword",
  kind: "thing",
  x: 2090,
  label: "預かり物の棚",
  when: { all: ["r_kogashira", { not: "kept_sword" }] },
  event: "keep_sword",
});
SCENES.port_now.objs.push({
  id: "claim_sword",
  kind: "thing",
  x: 120,
  label: "店の奥の棚",
  when: { all: ["kept_sword", { not: "got_sword" }] },
  event: "claim_sword",
});
SCENES.port_past.objs.push({
  id: "keep_hammer",
  kind: "thing",
  x: 2420,
  label: "一番杭",
  when: { all: ["pile", "r_nushi", { not: "kept_hammer" }] },
  event: "keep_hammer",
});
SCENES.port_now.objs.push({
  id: "claim_hammer",
  kind: "thing",
  x: 2790,
  label: "橋守の小屋",
  when: { all: ["kept_hammer", { not: "got_hammer" }] },
  event: "claim_hammer",
});

// 背景の絵は assets/bg_<場面id>.jpg（場面ごとに専用。docs の背景-注文表）。無ければ仮の形で描く

// 序章の後半（finale.js）の場面と、既にある場面へ足す物
Object.assign(SCENES, FINALE_SCENES);
for (const [id, objs] of Object.entries(FINALE_OBJS)) SCENES[id].objs.push(...objs);

// 1章（ch1.js）
Object.assign(SCENES, CH1_SCENES);
for (const [id, objs] of Object.entries(CH1_OBJS)) SCENES[id].objs.push(...objs);

// 2章（ch2.js）。進水のあと、サヨの小舟はアトサキ号に替わる
Object.assign(SCENES, CH2_SCENES);
for (const [id, ids] of Object.entries(CH2_HIDE))
  for (const o of SCENES[id].objs)
    if (ids.includes(o.id)) o.when = o.when ? { all: [o.when, { not: "s_end" }] } : { not: "s_end" };
for (const [id, objs] of Object.entries(CH2_OBJS)) SCENES[id].objs.push(...objs);

// 話しかけない町の人（印を出さない）を足す
const tasuHito = (t) => {
  for (const [id, v] of Object.entries(t)) SCENES[id].hito = (SCENES[id].hito || []).concat(v);
};
// 3章（ch3.js）。サヨの小舟は、鐘のあと港から消える
Object.assign(SCENES, CH3_SCENES, CH4_SCENES, CH5_SCENES, CH6_SCENES, CH7_SCENES, CH7B_SCENES);
for (const [id, objs] of Object.entries(CH3_OBJS)) SCENES[id].objs.push(...objs);
tasuHito(CH3_HITO);
tasuHito(SIDE_HITO);
for (const [id, ex] of Object.entries(CH3_EXITS)) SCENES[id].exits.push(...ex);
for (const [id, en] of Object.entries(CH3_ENTER)) SCENES[id].enter = (SCENES[id].enter || []).concat(en);
hamanoko8(SCENES.port_now.objs);
for (const o of SCENES.port_now.objs) if (o.id === "sayobune") o.when = { all: [o.when, { not: "t_bell" }] };
for (const o of SCENES.port_dusk.objs) if (o.id === "tsugumi") o.when = o.when ? { all: [o.when, { not: "t_kage" }] } : { not: "t_kage" };

// 寄り道（side.js）：武器の出来事で足す人と物
for (const [id, objs] of Object.entries(SIDE_OBJS)) SCENES[id].objs.push(...objs);
for (const [id, bg] of Object.entries(SIDE_BG)) SCENES[id].bgAlt = bg.concat(SCENES[id].bgAlt || []);
for (const [id, when] of Object.entries(SIDE_FOG)) SCENES[id].fog = when;
for (const [id, [when, ids]] of Object.entries(SIDE_HIDE)) for (const o of SCENES[id].objs) if (ids.includes(o.id)) o.when = { all: [o.when, { not: when }] };

// 心残り（kokoro.js）
Object.assign(SCENES, KOKORO_SCENES);
tasuHito(KOKORO_HITO);
for (const [id, bg] of Object.entries(KOKORO_BG)) SCENES[id].bgAlt = bg.concat(SCENES[id].bgAlt || []);
for (const [id, objs] of Object.entries(KOKORO_OBJS)) SCENES[id].objs.push(...objs);
for (const [id, en] of Object.entries(KOKORO_ENTER)) SCENES[id].enter = (SCENES[id].enter || []).concat(en);
for (const [id, when] of Object.entries(KOKORO_FOG)) SCENES[id].fog = when;
for (const [id, objs] of Object.entries(TSUTSUMI_OBJS)) SCENES[id].objs.push(...objs);

// 8章（ch8.js）。20年前へは、訳が言えてから。港と丘のどの時代からも同じ止めを掛ける
Object.assign(SCENES, CH8_SCENES);
for (const [id, objs] of Object.entries(CH8_OBJS)) SCENES[id].objs.push(...objs);
for (const [id, en] of Object.entries(CH8_ENTER)) SCENES[id].enter = (SCENES[id].enter || []).concat(en);
for (const [id, bg] of Object.entries(CH8_BG)) SCENES[id].bgAlt = bg.concat(SCENES[id].bgAlt || []);
for (const sc of Object.values(SCENES))
  if (sc.outdoor && sc.era !== "oya" && CH8_LOCK[sc.place]) sc.lock = { ...sc.lock, oya: CH8_LOCK[sc.place] };

// 終章（ch9.js・ch9b.js）。どの場面からも、全体図へは戻れない（話が終わるまで、ひと続きの一晩と朝）
for (const [id, sc] of Object.entries({ ...CH9_SCENES, ...CH9B_SCENES })) SCENES[id] = { id, era: "now", nomap: true, ...sc };
