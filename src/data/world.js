// 潮待の入り江を上から見た図（1280x720）。西岸と東岸を入り江が分ける。
import { FINALE_PLACE } from "./finale.js";
import { CH1_PLACES } from "./ch1.js";
import { CH2_PLACES, CH2_PLACE_SCENES } from "./ch2.js";
import { CH3_PLACES, CH3_PLACE_SCENES, CH3_PLACE_LABELS } from "./ch3.js";
import { CH4_PLACES } from "./ch4.js";
import { CH5_PLACES } from "./ch5.js";
import { CH6_PLACES } from "./ch6.js";
import { CH7_PLACES } from "./ch7.js";
import { CH7B_PLACES } from "./ch7b.js";
import { CH8_PLACE_SCENES } from "./ch8.js";

export const W = 1280;
export const H = 720;

// 岸の形は絵（assets/bg_map_*.jpg）をなぞってある。絵を描き直したら、ここも合わせる
const WEST = [
  [0, 0],
  [505, 0],
  [495, 100],
  [468, 170],
  [520, 240],
  [535, 318],
  [535, 395],
  [550, 450],
  [500, 540],
  [410, 560],
  [420, 620],
  [340, 650],
  [325, 720],
  [0, 720],
];
const EAST = [
  [812, 0],
  [1280, 0],
  [1280, 600],
  [1215, 585],
  [1195, 555],
  [1130, 555],
  [1110, 620],
  [1000, 675],
  [840, 625],
  [815, 560],
  [750, 545],
  [740, 470],
  [750, 380],
  [800, 345],
  [740, 290],
  [745, 180],
  [800, 100],
];
const BRIDGE = [
  [470, 322],
  [810, 322],
  [810, 382],
  [470, 382],
];
// 暮れ残りは海が干上がっていて、どこでも歩ける
const SEABED = [
  [0, 0],
  [1280, 0],
  [1280, 720],
  [0, 720],
];

// 300年前、小舟で渡る道（浜の桟橋から磯へ）
const LANE = [
  [440, 485],
  [850, 485],
  [850, 545],
  [440, 545],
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
    x: 172,
    y: 548,
    r: 36,
    label: { now: "ナギの家" },
    scene: { now: "home_now" },
  },
  {
    id: "port",
    x: 430,
    y: 452,
    r: 36,
    label: { now: "港", past: "浜", dusk: "干上がった港" },
    scene: { now: "port_now", past: "port_past", dusk: "port_dusk" },
  },
  {
    id: "hill",
    x: 222,
    y: 188,
    r: 36,
    label: { now: "灯台の丘", past: "砦", dusk: "折れた灯台" },
    scene: { now: "hill_now", past: "hill_past", dusk: "hill_dusk" },
  },
  {
    id: "shrine",
    x: 898,
    y: 226,
    r: 36,
    label: { now: "対岸の社" },
    scene: { now: "shrine_now" },
  },
];

PLACES.push({
  id: "iso",
  x: 822,
  y: 478,
  r: 36,
  label: { past: "磯" },
  scene: { past: "iso_past" },
});

PLACES.push(FINALE_PLACE);
PLACES.push(...CH1_PLACES);
PLACES.push(...CH2_PLACES);
for (const [id, sc] of Object.entries(CH2_PLACE_SCENES)) Object.assign(PLACES.find((p) => p.id === id).scene, sc);
PLACES.push(...CH3_PLACES, ...CH4_PLACES, ...CH5_PLACES, ...CH6_PLACES, ...CH7_PLACES, ...CH7B_PLACES);
for (const [id, sc] of Object.entries(CH3_PLACE_SCENES)) Object.assign(PLACES.find((p) => p.id === id).scene, sc);
for (const [id, lb] of Object.entries(CH3_PLACE_LABELS)) Object.assign(PLACES.find((p) => p.id === id).label, lb);
for (const [id, sc] of Object.entries(CH8_PLACE_SCENES)) Object.assign(PLACES.find((p) => p.id === id).scene, sc);

// 海の上にいる敵（時代ごと）
export const SEA_ROAM = {
  past: [
    { id: "sea1", foe: "togeuo", battle: "sea_toge", label: "トゲウオの群れ", x: 600, y: 512, when: "boat" },
    { id: "sea2", foe: "arashidori", battle: "sea_mix", label: "アラシドリ", x: 715, y: 520, when: "boat" },
  ],
};

export const HOME = { x: 172, y: 596 };
