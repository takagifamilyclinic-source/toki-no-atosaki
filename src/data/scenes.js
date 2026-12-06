// 横から見た場面。絵は仮（render.js が props を簡単な形で描く）。
// objs: 押して話す・調べる物。exits: 出入口。enter: 入ったときに起きる出来事。
const BAND = [540, 680];

export const SCENES = {
  home_now: {
    id: "home_now",
    place: "home",
    era: "now",
    outdoor: false,
    width: 1280,
    band: BAND,
    entryX: 1080,
    title: "ナギの家",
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
        x: 420,
        label: "トウマ",
        when: { not: "delivered" },
        event: "father",
      },
      {
        id: "mother",
        kind: "person",
        color: "#b0567a",
        x: 640,
        label: "セリ",
        event: "mother",
      },
      { id: "pillar", kind: "thing", x: 860, label: "柱の傷", event: "pillar" },
      { id: "bed", kind: "thing", x: 240, label: "寝床", event: "rest_home" },
      {
        id: "hook",
        kind: "thing",
        x: 1120,
        label: "戸口の紐",
        when: { all: ["gone", { not: "cord" }] },
        event: "cord",
      },
    ],
    exits: [{ x: 1220, label: "外へ", to: "map" }],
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
    width: 2400,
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
        x: 480,
        label: "漁師のおやじ",
        event: "fisher",
      },
      {
        id: "granny",
        kind: "person",
        color: "#8a7a9a",
        x: 820,
        label: "網を繕うばあさん",
        event: "granny",
      },
      {
        id: "kid",
        kind: "person",
        color: "#c9a23a",
        x: 1120,
        label: "浜の子",
        event: "kid",
      },
      { id: "mound", kind: "thing", x: 1820, label: "履物塚", event: "mound" },
      {
        id: "sayo",
        kind: "person",
        color: "#e0603a",
        x: 1380,
        label: "サヨ",
        when: { not: "sayo" },
        event: "sayo",
      },
      {
        id: "bridgefoot",
        kind: "thing",
        x: 2080,
        label: "橋のたもと",
        when: "pile",
        event: "bridgefoot",
      },
    ],
    exits: [{ x: 60, label: "谷へ", to: "map" }],
  },

  hill_now: {
    id: "hill_now",
    place: "hill",
    era: "now",
    outdoor: true,
    width: 1800,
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
        x: 1300,
        label: "灯台の戸",
        when: { all: ["intro", { not: "delivered" }] },
        event: "lhdoor",
      },
    ],
    exits: [
      { x: 60, label: "谷へ", to: "map" },
      { x: 1420, label: "地下へ", to: "hillcellar_now", tx: 200, when: "sayo" },
    ],
  },

  hillcellar_now: {
    id: "hillcellar_now",
    place: "hill",
    era: "now",
    outdoor: false,
    width: 1280,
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
      { id: "wick", kind: "thing", x: 520, label: "灯の芯", event: "wick" },
      {
        id: "foe_cellar",
        kind: "person",
        color: "#6a4c8c",
        x: 660,
        label: "スナハミ",
        when: { all: ["watch", { not: "_k_cellar" }] },
        event: "foe_cellar",
      },
      {
        id: "watch",
        kind: "thing",
        x: 800,
        label: "棚の時計",
        when: { not: "watch" },
        event: "watch",
      },
      {
        id: "gate",
        kind: "thing",
        x: 1080,
        label: "石の扉",
        when: "watch",
        event: "gate",
      },
    ],
    exits: [{ x: 80, label: "上へ", to: "hill_now", tx: 1380 }],
  },

  hill_past: {
    id: "hill_past",
    place: "hill",
    era: "past",
    outdoor: true,
    width: 1800,
    band: BAND,
    entryX: 200,
    title: "砦",
    props: [
      { t: "sea", par: 0.3 },
      { t: "fort", x: 1200, w: 520 },
      { t: "palisade", x: 500 },
    ],
    objs: [
      { id: "fire", kind: "thing", x: 330, label: "焚き火", event: "rest_fire" },
      {
        id: "peddler",
        kind: "person",
        color: "#7a6a3d",
        x: 1080,
        label: "砦の物売り",
        event: "shop_past",
      },
      {
        id: "guard",
        kind: "person",
        color: "#6b5a4a",
        x: 560,
        label: "砦の兵",
        event: "guard",
      },
      {
        id: "hayase",
        kind: "person",
        color: "#3f8a4f",
        x: 900,
        label: "若い工兵",
        when: { not: "hayase" },
        event: "hayase",
      },
    ],
    exits: [{ x: 60, label: "谷へ", to: "map" }],
    enter: [{ when: { not: "arrived_past" }, event: "arrived_past" }],
  },

  port_past: {
    id: "port_past",
    place: "port",
    era: "past",
    outdoor: true,
    width: 2400,
    band: BAND,
    entryX: 200,
    title: "浜",
    props: [
      { t: "sea", par: 0.3 },
      { t: "hut", x: 420, par: 0.7 },
      { t: "palisade", x: 900 },
      { t: "boat", x: 1500 },
      { t: "pile", x: 2100, when: "pile" },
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
        x: 2080,
        label: "一番杭を打つ場所",
        when: { all: ["hayase", { not: "pile" }] },
        event: "pile",
      },
    ],
    exits: [{ x: 60, label: "谷へ", to: "map" }],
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
        x: 1000,
        label: "落ちている実",
        when: { not: "acorn" },
        event: "acorn",
      },
    ],
    exits: [{ x: 60, label: "谷へ", to: "map" }],
  },

  port_dusk: {
    id: "port_dusk",
    place: "port",
    era: "dusk",
    outdoor: true,
    width: 2400,
    band: BAND,
    entryX: 200,
    title: "干上がった港",
    props: [
      { t: "drysea", par: 0.3 },
      { t: "hull", x: 1500 },
      { t: "hull", x: 2000 },
    ],
    objs: [],
    exits: [{ x: 60, label: "谷へ", to: "map" }],
  },

  hill_dusk: {
    id: "hill_dusk",
    place: "hill",
    era: "dusk",
    outdoor: true,
    width: 1800,
    band: BAND,
    entryX: 200,
    title: "折れた灯台",
    props: [
      { t: "drysea", par: 0.3 },
      { t: "tower", x: 1300, broken: true },
    ],
    objs: [],
    exits: [{ x: 60, label: "谷へ", to: "map" }],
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
  { id: "r1", foe: "sunahami", battle: "hami_small", label: "スナハミ", x: 660, range: 120, when: "watch" },
];
SCENES.hillcellar_now.exits.push({ x: 1210, label: "下の層へ", to: "cellar2_now", tx: 160, when: "watch" });
SCENES.port_past.roam = [
  { id: "r1", foe: "yuhami", battle: "hami_pack", label: "ハミの群れ", x: 760, range: 200, when: "hayase" },
  { id: "r2", foe: "scout", battle: "shachi_beach", label: "鯱党の見張り", x: 1320, range: 160, y: 640, when: "pile" },
];
SCENES.port_past.objs.push({ id: "boat", kind: "thing", x: 1500, label: "小舟", when: "hayase", event: "boat_past" });
SCENES.port_dusk.roam = [
  { id: "r1", foe: "yodomi", battle: "dusk_yodomi", label: "ヨドミ", x: 900, range: 260, speed: 40 },
  { id: "r2", foe: "yodomi", battle: "dusk_yodomi", label: "ヨドミ", x: 1800, range: 260, speed: 40, y: 640 },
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
    width: 2400,
    band: BAND,
    entryX: 160,
    title: "灯台の地下　下の層",
    props: [{ t: "cellar" }, { t: "pillar", x: 500 }, { t: "shelf", x: 1100 }, { t: "pillar", x: 1700 }],
    objs: [
      { id: "chest_c2", kind: "thing", x: 1100, label: "朽ちた棚", when: { not: "c_c2" }, event: "chest_c2" },
    ],
    roam: [
      { id: "r1", foe: "fujihami", battle: "cellar_shell", label: "フジハミ", x: 700, range: 180, speed: 40 },
      { id: "r2", foe: "kagehami", battle: "cellar_shadow", label: "カゲハミ", x: 1400, range: 260, speed: 95, y: 640 },
      { id: "r3", foe: "sunahami", battle: "cellar_shell", label: "スナハミ", x: 2000, range: 160 },
    ],
    exits: [
      { x: 60, label: "上へ", to: "hillcellar_now", tx: 1120 },
      { x: 2340, label: "底へ", to: "cellar3_now", tx: 160 },
    ],
  },
  cellar3_now: {
    id: "cellar3_now",
    place: "hill",
    era: "now",
    outdoor: false,
    width: 1900,
    band: BAND,
    entryX: 160,
    title: "灯台の地下　底",
    props: [{ t: "cellar" }, { t: "pillar", x: 640 }, { t: "wick", x: 1640 }],
    objs: [
      { id: "chest_c3", kind: "thing", x: 1640, label: "古い灯の台", when: { not: "c_c3" }, event: "chest_c3" },
    ],
    roam: [
      { id: "r1", foe: "kagehami", battle: "cellar_shadow", label: "カゲハミ", x: 560, range: 240, speed: 95 },
      { id: "r2", foe: "tsubohami", battle: "cellar_jar", label: "ツボハミ", x: 1250, range: 140, speed: 36, y: 630 },
    ],
    exits: [{ x: 60, label: "上へ", to: "cellar2_now", tx: 2240 }],
  },
  iso_past: {
    id: "iso_past",
    place: "iso",
    era: "past",
    outdoor: true,
    width: 2800,
    band: BAND,
    entryX: 200,
    title: "磯",
    props: [{ t: "sea", par: 0.3 }, { t: "boat", x: 240 }, { t: "palisade", x: 2100 }],
    objs: [],
    roam: [
      { id: "r1", foe: "isogani", battle: "iso_crab", label: "イソガニ", x: 700, range: 180, speed: 34 },
      { id: "r2", foe: "arashidori", battle: "iso_bird", label: "アラシドリ", x: 1350, range: 300, speed: 100, y: 640 },
      { id: "r3", foe: "tatemochi", battle: "raid_shield", label: "鯱党の盾持ち", x: 2050, range: 200, speed: 50 },
    ],
    exits: [
      { x: 60, label: "舟へ", to: "map" },
      { x: 2720, label: "洞へ", to: "isodo_past", tx: 160 },
    ],
  },
  isodo_past: {
    id: "isodo_past",
    place: "iso",
    era: "past",
    outdoor: false,
    width: 2200,
    band: BAND,
    entryX: 160,
    title: "磯の洞",
    props: [{ t: "cellar" }, { t: "pillar", x: 900 }, { t: "shelf", x: 2000 }],
    objs: [
      { id: "chest_do", kind: "thing", x: 2000, label: "鯱党の隠し荷", when: { not: "c_do" }, event: "chest_do" },
    ],
    roam: [
      { id: "r1", foe: "yobihami", battle: "hami_call", label: "ヨビハミ", x: 650, range: 220, speed: 50 },
      { id: "r2", foe: "kosyu", battle: "raid_drum", label: "鯱党の鼓手", x: 1500, range: 200, speed: 50, y: 640 },
    ],
    exits: [{ x: 60, label: "磯へ", to: "iso_past", tx: 2600 }],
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
  { id: "chest_cellar", kind: "thing", x: 880, label: "木箱", when: { all: ["watch", { not: "c_cellar" }] }, event: "chest_cellar" },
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
SCENES.hill_past.objs.push({ id: "chest_fort", kind: "thing", x: 760, label: "木箱", when: { not: "c_fort" }, event: "chest_fort" });
SCENES.shrine_now.objs.push({ id: "chest_shrine", kind: "thing", x: 760, label: "供えの包み", when: { not: "c_shrine" }, event: "chest_shrine" });
SCENES.port_past.objs.push({
  id: "foe_kogashira",
  kind: "person",
  color: "#5a2b4a",
  x: 1700,
  label: "鯱党の小頭（火持ち）",
  when: { all: ["pile", { not: "_k_kogashira" }] },
  event: "foe_kogashira",
});

// ---- 隠し武器「預かり物」。強い相手に勝って代わりの武器を得たあとにだけ、棚や杭が押せるようになる ----
SCENES.hill_past.objs.push({
  id: "keep_sword",
  kind: "thing",
  x: 1180,
  label: "預かり物の棚",
  when: { all: ["r_kogashira", { not: "kept_sword" }] },
  event: "keep_sword",
});
SCENES.port_now.objs.push({
  id: "claim_sword",
  kind: "thing",
  x: 330,
  label: "店の奥の棚",
  when: { all: ["kept_sword", { not: "got_sword" }] },
  event: "claim_sword",
});
SCENES.port_past.objs.push({
  id: "keep_hammer",
  kind: "thing",
  x: 2180,
  label: "一番杭",
  when: { all: ["pile", "r_nushi", { not: "kept_hammer" }] },
  event: "keep_hammer",
});
SCENES.port_now.objs.push({
  id: "claim_hammer",
  kind: "thing",
  x: 2230,
  label: "橋守の小屋",
  when: { all: ["kept_hammer", { not: "got_hammer" }] },
  event: "claim_hammer",
});

// ---- 背景の絵（assets/bg_<名前>.jpg）。無ければ仮の形のまま ----
const BG = {
  home_now: "home",
  port_now: "port_now",
  hill_now: "hill_now",
  hillcellar_now: "cellar",
  cellar2_now: "cellar",
  cellar3_now: "cellar",
  hill_past: "hill_past",
  port_past: "port_past",
  shrine_now: "shrine",
  port_dusk: "dusk",
  hill_dusk: "dusk",
  iso_past: "iso",
  isodo_past: "cave",
};
for (const [id, bg] of Object.entries(BG)) SCENES[id].bg = bg;
