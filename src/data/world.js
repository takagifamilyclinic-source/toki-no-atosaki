// 潮待の入り江を上から見た図（1280x720）。西岸と東岸を入り江が分ける。
import { FINALE_PLACE } from "./finale.js";
import { CH1_PLACES } from "./ch1.js";

export const W = 1280;
export const H = 720;

const WEST = [
  [40, 80],
  [470, 60],
  [520, 200],
  [500, 380],
  [540, 560],
  [480, 700],
  [40, 700],
];
const EAST = [
  [800, 90],
  [1240, 70],
  [1240, 700],
  [820, 700],
  [770, 520],
  [810, 340],
  [780, 200],
];
const BRIDGE = [
  [490, 350],
  [820, 350],
  [820, 400],
  [490, 400],
];
const SEABED = [
  [470, 60],
  [800, 90],
  [780, 200],
  [810, 340],
  [770, 520],
  [820, 700],
  [480, 700],
  [540, 560],
  [500, 380],
  [520, 200],
];

// 300年前、小舟で渡る道（浜から磯へ）
const LANE = [
  [470, 440],
  [850, 440],
  [850, 520],
  [470, 520],
];

export const SHAPES = { WEST, EAST, BRIDGE, SEABED, LANE };

export const LAND = {
  now: [{ poly: WEST }, { poly: EAST }, { poly: BRIDGE, when: "pile" }],
  past: [{ poly: WEST }, { poly: EAST }, { poly: LANE, when: "boat", sea: true }],
  dusk: [{ poly: WEST }, { poly: EAST }, { poly: SEABED }],
};

export const PLACES = [
  {
    id: "home",
    x: 160,
    y: 520,
    r: 36,
    label: { now: "ナギの家" },
    scene: { now: "home_now" },
  },
  {
    id: "port",
    x: 430,
    y: 470,
    r: 36,
    label: { now: "港", past: "浜", dusk: "干上がった港" },
    scene: { now: "port_now", past: "port_past", dusk: "port_dusk" },
  },
  {
    id: "hill",
    x: 330,
    y: 150,
    r: 36,
    label: { now: "灯台の丘", past: "砦", dusk: "折れた灯台" },
    scene: { now: "hill_now", past: "hill_past", dusk: "hill_dusk" },
  },
  {
    id: "shrine",
    x: 1000,
    y: 260,
    r: 36,
    label: { now: "対岸の社" },
    scene: { now: "shrine_now" },
  },
];

PLACES.push({
  id: "iso",
  x: 930,
  y: 500,
  r: 36,
  label: { past: "磯" },
  scene: { past: "iso_past" },
});

PLACES.push(FINALE_PLACE);
PLACES.push(...CH1_PLACES);

// 海の上にいる敵（時代ごと）
export const SEA_ROAM = {
  past: [
    { id: "sea1", foe: "togeuo", battle: "sea_toge", label: "トゲウオの群れ", x: 590, y: 482, when: "boat" },
    { id: "sea2", foe: "arashidori", battle: "sea_mix", label: "アラシドリ", x: 730, y: 476, when: "boat" },
  ],
};

export const HOME = { x: 160, y: 560 };
