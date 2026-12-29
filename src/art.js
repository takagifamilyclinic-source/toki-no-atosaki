// 絵の読み込み。assets/ に置いた絵だけを HAVE に書く（無い名前を読みに行かない）。
// 絵が無いあいだは、呼んだ側が仮の形を描く。
import { DEPTHS } from "./data/depths.js";
import { flat, relief, mado } from "./relief.js";
import { OX } from "./haba.js";
import { HITO } from "./data/kao.js";

export const HAVE = [
  "shina",
  "kao_nagi",
  "kao_sayo",
  "kao_hayase",
  "kao_ganji",
  "kao_migiwa",
  "kao_tsugumi",
  "kao_hakari",
  "kao_homura",
  "kao_father",
  "kao_mother",
  "pc_nagi",
  "st_nagi",
  "at_nagi",
  "pc_sayo",
  "st_sayo",
  "at_sayo",
  "pc_hayase",
  "st_hayase",
  "at_hayase",
  "pc_ganji",
  "st_ganji",
  "at_ganji",
  "pc_migiwa",
  "st_migiwa",
  "at_migiwa",
  "pc_tsugumi",
  "st_tsugumi",
  "at_tsugumi",
  "pc_homura",
  "st_homura",
  "at_homura",
  "bg_chinto_now",
  "bg_shin_now",
  "bg_nagisa_taiko",
  "bg_nagisa_taiko_yoru",
  "npc_misago",
  "npc_wataribaba",
  "npc_watariko",
  "foe_ushiobi",
  "foe_itohami",
  "foe_tsuribikui",
  "bg_toki_sail",
  "bg_uro_now",
  "bg_uro_oya",
  "bg_uro_oya_ato",
  "npc_hiwa",
  "npc_funadaiku",
  "npc_yadori",
  "npc_murako",
  "npc_soma",
  "npc_toyo",
  "foe_koriba",
  "foe_shimohami",
  "obj_bangi",
  "bg_toki_now",
  "bg_toki_now_ok",
  "bg_iwa_now",
  "bg_iwa_now_ok",
  "bg_iwa_sail",
  "bg_kare_now",
  "bg_kare_now_ok",
  "bg_kare_kodai",
  "bg_hinowa",
  "hero_homura",
  "walk_homura",
  "npc_homura",
  "npc_urui",
  "npc_omori",
  "npc_miyakobito",
  "foe_izuminushi",
  "foe_uronushi",
  "foe_kagerou",
  "foe_shiohami",
  "bg_tou_now",
  "bg_tou_oya",
  "npc_ishigashira",
  "npc_tagane",
  "npc_sumi",
  "npc_touryou",
  "npc_nazuna",
  "npc_nazunako",
  "foe_kuzurenushi",
  "foe_tsubute",
  "foe_nekui",
  "bg_saka_now",
  "bg_saka_now_dan",
  "bg_saka_now_asa",
  "bg_saka_past",
  "bg_kako_now",
  "bg_kako_oya",
  "npc_osa",
  "npc_kajika",
  "npc_ko",
  "npc_toumoku",
  "foe_hainushi",
  "foe_yugehami",
  "foe_hieiwa",
  "bg_port_now_dawn",
  "bg_kane_dusk",
  "bg_shrine_dusk",
  "hero_tsugumi",
  "walk_tsugumi",
  "npc_hakari",
  "npc_obaba",
  "npc_wakamono",
  "foe_kagenui",
  "foe_nagarezu",
  "bg_map_now",
  "bg_map_now_pile",
  "bg_map_past",
  "bg_map_dusk",
  "bg_hill_now",
  "bg_hill_past",
  "bg_hillcellar_now",
  "bg_home_now",
  "bg_iso_past",
  "bg_hanare",
  "bg_isodo_past",
  "bg_port_dusk",
  "bg_port_now",
  "bg_port_now_pile",
  "bg_port_past",
  "bg_shrine_now",
  "foe_arashidori",
  "foe_fujihami",
  "foe_isogani",
  "foe_harihami",
  "st_touma",
  "at_touma",
  "hero_touma",
  "bg_kane_oya",
  "bg_kane_oya_ato",
  "kn_dusk",
  "kn_yoru",
  "kn_asa",
  "obj_iwa",
  "npc_kane_te",
  "npc_tsugumi_te",
  "foe_harinushi",
  "foe_harinushi_w",
  "foe_kagehami",
  "foe_koborebi",
  "foe_kogashira",
  "foe_kosyu",
  "foe_scout",
  "foe_shinhami",
  "foe_sunahami",
  "foe_tatemochi",
  "foe_togeuo",
  "foe_tsubohami",
  "foe_yobihami",
  "foe_yodomi",
  "foe_yuhami",
  "foe_yumimochi",
  "hero_hayase",
  "hero_nagi",
  "hero_sayo",
  "npc_father",
  "npc_fisher",
  "npc_granny",
  "npc_guard",
  "npc_kid",
  "npc_peddler",
  "npc_mother",
  "npc_shop",
  "title",
  "op_1",
  "op_2",
  "op_3",
  "op_4",
  "op_3b",
  "bk_king",
  "bk_stop",
  "bk_nawa",
  "bk_depart",
  "bk_lines",
  "bk_tower",
  "bk_refuse",
  "bk_mound",
  "bg_cellar2_now",
  "bg_cellar3_now",
  "bg_hill_dusk",
  "bg_sea_past",
  "bg_seto_now",
  "bg_seto_mizu",
  "bg_lhtop_now",
  "npc_kashira",
  "npc_uro",
  "npc_tsugumi",
  "foe_kuregui",
  "obj_kusu",
  "obj_nae",
  "obj_ido",
  "obj_fune",
  "bg_mio_now",
  "bg_mio_past",
  "bg_shiro_now",
  "bg_chika_now",
  "hero_ganji",
  "npc_sakaba",
  "npc_mizusaki",
  "npc_shoki",
  "npc_uriko",
  "npc_machiko",
  "npc_kagiban",
  "foe_kagiban",
  "bg_mio_sail",
  "bg_dock_sail",
  "bg_dock_under",
  "bg_sea_map",
  "hero_migiwa",
  "npc_aratame",
  "npc_ninai",
  "npc_urite",
  "foe_funakui",
  "foe_dorohami",
  "foe_sokobi",
  "obj_atosaki",
  "obj_atosaki_dai",
  "obj_kobune",
  "obj_atosaki_hi",
  "walk_nagi",
  "walk_sayo",
  "walk_hayase",
  "walk_ganji",
  "walk_migiwa",
  "bg_home_now_taken",
  "bg_port_oya",
  "bg_hillcellar_oya",
  "bg_hillcellar_yu",
  "op_kage5",
  "op_asakane",
  "npc_kane",
  "npc_kane2",
  "npc_kane2_te",
  "npc_kane_oro",
  "obj_kane_waku",
  "obj_kane_tsuri",
  "obj_kane_tsuna",
  "npc_touma",
  "npc_seri",
  "npc_father_w",
  "obj_kane",
  "obj_nabe",
  "obj_ashita",
  "obj_ashita_dai",
  // 文に合わせた、背景のもう1枚と、話の中で動く人影（butai.js）
  "bg_home_now_gone",
  "bg_shiro_now_ok",
  "bg_kako_oya_ato",
  "bg_tou_oya_ato",
  "bg_nagisa_taiko_yami",
  "bu_kako",
  "bu_touma",
  "bu_tou",
  "bu_uro",
  "bu_nagisa",
  // 砦と港の井戸のまわり、一番杭（tools/toride.py）
  "npc_guard_abura",
  "npc_guard_suki",
  "npc_guard_suwari",
  "npc_mizuko",
  "npc_mizuko_te",
  "obj_oke",
  "obj_ido_futa",
  "obj_suzu",
  "obj_yagura",
  // 町の人と、座った姿・物（tools/murabito.py）
  ...["iwa1", "iwa2", "iwa3", "iwa4", "iwa5", "iwa6", "senzo", "senzo_w1", "senzo_w2", "mukashi6", "iwa2_w1", "iwa2_w2", "mukashi6_w1", "mukashi6_w2", "mukashi1", "mukashi2", "mukashi3", "mukashi4", "mukashi5", "mukashiko", "soma1", "soma2", "hama1", "hama2", "hama3", "shima1", "shima2", "shima3", "waka1", "waka2", "waka3", "waka4", "waka5", "waka1_s", "waka2_s", "waka3_s", "waka4_s", "waka5_s"].map((v) => "mu_" + v),
  ...["kure1", "kure2", "kure3", "kure4", "kure5", "kure6", "kureko1", "kureko2", "toriko1", "toriko2", "toriko3", "hiwa_s", "kagiban_s", "hakari_s", "ishigashira_s", "ishigashira_w1", "ishigashira_w2", "homura_s", "homura_sn", "homura_n", "tsugumi_s", "tsugumi_z", "homura_z", "ganji_s", "ganji_w", "nagi_s", "sayo_s", "hayase_s", "hayase_k", "migiwa_s", "touma_s", "father_s", "misago_s", "hakari_kome", "kid_s", "yumishi", "deshi_w1", "deshi_w2"].map((v) => "mu_" + v),
  ...["iwabune", "iwabune2", "saku", "kaname", "kaname2", "tsuru", "kaeshi", "kishi", "hidoko", "tsutsumi", "yari", "ishi1", "ishi2", "ishi3", "ishi7", "ganji_t", "tsuchi", "yumi", "ura1", "ura2", "ura3", "nibune1", "nibune2", "tebune1", "tebune2", "tebune3", "yabure", "kamome", "shichirin", "kaitate", "kainagare", "nabe_kara", "nabe_futa", "kama", "kantera", "homura_tsuri", "hayase_o", "hakari_z", "ita_mado", "ita_mise", "akari8", "father_ne"].map((v) => "mu_" + v),
  "obj_donou1",
  "obj_donou2",
  "obj_kui1",
];

// ---- 絵を読む ----
// 一度に頼むのは LANES 枚まで。画面でいま使おうとした絵は、列を飛ばしてすぐ読む（見えている物から届く）
// 電波が弱い時（1枚に0.7秒より長くかかる時）は、先読みを2枚に減らし、背景がある時は、人や物の絵を背景のあとに回す
const LANES = 6;
let osoi = false;
const ushiro = new Set(); // 背景のあとに回した、画面が待っている名
const haikei = (name) => /^(bg|op|bk)_/.test(name);
const LOADED = {};
const line = new Set(); // 順番待ちの名（入れた順）
const going = new Set(); // いま読んでいる名
const hot = new Set(); // 画面が待っている名
const akirame = new Set(); // 3回読んでも届かず、待つのをやめた名（読み直しは続ける。届いたら、その時に出す）
const matsu = new Map(); // 切れて、読み直しを待っている名 → [時計の番号, 読み直す手]
export const ART = new Proxy(LOADED, {
  get(o, name) {
    const im = o[name];
    if (!im && line.has(name)) fetchArt(name, true);
    return im;
  },
});

export const fileOf = (name) =>
  name + (/^(bg_|op_|bk_|title)/.test(name) ? ".jpg" : ".webp"); // もとの .png があるものは tools/webp.py が作る
function fetchArt(name, now = false, n = 0) {
  if (now && osoi && !haikei(name) && [...hot].some(haikei)) return void ushiro.add(name);
  ushiro.delete(name);
  line.delete(name);
  going.add(name);
  const im = new Image();
  if (now) {
    hot.add(name);
    im.fetchPriority = "high";
  }
  const t0 = Date.now();
  im.onload = () => {
    osoi = Date.now() - t0 > 700;
    LOADED[name] = im;
    for (const q of [going, hot, akirame]) q.delete(name);
    next();
  };
  im.onerror = () => {
    // 電波が切れた時は、少し待ってもう一度（だんだん間を空けて、届くまで）。
    // そのあいだも読んでいる数に入れておく＝切れている時に、次から次へと頼まない
    if (n === 2) {
      akirame.add(name);
      hot.delete(name);
      next();
    }
    const mata = () => {
      matsu.delete(name);
      fetchArt(name, now && !akirame.has(name), n + 1);
    };
    matsu.set(name, [setTimeout(mata, Math.min(15000, 1200 * 2 ** n)), mata]);
  };
  im.src = "./assets/" + fileOf(name);
}
// 電波がもどった知らせが来たら、待たずに読み直す
if (typeof addEventListener === "function") {
  addEventListener("online", () => {
    for (const [tokei, mata] of [...matsu.values()]) {
      clearTimeout(tokei);
      mata();
    }
  });
}
// 先読みの続き。画面が待っている絵があるあいだは足さない（弱い電波を、見えている物に使う）
function next() {
  if (![...hot].some(haikei)) for (const name of [...ushiro]) fetchArt(name, true);
  for (const name of line) {
    if (going.size >= (osoi ? 2 : LANES) || hot.size) return;
    fetchArt(name);
  }
}
function queue(names) {
  if (typeof Image === "undefined") return;
  for (const n of names) if (!LOADED[n] && !going.has(n)) line.add(n);
  next();
}
// すぐに読む
export function want(name) {
  if (typeof Image === "undefined" || LOADED[name] || going.has(name)) return;
  fetchArt(name, true);
}
// もうすぐ届くはずの絵か。届くまでは、仮の形を出さずに待つ
export const coming = (name) => !LOADED[name] && !akirame.has(name) && (line.has(name) || going.has(name) || ushiro.has(name));
// もう届いているか（ART[name] とちがって、見るだけ。順番を先にはしない）
export const todoita = (name) => !!LOADED[name];
// 何度か読みに行っても、届いていない絵か
export const todokanai = (name) => akirame.has(name);

// 画面が、まだ絵を待っているか（待っているあいだは、先読みの曲を頼まない）
export const artBusy = () => hot.size > 0;
// 画面が待っている絵がそろうまで待つ（長くても10秒）。大きな曲や動画が、絵と電波を取り合わないように
export async function eSaki() {
  for (const t0 = Date.now(); artBusy() && Date.now() - t0 < 10000; ) await new Promise((done) => setTimeout(done, 60));
}

export const loadArt = () => queue(HAVE);

// 終章の絵。題の画面では読まず、近づいた時（wantAll）か、初めて使う時（want）に読む
const YORU = "hillcellar_yoru hill_yoru port_yoru home_yoru lhtop_yoru lhtop_akari kane_x_umi kane_x_yoru kane_x_asa kuchi_naka home_asa port_x shimai shimai_umi wakare wakare_michi wakare_yoru";
const BUHIN = "fune oya sail past kodai taiko misago mi1 mi2 mi3 mi4 onna mi5a mi5b te0 te1 ude tsuchi nomi owa kaeri hoshi kumo hama_y hama_a suwaru todai hiru ji ji_h iwa";
export const LATER = [
  ...YORU.split(" ").map((n) => "bg_" + n),
  "op_nodo",
  ...BUHIN.split(" ").map((n) => "gt_" + n),
  "npc_father_ito",
  "npc_father_te",
  "npc_father_hiku",
  "npc_hakari_te",
  "obj_kai",
  "obj_kai2",
  ...Array.from({ length: 8 }, (_, i) => ["isa_" + i + "a", "isa_" + i + "b"]).flat(),
  ...Object.keys(HITO).map((n) => "kao_" + n).filter((n) => !HAVE.includes(n)), // 町の人の顔（場面に着いた時に、そこにいる人の分を読む）
];
export const wantAll = () => queue(LATER);
export const yondeoku = queue; // もうすぐ使う絵を、先に読む
const LATE = new Set(LATER);
const HAS_ART = new Set([...HAVE, ...LATER]);

// 場面の背景。絵の左はしが場面の x=0。縦 900 の絵を、画面では 100 上へずらして描く
// （絵の下3分の1が地面で、画面の y=500 から下に来る）。描けたら true
// 専用の絵がまだ無い場面は、近い場面の絵を借りる（専用の絵ができたら自動でそちらになる）
const BORROW = {
  bg_cellar2_now: "bg_hillcellar_now",
  bg_cellar3_now: "bg_hillcellar_now",
  bg_hill_dusk: "bg_port_dusk",
};

// 奥行きの絵は、その場面を初めて描く時に読みにいく。届くまでは平らなまま描き、届いたら1秒でゆっくり効かせる
const DP = new Map();
const HAS_DEPTH = new Set(DEPTHS);
function depthOf(name) {
  if (!HAS_DEPTH.has(name)) return null;
  let d = DP.get(name);
  if (!d) {
    d = { dp: new Image(), bk: new Image(), n: 0, at: 0 };
    d.dp.onload = d.bk.onload = () => { if (++d.n === 2) d.at = performance.now(); };
    d.dp.onerror = d.bk.onerror = () => setTimeout(() => DP.get(name) === d && DP.delete(name), 10000); // 切れた時は、平らなまま進めて、あとで読み直す
    d.dp.src = "./assets/dp_" + name + ".webp";
    d.bk.src = "./assets/bk_" + name + ".webp";
    DP.set(name, d);
  }
  return d.n === 2 ? d : null;
}
// 場面の背景が、まだ届いていないか（近い場面の絵を借りる所は、その絵で見る）
export const bgComing = (name) => coming(LOADED[name] ? name : BORROW[name] || name);
// 次に使う背景を、先に読んでおく（奥行きの絵も）
export function wantBg(name) {
  if (typeof Image === "undefined") return;
  const real = HAS_ART.has(name) ? name : BORROW[name];
  if (!real) return;
  want(real);
  depthOf(real.slice(3));
}
export function drawBg(ctx, name, cam, sceneW = 1280, t = 0) {
  flat();
  if (LATE.has(name)) want(name);
  const real = ART[name] ? name : BORROW[name];
  const im = ART[real];
  if (!im) return false;
  const w = (im.width * 900) / im.height;
  const V = 1280 + 2 * OX; // 見えている幅
  // 絵が場面より短いときは、絵をゆっくり流して、端から端まで1枚でもたせる（くり返さない）
  const span = Math.max(1, sceneW - V);
  const k = w >= sceneW ? 1 : Math.max(0, w - V) / span;
  const x = -Math.max(0, Math.min(w - V, (cam - OX) * k)); // 画面の左のはしから、絵の左のはしまで
  const d = depthOf(real.slice(3));
  const cv = d && relief(im, d.dp, d.bk, w, -x, t, Math.min(1, (performance.now() - d.at) / 1000));
  if (cv) ctx.drawImage(cv, ...mado());
  else ctx.drawImage(im, x - OX, -100, w, 900);
  return true;
}

// 画面いっぱいの一枚絵（はみ出す分は切る）。描けたら true
export function drawFull(ctx, name, t = 0) {
  const im = ART[name];
  if (!im) return false;
  const k =
    Math.max((1280 + 2 * OX) / im.width, 720 / im.height) *
    (1.04 + 0.02 * Math.sin(t * 0.25));
  const w = im.width * k;
  const h = im.height * k;
  ctx.drawImage(im, (1280 - w) / 2, (720 - h) / 2, w, h);
  return true;
}

// 絵の形のまま白く光らせる（当たったとき）。白い型は最初の1回だけ作って取っておく
const WHITE = {};
export function drawWhite(ctx, name, x, footY, h, alpha) {
  const im = ART[name];
  if (!im || typeof document === "undefined") return false;
  let c = WHITE[name];
  if (!c) {
    c = WHITE[name] = document.createElement("canvas");
    c.width = im.width;
    c.height = im.height;
    const g = c.getContext("2d");
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = "#fff";
    g.fillRect(0, 0, c.width, c.height);
  }
  const w = (h * im.width) / im.height;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(c, x - w / 2, footY - h, w, h);
  ctx.restore();
  return true;
}

// その場の光の色を、人や物にかける（夜の町・ろうそくの部屋）。base＝掛け合わせる色 "r,g,b"、near＝灯の近さ（1で昼の色のまま）
// 色をかけた絵は、1つにつき1回だけ作って取っておく
let shade = null;
export function setShade(base, near = 0) {
  shade = base ? { base, near } : null;
}
export const KAGE_IRO = "26,12,34"; // 長い影の色
// いまの光の色（karada.js・noteki.js が使う）。無ければ null
export const shadeNow = () => shade && { rgb: shade.base.split(",").map((v) => v / 255), near: shade.near, kage: shade.base === KAGE_IRO };
const SHADED = new Map();
function shaded(name, im, base) {
  const key = name + "|" + base;
  let c = SHADED.get(key);
  if (c) return c;
  if (SHADED.size > 70) SHADED.delete(SHADED.keys().next().value);
  c = document.createElement("canvas");
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext("2d");
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = "multiply";
  g.fillStyle = `rgb(${base})`;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = "destination-in";
  g.drawImage(im, 0, 0);
  SHADED.set(key, c);
  return c;
}
// 絵を1枚置く。put(絵) に、実際の drawImage を渡す
export function layLit(ctx, name, im, put) {
  if (!shade || typeof document === "undefined") return put(im);
  if (shade.near < 0.98) put(shaded(name, im, shade.base));
  if (shade.near > 0.02) {
    const a = ctx.globalAlpha;
    ctx.globalAlpha = a * Math.min(1, shade.near);
    put(im);
    ctx.globalAlpha = a;
  }
}

// 会話で身ぶりをしている人は、ここから hito.js が描く（描いたら true）
let hito = null;
export const setHito = (f) => { hito = f; };
export const miburiDe = (...a) => !!hito && hito(...a);

// 足もと (x, footY) に、高さ h で描く。描けたら true。puff＝息づかい（足もとを留めて、縦に少し伸ばす割合）
export function drawArt(ctx, name, x, footY, h, flip = false, puff = 0) {
  const im = ART[name];
  if (!im) return false;
  if (miburiDe(ctx, name, 0, x, footY, h, flip, puff, (X, Y) => drawArt(ctx, name, X, Y, h, flip, puff))) return true;
  const w = (h * im.width) / im.height;
  h *= 1 + puff;
  if (flip) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    layLit(ctx, name, im, (q) => ctx.drawImage(q, -w / 2, footY - h, w, h));
    ctx.restore();
  } else layLit(ctx, name, im, (q) => ctx.drawImage(q, x - w / 2, footY - h, w, h));
  return true;
}
