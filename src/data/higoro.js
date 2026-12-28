// 町の人の、ふだんの動き（higoro.js）。だれが、どの型で動くか：[型, { muki＝遠い時に向く側（1＝右、-1＝左。書かなければ、主人公のほう）, x＝走り回る所 [左, 右], yowa＝動きの大きさ, suru＝するしぐさ（型と変える時） }]
// どの場面でも同じ人は FUDAN、場面で変わる人は BASHO（null＝動かさない）。座っている人は、書かなければ、座った人の型になる
export const FUDAN = {
  // 今の港とナギの家
  shop: ["mise", { muki: 1 }],
  fisher: ["umi", { muki: 1 }],
  granny: ["tsukuroi", { muki: 1 }],
  kid: ["kodomo", {}],
  sayo: ["yomu", {}],
  father: ["tomori", {}],
  mother: ["kaji", { muki: 1 }],
  uro: ["tsue", {}],
  // 300年前の砦
  peddler: ["katsugu", { muki: -1 }],
  guard: ["miharu", { muki: -1 }],
  hayase: ["shigoto", { muki: 1 }],
  kashira: ["udegumi", { muki: 1 }],
  // 暮れの時代と、鐘の浜
  tsugumi: ["matsu", {}],
  hiwa: ["kai", {}],
  obaba: ["amu", {}],
  hakari: ["shizuka", {}],
  wakamono: ["udegumi", {}],
  kane_onna_now: ["tatsu", {}],
  nazuna: ["tatsu", {}],
  nazunako: ["matsu", {}],
  // 水路の町
  machiko: ["fune", { muki: 1 }],
  sakaba: ["sakaba", { muki: 1 }],
  uriko: ["uru", { muki: -1 }],
  mizusaki: ["tsue", { muki: 1 }],
  shoki: ["shizuka", { suru: ["miorosu", "unazuku", "miorosu", "chira", "tameiki"] }],
  kagiban: ["toshi", {}],
  // 帆の時代
  ninai: ["ninau", { muki: 1 }],
  aratame: ["kaku", { muki: 1 }],
  urite: ["uru", { muki: -1 }],
  migiwa: ["umi", {}],
  // 火の山の島
  osa: ["udegumi", {}],
  funadaiku: ["tsuchi", { muki: 1 }],
  kajika: ["katsugu", { suru: ["yusuru", "chira", "miorosu", "fumikae", "tameiki"] }],
  ko: ["kodomo", { yowa: 0.8 }],
  toumoku: ["suwaru", {}],
  // 磐座の里
  ishigashira: ["udegumi", {}],
  tagane: ["shigoto", { muki: 1 }],
  touryou: ["udegumi", { muki: 1 }],
  sumi: ["egaku", { muki: 1 }],
  // 涸れ海より先
  urui: ["shizuka", {}],
  omori: ["hakaru", { muki: 1 }],
  miyakobito: ["shizuka", { yowa: 0.7 }],
  murako: ["kodomo", {}],
  yadori: ["tsue", {}],
  soma: ["shigoto", { muki: 1 }],
  toyo: ["tatsu", {}],
  misago: ["umi", {}],
  watariko: ["kodomo", {}],
  wataribaba: ["tsue", {}],
};
const SHIZUKANI = { yowa: 0.75 };
export const BASHO = {
  port_now: { kid: ["hashiru", { x: [1100, 1540] }], "kid@1074": ["suwaru"] },
  mio_now: { "kagiban@1072": ["suwaru"] }, // 店の前に座っている
  // 座って、のみを打っている（render.js の KAWARI）
  iwa_now: { "ishigashira@820": null },
  // 眠れない夜。手もとはゆっくり、動きは小さく
  port_yoru: { shop: ["mise", { muki: 1, ...SHIZUKANI }], fisher: ["umi", { muki: 1, suru: ["tekazasu", "miageru", "tameiki", "koshite", "chira"], ...SHIZUKANI }], granny: ["tsukuroi", { muki: 1, ...SHIZUKANI }], kid: ["matsu", { ...SHIZUKANI }], hayase: ["suwaru"] },
  // 海の向こうに、浜が見えた日。みんなが、そちらを見ている
  port_x: {
    shop: ["tatsu", { muki: 1, suru: ["tekazasu", "miageru", "kangaeru", "kashigeru"] }], fisher: ["umi", { muki: 1, suru: ["tekazasu", "miageru", "tameiki", "kangaeru"] }],
    granny: ["toshi", { muki: 1, suru: ["miageru", "unazuku", "miageru", "tameiki"] }], kid: ["kodomo", { muki: 1, suru: ["haneru", "tekazasu", "nozoku", "haneru"] }], mother: ["tatsu", { muki: 1, suru: ["miageru", "unazuku", "chira"] }],
    misago: ["umi", { muki: 1 }], uro: ["tsue", { muki: 1 }], hiwa: ["kai", { muki: 1, suru: ["miageru", "yureru", "kai", "chira"] }], kane_onna_now: null, tsugumi: null,
  },
  // 網は、もう終わった
  port_asa: { granny: ["toshi", { muki: 1 }], tsugumi: ["kodomo"], hayase: ["taberu"] },
  // 浜で、いっしょに遊んでいる
  hama_asa: { tsugumi: ["kodomo"], hiwa: ["kodomo"], nazunako: ["kodomo"] },
};
// だれも動かさない場面（別れ・まぼろし・夜明けを待つ浜など）
export const NASHI = new Set(["shimai", "kuchi", "hama_yoake", "cellar_x", "cellar_yoru", "hinowa", "hillcellar_oya", "kane_oya", "port_yu", "port_kiku", "ato_akari"]);
