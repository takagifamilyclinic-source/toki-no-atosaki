// 戦闘の計算だけ（絵と操作は battleui.js）。
// 各人に時間のゲージ（潮が満ちるのを待つ）。たまった人から命令。命令を選ぶあいだ時間は止まる。
import {
  HERO_BASE,
  ITEMS,
  newHero,
  statsOf,
  techsOf,
  beadFx,
  gainExp,
  guestHero,
} from "./data/rpg.js";

export const HEROES = HERO_BASE;

export const FOES = {
  // ---- ハミ（しぶき半減） ----
  sunahami: {
    name: "スナハミ",
    hp: 60,
    atk: 16,
    def: 2,
    spd: 0.9,
    kind: "hami",
    color: "#6a4c8c",
    exp: 8,
    gold: 10,
  },
  // 速い。体力のいちばん低い仲間を狙う
  kagehami: {
    name: "カゲハミ",
    hp: 170,
    atk: 26,
    def: 1,
    spd: 1.7,
    kind: "hami",
    color: "#2c2a3a",
    exp: 18,
    gold: 16,
    aim: "lowHp",
  },
  // 殻が硬い。軽い手は弾かれる。重い一撃・2人技・火薬玉・守りを通す技が効く
  fujihami: {
    name: "フジハミ",
    hp: 130,
    atk: 24,
    def: 44,
    spd: 0.7,
    kind: "hami",
    color: "#7d8a86",
    exp: 22,
    gold: 20,
  },
  // 3手に1度、仲間1人の攻めを下げる
  yuhami: {
    name: "ユウハミ",
    hp: 160,
    atk: 26,
    def: 5,
    spd: 0.85,
    kind: "hami",
    color: "#a2567a",
    exp: 22,
    gold: 24,
    pattern: ["hit", "hit", "weaken"],
  },
  // 呼び手。傷ついた味方の敵を癒やす
  yobihami: {
    name: "ヨビハミ",
    hp: 80,
    atk: 10,
    def: 3,
    spd: 1.2,
    kind: "hami",
    color: "#d9d4e6",
    exp: 24,
    gold: 26,
    heals: 100,
  },
  // 溜める。「大口を開けた」の次の手が特大の一撃
  tsubohami: {
    name: "ツボハミ",
    hp: 140,
    atk: 36,
    def: 8,
    spd: 0.7,
    kind: "hami",
    color: "#5d4a6e",
    exp: 40,
    gold: 44,
    pattern: ["hit", "charge"],
    chargeMul: 1.8,
    burst: "丸呑み",
  },
  shinhami: {
    name: "シンハミ",
    hp: 1500,
    atk: 53,
    def: 20,
    spd: 0.95,
    kind: "hami",
    color: "#c0473f",
    exp: 260,
    gold: 300,
    big: true,
    all: "大口",
    pattern: ["hit", "hit", "all", "hit", "charge"],
    chargeMul: 1.6,
    burst: "ひと呑み",
    allMul: 1.5,
  },
  // 暮れ残りの、折れた灯台の主。青白い灯に寄ってきて太った
  kuregui: {
    name: "クレグイ",
    hp: 1300,
    atk: 47,
    def: 22,
    spd: 0.95,
    kind: "hami",
    color: "#6a3a5a",
    exp: 260,
    gold: 320,
    big: true,
    all: "泥の波",
    pattern: ["hit", "all", "hit", "hit", "charge"],
    chargeMul: 1.6,
    burst: "ひと呑み",
    allMul: 1.4,
  },
  // 1章の主。こぼれ火に深く願った城の鍵番（人。倒すと火が抜けるだけ）
  kagiban: {
    name: "鍵番",
    hp: 1900,
    atk: 55,
    def: 22,
    spd: 1.0,
    kind: "human",
    color: "#5a4a7a",
    exp: 520,
    gold: 420,
    big: true,
    all: "鍵束ふり",
    pattern: ["hit", "all", "hit", "charge"],
    chargeMul: 1.5,
    burst: "錠おろし",
    allMul: 1.4,
  },
  // ---- 5章：磐座の峰 ----
  // 飛ぶ石くれの群れ。当たると、こちらのゲージが戻される
  tsubute: {
    name: "ツブテ",
    hp: 1600,
    atk: 66,
    def: 18,
    spd: 1.6,
    kind: "hami",
    color: "#9a9488",
    exp: 210,
    gold: 120,
    pattern: ["hit", "hit", "ebb"],
  },
  // ---- 7章：常磐の森 ----
  // 凍った葉が寄り集まった獣。速く、数で来る。ハミではないので、光は効きすぎない
  koriba: {
    name: "コオリバ",
    hp: 3310,
    atk: 84,
    def: 26,
    spd: 1.6,
    kind: "beast",
    color: "#d8e8f0",
    exp: 380,
    gold: 210,
    pattern: ["hit", "hit", "ebb"],
  },
  // 霜をかぶったハミ。固く、溜めて噛む。光に弱い
  shimohami: {
    name: "シモハミ",
    hp: 3000,
    atk: 82,
    def: 58,
    spd: 0.85,
    kind: "hami",
    color: "#c8d8e8",
    exp: 440,
    gold: 240,
    pattern: ["hit", "charge"],
    chargeMul: 1.5,
    burst: "霜がみ",
  },
  // 7章前半の主。火の抜けた跡に、凍った樹皮が寄り集まった
  uronushi: {
    name: "ウロヌシ",
    hp: 10000,
    atk: 123,
    def: 56,
    spd: 1.22,
    kind: "hami",
    color: "#b8c8d0",
    exp: 4800,
    gold: 2800,
    big: true,
    all: "霜おろし",
    pattern: ["hit", "all", "hit", "pin", "hit", "charge"],
    chargeMul: 1.5,
    burst: "うろ鳴り",
    allMul: 1.3,
  },
  // ---- 7章後半：沖の沈塔・はじまりの渚 ----
  // 古い糸のまわりを泳ぐ小さな光。速く、数で来る
  ushiobi: {
    name: "ウシオビ",
    hp: 3600,
    atk: 90,
    def: 26,
    spd: 1.7,
    kind: "hami",
    color: "#d8f0f0",
    exp: 460,
    gold: 250,
    pattern: ["hit", "hit", "ebb"],
  },
  // 糸をかじるハミ。固く、溜めて噛む
  itohami: {
    name: "イトハミ",
    hp: 4500,
    atk: 92,
    def: 62,
    spd: 0.85,
    kind: "hami",
    color: "#e8e8f0",
    exp: 520,
    gold: 280,
    pattern: ["hit", "charge"],
    chargeMul: 1.5,
    burst: "糸がみ",
  },
  // 7章後半の主。下りてきた灯に付いて上がってきた、ハミの主
  tsuribikui: {
    name: "ツリビクイ",
    hp: 12100,
    atk: 134,
    def: 60,
    spd: 1.31,
    kind: "hami",
    color: "#c8e0f0",
    exp: 5600,
    gold: 3200,
    big: true,
    all: "砂しぶき",
    pattern: ["hit", "all", "hit", "pin", "hit", "charge"],
    chargeMul: 1.5,
    burst: "丸のみ",
    allMul: 1.3,
  },
  // ---- 8章：夜の日を移した、つぎの日の潮待 ----
  // 割れた硝子の海のかけらを背負った獣。刀と槌の「たたかう」で打つと、硝子で手を切る
  harihami: {
    name: "ハリハミ",
    hp: 4700,
    atk: 97,
    def: 44,
    spd: 1.15,
    kind: "hami",
    color: "#bcdce6",
    exp: 640,
    gold: 340,
    thorn: 22,
    thornName: "硝子",
    pattern: ["hit", "hit", "all"],
    all: "硝子しぶき",
    allMul: 0.62,
  },
  // 8章の主。背負った波が殻になる。殻のあいだは、ふつうの攻めも光も通りにくい。
  // 父とナギの「潮あかり」で割れ、しばらくすると張り直す
  harinushi: {
    name: "ハリヌシ",
    hp: 8400,
    atk: 112,
    def: 54,
    spd: 1.0,
    kind: "hami",
    color: "#a8d0e0",
    exp: 6000,
    gold: 3400,
    big: true,
    all: "割れ波",
    pattern: ["hit", "all", "hit", "charge"],
    chargeMul: 1.5,
    chargeText: "波が、せり上がった",
    burst: "波くずれ",
    allMul: 1.05,
    shell: { cut: 0.45, light: 0.1, again: 3, text: "硝子の波が、また閉じた" },
  },
  // ---- 終章 ----
  // 鐘の浜の、乾いた砂から起き上がる獣。暮れない夕方で、20年ぶん肥えている
  x_nagarezu: {
    name: "ナガレズ",
    wary: true,
    art: "nagarezu",
    hp: 3150,
    atk: 80,
    def: 42,
    spd: 1.25,
    kind: "hami",
    color: "#8a7a9a",
    exp: 900,
    gold: 360,
    pattern: ["hit", "ebb", "hit"],
  },
  x_kagenui: {
    name: "カゲヌイ",
    wary: true,
    art: "kagenui",
    hp: 6800,
    atk: 94,
    def: 54,
    spd: 1.0,
    kind: "hami",
    color: "#4a3a5a",
    exp: 3600,
    gold: 1400,
    big: true,
    all: "砂なだれ",
    pattern: ["hit", "all", "hit", "pin", "hit", "charge"],
    chargeMul: 1.5,
    burst: "影がみ",
    allMul: 1.1,
  },
  // 芯の火に呼ばれて、灯台の上から下りてくる
  x_sunahami: {
    name: "スナハミ",
    wary: true,
    art: "sunahami",
    hp: 2050,
    atk: 91,
    def: 38,
    spd: 1.35,
    kind: "hami",
    color: "#6a4c8c",
    exp: 900,
    gold: 360,
    pattern: ["hit", "hit", "charge"],
    chargeMul: 1.5,
    burst: "砂がみ",
  },
  x_shinhami: {
    name: "シンハミ",
    wary: true,
    art: "shinhami",
    hp: 5200,
    atk: 108,
    def: 58,
    spd: 0.95,
    kind: "hami",
    color: "#5a3a3a",
    exp: 3600,
    gold: 1400,
    big: true,
    all: "火の粉ばらい",
    pattern: ["hit", "all", "hit", "weaken", "hit", "charge"],
    chargeMul: 1.5,
    burst: "丸かじり",
    allMul: 1.1,
  },
  // 糸をたどって上ってくる獣
  x_ushiobi: {
    name: "ウシオビ",
    wary: true,
    art: "ushiobi",
    hp: 3000,
    atk: 107,
    def: 30,
    spd: 2,
    kind: "hami",
    color: "#d8f0f0",
    exp: 1000,
    gold: 380,
    pattern: ["hit", "hit", "ebb"],
  },
  x_itohami: {
    name: "イトハミ",
    wary: true,
    art: "itohami",
    hp: 5200,
    atk: 138,
    def: 66,
    spd: 0.9,
    kind: "hami",
    color: "#e8e8f0",
    exp: 2600,
    gold: 900,
    pattern: ["hit", "charge", "all"],
    chargeMul: 1.5,
    burst: "糸がみ",
    all: "糸なだれ",
    allMul: 0.9,
  },
  // しまいの浜の、いちばん奥。あしたを食う魚。悪いものではなく、腹が減っているだけ。
  // 灯が明るくなったら背を向けて待つ。みんなが背を向ければ、父が糸を引いて、口が開く
  isari: {
    name: "イサリ",
    wary: true,
    hp: 14000,
    atk: 157,
    def: 40,
    spd: 1.5,
    kind: "isari",
    color: "#26323c",
    exp: 9000,
    gold: 0,
    big: true,
    isari: true,
    all: "大波",
    allMul: 0.9,
  },
  // ---- 6章：涸れ海 ----
  // 塩の原のかげろう。速く、当たるとこちらのゲージが戻る
  kagerou: {
    name: "カゲロウ",
    hp: 2130,
    atk: 76,
    def: 20,
    spd: 1.6,
    kind: "hami",
    color: "#e8e4d8",
    exp: 300,
    gold: 170,
    pattern: ["hit", "hit", "ebb"],
  },
  // 塩の殻をかぶったハミ。固く、溜めて噛む
  shiohami: {
    name: "シオハミ",
    hp: 2690,
    atk: 87,
    def: 60,
    spd: 0.85,
    kind: "hami",
    color: "#d8d8d0",
    exp: 360,
    gold: 200,
    pattern: ["hit", "charge"],
    chargeMul: 1.5,
    burst: "塩がみ",
  },
  // 6章の主。涸れた泉の残り火の跡を、20年なめて肥えた
  izuminushi: {
    name: "イズミヌシ",
    hp: 8300,
    atk: 112,
    def: 50,
    spd: 1.2,
    kind: "hami",
    color: "#e0e0d8",
    exp: 3800,
    gold: 2200,
    big: true,
    all: "塩あらし",
    pattern: ["hit", "all", "hit", "pin", "hit", "charge"],
    chargeMul: 1.5,
    burst: "泉がれ",
    allMul: 1.3,
  },
  // 塔の根石をかじる獣。固く、溜めて噛む
  nekui: {
    name: "ネクイ",
    hp: 2100,
    atk: 76,
    def: 55,
    spd: 0.85,
    kind: "hami",
    color: "#5a5248",
    exp: 260,
    gold: 150,
    pattern: ["hit", "charge"],
    chargeMul: 1.5,
    burst: "根石かじり",
  },
  // 5章の主。火を抱いていた芯の石に、崩れた塔の石が寄り集まった
  kuzurenushi: {
    name: "クズレヌシ",
    hp: 7600,
    atk: 98,
    def: 44,
    spd: 1.0,
    kind: "hami",
    color: "#7a7468",
    exp: 2800,
    gold: 1600,
    big: true,
    all: "石ふらし",
    pattern: ["hit", "all", "hit", "pin", "hit", "charge"],
    chargeMul: 1.5,
    burst: "塔だおし",
    allMul: 1.3,
  },
  // ---- 4章：逆潮諸島 ----
  // 湯気のかたまり。刀と槌の「たたかう」が半分すり抜ける
  yugehami: {
    name: "ユゲハミ",
    hp: 780,
    atk: 56,
    def: 14,
    spd: 1.35,
    kind: "hami",
    color: "#c8d0d8",
    exp: 150,
    gold: 90,
    fly: 0.5,
  },
  // 冷えた溶岩。固く、溜めて打つ
  hieiwa: {
    name: "ヒエイワ",
    hp: 1500,
    atk: 62,
    def: 60,
    spd: 0.8,
    kind: "hami",
    color: "#4a4448",
    exp: 190,
    gold: 120,
    pattern: ["hit", "charge"],
    chargeMul: 1.5,
    burst: "岩なだれ",
  },
  // 4章の主。火を抜いた跡に集まった灰と冷えた水
  hainushi: {
    name: "ハイヌシ",
    hp: 6000,
    atk: 86,
    def: 34,
    spd: 1.05,
    kind: "hami",
    color: "#8a8a92",
    exp: 2000,
    gold: 1200,
    big: true,
    all: "灰ふらし",
    pattern: ["hit", "mist", "hit", "all", "hit", "charge"],
    chargeMul: 1.5,
    burst: "冷え崩れ",
    allMul: 1.3,
  },
  // ---- 3章：暮れ残りの鐘の浜 ----
  // 止まった水のかたまり。こちらのゲージを引き戻してくる
  nagarezu: {
    name: "ナガレズ",
    hp: 1150,
    atk: 50,
    def: 30,
    spd: 1.3,
    kind: "hami",
    color: "#6a7a8a",
    exp: 110,
    gold: 70,
    pattern: ["hit", "ebb", "hit"],
  },
  // 3章の主。ツグミの、20年動かなかった影
  kagenui: {
    name: "カゲヌイ",
    hp: 4800,
    atk: 78,
    def: 28,
    spd: 1.05,
    kind: "hami",
    color: "#2a2438",
    exp: 1300,
    gold: 800,
    big: true,
    all: "長い影",
    pattern: ["hit", "pin", "hit", "all", "hit", "charge"],
    chargeMul: 1.5,
    burst: "夕闇",
    allMul: 1.3,
  },
  // ---- 2章：澪標の船渠の底 ----
  // 泥にひそむ。打たれ強く、攻めを下げてくる
  dorohami: {
    name: "ドロハミ",
    hp: 820,
    atk: 46,
    def: 30,
    spd: 0.8,
    kind: "hami",
    color: "#5a5040",
    exp: 70,
    gold: 52,
    pattern: ["hit", "hit", "weaken"],
  },
  // 青白い灯の小さなハミ。速い。体力のいちばん低い仲間を狙う
  sokobi: {
    name: "ソコビ",
    hp: 230,
    atk: 42,
    def: 6,
    spd: 1.6,
    kind: "hami",
    color: "#9ad0e0",
    exp: 48,
    gold: 36,
    aim: "lowHp",
  },
  // 2章の主。舟底の石に寄ってきて、掘割の泥で太った
  funakui: {
    name: "フナクイ",
    hp: 2600,
    atk: 60,
    def: 26,
    spd: 0.95,
    kind: "hami",
    color: "#3a5a6a",
    exp: 900,
    gold: 640,
    big: true,
    all: "泥しぶき",
    pattern: ["hit", "all", "hit", "hit", "charge"],
    chargeMul: 1.5,
    burst: "ひと呑み",
    allMul: 1.4,
  },
  // ---- 鯱党（しぶき1.5倍） ----
  scout: {
    name: "鯱党の斥候",
    hp: 160,
    atk: 23,
    def: 4,
    spd: 1.0,
    kind: "human",
    color: "#8a3b34",
    exp: 16,
    gold: 20,
  },
  // 守りのいちばん低い仲間を狙う
  yumimochi: {
    name: "鯱党の弓持ち",
    hp: 140,
    atk: 26,
    def: 3,
    spd: 1.4,
    kind: "human",
    color: "#9a5a3c",
    exp: 22,
    gold: 24,
    aim: "lowDef",
  },
  // 立っているあいだ、味方の敵への単体攻撃を代わりに受ける
  tatemochi: {
    name: "鯱党の盾持ち",
    hp: 270,
    atk: 22,
    def: 38,
    spd: 0.75,
    kind: "human",
    color: "#6e5a3a",
    exp: 34,
    gold: 32,
    cover: true,
  },
  // 動くたびに、味方の敵の攻めと速さを上げる
  kosyu: {
    name: "鯱党の鼓手",
    hp: 160,
    atk: 12,
    def: 14,
    spd: 1.2,
    kind: "human",
    color: "#b0503a",
    exp: 30,
    gold: 34,
    drum: { atk: 0.2, spd: 0.1, maxAtk: 1.7, maxSpd: 1.5 },
  },
  kogashira: {
    name: "鯱党の小頭",
    hp: 800,
    atk: 47,
    def: 20,
    spd: 1.0,
    kind: "human",
    color: "#5a2b4a",
    exp: 120,
    gold: 150,
    big: true,
    all: "なぎ払い",
    pattern: ["hit", "hit", "all"],
    allMul: 1.5,
  },
  // ---- 獣（相性なし） ----
  isogani: {
    name: "イソガニ",
    hp: 240,
    atk: 26,
    def: 42,
    spd: 0.8,
    kind: "beast",
    color: "#7a6f66",
    exp: 30,
    gold: 24,
  },
  // 飛ぶ。刀と槌の「たたかう」は半分外れる
  arashidori: {
    name: "アラシドリ",
    hp: 240,
    atk: 24,
    def: 3,
    spd: 1.4,
    kind: "beast",
    color: "#8d95a3",
    exp: 28,
    gold: 24,
    fly: 0.5,
  },
  // とげ。刀と槌の「たたかう」で打つと、打った人が傷を負う
  togeuo: {
    name: "トゲウオ",
    hp: 230,
    atk: 26,
    def: 26,
    spd: 0.9,
    kind: "beast",
    color: "#c9a04e",
    exp: 30,
    gold: 26,
    thorn: 12,
  },
  // よどみ。2手に1度、仲間のゲージの進みを遅らせる
  yodomi: {
    name: "ヨドミ",
    hp: 380,
    atk: 34,
    def: 26,
    spd: 1.0,
    kind: "hami",
    color: "#8b8f98",
    exp: 46,
    gold: 36,
    pattern: ["hit", "mist"],
  },
};

// 心残り：霧の晩、岬の地下の火に寄って上がってくる魚。姿は地下のハミと同じで、ずっと育っている
FOES.kiriuo = { ...FOES.yuhami, name: "キリハミ", art: "yuhami", hp: 2580, atk: 76, def: 30, exp: 300, gold: 170 };
FOES.kirikage = { ...FOES.kagehami, name: "キリカゲ", art: "kagehami", hp: 1340, atk: 70, def: 18, spd: 1.36, exp: 240, gold: 130 };
// 寄り道の谷：5章の敵の、少し育ったもの（玉を持っている前提で、5章本編より固く重い）
FOES.tani_nekui = { ...FOES.nekui, art: "nekui", hp: 2350, atk: 81, exp: 300, gold: 170 };
FOES.tani_tsubute = { ...FOES.tsubute, art: "tsubute", hp: 1790, atk: 70, exp: 240, gold: 140 };

// コボレビ：常火からこぼれた火のかけら。硬く、すばしこく、すぐ逃げる。倒せば経験が多い
FOES.koborebi = {
  name: "コボレビ",
  hp: 5,
  atk: 8,
  def: 0,
  spd: 1.7,
  kind: "spark",
  color: "#f6e7a0",
  exp: 180,
  gold: 5,
  hard: true, // どんな攻めも傷は1（守りを通す技だけ3）
  flee: 3, // 3回動いたら、次に逃げる
};

// くせの強さ（全体攻撃の重さは相手ごとの allMul、溜めの重さは chargeMul。無ければ 0.75 倍・3 倍）
const WEAK_MUL = 0.6; // 攻めを下げられた仲間の攻めの倍率
const WEAK_TURNS = 2; // 何手で戻るか
const PIN_MS = 6500; // 影縫いで動けない長さ
const MIST_MS = 4000; // よどみが続く長さ
const MIST_RATE = 0.5; // よどみの中のゲージの進み
export const CHARGE_TEXT = "大口を開けた";

// rec＝推奨Lv（画面で相手の札と戦闘開始時に見せる）
export const BATTLES = {
  cellar: { rec: 1, foes: ["sunahami", "sunahami"] },
  scouts: { rec: 2, form: "file", foes: ["scout", "scout", "scout"] },
  // くり返し戦える相手（場面に見えている敵）
  hami_small: {
    rec: 1,
    foes: ["sunahami", "sunahami"],
    rare: { key: "koborebi", rate: 0.12 },
  },
  cellar_shell: {
    rec: 2,
    foes: ["fujihami", "sunahami", "sunahami"],
    rare: { key: "koborebi", rate: 0.12 },
  },
  cellar_shadow: {
    rec: 3,
    foes: ["kagehami", "kagehami", "sunahami"],
    rare: { key: "koborebi", rate: 0.12 },
  },
  cellar_jar: { rec: 4, foes: ["tsubohami", "kagehami", "kagehami"] },
  hami_pack: {
    rec: 4,
    foes: ["yuhami", "kagehami", "kagehami"],
    rare: { key: "koborebi", rate: 0.15 },
  },
  // 呼び手は真ん中（先頭から殴るだけだと、癒やされ続ける）
  hami_call: { rec: 5, foes: ["yuhami", "yobihami", "yuhami"] },
  kobore: { rec: 1, foes: ["koborebi"] },
  // 弓持ち2人がサヨを狙う。斥候の後ろにいる
  shachi_beach: { rec: 3, foes: ["scout", "yumimochi", "yumimochi"] },
  raid_shield: { rec: 4, foes: ["tatemochi", "yumimochi", "scout"] },
  raid_drum: { rec: 5, foes: ["kosyu", "tatemochi", "yumimochi"] },
  iso_crab: { rec: 3, form: "file", foes: ["isogani", "isogani"] },
  iso_bird: { rec: 4, foes: ["arashidori", "arashidori", "isogani"] },
  sea_toge: { rec: 4, form: "clump", foes: ["togeuo", "togeuo", "togeuo"] },
  sea_mix: { rec: 4, form: "wide", foes: ["togeuo", "arashidori", "arashidori"] },
  dusk_yodomi: { rec: 6, form: "clump", foes: ["yodomi", "yodomi", "kagehami"] },
  // 腕だめし（強い相手。勝つと良い物が手に入る）
  kogashira: { rec: 5, foes: ["scout", "kogashira", "scout"] },
  nushi: { rec: 7, foes: ["yuhami", "shinhami", "yuhami"] },
  // 1章：王都 澪標
  mio_kui: { rec: 5, foes: ["kosyu", "tatemochi", "yumimochi"] },
  chika_jar: { rec: 6, foes: ["tsubohami", "yobihami", "yodomi"] },
  chika_mist: { rec: 6, form: "clump", foes: ["yodomi", "yodomi", "kagehami"] },
  kagiban: { rec: 7, foes: ["sunahami", "kagiban", "sunahami"] },
  // 寄り道
  yumi_kiri: { rec: 14, foes: ["yugehami", "hieiwa", "yugehami"] },
  tani_kaname: { rec: 18, foes: ["tani_nekui", "tani_tsubute", "tani_nekui"] },
  // 心残り
  n_kiri: { rec: 20, foes: ["kirikage", "kiriuo", "kirikage"] },
  tani_yobu: { rec: 19, foes: ["tani_nekui", "tani_nekui", "tani_tsubute"] },
  // 5章：磐座の峰
  // 6章：涸れ海
  kare_heat: { rec: 20, foes: ["kagerou", "kagerou", "kagerou"] },
  kare_salt: { rec: 20, foes: ["shiohami", "kagerou", "kagerou"] },
  kare_wish: { rec: 20, foes: ["shiohami", "kagerou", "shiohami"] },
  izuminushi: { rec: 22, foes: ["izuminushi"] },
  // 7章：常磐の森
  toki_leaf: { rec: 23, foes: ["koriba", "koriba", "koriba"] },
  toki_frost: { rec: 23, foes: ["shimohami", "koriba", "koriba"] },
  uronushi: { rec: 25, foes: ["uronushi"] },
  // 7章後半：沖の沈塔・はじまりの渚
  chin_bi: { rec: 26, foes: ["ushiobi", "ushiobi", "ushiobi"] },
  chin_ito: { rec: 26, foes: ["itohami", "ushiobi", "ushiobi"] },
  tsuribikui: { rec: 28, foes: ["tsuribikui"] },
  // 8章：20年前の潮待。team＝顔ぶれの決まった戦い／without＝出さない人（ひかえが代わりに出る）
  z_hari: { rec: 29, foes: ["harihami", "harihami", "harihami"] },
  hari_nushi: { rec: 30, foes: ["harinushi"], team: ["nagi", "touma"], hint: "「まつ」で2人のゲージをそろえると、れんけいで殻が割れる" },
  kane_hari: { rec: 29, foes: ["harihami", "harihami", "harihami"], without: ["tsugumi"] },
  // 終章。育てに戻れない一本道なので、負けるたびに、潮が少し味方する（mercy）
  x_kane: { rec: 31, foes: ["x_nagarezu", "x_kagenui", "x_nagarezu"], team: ["tsugumi", "hayase", "migiwa"], mercy: true, hint: "ツグミの鐘で、大きい獣を止められる" },
  x_shin: { rec: 31, foes: ["x_sunahami", "x_shinhami", "x_sunahami"], team: ["nagi", "ganji", "homura"], tide: 60, mercy: true, hint: "潮位が満ちたら、れんけいの「親ゆずり」" },
  x_ito: { rec: 32, foes: ["x_ushiobi", "x_itohami", "x_ushiobi"], mercy: true },
  isari: { rec: 34, form: "mouth", foes: ["isari"], mercy: true, won: "口が、開いた", hint: "灯が明るくなったら「背を向ける」。みんなが背を向けると、口が開く" },
  tou_peb: { rec: 17, foes: ["tsubute", "tsubute", "tsubute"] },
  tou_root: { rec: 17, foes: ["tsubute", "nekui", "tsubute"] },
  iwa_root: { rec: 17, foes: ["nekui", "tsubute", "nekui"] },
  kuzurenushi: { rec: 19, foes: ["kuzurenushi"] },
  // 4章：逆潮諸島
  kako_steam: { rec: 14, foes: ["yugehami", "yugehami", "yugehami"] },
  kako_rock: { rec: 14, foes: ["yugehami", "hieiwa", "yugehami"] },
  saka_wish: { rec: 14, foes: ["hieiwa", "yugehami", "hieiwa"] },
  hainushi: { rec: 16, foes: ["hainushi"] },
  // 3章：暮れ残りの鐘の浜
  kane_still: { rec: 12, foes: ["nagarezu", "nagarezu", "nagarezu"] },
  kane_mist: { rec: 11, foes: ["nagarezu", "yodomi", "nagarezu"] },
  kagenui: { rec: 13, foes: ["kagenui"] },
  // 2章：澪標の船渠
  dock_mud: { rec: 9, foes: ["dorohami", "sokobi", "dorohami"] },
  dock_glow: { rec: 9, form: "clump", foes: ["sokobi", "sokobi", "sokobi"] },
  funakui: { rec: 10, foes: ["yuhami","funakui","yuhami"] },
  // 序章の最後。暮れ残りの折れた灯台
  kure: { rec: 5, foes: ["sunahami", "kuregui", "sunahami"] },
};

// 型の相性：しぶきは人に強く、ハミに弱い
const RESIST = { hami: { shibuki: 0.5, hikari: 1.4 }, human: { shibuki: 1.5 } };
// 光の技：待ち時間がほとんど無い。使った回数だけ、最後の相手イサリが育つ（光は餌）
const LIGHT_GAUGE = 65; // 光の技のあとに残るゲージ
export const LIGHT_STEP = 8; // この回数ごとに1段育つ
export const LIGHT_MAX = 5; // 育つのは5段まで
export function isariGrowth(light) {
  const stage = Math.min(LIGHT_MAX, Math.floor((light || 0) / LIGHT_STEP));
  return { stage, mul: 1 + stage * 0.08 };
}

const DUO = {
  "akari+hiki": { name: "潮あかり", note: "敵全体に大ダメージ。硝子の殻を割り、傷を受けやすくする" },
  "hiki+nagi": { name: "凪待ち", note: "敵全体を斬り、しばらく止める" },
  "michi+nagi": { name: "夕映え", note: "味方の体力を回復し、敵全体を遅らせる" },
  "nagi+shibuki": { name: "鐘割り", note: "敵全体に大ダメージ。以後、受けるダメージが増える" },
  "hiki+hiki": { name: "二枚潮", note: "敵全体を2人で斬り、出足を大きく遅らせる" },
  "hiki+michi": { name: "大潮", note: "敵全体を叩き、味方の体力も少し回復" },
  "hiki+shibuki": {
    name: "返し波",
    note: "敵全体に大ダメージ。敵のゲージを空にする",
  },
  "michi+shibuki": {
    name: "潮けむり",
    note: "敵全体を叩き、次の攻撃を外させる",
  },
};
export const TRIO_NAME = "海鳴り";
export const TRIO_NOTE = "奥義｜3人の潮を合わせ、敵全体に特大ダメージ";
// 3人の顔ぶれで決まる奥義（無い組は「海鳴り」）。tail＝撃ったあとに残る味方のゲージ
export const TRIOS = {
  "migiwa+nagi+sayo": { name: "追い風", note: "奥義｜敵全体に特大ダメージ。味方のゲージが、すぐにたまる", tail: 70 },
  "hayase+nagi+tsugumi": { name: "明けの鐘", note: "奥義｜敵全体に特大ダメージ。しばらく敵ぜんぶが止まる", tail: 0, stop: 7000 },
  "ganji+homura+nagi": { name: "親ゆずり", note: "奥義｜敵全体に特大ダメージ。味方の傷も、半分ふさがる", tail: 0, mend: 0.5 },
};

// ---- イサリ（終章） ----
export const ISARI = {
  // 手の並び。水が満ちてくるほど（体力が減るほど）手が増える
  steps: [
    ["hit", "glow", "hit", "all"],
    ["hit", "ebb", "glow", "all", "hit"],
    ["all", "hit", "glow", "ebb", "hit", "all", "glow"],
  ],
  rage: [1, 1.12, 1.24], // 水が満ちるほど、腹が減って荒くなる
  open: 4600, // 口が開いている長さ（命令を選ぶあいだは進まない）
  shut: 0.6, // 口が閉じているあいだの傷の倍率（皮は石のように固い）
  hurt: 2, // 口が開いているあいだの傷の倍率
  trio: 1.4, // そこへ打つ3人技は、さらに重い
  breath: 0.16, // みんなで背を向けると、息がととのって戻る体力
  lure: [0.42, 0.5, 0.58], // 灯を見てしまった人が失う体力（最大の体力に対する割合。水が満ちるほど重い）
  water: ["", "白い砂に、水がしみてきた", "足首まで、海だ！"],
};
// 灯の中から聞こえる、いちばん聞きたい声
export const VOICES = {
  nagi: "ナギ。ごはんよ。",
  sayo: "サヨ。舵、かわるよ。",
  hayase: "工兵頭！　飯だぞ！",
  ganji: "ガンジ。もう、休め。",
  migiwa: "ミギワ。いい線だ。",
  tsugumi: "ツグミ。お帰り。",
  homura: "ホムラさま。朝ですよ。",
};
const watery = (f) => (f.hp > f.maxHp * 0.66 ? 0 : f.hp > f.maxHp * 0.33 ? 1 : 2);
// 母の水先帳を持っていれば、ナギとサヨのそろう組は「届け先」（3人めは帳面。決まった奥義のある組はそのまま）
export const TODOKE = { name: "届け先", note: "奥義｜味方ぜんぶを立て直し、倒れた者も起こす。敵全体にも傷", tail: 0, heal: true, mul: 0.6 };
export function trioInfo(ids, bag) {
  const named = TRIOS[ids.slice().sort().join("+")];
  if (named) return named;
  if (bag && bag.mizucho > 0 && ids.includes("nagi") && ids.includes("sayo")) return TODOKE;
  return { name: TRIO_NAME, note: TRIO_NOTE, tail: 0 };
}

const FILL_MS = 3000; // 速さ1の人のゲージが満ちるまで
const TIDE = { attack: 15, tech: 22, duo: 35 };

function duoKey(a, b) {
  return [HEROES[a].type, HEROES[b].type].sort().join("+");
}
// 戦いの中の2人が組める2人技（潮玉で型が増えていれば、そのぶんも）。もとの型どうしが先
function duoKeys(x, y) {
  const out = [];
  for (const a of x.types || [x.type])
    for (const c of y.types || [y.type]) {
      const k = [a, c].sort().join("+");
      if (DUO[k] && !out.includes(k)) out.push(k);
    }
  return out;
}
// 潮玉の型を使った2人技は、玉が育つと少し強い
function duoBoost(x, y, key) {
  let m = 0;
  for (const h of [x, y]) for (const t of key.split("+")) if (h.fx && h.fx.duo[t]) m = Math.max(m, h.fx.duo[t]);
  return 1 + m;
}
export function duoName(a, b) {
  const d = DUO[duoKey(a, b)];
  return d ? d.name : null;
}
export function duoNote(a, b) {
  const d = DUO[duoKey(a, b)];
  return d ? d.note : "";
}

// roster: 記録にある各人の育ち（s.heroes）。bag: 持ち物（s.items）。どちらも写しを使い、勝ったときだけ書き戻す
// ---- 立ち位置（画面の単位）。線と輪のわざは、位置で当たる相手が変わる ----
export const heroAt = (i) => ({ x: 380 - i * 125, y: 452 + i * 36 });
const FORMS = {
  zig: [
    [800, 452],
    [950, 486],
    [1100, 452],
    [1180, 500],
  ],
  // 一列：線のわざがぜんぶに通る
  file: [
    [780, 470],
    [935, 470],
    [1090, 470],
    [1200, 470],
  ],
  // かたまり：輪のわざがぜんぶに届く
  clump: [
    [860, 440],
    [960, 500],
    [1060, 440],
    [1150, 500],
  ],
  // イサリ：大きな口のまえ
  mouth: [[850, 452]],
  // ばらけ：線も輪も1体ずつ
  wide: [
    [770, 420],
    [960, 530],
    [1140, 470],
    [1200, 400],
  ],
};
export function formOf(battleId) {
  const def = BATTLES[battleId] || BATTLES.cellar;
  return (FORMS[def.form] || FORMS.zig).map(([x, y]) => ({ x, y }));
}
const LINE_W = 30; // 線からこの幅までに立つ相手に当たる
const AREA_R = 170; // 輪の半径
// 線・輪のわざが当たる相手（ねらった相手を先頭に）
export function reach(b, heroIndex, target, eff) {
  const t = b.foes[target];
  if (!t) return [];
  const out = [target];
  const h = heroAt(heroIndex);
  b.foes.forEach((f, i) => {
    if (i === target || f.hp <= 0) return;
    if (eff.area) {
      if (Math.hypot(f.x - t.x, f.y - t.y) <= AREA_R) out.push(i);
    } else if (eff.line) {
      const dx = t.x - h.x;
      const dy = t.y - h.y;
      const len = Math.hypot(dx, dy) || 1;
      const along = ((f.x - h.x) * dx + (f.y - h.y) * dy) / len;
      const off = Math.abs((f.x - h.x) * dy - (f.y - h.y) * dx) / len;
      if (along > 0 && off <= LINE_W) out.push(i);
    }
  });
  return out;
}

// その戦いに出る顔ぶれ
export function teamFor(s, battleId) {
  const def = BATTLES[battleId] || {};
  if (def.team) return def.team.slice();
  if (!def.without) return s.team;
  const out = s.team.filter((id) => !def.without.includes(id));
  for (const id of s.party) if (out.length < s.team.length && !out.includes(id) && !def.without.includes(id)) out.push(id);
  return out;
}

export function createBattle(
  partyIds,
  battleId,
  rng = Math.random,
  roster = null,
  bag = null,
  { light = 0, tries = 0 } = {}, // light＝光の技を使った回数（イサリが育つ）／tries＝この戦いで負けた回数
) {
  const def = BATTLES[battleId] || BATTLES.cellar;
  const ease = def.mercy ? Math.min(7, tries) : 0;
  const heroes = partyIds
    .filter((id) => HEROES[id])
    .map((id) => {
      const st = (roster && roster[id]) || (HEROES[id].guest ? guestHero(id, ((roster && roster.nagi) || {}).lv) : newHero(id));
      const m = statsOf(id, st);
      return {
        id,
        ...m,
        lv: st.lv,
        hp: Math.max(1, Math.min(m.maxHp, st.hp)), // 倒れたままでも、ふらふらで立つ
        tp: Math.max(0, Math.min(m.maxTp, st.tp)),
        techs: techsOf(id, st.lv, st),
        fx: beadFx(st),
        gauge: Math.min(99, beadFx(st).start),
        guard: 0,
        atkDown: 0, // 攻めを下げられている残りの手数
        slowT: 0, // よどみでゲージが遅い残りの時間（ミリ秒）
      };
    });
  // まれに、経験の多い相手が混じる（3体のときは最後の1体と入れ替わる）
  const keys = def.foes.slice();
  if (def.rare && rng() < def.rare.rate) {
    if (keys.length >= 3) keys[keys.length - 1] = def.rare.key;
    else keys.push(def.rare.key);
  }
  const form = formOf(battleId);
  const foes = keys.map((key, i) => ({
    id: "e" + i,
    key,
    x: (form[i] || form[0]).x,
    y: (form[i] || form[0]).y,
    ...FOES[key],
    maxHp: FOES[key].hp,
    gauge: 0,
    miss: false,
    atkMul: 1,
    spdMul: 1,
    hurtMul: 1,
    charging: false,
    cover: !!FOES[key].cover,
    shellOn: !!FOES[key].shell,
  }));
  for (const f of foes) {
    const g = f.isari ? isariGrowth(light) : { stage: 0, mul: 1 };
    f.grown = g.stage;
    f.hp = f.maxHp = Math.round(f.hp * g.mul * (1 - 0.05 * ease));
    f.atk = Math.round(f.atk * (1 + (g.mul - 1) / 2) * (1 - 0.09 * ease));
  }
  return {
    id: battleId,
    rng,
    heroes,
    foes,
    bag: { ...(bag || {}) },
    power: 1, // 力水などで上がる、味方の攻めの倍率
    haste: 1, // 早潮の薬で上がる、味方のゲージの速さの倍率
    tide: Math.min(100, (def.tide || 0) + ease * 20), // 潮位。満ちると3人技
    ease,
    waits: 0, // 「まつ」「背を向ける」を選んだ回数
    water: 0, // イサリの浜に、海がどこまで戻ったか
    active: null, // 命令を待っている人
    result: null, // "win" | "lose"
    reward: {
      exp: foes.reduce((n, f) => n + f.exp, 0),
      gold: foes.reduce((n, f) => n + f.gold, 0),
    },
    acts: [], // いま手を出した相手の番号（絵の側が読んで消す）
    events: [], // 絵の側が読んで消す：{kind, side, index, amount, text}
  };
}

const alive = (list) => list.filter((u) => u.hp > 0);

function judge(b) {
  if (alive(b.foes).length === 0) b.result = "win";
  else if (alive(b.heroes).length === 0) b.result = "lose";
  if (b.result) b.active = null;
}

function vary(b) {
  return 0.9 + 0.2 * b.rng();
}

function hitFoe(b, index, power, type, pierce = false, covered = false) {
  const f = b.foes[index];
  if (!f || f.hp <= 0) return;
  if (f.isari && type === "hikari") return feed(b, index, power * b.power * 0.5);
  let res = (RESIST[f.kind] && RESIST[f.kind][type]) || 1;
  if (f.shellOn) res *= type === "hikari" ? f.shell.light : f.shell.cut;
  if (f.isari) res *= f.openT > 0 ? ISARI.hurt : ISARI.shut; // 口が開いているか、閉じているか
  const cut = pierce ? 0 : f.def / 2;
  const amount = f.hard
    ? pierce
      ? 3
      : 1
    : Math.max(
        1,
        Math.round(power * b.power * res * f.hurtMul * vary(b) - cut),
      );
  f.hp = Math.max(0, f.hp - amount);
  b.events.push({
    kind: "hit",
    side: "foe",
    index,
    amount,
    weak: res > 1,
    open: f.openT > 0,
    dull: res < 1,
    covered,
    shell: !!f.shellOn,
  });
  if (f.shellOn && type === "hikari") b.events.push({ kind: "name", text: "硝子が、光を吸った" });
  else if (f.shellOn && !f.shellSaid) {
    f.shellSaid = true;
    b.events.push({ kind: "name", text: "硝子の殻に、はじかれた" });
  }
}

// 光はイサリの餌。傷にならず、体力が戻って、攻めも上がる
function feed(b, index, power) {
  const f = b.foes[index];
  const amount = Math.min(f.maxHp - f.hp, Math.max(1, Math.round(power * vary(b))));
  f.hp += amount;
  f.atkMul = Math.min(1.5, f.atkMul + 0.1);
  b.events.push({ kind: "name", text: "灯を、食べた" });
  b.events.push({ kind: "heal", side: "foe", index, amount });
}

// イサリの番。灯が明るくなった次の番に、見ている人を引く
function isariTurn(b, f, targets) {
  const index = b.foes.indexOf(f);
  if (f.glow) {
    f.glow = false;
    const seen = targets.filter((h) => !h.back);
    for (const h of b.heroes) h.back = false;
    if (!seen.length) {
      f.openT = ISARI.open;
      f.charging = false;
      b.tide = Math.min(100, b.tide + 25);
      b.events.push({ kind: "name", text: "トウマが、糸を引いた！" });
      b.events.push({ kind: "open", side: "foe", index });
      healAll(b, ISARI.breath); // 背を向けているあいだに、息がととのう
      return;
    }
    b.events.push({ kind: "name", text: "灯に、引かれた" });
    b.events.push({ kind: "lure", side: "foe", index });
    for (const h of seen) {
      drag(b, f, h);
      h.gauge = 0;
      h.hold = false;
    }
    return;
  }
  const steps = ISARI.steps[b.water];
  f.step = (f.step || 0) + 1;
  const step = steps[(f.step - 1) % steps.length];
  if (step === "glow") {
    f.glow = true;
    f.gauge = 0;
    // 水が満ちてくると、灯の中から、知っている声がする
    const called = b.water > 0 ? targets[Math.min(targets.length - 1, Math.floor(b.rng() * targets.length))] : null;
    b.events.push({ kind: "name", text: "灯が、明るくなった" });
    b.events.push({ kind: "glow", side: "foe", index, voice: called ? VOICES[called.id] || null : null });
    return;
  }
  if (step === "ebb") {
    b.events.push({ kind: "name", text: "吸いこみ" });
    for (const t of targets) t.gauge = Math.max(0, t.gauge - 50);
    return;
  }
  const wall = targets.find((h) => h.guard > 0);
  if (f.miss) {
    f.miss = false;
    if (wall) wall.guard -= 1;
    b.events.push({ kind: "miss", side: "hero", index: b.heroes.indexOf(wall || aimAt(b, f, targets)) });
    return;
  }
  const rage = ISARI.rage[b.water];
  if (step === "all") {
    b.events.push({ kind: "name", text: f.all });
    for (const t of targets) strikeHero(b, f, t, f.allMul * rage, t.guard > 0, true);
    if (wall) wall.guard -= 1;
    return;
  }
  const h = wall || aimAt(b, f, targets);
  if (wall) wall.guard -= 1;
  strikeHero(b, f, h, 1.1 * rage, !!wall);
}
// 灯を見てしまった人は、口のほうへ引きずられる。守りの固さでは防げない
function drag(b, f, h) {
  const index = b.heroes.indexOf(h);
  let amount = Math.max(1, Math.round(h.maxHp * ISARI.lure[b.water] * f.atkMul * (1 - 0.09 * b.ease) * vary(b)));
  if (b.wallN > 0) amount = Math.round(amount * 0.7); // 石垣のかげ
  h.hp = Math.max(0, h.hp - amount);
  if (h.hp === 0 && h.endure) {
    h.endure = false;
    h.hp = 1;
  }
  if (h.hp === 0) h.guard = 0;
  b.events.push({ kind: "hit", side: "hero", index, amount, by: b.foes.indexOf(f) });
}
// 体力が減るたびに、飲まれた海が戻ってくる
function isariWatch(b) {
  for (const f of b.foes) {
    if (!f.isari || f.hp <= 0) continue;
    const w = watery(f);
    if (w <= b.water) continue;
    b.water = w;
    f.step = 0;
    b.events.push({ kind: "name", text: ISARI.water[w] });
    b.events.push({ kind: "water", level: w });
  }
}

// 敵を止める。大きな相手には短くしか効かない（効かないのではなく、短い）
function stopFoe(f, ms) {
  f.stopT = Math.max(f.stopT || 0, (f.big ? ms * 0.4 : ms) * worn(f));
}
// 出足をくじく（ゲージを減らす）
function setback(f, n) {
  f.gauge = Math.max(0, f.gauge - n * worn(f));
}
// 終章の相手（wary）は、番が来る前に同じように足を止められつづけると、だんだん慣れる。
// 1回め＝そのまま、2回め＝0.6、3回め＝0.36……。自分の番が来れば、もとに戻る
function worn(f) {
  if (!f.wary) return 1;
  f.worn = (f.worn || 0) + 1;
  return Math.pow(0.6, f.worn - 1);
}

function hitAllFoes(b, power, type) {
  b.foes.forEach((f, i) => f.hp > 0 && hitFoe(b, i, power, type));
}

function healAll(b, rate, revive = false) {
  b.heroes.forEach((h, i) => {
    if (h.hp <= 0 && !revive) return;
    const amount = Math.min(h.maxHp - h.hp, Math.round(h.maxHp * rate));
    if (amount <= 0) return;
    h.hp += amount;
    b.events.push({ kind: "heal", side: "hero", index: i, amount });
  });
}

// 仲間ひとりを打つ
function strikeHero(b, f, h, mul, half, heavy = false) {
  const index = b.heroes.indexOf(h);
  let amount = Math.max(
    1,
    Math.round(f.atk * mul * f.atkMul * vary(b) - h.def / 2),
  );
  if (half) amount = Math.max(1, Math.round(amount / 2));
  if (b.wallN > 0) amount = Math.max(1, Math.round(amount * 0.7)); // 石垣
  if (heavy && h.fx && h.fx.brace) amount = Math.max(1, Math.round(amount * (1 - h.fx.brace))); // 根石の玉
  h.hp = Math.max(0, h.hp - amount);
  if (h.hp === 0 && h.endure) {
    h.endure = false; // 礎
    h.hp = 1;
  }
  if (h.hp === 0) {
    h.gauge = 0;
    h.guard = 0;
  }
  b.events.push({
    kind: "hit",
    side: "hero",
    index,
    amount,
    by: b.foes.indexOf(f),
  });
  // 鈴の玉：打たれて立っていれば、ときどき相手の足が止まる
  if (h.hp > 0 && h.fx && h.fx.counter && b.rng() < h.fx.counter) stopFoe(f, 1500);
}

// 誰を狙うか。かばうの人がいればその人。くせのある相手は弱いところを突く
function aimAt(b, f, targets) {
  const least = (key) =>
    targets.reduce((a, h) => (h[key] < a[key] ? h : a), targets[0]);
  if (f.aim === "lowHp") return least("hp");
  if (f.aim === "lowDef") return least("def");
  return targets[
    Math.min(targets.length - 1, Math.floor(b.rng() * targets.length))
  ];
}

function foeTurn(b, f) {
  f.gauge = 0;
  f.worn = 0;
  f.te = "hit"; // 手の種類（画面の動き用）：hit／big 溜めた一撃／all みんなへ／cast 唱える／drum 太鼓／tame 溜め／nige 逃げる
  if (f.flee) {
    f.fleeT = (f.fleeT || 0) + 1;
    if (f.fleeT > f.flee) {
      // 逃げた。経験もお金も残さない
      f.hp = 0;
      f.fled = true;
      f.te = "nige";
      b.reward.exp -= f.exp;
      b.reward.gold -= f.gold;
      b.events.push({ kind: "name", text: f.name + "は逃げた" });
      return;
    }
  }
  const targets = alive(b.heroes);
  if (!targets.length) return;
  if (b.wallN > 0 && f.isari) b.wallN -= 1;
  if (f.isari) return isariTurn(b, f, targets);
  // 割れた殻は、しばらくすると張り直す（その手は打ってこない）
  if (f.shell && !f.shellOn) {
    f.shellT = (f.shellT || 0) + 1;
    if (f.shellT > f.shell.again) {
      f.shellOn = true;
      f.hurtMul = 1;
      f.te = "cast";
      b.events.push({ kind: "name", text: f.shell.text });
      b.events.push({ kind: "shell", side: "foe", index: b.foes.indexOf(f), up: true });
      return;
    }
  }
  f.turns = (f.turns || 0) + 1;
  const mates = b.foes.filter((x) => x !== f && x.hp > 0);
  // 鼓手：味方の敵がいるあいだは太鼓だけ叩く。攻めと速さを少しずつ上げる
  if (f.drum && mates.length) {
    f.te = "drum";
    b.events.push({ kind: "name", text: "攻め太鼓" });
    for (const x of mates) {
      x.atkMul = Math.max(
        x.atkMul,
        Math.min(f.drum.maxAtk, x.atkMul + f.drum.atk),
      );
      x.spdMul = Math.max(
        x.spdMul,
        Math.min(f.drum.maxSpd, x.spdMul + f.drum.spd),
      );
    }
    return;
  }
  // 呼び手：いちばん傷の深い味方の敵を癒やす
  if (f.heals) {
    const worst = mates.reduce(
      (a, x) => (x.maxHp - x.hp > (a ? a.maxHp - a.hp : 0) ? x : a),
      null,
    );
    if (worst) {
      const amount = Math.min(worst.maxHp - worst.hp, f.heals);
      worst.hp += amount;
      f.te = "cast";
      b.events.push({ kind: "name", text: "呼び灯" });
      b.events.push({
        kind: "heal",
        side: "foe",
        index: b.foes.indexOf(worst),
        amount,
      });
      return;
    }
  }
  if (b.wallN > 0) b.wallN -= 1;
  const wall = targets.find((h) => h.guard > 0);
  const h = wall || aimAt(b, f, targets);
  const index = b.heroes.indexOf(h);
  // 溜めた次の手：特大の一撃。目くらましで外れ、かばうで半分
  if (f.charging) {
    f.charging = false;
    f.te = "big";
    if (wall) wall.guard -= 1;
    if (f.miss) {
      f.miss = false;
      b.events.push({ kind: "miss", side: "hero", index });
      return;
    }
    b.events.push({ kind: "name", text: f.burst || "特大の一撃" });
    strikeHero(b, f, h, f.chargeMul || 3, !!wall, true);
    return;
  }
  // 決まった順で手を変える（大きな相手は、3手に1度、味方ぜんぶを打つ）
  f.step = (f.step || 0) + 1;
  const step = f.pattern ? f.pattern[(f.step - 1) % f.pattern.length] : "hit";
  if (step === "all" && !f.miss) {
    f.te = "all";
    b.events.push({ kind: "name", text: f.all || "なぎ払い" });
    for (const t of targets) strikeHero(b, f, t, f.allMul || 0.75, t.guard > 0, true);
    return;
  }
  if (step === "charge") {
    f.te = "tame";
    f.charging = true;
    b.events.push({ kind: "name", text: f.chargeText || CHARGE_TEXT });
    return;
  }
  if (step === "ebb") {
    f.te = "cast";
    // ナガレズ：こちらのゲージを引き戻す
    b.events.push({ kind: "name", text: "引き戻し" });
    for (const t of targets) t.gauge = Math.max(0, t.gauge - 40);
    return;
  }
  if (step === "pin") {
    f.te = "cast";
    // カゲヌイ：1人を縫いとめる。しばらく動けない
    b.events.push({ kind: "name", text: "影縫い" });
    h.pinT = PIN_MS;
    h.gauge = 0;
    return;
  }
  if (step === "mist") {
    f.te = "cast";
    b.events.push({ kind: "name", text: "よどみ" });
    for (const t of targets) t.slowT = MIST_MS;
    return;
  }
  if (wall) wall.guard -= 1;
  if (f.miss) {
    f.miss = false;
    b.events.push({ kind: "miss", side: "hero", index });
    return;
  }
  if (step === "weaken") {
    b.events.push({ kind: "name", text: "力を吸う" });
    strikeHero(b, f, h, 0.6, !!wall);
    if (h.hp > 0) h.atkDown = WEAK_TURNS;
    return;
  }
  strikeHero(b, f, h, 1, !!wall);
}

// 相手のゲージの進み（1ミリ秒あたり）。みんなが背を向けたら、待たせずに進める。まだの人がいれば、少しゆっくり
const hayasa = (b, f) => ((f.spd * f.spdMul * (f.glow ? (alive(b.heroes).every((h) => h.back) ? 5 : 0.8) : f.slowT > 0 ? 0.5 : 1)) * 100) / FILL_MS;
// あと何ミリ秒で手を出すか（画面で、打つ前に構えさせる）。動けない相手は、ずっと先
export const nokori = (b, f) => (f.hp <= 0 || f.stopT > 0 || f.openT > 0 ? 1e9 : (100 - f.gauge) / hayasa(b, f));

export function tick(b, dtMs) {
  if (b.result) return;
  if (!b.active) {
    for (const u of alive(b.heroes)) {
      if (u.pinT > 0) {
        // 影に縫いとめられているあいだは、ゲージが進まない
        u.pinT = Math.max(0, u.pinT - dtMs);
        continue;
      }
      const rate = u.slowT > 0 ? MIST_RATE : 1;
      u.gauge = Math.min(
        100,
        u.gauge + (u.spd * b.haste * rate * dtMs * 100) / FILL_MS,
      );
      if (u.slowT > 0) u.slowT = Math.max(0, u.slowT - dtMs);
    }
    for (const f of alive(b.foes)) {
      if (f.openT > 0) {
        // 糸を引かれて、口を開けたまま動けない
        f.openT = Math.max(0, f.openT - dtMs);
        f.gauge = 0;
        if (!f.openT) b.events.push({ kind: "name", text: "口が、閉じた" }, { kind: "close", side: "foe", index: b.foes.indexOf(f) });
        continue;
      }
      if (f.stopT > 0) {
        f.stopT = Math.max(0, f.stopT - dtMs);
        continue;
      }
      const rate = hayasa(b, f);
      if (f.slowT > 0) f.slowT = Math.max(0, f.slowT - dtMs);
      f.gauge = Math.min(100, f.gauge + rate * dtMs);
      if (f.gauge >= 100) {
        const j = b.foes.indexOf(f), n0 = b.events.length;
        b.acts.push(j); // 画面の動き用：いま動いた相手
        foeTurn(b, f);
        for (const e of b.events.slice(n0)) e.by = j;
        judge(b);
        if (b.result) return;
      }
    }
  }
  if (!b.active) {
    // 「まつ」を選んだ人は、ゲージを満たしたまま仲間を待つ。待っていない人が先に動く
    // 背を向けた人は、灯が落ちつくまで動かない
    const facing = alive(b.heroes).filter((h) => !h.back);
    const full = facing.filter((h) => h.gauge >= 100);
    const ready = full.find((h) => !h.hold);
    if (ready) {
      b.active = ready.id;
      // 湯の花の玉：番が来るたび、体力が少し戻る
      if (ready.fx && ready.fx.regen && ready.hp < ready.maxHp) {
        const amount = Math.min(ready.maxHp - ready.hp, Math.max(1, Math.round(ready.maxHp * ready.fx.regen)));
        ready.hp += amount;
        b.events.push({ kind: "heal", side: "hero", index: b.heroes.indexOf(ready), amount });
      }
    }
    else if (full.length && full.length === facing.length) {
      // みんな満ちて待っている。待ちを解いて、最初の人に戻す
      for (const h of full) h.hold = false;
      b.active = full[0].id;
    }
  }
}

// いま命令できること
export function commands(b) {
  const me = b.heroes.find((h) => h.id === b.active);
  if (!me || b.result)
    return {
      attack: false,
      tech: null,
      techs: [],
      items: [],
      duo: [],
      trio: false,
      wait: false,
      back: false,
    };
  const ready = alive(b.heroes).filter((h) => h.id !== me.id && h.gauge >= 100 && !h.back);
  return {
    attack: true,
    tech: me.techs[0] ? me.techs[0].name : null,
    techs: me.techs.map((t) => ({
      id: t.id,
      name: t.name,
      tp: t.tp,
      note: t.note,
      ok: me.tp >= t.tp && !(t.eff.once && me.spent && me.spent.includes(t.id)),
      needsTarget: !!(t.eff.one || t.eff.line || t.eff.area),
    })),
    items: Object.keys(ITEMS)
      .filter((k) => (b.bag[k] || 0) > 0 && !ITEMS[k].fieldOnly)
      .map((k) => {
        const e = ITEMS[k].eff;
        const needsHero = !(e.allHp || e.bomb || e.smoke || e.power || e.haste);
        return {
          key: k,
          name: ITEMS[k].name,
          note: ITEMS[k].note,
          count: b.bag[k],
          needsHero,
        };
      }),
    // 待てるのは、まだゲージの満ちていない仲間がいるときだけ
    wait: alive(b.heroes).some((h) => h.id !== me.id && h.gauge < 100),
    back: b.foes.some((f) => f.hp > 0 && f.glow), // 灯が明るいあいだは「まつ」が「背を向ける」になる
    duo: ready
      .flatMap((h) => duoKeys(me, h).map((key) => ({ partner: h.id, key, name: DUO[key].name, note: DUO[key].note }))),
    trio:
      b.heroes.length >= 3 &&
      alive(b.heroes).length === b.heroes.length &&
      ready.length >= 2 &&
      b.tide >= 100,
  };
}

// いまの攻め（攻めを下げられているあいだは弱い。鉤の玉は、「まつ」のあとの一手を重くする）
function pow(h) {
  return h.atk * (h.atkDown > 0 ? WEAK_MUL : 1) * (h.poised && h.fx ? 1 + (h.fx.wait || 0) : 1);
}

// 盾持ちが立っているあいだ、ほかの敵への単体攻撃は盾持ちが受ける
function coverOf(b, index) {
  const f = b.foes[index];
  if (!f || f.cover) return { index, covered: false };
  const c = b.foes.findIndex((x) => x.hp > 0 && x.cover);
  return c >= 0 ? { index: c, covered: true } : { index, covered: false };
}

function useTech(b, me, t, target) {
  const e = t.eff;
  me.tp -= t.tp;
  b.events.push({ kind: "name", text: t.name });
  const firstFoe = b.foes.findIndex((f) => f.hp > 0);
  if (e.one) {
    const j = coverOf(
      b,
      b.foes[target] && b.foes[target].hp > 0 ? target : firstFoe,
    );
    // 返し石：自分が傷ついているほど重い
    const rev = e.revenge ? 1 + (1 - me.hp / me.maxHp) * e.revenge : 1;
    hitFoe(b, j.index, pow(me) * e.one * rev, e.type, !!e.pierce, j.covered);
    if (e.blind && b.foes[j.index]) b.foes[j.index].miss = true;
    // ツグミ：1体を止める／攻めを下げる
    if (e.stop && b.foes[j.index]) stopFoe(b.foes[j.index], e.stop);
    if (e.weakOne && b.foes[j.index]) b.foes[j.index].atkMul = Math.min(b.foes[j.index].atkMul, e.weakOne);
    // ミギワ：ねらった1体だけを縛る／守りを削る
    if (e.bind && b.foes[j.index]) setback(b.foes[j.index], 100);
    if (e.chip && b.foes[j.index]) b.foes[j.index].hurtMul = Math.max(b.foes[j.index].hurtMul, e.chip);
  }
  if (e.line || e.area) {
    const want = b.foes[target] && b.foes[target].hp > 0 ? target : firstFoe;
    reach(b, b.heroes.indexOf(me), want, e).forEach((i, n) => {
      if (n === 0) {
        const j = coverOf(b, i);
        hitFoe(b, j.index, pow(me) * (e.line || e.area), e.type, false, j.covered);
      } else hitFoe(b, i, pow(me) * (e.line || e.area), e.type);
    });
  }
  if (e.all) hitAllFoes(b, pow(me) * e.all, e.type);
  if (e.slow) for (const f of b.foes) setback(f, e.slow);
  if (e.reset) for (const f of b.foes) setback(f, 100);
  if (e.atkDown)
    for (const f of b.foes) f.atkMul = Math.min(f.atkMul, e.atkDown);
  if (e.defDown)
    for (const f of b.foes) f.hurtMul = Math.max(f.hurtMul, e.defDown);
  if (e.slowAll) for (const f of b.foes) f.slowT = Math.max(f.slowT || 0, e.slowAll);
  if (e.stopAll) for (const f of b.foes) stopFoe(f, e.stopAll);
  if (e.heal) healAll(b, e.heal, !!e.revive);
  if (e.haste)
    for (const h of alive(b.heroes))
      if (h !== me) h.gauge = Math.min(100, h.gauge + e.haste);
  if (e.guard) me.guard = e.guard;
  if (e.wall) b.wallN = e.wall + 1;
  if (e.endure) {
    const low = alive(b.heroes).sort((x, y) => x.hp / x.maxHp - y.hp / y.maxHp)[0];
    if (low) low.endure = true;
  }
}

function useItemInBattle(b, key, index) {
  const it = ITEMS[key];
  if (!it || !(b.bag[key] > 0)) return false;
  const e = it.eff;
  const h = b.heroes[index];
  if (e.bomb) {
    b.foes.forEach((f, i) => {
      if (f.hp <= 0) return;
      const dmg = f.hard ? 1 : e.bomb;
      f.hp = Math.max(0, f.hp - dmg);
      b.events.push({ kind: "hit", side: "foe", index: i, amount: dmg });
    });
  } else if (e.smoke) {
    for (const f of b.foes) f.miss = true;
  } else if (e.power) {
    if (b.power >= e.power) return false;
    b.power = e.power;
  } else if (e.haste) {
    if (b.haste >= e.haste) return false;
    b.haste = e.haste;
  } else if (e.allHp) {
    b.heroes.forEach((u, i) => {
      if (u.hp <= 0) return;
      const amount = Math.min(u.maxHp - u.hp, e.allHp);
      u.hp += amount;
      b.events.push({ kind: "heal", side: "hero", index: i, amount });
    });
  } else if (!h) return false;
  else if (e.revive) {
    if (h.hp > 0) return false;
    h.hp = Math.max(1, Math.round(h.maxHp * e.revive));
    b.events.push({ kind: "heal", side: "hero", index, amount: h.hp });
  } else if (e.hp) {
    if (h.hp <= 0) return false;
    const amount = Math.min(h.maxHp - h.hp, e.hp);
    h.hp += amount;
    b.events.push({ kind: "heal", side: "hero", index, amount });
  } else if (e.tp) {
    if (h.hp <= 0) return false;
    const amount = Math.min(h.maxTp - h.tp, e.tp);
    h.tp += amount;
    b.events.push({ kind: "heal", side: "hero", index, amount });
  } else return false;
  b.bag[key] -= 1;
  b.events.push({ kind: "name", text: it.name });
  return true;
}

export function act(b, cmd) {
  const me = b.heroes.find((h) => h.id === b.active);
  if (!me || b.result) return false;
  const c = commands(b);
  const firstFoe = b.foes.findIndex((f) => f.hp > 0);
  if (cmd.type === "wait") {
    // 手を出さずに仲間のゲージを待つ。そのあいだ、敵は動く
    if (!c.wait) return false;
    me.hold = true;
    me.poised = true;
    b.waits += 1;
    b.active = null;
    return true;
  }
  if (cmd.type === "back") {
    // 灯を見ないで待つ。ゲージは満ちたまま
    if (!c.back) return false;
    me.back = true;
    me.poised = true;
    b.waits += 1;
    b.active = null;
    return true;
  }
  for (const h of b.heroes) h.hold = false;
  if (cmd.type === "trio" && c.trio) {
    const ti = trioInfo(b.heroes.map((h) => h.id), b.bag);
    const wide = b.foes.some((f) => f.openT > 0) ? ISARI.trio : 1;
    const power = b.heroes.reduce((n, h) => n + pow(h), 0) * 1.5 * (ti.mul || 1) * wide;
    b.events.push({ kind: "name", text: ti.name });
    if (ti.heal) for (const h of b.heroes) h.hp = h.maxHp;
    if (ti.mend) healAll(b, ti.mend);
    hitAllFoes(b, power, "all");
    for (const f of b.foes) f.gauge = 0;
    for (const h of b.heroes) h.gauge = ti.tail;
    if (ti.stop) for (const f of b.foes) stopFoe(f, ti.stop);
    for (const h of b.heroes) {
      if (h !== me && h.atkDown > 0) h.atkDown -= 1;
      h.poised = false;
    }
    b.tide = 0;
  } else if (
    cmd.type === "duo" &&
    c.duo.some((d) => d.partner === cmd.partner)
  ) {
    const mate = b.heroes.find((h) => h.id === cmd.partner);
    const pickD = c.duo.find((d) => d.partner === cmd.partner && d.key === cmd.key) || c.duo.find((d) => d.partner === cmd.partner);
    const key = pickD.key;
    const sum = (pow(me) + pow(mate)) * duoBoost(me, mate, key);
    b.events.push({ kind: "name", text: DUO[key].name });
    if (key === "akari+hiki") {
      // 潮あかり：父の鉤が殻を引きはがし、ナギが潮で打つ
      let broke = false;
      b.foes.forEach((f, i) => {
        if (f.hp <= 0 || !f.shellOn) return;
        f.shellOn = false;
        f.shellT = 0;
        f.charging = false;
        f.gauge = 0;
        broke = true;
        b.events.push({ kind: "shell", side: "foe", index: i, up: false });
      });
      hitAllFoes(b, sum * 1.1, "all");
      for (const f of b.foes) f.hurtMul = Math.max(f.hurtMul, 1.3);
      if (broke) b.events.push({ kind: "name", text: "硝子の殻が、割れた" });
    } else if (key === "hiki+nagi") {
      hitAllFoes(b, sum * 0.9, "all");
      for (const f of b.foes) stopFoe(f, 3500);
    } else if (key === "michi+nagi") {
      healAll(b, 0.25);
      for (const f of b.foes) f.slowT = Math.max(f.slowT || 0, 9000);
    } else if (key === "nagi+shibuki") {
      hitAllFoes(b, sum * 1.1, "all");
      for (const f of b.foes) f.hurtMul = Math.max(f.hurtMul, 1.3);
    } else if (key === "hiki+hiki") {
      hitAllFoes(b, sum * 1.0, "all");
      for (const f of b.foes) setback(f, 60);
    } else if (key === "hiki+michi") {
      hitAllFoes(b, sum * 0.9, "all");
      healAll(b, 0.2);
    } else if (key === "hiki+shibuki") {
      hitAllFoes(b, sum * 1.2, "all");
      for (const f of b.foes) setback(f, 100);
    } else {
      hitAllFoes(b, sum * 0.8, "all");
      for (const f of b.foes) f.miss = true;
    }
    mate.gauge = 0;
    mate.poised = false;
    if (mate.atkDown > 0) mate.atkDown -= 1;
    b.tide = Math.min(100, b.tide + TIDE.duo);
  } else if (cmd.type === "tech") {
    const t = me.techs.find((x) => x.id === cmd.id) || me.techs[0];
    if (!t || me.tp < t.tp) return false;
    if (t.eff.once) {
      // 1つの戦いで1度きりのわざ
      if (me.spent && me.spent.includes(t.id)) return false;
      me.spent = (me.spent || []).concat(t.id);
    }
    useTech(b, me, t, cmd.target);
    if (t.eff.light) {
      // 客の光は、記録の回数には足さない（使ったことだけを覚えておく）
      if (HEROES[me.id].guest) b.guestLight = HEROES[me.id].lightFlag || true;
      else b.light = (b.light || 0) + 1;
      // 傷を負わせない光（ともしび）も、イサリは寄ってきて食べる
      if (!t.eff.one && !t.eff.all) b.foes.forEach((f, i) => f.isari && f.hp > 0 && feed(b, i, f.maxHp * 0.03));
      me.keep = LIGHT_GAUGE;
    }
    b.tide = Math.min(100, b.tide + TIDE.tech);
  } else if (cmd.type === "item") {
    if (!useItemInBattle(b, cmd.key, cmd.target)) return false;
  } else {
    const j = coverOf(
      b,
      b.foes[cmd.target] && b.foes[cmd.target].hp > 0 ? cmd.target : firstFoe,
    );
    const f = b.foes[j.index];
    // 弓は飛ぶ相手にも届き、とげにも触れない。刀と槌は、そうはいかない
    const near = HEROES[me.id].arm !== "弓";
    if (f && f.fly && near && b.rng() < f.fly) {
      b.events.push({ kind: "miss", side: "foe", index: j.index });
    } else {
      hitFoe(b, j.index, pow(me), "plain", false, j.covered);
      if (f && f.thorn && near) {
        const amount = Math.min(me.hp - 1, f.thorn); // とげでは倒れない
        if (amount > 0) {
          me.hp -= amount;
          b.events.push({
            kind: "hit",
            side: "hero",
            index: b.heroes.indexOf(me),
            amount,
            by: j.index,
            thorn: f.thornName || "とげ",
          });
        }
      }
    }
    b.tide = Math.min(100, b.tide + TIDE.attack);
  }
  if (me.atkDown > 0) me.atkDown -= 1;
  me.poised = false;
  me.gauge = me.keep || 0;
  me.keep = 0;
  b.active = null;
  isariWatch(b);
  judge(b);
  return true;
}

// 勝ったあと：体力・わざの力・持ち物・お金・経験を記録へ書き戻す。上がった Lv と覚えたわざを返す
export function settle(b, s) {
  if (b.result !== "win") return [];
  s.light = (s.light || 0) + (b.light || 0);
  if (s.light > 0) s.flags.x_hikari = true; // 光の技を使ったことがある（終章のせりふが変わる）
  s.waits = (s.waits || 0) + (b.waits || 0); // 待った回数（結末の名前の流れで見せる）
  if (typeof b.guestLight === "string") s.flags[b.guestLight] = true;
  s.gold = (s.gold || 0) + b.reward.gold;
  for (const k of Object.keys(ITEMS))
    if (k in s.items || k in b.bag) s.items[k] = b.bag[k] || 0;
  const report = [];
  for (const h of b.heroes) {
    const st = s.heroes[h.id];
    if (!st) continue;
    st.hp = h.hp;
    st.tp = h.tp;
    for (const bd of st.beads || []) bd.pts = (bd.pts || 0) + 1; // 通して勝つと、玉が育つ
    const up = gainExp(h.id, st, b.reward.exp);
    report.push({ id: h.id, name: h.name, lv: st.lv, ...up });
  }
  // ひかえの仲間にも同じだけ経験が入る（入れ替えたときに置いていかれないように）
  for (const id of s.party || []) {
    if (b.heroes.some((h) => h.id === id) || !s.heroes[id] || !HEROES[id])
      continue;
    const up = gainExp(id, s.heroes[id], b.reward.exp);
    if (up.levels)
      report.push({ id, name: HEROES[id].name, lv: s.heroes[id].lv, ...up });
  }
  return report;
}
