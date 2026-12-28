// 足音。歩く人の足が地面に着くたびに（motion.js の setFumu が知らせる）、その場所の地面に合った音を、小さく鳴らす。
// 地面は、背景の絵を目で見て決めた。音は tools/ashi.py が作る assets/ashi.mp3（鳴らすのは sound.js の ashi）。
import { test } from "./cond.js";
import { afloat } from "./overworld.js";

export const UMI = new Set(["sea_past"]); // 舟で行く海。歩かない

// 円い所（雪の吹きだまり・水たまり）の中か
const maru = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;

const ie = (x, y) => (x > 1217 + (y - 600) * 0.95 ? "tsuchi" : "ki"); // 家。右のはしは、戸口の土間
const oka = (x, y) => (y < 580 || (y > 624 && y < 668 && !(x > 540 && x < 690) && !(x > 1850 && x < 1960)) ? "kusa" : "tsuchi"); // 丘。2本の小道と、あいだの草
const JIMEN = {
  // 港
  port_now: "ishi", port_oya: "ishi", port_yoru: "ishi", port_yu: "ishi", port_kiku: "ishi", port_asa: "ishi", ato_hashi: "ishi",
  port_past: "suna",
  port_dusk: "jari", // 貝がらと、がれき
  port_x: (x, y) => (x > 2560 + (y - 540) * 1.2 ? "suna" : "ishi"),
  port_saigo: "suna",
  home_now: ie, home_yoru: ie, home_asa: ie, kuchi: ie,
  // 丘と、その地下
  hill_now: oka, hill_oya: oka, hill_yoru: oka,
  hill_past: (x, y) => (y < 572 ? "kusa" : "tsuchi"),
  hill_dusk: "tsuchi",
  hillcellar_now: "iwaya", hillcellar_oya: "iwaya", cellar_yoru: "iwaya", cellar_x: "iwaya", cellar2_now: "iwaya", cellar3_now: "iwaya",
  lhtop_now: "ki", lhtop_yoru: "ki", ato_akari: "ki",
  shrine_now: (x, y) => (y < 572 || maru(x, y, 1140, 590, 110, 26) ? "kusa" : "tsuchi"),
  shrine_dusk: "tsuchi",
  // 磯・瀬戸・澪標
  iso_past: (x) => (x < 600 || x > 2290 ? "jari" : "suna"),
  isodo_past: "suna",
  seto_now: (x, y) => (maru(x, y, 1220, 640, 115, 24) ? "mizu" : x < 600 + (y - 610) * 2.6 ? "suna" : "ishi"),
  mio_now: "ishi", mio_sail: "ishi", ato_mio: "ishi", mio_past: "tsuchi",
  shiro_now: "ishi", chika_now: "iwaya",
  dock_sail: "ishi", dock_under: (x, y) => (y < 622 ? "doro" : "tsuchi"),
  // 鐘の浜
  kane_dusk: "suna", kane_oya: "suna", kane_x: "suna", hama_yoake: "suna", hama_asa: "suna",
  saka_now: "jari", saka_past: "jari", kako_now: "jari", kako_oya: "jari",
  iwa_now: "ishi", iwa_sail: "ishi",
  tou_now: (x) => (x > 380 && x < 1100 ? "jari" : "tsuchi"), tou_oya: (x) => (x > 380 && x < 1100 ? "jari" : "tsuchi"),
  kare_now: "shio", kare_kodai: "ita",
  hinowa: "ishi",
  toki_now: "ita", toki_sail: "ita",
  uro_now: (x, y) => (maru(x, y, 800, 590, 370, 92) || (y < 606 && (x < 270 || x > 1400)) ? "yuki" : "ki"),
  uro_oya: "ki",
  chinto_now: (x, y) => (maru(x, y, 390, 642, 90, 15) || maru(x, y, 1030, 650, 70, 10) ? "mizu" : "ishi"),
  ato_iwa: (x, y) => (maru(x, y, 390, 642, 90, 15) || maru(x, y, 1030, 650, 70, 10) ? "mizu" : "ishi"),
  shin_now: "mizu",
  nagisa_taiko: (x, y) => (maru(x, y, 1190, 652, 200, 32) || maru(x, y, 520, 610, 125, 16) ? "mizu" : "doro"),
  hanare: "ishi",
  shimai: "suna",
};

// 場面 sc の (x, y) の地面。水につかる場面は、下が何でも水。決まっていなければ null
export function jimenAt(sc, x, y, flags = {}) {
  if (!sc || UMI.has(sc.id)) return null;
  const alt = (sc.bgAlt || []).find((a) => test(a.when, flags));
  if (sc.wade || (alt && alt.wade)) return "mizu";
  const g = JIMEN[sc.id];
  return typeof g === "function" ? g(x, y) : g || null;
}

// 地図の地面。[地面, x0, y0, x1, y1] を上から見て、最初に当てはまった所。なければ草（夕暮れの時代は、枯れた土）
const CHIZU = {
  now: [["ishi", 330, 400, 520, 545], ["ishi", 505, 321, 740, 381], ["ishi", 745, 421, 912, 548], ["suna", 324, 560, 421, 720], ["suna", 430, 158, 517, 245], ["suna", 815, 566, 1105, 690]],
  past: [["ita", 412, 520, 500, 548], ["suna", 400, 436, 530, 560], ["ishi", 745, 421, 912, 548], ["suna", 324, 560, 421, 720], ["suna", 430, 158, 517, 245], ["suna", 815, 566, 1105, 690]],
  dusk: [["ishi", 330, 400, 520, 545], ["ishi", 505, 321, 740, 381], ["jari", 745, 421, 912, 548], ["suna", 324, 560, 421, 720], ["suna", 430, 158, 517, 245], ["suna", 815, 566, 1105, 690]],
};
export function jimenMap(era, flags, x, y) {
  if (afloat(era, flags, x, y)) return null;
  const c = (CHIZU[era] || CHIZU.now).find(([, a, b, c, d]) => x >= a && x <= c && y >= b && y <= d);
  return c ? c[0] : era === "dusk" ? "tsuchi" : "kusa";
}

// どの大きさで鳴らすか。鳴らさない時は null
// sentou 遊ぶ人が動かしている人か／dx 画面のまん中からのずれ／aida 前の一歩からの秒／foot 0・1（右・左）／soroe 立ち止まって足をそろえる音／chizu 地図
export function tsuyosa({ sentou, dx, aida, foot, soroe = false, chizu = false }) {
  if (chizu && (foot || !sentou)) return null; // 地図の人は小さく、歩幅も短い。全部鳴らすとせわしい
  const tooi = Math.max(0, Math.abs(dx) - 80) / 800;
  if (!sentou && tooi >= 1) return null;
  const hayai = Math.max(0, Math.min(1, (0.25 - aida) / 0.07)); // 早足ほど、片方の足を弱く
  let vol = 0.78 * (foot ? 0.86 - 0.36 * hayai : 1);
  if (chizu) vol *= 0.42;
  if (soroe) vol *= 0.5;
  if (!sentou) vol *= 0.3 * (1 - tooi) ** 1.4;
  return { vol, pan: Math.max(-0.7, Math.min(0.7, dx / (sentou ? 2400 : 900))) };
}

// 体の重さ。重い人は低く、小さい人は高い
export const OMOSA = { ganji: 0.92, tsugumi: 1.13 };

// 何通りかの音から1つ選ぶ。続けて同じ物にはしない
const mae = {};
export function erabu(name, n, r = Math.random) {
  let i = Math.floor(r() * (mae[name] === undefined ? n : n - 1));
  if (mae[name] !== undefined && i >= mae[name]) i++;
  return (mae[name] = i);
}
