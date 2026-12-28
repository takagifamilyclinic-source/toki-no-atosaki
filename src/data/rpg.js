// 育ち・わざ・武器・道具・店。数字はここに集める。

export const MAX_LV = 50;

// 素の強さ（Lv1）と、1上がるごとの伸び
export const HERO_BASE = {
  nagi: {
    name: "ナギ",
    type: "hiki",
    arm: "舶刀",
    hp: 120,
    tp: 14,
    atk: 22,
    def: 6,
    spd: 1.0,
    grow: { hp: 14, tp: 2, atk: 3, def: 1, spd: 0.02 },
  },
  sayo: {
    name: "サヨ",
    type: "michi",
    arm: "弓",
    hp: 95,
    tp: 20,
    atk: 16,
    def: 4,
    spd: 1.2,
    grow: { hp: 10, tp: 3, atk: 2, def: 1, spd: 0.03 },
  },
  hayase: {
    name: "ハヤセ",
    type: "shibuki",
    arm: "戦槌",
    hp: 150,
    tp: 12,
    atk: 28,
    def: 8,
    spd: 0.8,
    grow: { hp: 18, tp: 2, atk: 4, def: 2, spd: 0.015 },
  },
  // 盾役。打たれ強く、攻めは弱い
  ganji: {
    name: "ガンジ",
    type: "michi",
    arm: "戦つるはし",
    hp: 175,
    tp: 12,
    atk: 18,
    def: 12,
    spd: 0.85,
    grow: { hp: 20, tp: 2, atk: 2, def: 2, spd: 0.015 },
  },
};

// わざ。lv で覚える。eff は battle.js が読む
export const TECHS = {
  nagi: [
    {
      id: "hikinami",
      lv: 1,
      name: "引き波",
      tp: 4,
      note: "敵全体｜波ごと引き寄せて斬る。敵の出足が遅れる",
      eff: { all: 0.6, type: "hiki", slow: 40 },
    },
    {
      id: "issen",
      lv: 3,
      name: "一閃",
      tp: 5,
      note: "敵1体｜すれ違いざまの鋭い一太刀",
      eff: { one: 1.9, type: "hiki" },
    },
    {
      id: "tooshi",
      lv: 4,
      name: "通し突き",
      tp: 6,
      note: "貫通｜ねらった敵から、後ろの列まで突き通す",
      eff: { line: 1.5, type: "hiki" },
    },
    {
      id: "sokobiki",
      lv: 5,
      name: "底引き",
      tp: 7,
      note: "敵全体｜斬って力を奪う。敵の攻めが下がる",
      eff: { all: 0.8, type: "hiki", atkDown: 0.75 },
    },
    {
      id: "uzumaki",
      lv: 8,
      name: "渦巻き",
      tp: 10,
      note: "敵全体｜渦に巻きこみ、敵のゲージを空にする",
      eff: { all: 1.2, type: "hiki", reset: true },
    },
    {
      id: "nagibarai",
      lv: 12,
      name: "凪払い",
      tp: 14,
      note: "敵1体｜守りを無視する、とどめの一太刀",
      eff: { one: 3.0, type: "hiki", pierce: true },
    },
  ],
  sayo: [
    {
      id: "michibue",
      lv: 1,
      name: "満ち笛",
      tp: 8,
      note: "味方全体｜笛の音で体力を回復",
      eff: { heal: 0.35 },
    },
    {
      id: "hiya",
      lv: 2,
      name: "火矢",
      tp: 3,
      note: "敵1体｜目をくらませ、次の攻撃を外させる",
      eff: { one: 1.5, type: "michi", blind: true },
    },
    {
      id: "chirashiya",
      lv: 3,
      name: "散らし矢",
      tp: 5,
      note: "範囲｜ねらった敵と、そのまわりを射る",
      eff: { area: 1.1, type: "michi" },
    },
    {
      id: "oishio",
      lv: 4,
      name: "追い潮",
      tp: 7,
      note: "味方全体｜追い風。ゲージが半分たまる",
      eff: { haste: 50 },
    },
    {
      id: "omichi",
      lv: 7,
      name: "大満ち",
      tp: 16,
      note: "味方全体｜体力を大回復。倒れた仲間も立ち上がる",
      eff: { heal: 0.7, revive: true },
    },
    {
      id: "yanoame",
      lv: 11,
      name: "矢の雨",
      tp: 11,
      note: "敵全体｜空から矢の雨を降らせる",
      eff: { all: 1.5, type: "michi" },
    },
  ],
  hayase: [
    {
      id: "shibukiuchi",
      lv: 1,
      name: "しぶき打ち",
      tp: 4,
      note: "敵全体｜なぎ払う。人に効き、ハミには効きにくい",
      eff: { all: 0.9, type: "shibuki" },
    },
    {
      id: "kuiuchi",
      lv: 3,
      name: "杭打ち",
      tp: 5,
      note: "敵1体｜真上から打ちこむ重い一撃",
      eff: { one: 2.2, type: "plain" },
    },
    {
      id: "niodachi",
      lv: 5,
      name: "かばう",
      tp: 5,
      note: "守り｜敵の攻撃を一身に引き受け、ダメージ半減",
      eff: { guard: 3 },
    },
    {
      id: "jinarashi",
      lv: 8,
      name: "地ならし",
      tp: 9,
      note: "敵全体｜地面ごと叩いて、敵の守りを崩す",
      eff: { all: 1.1, type: "shibuki", defDown: 1.3 },
    },
    {
      id: "iwakudaki",
      lv: 12,
      name: "岩砕き",
      tp: 13,
      note: "敵1体｜岩をも砕く、渾身の一撃",
      eff: { one: 3.4, type: "plain" },
    },
  ],
  ganji: [
    {
      id: "ishigaki",
      lv: 1,
      name: "石垣",
      tp: 5,
      note: "守り｜石垣を組む。味方全体のダメージを3割減",
      eff: { wall: 6 },
    },
    {
      id: "migawari",
      lv: 3,
      name: "身代わり",
      tp: 5,
      note: "守り｜敵の攻撃を一身に引き受け、ダメージ半減",
      eff: { guard: 3 },
    },
    {
      id: "kaeshiishi",
      lv: 6,
      name: "返し石",
      tp: 6,
      note: "敵1体｜耐えた分だけ重くなる反撃",
      eff: { one: 1.5, type: "plain", revenge: 2.2 },
    },
    {
      id: "ishizue",
      lv: 9,
      name: "礎",
      tp: 8,
      note: "守り｜いちばん弱った仲間が、倒れる一撃を体力1で耐える",
      eff: { endure: 1 },
    },
  ],
};

// 武器（who が持てる人）・身につける物・かざり。rank は強さの段
export const GEAR = {
  // ナギ：舶刀（船乗りの片刃の刀）
  hakuto0: {
    kind: "weapon",
    who: "nagi",
    rank: 1,
    name: "父の古い舶刀",
    atk: 0,
    price: 0,
  },
  hakuto1: {
    kind: "weapon",
    who: "nagi",
    rank: 2,
    name: "鉄の舶刀",
    atk: 6,
    price: 120,
  },
  hakuto2: {
    kind: "weapon",
    who: "nagi",
    rank: 3,
    name: "砦の軍刀",
    atk: 13,
    price: 380,
  },
  hakuto3: {
    kind: "weapon",
    who: "nagi",
    rank: 4,
    name: "鯱党の曲刀",
    atk: 21,
    price: 900,
  },
  hakuto4: {
    kind: "weapon",
    who: "nagi",
    rank: 5,
    name: "凪の太刀",
    atk: 32,
    price: 0,
  },
  // サヨ：弓
  yumi0: {
    kind: "weapon",
    who: "sayo",
    rank: 1,
    name: "浜の小弓",
    atk: 0,
    price: 0,
  },
  yumi1: {
    kind: "weapon",
    who: "sayo",
    rank: 2,
    name: "猟師の弓",
    atk: 5,
    price: 110,
  },
  yumi2: {
    kind: "weapon",
    who: "sayo",
    rank: 3,
    name: "砦の長弓",
    atk: 11,
    price: 360,
  },
  yumi3: {
    kind: "weapon",
    who: "sayo",
    rank: 4,
    name: "合図の強弓",
    atk: 18,
    price: 860,
  },
  yumi4: {
    kind: "weapon",
    who: "sayo",
    rank: 5,
    name: "月の弓",
    atk: 28,
    price: 0,
  },
  // ガンジ：戦つるはし
  tsuru0: { kind: "weapon", who: "ganji", rank: 1, name: "橋守のつるはし", atk: 0, price: 0 },
  tsuru1: { kind: "weapon", who: "ganji", rank: 2, name: "石切りのつるはし", atk: 8, price: 320 },
  tsuru2: { kind: "weapon", who: "ganji", rank: 3, name: "澪標の戦つるはし", atk: 16, price: 760 },
  tsuru3: { kind: "weapon", who: "ganji", rank: 4, name: "頭のすげたつるはし", atk: 26, price: 0 },
  // ハヤセ：戦槌
  tsuchi0: {
    kind: "weapon",
    who: "hayase",
    rank: 1,
    name: "見習いの槌",
    atk: 0,
    price: 0,
  },
  tsuchi1: {
    kind: "weapon",
    who: "hayase",
    rank: 2,
    name: "鉄頭の槌",
    atk: 7,
    price: 130,
  },
  tsuchi2: {
    kind: "weapon",
    who: "hayase",
    rank: 3,
    name: "砦の戦槌",
    atk: 15,
    price: 400,
  },
  tsuchi3: {
    kind: "weapon",
    who: "hayase",
    rank: 4,
    name: "杭砕きの大槌",
    atk: 24,
    price: 950,
  },
  tsuchi4: {
    kind: "weapon",
    who: "hayase",
    rank: 5,
    name: "一番杭の槌",
    atk: 36,
    price: 0,
  },
  // 身につける物（誰でも）
  yoroi1: { kind: "armor", rank: 1, name: "麻の上着", def: 2, price: 40 },
  yoroi2: { kind: "armor", rank: 2, name: "帆布の胴着", def: 5, price: 130 },
  yoroi3: { kind: "armor", rank: 3, name: "革の胸当て", def: 9, price: 340 },
  yoroi4: { kind: "armor", rank: 4, name: "鎖かたびら", def: 14, price: 780 },
  yoroi5: { kind: "armor", rank: 5, name: "砦の胴鎧", def: 20, price: 0 },
  // かざり（誰でも）
  kazari_ude: {
    kind: "charm",
    rank: 2,
    name: "力の腕輪",
    atk: 4,
    price: 220,
    note: "攻め+4",
  },
  kazari_kai: {
    kind: "charm",
    rank: 2,
    name: "貝の守り",
    hp: 30,
    price: 200,
    note: "体力+30",
  },
  kazari_shio: {
    kind: "charm",
    rank: 3,
    name: "潮の耳飾り",
    tp: 10,
    price: 320,
    note: "わざの力+10",
  },
  kazari_ashi: {
    kind: "charm",
    rank: 3,
    name: "早足の足輪",
    spd: 0.2,
    price: 450,
    note: "素早さ+2",
  },
  kazari_kaze: {
    kind: "charm",
    rank: 4,
    name: "疾風の羽根",
    spd: 0.4,
    price: 900,
    note: "素早さ+4",
  },
  kazari_tate: {
    kind: "charm",
    rank: 4,
    name: "砦の盾章",
    def: 6,
    hp: 40,
    price: 700,
    note: "守り+6・体力+40",
  },
};

export const START_WEAPON = {
  nagi: "hakuto0",
  sayo: "yumi0",
  hayase: "tsuchi0",
  ganji: "tsuru0",
};
export const SLOTS = ["weapon", "armor", "charm"];
export const SLOT_NAME = {
  weapon: "武器",
  armor: "よろい",
  charm: "かざり",
};

// 道具。同じ働きに段がある（並・上・特）
export const ITEMS = {
  // 体力
  hoshiuo: {
    rank: 1,
    name: "干し魚",
    note: "1人の体力を60回復",
    price: 20,
    eff: { hp: 60 },
  },
  yakiuo: {
    rank: 2,
    name: "焼き魚の包み",
    note: "1人の体力を160回復",
    price: 70,
    eff: { hp: 160 },
  },
  tairyo: {
    rank: 3,
    name: "大漁めし",
    note: "1人の体力を全回復",
    price: 220,
    eff: { hp: 9999 },
  },
  hamanabe: {
    rank: 2,
    name: "浜鍋",
    note: "全員の体力を100回復",
    price: 180,
    eff: { allHp: 100 },
  },
  iwainabe: {
    rank: 3,
    name: "祝い鍋",
    note: "全員の体力を300回復",
    price: 500,
    eff: { allHp: 300 },
  },
  // わざの力
  shioame: {
    rank: 1,
    name: "潮飴",
    note: "1人のわざの力を15回復",
    price: 45,
    eff: { tp: 15 },
  },
  mitsuame: {
    rank: 2,
    name: "蜜飴",
    note: "1人のわざの力を40回復",
    price: 140,
    eff: { tp: 40 },
  },
  tsukishizuku: {
    rank: 3,
    name: "月の雫",
    note: "1人のわざの力を全回復",
    price: 400,
    eff: { tp: 9999 },
  },
  // 起こす
  kitsuke: {
    rank: 1,
    name: "気つけ草",
    note: "倒れた仲間を復活（体力4割）",
    price: 100,
    eff: { revive: 0.4 },
  },
  kitsukezake: {
    rank: 2,
    name: "気つけ酒",
    note: "倒れた仲間を全快で復活",
    price: 380,
    eff: { revive: 1 },
  },
  // 戦いでだけ使う
  kayaku: {
    rank: 1,
    name: "火薬玉",
    note: "戦闘用｜敵全体に50ダメージ",
    price: 50,
    battleOnly: true,
    eff: { bomb: 50 },
  },
  okayaku: {
    rank: 2,
    name: "大火薬玉",
    note: "戦闘用｜敵全体に140ダメージ",
    price: 170,
    battleOnly: true,
    eff: { bomb: 140 },
  },
  kemuri: {
    rank: 1,
    name: "煙玉",
    note: "戦闘用｜敵全体の次の攻撃を外す",
    price: 55,
    battleOnly: true,
    eff: { smoke: true },
  },
  chikaramizu: {
    rank: 2,
    name: "力水",
    note: "戦闘用｜全員の攻めが3割アップ",
    price: 120,
    battleOnly: true,
    eff: { power: 1.3 },
  },
  hayashio: {
    rank: 2,
    name: "早潮の薬",
    note: "戦闘用｜全員の素早さが3割アップ",
    price: 130,
    battleOnly: true,
    eff: { haste: 1.3 },
  },
  // 実（み）。食べた人の強さが、ずっと上がる。店では売らない
  mi_inochi: { rank: 4, name: "命の実", note: "食べると、体力の上限が+15（永続）", price: 0, fieldOnly: true, eff: { plus: { hp: 15 } } },
  mi_chikara: { rank: 4, name: "力の実", note: "食べると、攻めが+2（永続）", price: 0, fieldOnly: true, eff: { plus: { atk: 2 } } },
  mi_mamori: { rank: 4, name: "守りの実", note: "食べると、守りが+2（永続）", price: 0, fieldOnly: true, eff: { plus: { def: 2 } } },
  mi_hayate: { rank: 4, name: "疾風の実", note: "食べると、素早さが+1（永続）", price: 0, fieldOnly: true, eff: { plus: { spd: 0.1 } } },
};

export const RANK_NAME = { 1: "並", 2: "上", 3: "特", 4: "極", 5: "秘" };

// 店。片方の時代で買った物は、もう片方でも使える
export const SHOPS = {
  yorozu_now: {
    name: "よろず屋",
    goods: [
      "hoshiuo",
      "yakiuo",
      "shioame",
      "kitsuke",
      "kayaku",
      "kemuri",
      "hakuto1",
      "yumi1",
      "tsuchi1",
      "yoroi1",
      "yoroi2",
      "kazari_kai",
    ],
  },
  monouri_past: {
    name: "砦の物売り",
    goods: [
      "yakiuo",
      "hamanabe",
      "mitsuame",
      "kitsukezake",
      "okayaku",
      "chikaramizu",
      "hakuto2",
      "yumi2",
      "tsuchi2",
      "yoroi3",
      "kazari_ude",
      "kazari_ashi",
      "hayashio",
    ],
  },
};

// 1章：王都 澪標
SHOPS.mio = {
  name: "澪標の物売り",
  goods: ["yakiuo", "hamanabe", "tairyo", "mitsuame", "kitsukezake", "okayaku", "kemuri", "chikaramizu", "hakuto3", "tsuchi3", "tsuru1", "tsuru2", "yoroi3", "yoroi4", "kazari_shio", "kazari_kaze"].filter(
    (k) => !GEAR[k] || GEAR[k].price > 0,
  ),
};

export const MONEY = "銭";

// 次の Lv までに要る経験
export function expNeed(lv) {
  return Math.round(18 * Math.pow(lv, 1.6));
}

export function newHero(id) {
  const st = {
    lv: 1,
    exp: 0,
    weapon: START_WEAPON[id] || null,
    armor: null,
    charm: null,
    plus: {},
    beads: [],
    hp: 0,
    tp: 0,
  };
  const m = statsOf(id, st);
  st.hp = m.maxHp;
  st.tp = m.maxTp;
  return st;
}

// いまの強さ（Lv と装備こみ）
export function statsOf(id, st) {
  const b = HERO_BASE[id];
  const up = Math.max(0, (st.lv || 1) - 1);
  let hp = b.hp + b.grow.hp * up;
  let tp = b.tp + b.grow.tp * up;
  let atk = b.atk + b.grow.atk * up;
  let def = b.def + b.grow.def * up;
  let spd = b.spd + (b.grow.spd || 0) * up;
  // 実（み）で上げた分。ずっと残る
  const plus = st.plus || {};
  hp += plus.hp || 0;
  tp += plus.tp || 0;
  atk += plus.atk || 0;
  def += plus.def || 0;
  spd += plus.spd || 0;
  for (const slot of SLOTS) {
    const g = GEAR[st[slot]];
    if (!g) continue;
    hp += g.hp || 0;
    tp += g.tp || 0;
    atk += g.atk || 0;
    def += g.def || 0;
    spd += g.spd || 0;
  }
  // 結び玉：貝の玉は体力の上限を伸ばす。潮玉は2つめの型を足す
  const fx = beadFx(st);
  hp = Math.round(hp * (1 + fx.hpPct));
  // 二つ名：1つの力が1割伸びる
  const fp = (FUTA[st.futa] && FUTA[st.futa].hero === id && FUTA[st.futa].pct) || {};
  hp = Math.round(hp * (1 + (fp.hp || 0)));
  tp = Math.round(tp * (1 + (fp.tp || 0)));
  atk = Math.round(atk * (1 + (fp.atk || 0)));
  def = Math.round(def * (1 + (fp.def || 0)));
  spd = spd * (1 + (fp.spd || 0));
  const types = [b.type, ...fx.types.filter((t) => t !== b.type)];
  // agi＝画面に出す「素早さ」。ゲージの満ちる速さ（spd）の10倍
  return { name: b.name, type: b.type, types, spd, agi: Math.round(spd * 10), maxHp: hp, maxTp: tp, atk, def };
}

// st を渡すと、結び玉のぶん（わざ玉のわざ、塩の玉の消費減らし）がのる
export function techsOf(id, lv, st = null) {
  const own = (TECHS[id] || []).filter((t) => t.lv <= lv);
  if (!st) return own;
  const fx = beadFx(st);
  const list = own.slice();
  for (const t of fx.techs) if (!list.some((x) => x.id === t.id)) list.push(t);
  return fx.save ? list.map((t) => ({ ...t, tp: Math.max(1, t.tp - fx.save) })) : list;
}

// ---- 二つ名。心残り（寄り道）の終わりに2つから1つ選ぶ。伸び1つ・わざ1つ・構え1つ。対岸の社で選び直せる ----
export const FUTA = {
  shioyomi: { hero: "nagi", name: "潮読み", note: "速さ＋1割／「潮目読み」／出足が早い", pct: { spd: 0.1 }, fx: { start: 15 },
    tech: { id: "shiomeyomi", name: "潮目読み", tp: 8, note: "敵1体｜次の手を読んで斬る。相手は次の攻撃を外す。敵ぜんぶの出足も遅れる", eff: { one: 0.9, type: "hiki", blind: true, slow: 40 } } },
  toudaimori: { hero: "nagi", name: "灯台守", note: "守り＋1割／「夜明かし」／大技に強い", pct: { def: 0.1 }, fx: { brace: 0.1 },
    tech: { id: "yoakashi", name: "夜明かし", tp: 9, note: "味方1人｜いちばん弱っている仲間が、倒れる一撃を1度だけ耐える", eff: { endure: 1 } } },
  mizusaki: { hero: "sayo", name: "水先", note: "わざ力＋1割／「瀬踏み」／番ごとに回復", pct: { tp: 0.1 }, fx: { regen: 0.03 },
    tech: { id: "sebumi", name: "瀬踏み", tp: 7, note: "敵全体｜浅瀬へ誘いこむ。しばらくゲージの進みが半分になる", eff: { slowAll: 8000 } } },
  ite: { hero: "sayo", name: "射手", note: "攻め＋1割／「霧抜き」／出足が早い", pct: { atk: 0.1 }, fx: { start: 25 },
    tech: { id: "kirinuki", name: "霧抜き", tp: 9, note: "敵1体｜守りを無視して射抜く", eff: { one: 2.2, type: "michi", pierce: true } } },
  hashidaiku: { hero: "hayase", name: "橋大工", note: "守り＋1割／「橋げた」／大技に強い", pct: { def: 0.1 }, fx: { brace: 0.1 },
    tech: { id: "hashigeta", name: "橋げた", tp: 9, note: "味方全体｜しばらく、受ける傷を減らす", eff: { wall: 4 } } },
  toridekuzushi: { hero: "hayase", name: "砦崩し", note: "攻め＋1割／「門破り」／出足が早い", pct: { atk: 0.1 }, fx: { start: 15 },
    tech: { id: "monyaburi", name: "門破り", tp: 12, note: "敵1体｜守りを無視する重い一撃", eff: { one: 2.8, type: "shibuki", pierce: true } } },
  hashimori: { hero: "ganji", name: "橋守", note: "体力＋1割／「橋の番」／大技に強い", pct: { hp: 0.1 }, fx: { brace: 0.15 },
    tech: { id: "hashinoban", name: "橋の番", tp: 8, note: "味方全体｜持ち場を守って、息をつがせる。体力を少し回復", eff: { heal: 0.25 } } },
  ishikugashira: { hero: "ganji", name: "石工の頭", note: "攻め＋1割／「目を読む」／打たれて足止め", pct: { atk: 0.1 }, fx: { counter: 0.15 },
    tech: { id: "mewoyomu", name: "目を読む", tp: 10, note: "敵1体｜石の目を読んで割る。敵ぜんぶが、傷を受けやすくなる", eff: { one: 1.4, type: "plain", defDown: 1.4 } } },
  sendou: { hero: "migiwa", name: "船頭", note: "速さ＋1割／「面舵」／出足が早い", pct: { spd: 0.1 }, fx: { start: 20 },
    tech: { id: "omokaji", name: "面舵", tp: 8, note: "味方全体｜舵を切って、まともに受けない。しばらく受ける傷を減らす", eff: { wall: 4 } } },
  shachinoko: { hero: "migiwa", name: "鯱の子", note: "攻め＋1割／「牙抜き」／打たれて足止め", pct: { atk: 0.1 }, fx: { counter: 0.2 },
    tech: { id: "kibanuki", name: "牙抜き", tp: 9, note: "敵全体｜斬って、攻めの力を奪う", eff: { all: 0.9, type: "hiki", atkDown: 0.7 } } },
  asanoko: { hero: "tsugumi", name: "朝の子", note: "速さ＋1割／「朝告げ」／番ごとに回復", pct: { spd: 0.1 }, fx: { regen: 0.03 },
    tech: { id: "asatsuge", name: "朝告げ", tp: 8, note: "味方全体｜鈴でほかの仲間のゲージを押す", eff: { haste: 40 } } },
  yunagi: { hero: "tsugumi", name: "夕凪の子", note: "わざ力＋1割／「待ち鈴」／打たれて足止め", pct: { tp: 0.1 }, fx: { counter: 0.2 },
    tech: { id: "machisuzu", name: "待ち鈴", tp: 9, note: "敵1体｜長く止める。止まった相手は、傷を受けやすくなる", eff: { one: 0.5, type: "nagi", stop: 8000, chip: 1.3 } } },
};
// 二つ名を付ける（その人の物でなければ何もしない）。体力と力は上限に合わせる
export function setFuta(s, heroId, id) {
  const st = s.heroes[heroId];
  if (!st || !FUTA[id] || FUTA[id].hero !== heroId) return false;
  st.futa = id;
  const m = statsOf(heroId, st);
  st.hp = Math.min(st.hp, m.maxHp);
  st.tp = Math.min(st.tp, m.maxTp);
  return true;
}

// ---- 結び玉（舫い紐に通す玉）。kind: waza＝わざ玉／kamae＝構え玉／shio＝潮玉。数字は 小・中・大 の順 ----
export const BEADS = {
  kai: { name: "貝の玉", kind: "kamae", note: "体力の上限が伸びる", hpPct: [0.08, 0.1, 0.12] },
  kugi: { name: "船釘の玉", kind: "kamae", note: "戦いの始めに、ゲージがたまっている", start: [30, 40, 50] },
  issen: {
    name: "一閃の玉",
    kind: "waza",
    note: "わざ「一閃」が使える",
    tech: { id: "issen", name: "一閃", tp: 5, note: "敵1体｜すれ違いざまの鋭い一太刀", eff: { one: 1.9, type: "hiki" } },
    cut: [0, 1, 2],
  },
  fue: {
    name: "笛の玉",
    kind: "waza",
    note: "わざ「小笛」が使える",
    tech: { id: "kobue", name: "小笛", tp: 6, note: "味方全体｜短い笛の音で体力を少し回復", eff: { heal: 0.18 } },
    cut: [0, 1, 2],
  },
  suzu: { name: "鈴の玉", kind: "kamae", note: "打たれたとき、ときどき相手の足が止まる", counter: [0.2, 0.25, 0.3] },
  yuno: { name: "湯の花の玉", kind: "kamae", note: "自分の番が来るたび、体力が少し戻る", regen: [0.03, 0.04, 0.05] },
  neishi: { name: "根石の玉", kind: "kamae", note: "溜めた一撃と、全体への攻めの傷を減らす", brace: [0.2, 0.25, 0.3] },
  kagi: { name: "鉤の玉", kind: "kamae", note: "「まつ」のあとの一手が、重くなる", wait: [0.3, 0.4, 0.5] },
  shio: { name: "塩の玉", kind: "kamae", note: "わざに使う力が減る", save: [1, 1, 2] },
  s_michi: { name: "満ちの潮玉", kind: "shio", note: "型「満ち」が付く。組める2人技が増える", type: "michi", duo: [0, 0.05, 0.1] },
  s_hiki: { name: "引きの潮玉", kind: "shio", note: "型「引き」が付く。組める2人技が増える", type: "hiki", duo: [0, 0.05, 0.1] },
  s_shibuki: { name: "しぶきの潮玉", kind: "shio", note: "型「しぶき」が付く。組める2人技が増える", type: "shibuki", duo: [0, 0.05, 0.1] },
  s_nagi: { name: "凪の潮玉", kind: "shio", note: "型「凪」が付く。組める2人技が増える", type: "nagi", duo: [0, 0.05, 0.1] },
};
export const BEAD_STEP = [12, 36]; // 通して勝った戦いの数。ここで 小→中→大
export const BEAD_STAGE = ["小", "中", "大"];
export function beadStage(pts) {
  return pts >= BEAD_STEP[1] ? 2 : pts >= BEAD_STEP[0] ? 1 : 0;
}
// 穴の数。はじめ2つ、Lv12で3つ、Lv24で4つ
export function beadSlots(lv) {
  return lv >= 24 ? 4 : lv >= 12 ? 3 : 2;
}
// 通してある玉の効き目を、ひとまとめにする
export function beadFx(st) {
  const fx = { hpPct: 0, start: 0, counter: 0, regen: 0, brace: 0, save: 0, wait: 0, types: [], duo: {}, techs: [] };
  for (const bd of (st && st.beads) || []) {
    const d = BEADS[bd.id];
    if (!d) continue;
    const g = beadStage(bd.pts || 0);
    for (const k of ["hpPct", "start", "counter", "regen", "brace", "save", "wait"]) if (d[k]) fx[k] += d[k][g];
    if (d.type) {
      fx.types.push(d.type);
      fx.duo[d.type] = d.duo[g];
    }
    if (d.tech) fx.techs.push({ ...d.tech, tp: Math.max(1, d.tech.tp - d.cut[g]), bead: bd.id });
  }
  // 二つ名の構えとわざも、ここに乗せる
  const f = st && FUTA[st.futa];
  if (f) {
    for (const k of ["start", "counter", "regen", "brace", "save"]) if (f.fx && f.fx[k]) fx[k] += f.fx[k];
    if (f.tech) fx.techs.push({ ...f.tech, futa: st.futa });
  }
  return fx;
}
export function ownsBead(s, id) {
  return (s.beadBox || []).some((b) => b.id === id) || Object.values(s.heroes).some((h) => (h.beads || []).some((b) => b.id === id));
}
// 玉を手に入れる。同じ玉は1つきり（もう持っていれば何もしない）
export function giveBead(s, id) {
  if (!BEADS[id] || ownsBead(s, id)) return false;
  if (!s.beadBox) s.beadBox = [];
  s.beadBox.push({ id, pts: 0 });
  return true;
}
// 体力・力を、上限の内におさめる（玉を外して上限が下がったとき）
function fitHero(id, st) {
  const m = statsOf(id, st);
  st.hp = Math.min(st.hp, m.maxHp);
  st.tp = Math.min(st.tp, m.maxTp);
}
// 箱の玉を、その人の紐に通す。できなければ理由を返す（full＝穴が無い／same＝同じ型の潮玉／none）
export function putBead(s, heroId, id) {
  const st = s.heroes[heroId];
  const i = (s.beadBox || []).findIndex((b) => b.id === id);
  if (!st || i < 0) return "none";
  if (!st.beads) st.beads = [];
  if (st.beads.length >= beadSlots(st.lv)) return "full";
  const d = BEADS[id];
  if (d.type && (d.type === HERO_BASE[heroId].type || st.beads.some((b) => BEADS[b.id].type))) return "same";
  st.beads.push(s.beadBox.splice(i, 1)[0]);
  fitHero(heroId, st);
  return "ok";
}
export function takeBead(s, heroId, id) {
  const st = s.heroes[heroId];
  const i = st ? (st.beads || []).findIndex((b) => b.id === id) : -1;
  if (i < 0) return "none";
  if (!s.beadBox) s.beadBox = [];
  s.beadBox.push(st.beads.splice(i, 1)[0]);
  fitHero(heroId, st);
  return "ok";
}

// 経験を足す。上がった Lv と、覚えたわざを返す。上がったら全快
export function gainExp(id, st, amount) {
  const out = { levels: 0, learned: [], gain: null };
  const was = statsOf(id, st);
  st.exp += Math.max(0, Math.floor(amount) || 0);
  while (st.lv < MAX_LV && st.exp >= expNeed(st.lv)) {
    st.exp -= expNeed(st.lv);
    st.lv += 1;
    out.levels += 1;
    for (const t of TECHS[id] || [])
      if (t.lv === st.lv) out.learned.push(t.name);
  }
  if (st.lv >= MAX_LV) st.exp = 0;
  if (out.levels) {
    const m = statsOf(id, st);
    st.hp = m.maxHp;
    st.tp = m.maxTp;
    out.gain = { hp: m.maxHp - was.maxHp, tp: m.maxTp - was.maxTp, atk: m.atk - was.atk, def: m.def - was.def, agi: m.agi - was.agi };
  }
  return out;
}

export function restAll(s) {
  for (const id of Object.keys(s.heroes)) {
    const m = statsOf(id, s.heroes[id]);
    s.heroes[id].hp = m.maxHp;
    s.heroes[id].tp = m.maxTp;
  }
}

export function owned(s, key) {
  return (s.items[key] || 0) > 0;
}

// 買う。装備は1つ持てば十分なので、持っていたら買えない
export function buy(s, key) {
  const g = GEAR[key] || ITEMS[key];
  if (!g) return "none";
  if (GEAR[key] && owned(s, key)) return "have";
  if (s.gold < g.price) return "poor";
  s.gold -= g.price;
  s.items[key] = (s.items[key] || 0) + 1;
  return "ok";
}

// 装備できる物の一覧（外す＝null も含む）。強い順ではなく段の低い順
export function gearChoices(s, id, kind) {
  const list = Object.keys(GEAR).filter(
    (k) => GEAR[k].kind === kind && (!GEAR[k].who || GEAR[k].who === id),
  );
  // 過去に預けた最初の武器は、もう手もとに無い（flags.gave_〜）
  const mine = list.filter((k) => (k === START_WEAPON[id] && !s.flags["gave_" + k]) || owned(s, k));
  // 誰でも使える物は1つしか無いので、ほかの人が使っている分を除く
  const free = mine.filter(
    (k) =>
      kind === "weapon" ||
      !Object.keys(s.heroes).some((o) => o !== id && s.heroes[o][kind] === k),
  );
  return kind === "weapon" ? free : [null, ...free];
}

export function equipNext(s, id, kind) {
  const st = s.heroes[id];
  const list = gearChoices(s, id, kind);
  if (!list.length) return;
  const i = list.indexOf(st[kind] ?? null);
  st[kind] = list[(i + 1) % list.length];
  const m = statsOf(id, st);
  st.hp = Math.min(st.hp, m.maxHp);
  st.tp = Math.min(st.tp, m.maxTp);
}

// 名を決めて付ける（店で買ってすぐ、など）。付けられたら true
export function equipKey(s, id, key) {
  const st = s.heroes[id];
  const g = GEAR[key];
  if (!st || !g || !gearChoices(s, id, g.kind).includes(key)) return false;
  st[g.kind] = key;
  const m = statsOf(id, st);
  st.hp = Math.min(st.hp, m.maxHp);
  st.tp = Math.min(st.tp, m.maxTp);
  return true;
}

// 持っている中でいちばん強い物を、みんなに付ける
export function equipBest(s) {
  const score = (k) => {
    const g = GEAR[k];
    return g
      ? (g.atk || 0) * 2 +
          (g.def || 0) * 2 +
          (g.hp || 0) / 10 +
          (g.tp || 0) / 3 +
          (g.spd || 0) * 40
      : -1;
  };
  for (const kind of SLOTS) {
    for (const id of s.party) {
      if (s.heroes[id])
        s.heroes[id][kind] = kind === "weapon" ? START_WEAPON[id] : null;
    }
    for (const id of s.party) {
      if (!s.heroes[id]) continue;
      const best = gearChoices(s, id, kind).sort(
        (a, b) => score(b) - score(a),
      )[0];
      s.heroes[id][kind] = best ?? null;
    }
  }
  for (const id of s.party) {
    if (!s.heroes[id]) continue;
    const m = statsOf(id, s.heroes[id]);
    s.heroes[id].hp = Math.min(s.heroes[id].hp, m.maxHp);
    s.heroes[id].tp = Math.min(s.heroes[id].tp, m.maxTp);
  }
}

// 道具を使う（戦闘の外）。使えたら true
export function useItem(s, key, id) {
  const it = ITEMS[key];
  const st = s.heroes[id];
  if (!it || !st || !owned(s, key) || it.battleOnly) return false;
  const m = statsOf(id, st);
  if (it.eff.plus) {
    st.plus = st.plus || {};
    for (const k of Object.keys(it.eff.plus)) st.plus[k] = Math.round(((st.plus[k] || 0) + it.eff.plus[k]) * 100) / 100;
    if (it.eff.plus.hp && st.hp > 0) st.hp += it.eff.plus.hp;
  } else if (it.eff.revive) {
    if (st.hp > 0) return false;
    st.hp = Math.max(1, Math.round(m.maxHp * it.eff.revive));
  } else if (it.eff.hp) {
    if (st.hp <= 0 || st.hp >= m.maxHp) return false;
    st.hp = Math.min(m.maxHp, st.hp + it.eff.hp);
  } else if (it.eff.tp) {
    if (st.tp >= m.maxTp) return false;
    st.tp = Math.min(m.maxTp, st.tp + it.eff.tp);
  } else if (it.eff.allHp) {
    let any = false;
    for (const o of s.party) {
      const h = s.heroes[o];
      if (!h || h.hp <= 0) continue;
      const mm = statsOf(o, h);
      if (h.hp < mm.maxHp) any = true;
      h.hp = Math.min(mm.maxHp, h.hp + it.eff.allHp);
    }
    if (!any) return false;
  } else return false;
  s.items[key] -= 1;
  return true;
}

// 仲間の紹介（「なかま」「もちもの」の画面に出す）。pips は 攻め・守り・速さ・支援 の目安（1〜5）
export const HERO_PROFILE = {
  nagi: {
    job: "万能の剣士",
    line: ["攻めて、崩して、足も速い。", "何でもこなすが、一芸は無い。"],
    pips: [3, 3, 4, 2],
  },
  sayo: {
    job: "回復と支援の弓手",
    line: ["笛で立て直し、矢で目をくらます。", "打たれると、もろい。"],
    pips: [2, 1, 5, 5],
  },
  hayase: {
    job: "重戦士",
    line: ["一撃が重く、敵の守りを叩き割る。", "人の敵にめっぽう強い。足は遅い。"],
    pips: [5, 3, 2, 1],
  },
  ganji: {
    job: "守りの要",
    line: ["仲間の前に石垣を組む、鉄壁の盾。", "攻めは控えめ。倒れにくい。"],
    pips: [2, 5, 2, 4],
  },
};
export const PIP_NAME = ["攻め", "守り", "速さ", "支援"];

// 装備のひとこと（店と「もちもの」に出す）
export const GEAR_LORE = {
  hakuto0: "父が旅のあいだ差していた刀。刃こぼれは研いである",
  hakuto1: "船乗りの短い刀。狭い甲板でも振れる",
  hakuto2: "砦の兵に配られる刀。重いが、よく切れる",
  hakuto3: "北の島の反った刀。引いて斬る",
  hakuto4: "300年、研がれつづけた刀。刃に波が立たない",
  yumi0: "鳥を追う小さな弓。舟の上でも引ける",
  yumi1: "山の猟師の弓。しなりが強い",
  yumi2: "城壁から沖をねらう弓。背丈ほどある",
  yumi3: "火矢で合図を送る弓。遠くまで届く",
  yumi4: "月盤と同じ石をはめた弓。潮に合わせて鳴る",
  tsuru0: "橋の石を直す道具。20年使いこんである",
  tsuru1: "石切り場の道具。岩の目を割る",
  tsuru2: "城の石工が戦に持ち出した物。柄まで鉄",
  tsuchi0: "工兵の見習いに渡される槌。柄に丸印",
  tsuchi1: "頭を鉄でくるんだ槌。杭がよく入る",
  tsuchi2: "盾ごと叩き割るための槌",
  tsuchi3: "杭を折るほうの槌。皮肉な名だ",
  tsuchi4: "橋を架け直すたびに輪を足した槌。輪は12",
  yoroi1: "浜のふだん着。無いよりまし",
  yoroi2: "古い帆を縫い重ねた胴着。水をはじく",
  yoroi3: "煮固めた革。軽くて動きやすい",
  yoroi4: "細い鎖を編んだ肌着。刃を通さない",
  yoroi5: "砦の正規兵の鎧。重さに見合う守り",
  kazari_ude: "腕に巻くと、振りが重くなる",
  kazari_kai: "浜の子が首にさげる巻き貝。丈夫に育つ",
  kazari_shio: "耳もとで潮の音がする。わざの力がわく",
  kazari_ashi: "飛脚の足輪。足が軽くなる",
  kazari_kaze: "アラシドリの風切り羽。身が軽くなる",
  kazari_tate: "砦の古参に渡される章。倒れにくくなる",
};

// 店の人の口上（hi＝入ったとき、ok＝買ったとき、have＝もう持っている、poor＝銭が足りない）
export const SHOP_TALK = {
  yorozu_now: {
    kao: "shop",
    who: "よろず屋",
    hi: "ゆっくり見ていきな。",
    fresh: "新しい品が入ったよ。見ていきな。",
    ok: "まいど。大事に使いな。",
    have: "それは、もう持ってるだろう。",
    poor: "銭が足りないよ。出直しておいで。",
  },
  monouri_past: {
    kao: "peddler",
    who: "砦の物売り",
    hi: "値は張らないよ。見ていきな。",
    fresh: "荷が届いたよ。早い者勝ちだ。",
    ok: "まいど。生きて帰ってきな。",
    have: "同じ物を2つ持って、どうするんだい。",
    poor: "つけは利かないよ。うちも明日が分からないんだ。",
  },
  mio: {
    kao: "uriko",
    who: "澪標の物売り",
    hi: "王都の品だよ。潮待の物とは、物が違うよ。",
    fresh: "沖の船が入りましてね。いい品がありますよ。",
    ok: "お目が高い。またどうぞ。",
    have: "そいつは、もうお持ちでしょう。",
    poor: "お足が足りませんな。まけられませんよ。",
  },
};

// 店の品ぞろえは、話が進むにつれて増える（上から順に、条件を満たした段までが並ぶ）
// when は旗の名前。null は最初から。仲間専用の武器は、その仲間がいるときだけ並ぶ
export const SHOP_STOCK = {
  yorozu_now: [
    { when: null, goods: ["hoshiuo", "shioame", "yoroi1"] },
    { when: "sayo", goods: ["kitsuke", "yumi1"] },
    { when: "watch", goods: ["hakuto1", "kayaku"] },
    { when: "hayase", goods: ["tsuchi1"] },
    // 橋が架かって、対岸から荷が入るようになった
    { when: "sawbridge", goods: ["yakiuo", "yoroi2", "kemuri", "kazari_kai"] },
  ],
  monouri_past: [
    { when: null, goods: ["yakiuo", "mitsuame", "hakuto2", "yumi2", "yoroi3"] },
    { when: "hayase", goods: ["tsuchi2"] },
    { when: "pile", goods: ["hamanabe", "kitsukezake", "okayaku", "kazari_ude"] },
    { when: "well", goods: ["chikaramizu", "hayashio", "kazari_ashi"] },
  ],
  mio: [
    { when: null, goods: ["yakiuo", "hamanabe", "mitsuame", "kitsukezake", "okayaku", "tsuru1", "yoroi3", "kazari_shio"] },
    // 水路が開いて、沖の船が入るようになった
    { when: "m_chart", goods: ["tairyo", "kemuri", "chikaramizu", "hakuto3", "tsuchi3", "tsuru2", "yoroi4", "kazari_kaze"] },
  ],
};

export function stockOf(shopId, s) {
  const shop = SHOPS[shopId];
  const tiers = SHOP_STOCK[shopId];
  if (!tiers) return shop.goods.slice();
  const open = new Set();
  for (const t of tiers) if (!t.when || s.flags[t.when]) for (const k of t.goods) open.add(k);
  return shop.goods.filter((k) => open.has(k) && (!GEAR[k] || !GEAR[k].who || s.party.includes(GEAR[k].who)));
}
// ---- 2章：ミギワ（速い攻め手・からめ手） ----
HERO_BASE.migiwa = {
  name: "ミギワ",
  type: "hiki",
  arm: "手斧",
  hp: 108,
  tp: 16,
  atk: 19,
  def: 5,
  spd: 1.35,
  grow: { hp: 11, tp: 2, atk: 3, def: 1, spd: 0.03 },
};
TECHS.migiwa = [
  { id: "nicho", lv: 1, name: "二丁がけ", tp: 3, note: "敵1体｜左右の斧で、たてつづけに斬る", eff: { one: 1.6, type: "hiki" } },
  { id: "moyai", lv: 1, name: "もやい掛け", tp: 5, note: "敵1体｜綱を掛けて動きを止める。敵のゲージを空にする", eff: { one: 0.8, type: "hiki", bind: true } },
  { id: "hatsuri", lv: 6, name: "はつり", tp: 6, note: "敵1体｜守りを削り取る。以後、受けるダメージが増える", eff: { one: 1.5, type: "hiki", chip: 1.4 } },
  { id: "nageono", lv: 9, name: "投げ斧", tp: 7, note: "貫通｜斧を投げて、後ろの列まで割る", eff: { line: 1.5, type: "hiki" } },
  { id: "hobashiri", lv: 11, name: "帆走り", tp: 8, note: "味方全体｜追い手の風。ゲージがぐっとたまる", eff: { haste: 45 } },
];
Object.assign(GEAR, {
  ono0: { kind: "weapon", who: "migiwa", rank: 2, name: "船大工の手斧", atk: 8, price: 0 },
  ono1: { kind: "weapon", who: "migiwa", rank: 3, name: "親父の手斧", atk: 16, price: 0 },
  ono2: { kind: "weapon", who: "migiwa", rank: 4, name: "船団の戦斧", atk: 23, price: 880 },
  ono3: { kind: "weapon", who: "migiwa", rank: 5, name: "竜骨の手斧", atk: 31, price: 0 },
});
START_WEAPON.migiwa = "ono0";
HERO_PROFILE.migiwa = {
  job: "早業の船大工",
  line: ["誰よりも速く動き、敵を縛って削る。", "一撃は軽い。打たれ弱い。"],
  pips: [3, 1, 5, 3],
};
Object.assign(GEAR_LORE, {
  ono0: "船を造る斧。毎朝研いである",
  ono1: "掘割の底で2年、錆びなかった斧。2丁そろった",
  ono2: "船団の斬りこみ衆の斧。刃が厚い",
});
SHOPS.sail = {
  name: "帆の時代の物売り",
  goods: ["yakiuo", "hamanabe", "tairyo", "mitsuame", "kitsukezake", "okayaku", "chikaramizu", "hayashio", "yumi3", "ono2", "yoroi4", "kazari_kaze"],
};
SHOP_STOCK.sail = [
  { when: null, goods: ["yakiuo", "hamanabe", "mitsuame", "kitsukezake", "okayaku", "yumi3", "yoroi4"] },
  // 進水のあと、船出の祝いで品が増える
  { when: "s_launch", goods: ["tairyo", "chikaramizu", "hayashio", "ono2", "kazari_kaze"] },
];
SHOP_TALK.sail = {
  kao: "urite",
  who: "帆の時代の物売り",
  hi: "船乗りの要る物なら、何でもあるよ。",
  fresh: "船出の祝いだ。奥から出してきたよ。",
  ok: "まいど。いい風が吹くといいね。",
  have: "それは、もう持ってるじゃないか。",
  poor: "銭が足りないね。荷を運んで稼いどいで。",
};
// ---- 3章：ツグミ（弱らせ役・凪の型） ----
HERO_BASE.tsugumi = {
  name: "ツグミ",
  type: "nagi",
  arm: "鈴",
  hp: 62,
  tp: 22,
  atk: 6,
  def: 3,
  spd: 1.15,
  grow: { hp: 7, tp: 3, atk: 1, def: 1, spd: 0.02 },
};
TECHS.tsugumi = [
  { id: "tomesuzu", lv: 1, name: "止め鈴", tp: 4, note: "敵1体｜鈴の音で時を止める。しばらくゲージが進まない", eff: { one: 0.4, type: "nagi", stop: 6000 } },
  { id: "yunagi", lv: 1, name: "夕凪", tp: 6, note: "敵全体｜風が止む。しばらくゲージの進みが半分になる", eff: { slowAll: 9000 } },
  { id: "kagefumi", lv: 13, name: "影踏み", tp: 5, note: "敵1体｜影を踏んで縫いとめる。攻めが半分になる", eff: { one: 0.4, type: "nagi", weakOne: 0.5 } },
  { id: "yoin", lv: 15, name: "余韻", tp: 8, note: "敵全体｜鐘の余韻。受けるダメージが5割増える", eff: { defDown: 1.5 } },
  { id: "nagaiyu", lv: 17, name: "長い夕方", tp: 12, note: "敵全体｜夕方を引きのばす。しばらく敵ぜんぶが止まる", eff: { stopAll: 5000 } },
];
Object.assign(GEAR, {
  suzu0: { kind: "weapon", who: "tsugumi", rank: 2, name: "鎖つきの鈴", atk: 4, price: 0 },
  suzu1: { kind: "weapon", who: "tsugumi", rank: 3, name: "朝告げの鈴", atk: 10, price: 620 },
  suzu2: { kind: "weapon", who: "tsugumi", rank: 4, name: "対の鈴", atk: 17, price: 0 },
});
START_WEAPON.tsugumi = "suzu0";
HERO_PROFILE.tsugumi = {
  job: "鈴の子",
  line: ["敵を止め、遅らせ、弱らせる。", "傷はほとんど与えない。体力も低い。"],
  pips: [1, 1, 3, 5],
};
Object.assign(GEAR_LORE, {
  suzu0: "鐘撞きの家の子が持つ鈴。鎖は母の物",
  suzu1: "朝を知らせる鈴。よく通る",
  suzu2: "20年前に友だちと分けた鈴。2つそろって鳴る",
  tsuru3: "磐座の頭が柄をすげ替えた。20年ぶりの柄",
  ono3: "柄はアトサキ号より古い竜骨。刃の元に、誓いの欠けがある",
});



// ---- 6章：ホムラ（光の技の使い手） ----
// 光の技（eff.light）は待ち時間がほとんど無く強い。使った回数は記録に残り、多いほど最後の相手イサリが育つ。
HERO_BASE.homura = {
  name: "ホムラ",
  type: "hikari",
  arm: "短槍",
  hp: 96,
  tp: 10,
  atk: 16,
  def: 5,
  spd: 1.0,
  grow: { hp: 11, tp: 1, atk: 2, def: 1, spd: 0.015 },
};
TECHS.homura = [
  { id: "hibana", lv: 1, name: "火花", tp: 5, note: "光｜敵1体を焼く。すぐ次が打てる。使った回数だけ、あとの相手が育つ", eff: { one: 2.3, type: "hikari", light: true } },
  { id: "inabikari", lv: 1, name: "稲光", tp: 9, note: "光｜敵全体に雷。すぐ次が打てる。使った回数だけ、あとの相手が育つ", eff: { all: 1.5, type: "hikari", light: true } },
  { id: "tomoshibi", lv: 20, name: "ともしび", tp: 11, note: "光｜味方全体を回復。すぐ次が打てる。使った回数だけ、あとの相手が育つ", eff: { heal: 0.4, light: true } },
  { id: "hikaki", lv: 1, name: "火かき", tp: 2, note: "敵1体｜短槍で足もとを払う。光は使わない", eff: { one: 1.5, type: "plain" } },
  { id: "hiruyobi", lv: 23, name: "昼呼び", tp: 16, note: "光｜敵全体を真昼の光で焼く。すぐ次が打てる。使った回数だけ、あとの相手が育つ", eff: { all: 2.5, type: "hikari", light: true } },
];
Object.assign(GEAR, {
  yari0: { kind: "weapon", who: "homura", rank: 4, name: "火かきの短槍", atk: 14, price: 0 },
});
START_WEAPON.homura = "yari0";
HERO_PROFILE.homura = {
  job: "火司の子",
  line: ["光の技は強く、すぐ次が打てる。", "使った数だけ、最後の相手が育つ。"],
  pips: [3, 2, 4, 3],
};
Object.assign(GEAR_LORE, {
  yari0: "塔の火床の灰をかく道具。穂先は焼けて黒い",
});

// ---- 8章：若いトウマ。その戦いだけ並ぶ客で、記録には残らない（Lvはナギにそろえる） ----
HERO_BASE.touma = {
  name: "トウマ",
  guest: true,
  lightFlag: "z_hikari", // 光の技を使って勝つと立つ旗
  type: "akari",
  arm: "灯掛けの竿",
  hp: 128,
  tp: 16,
  atk: 23,
  def: 7,
  spd: 0.95,
  grow: { hp: 14, tp: 2, atk: 3, def: 1, spd: 0.015 },
};
TECHS.touma = [
  { id: "hikkake", lv: 1, name: "引っ掛け", tp: 5, note: "敵1体｜竿の鉤で足をさらう。敵の出足が遅れる", eff: { one: 1.6, type: "plain", slow: 30 } },
  { id: "saobarai", lv: 1, name: "竿払い", tp: 6, note: "敵全体｜長い竿で払う。敵の出足が遅れる", eff: { all: 0.9, type: "plain", slow: 30 } },
  { id: "nigirimeshi", lv: 1, name: "残りの1つ", tp: 0, note: "味方全体｜最後の握り飯を、半分ずつかじる。固い。1度だけ、体力を大きく回復", eff: { heal: 0.6, once: true } },
  { id: "ban", lv: 1, name: "番", tp: 5, note: "守り｜前に立って、敵の攻撃を一身に引き受ける。ダメージ半減", eff: { guard: 3 } },
  { id: "shinrai", lv: 1, name: "芯の雷", tp: 4, note: "光｜芯の火に願って打つ。すぐ次が打てる", eff: { one: 2.6, type: "hikari", light: true } },
];
Object.assign(GEAR, {
  sao0: { kind: "weapon", who: "touma", rank: 4, name: "灯掛けの竿", atk: 34, price: 0 },
});
START_WEAPON.touma = "sao0";
Object.assign(GEAR_LORE, {
  sao0: "高い所の灯を掛け外しする竿。先に鉄の鉤が付いている",
});
// 客の育ち。並ぶ相手とLvをそろえ、全快で出てくる
export function guestHero(id, lv) {
  const st = newHero(id);
  st.lv = Math.max(1, Math.min(MAX_LV, lv || 1));
  const m = statsOf(id, st);
  st.hp = m.maxHp;
  st.tp = m.maxTp;
  return st;
}
