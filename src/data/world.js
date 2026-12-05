// 潮待の入り江を上から見た図（1280x720）。西岸と東岸を入り江が分ける。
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

export const SHAPES = { WEST, EAST, BRIDGE, SEABED };

export const LAND = {
  now: [{ poly: WEST }, { poly: EAST }, { poly: BRIDGE, when: "pile" }],
  past: [{ poly: WEST }, { poly: EAST }],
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

export const HOME = { x: 160, y: 560 };
