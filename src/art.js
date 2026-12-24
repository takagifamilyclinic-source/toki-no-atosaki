// 絵の読み込み。assets/ に置いた絵だけを HAVE に書く（無い名前を読みに行かない）。
// 絵が無いあいだは、呼んだ側が仮の形を描く。
import { DEPTHS } from "./data/depths.js";
import { flat, relief } from "./relief.js";

export const HAVE = [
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
  "bg_isodo_past",
  "bg_port_dusk",
  "bg_port_now",
  "bg_port_now_pile",
  "bg_port_past",
  "bg_shrine_now",
  "foe_arashidori",
  "foe_fujihami",
  "foe_isogani",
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
];

export const ART = {};

export function loadArt() {
  if (typeof Image === "undefined") return;
  for (const name of HAVE) {
    const im = new Image();
    im.onload = () => {
      ART[name] = im;
    };
    im.src =
      "./assets/" +
      name +
      (/^(bg_|op_|bk_|title)/.test(name) ? ".jpg" : /^(pc|st|at)_/.test(name) ? ".webp" : ".png");
  }
}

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
    d.dp.src = "./assets/dp_" + name + ".webp";
    d.bk.src = "./assets/bk_" + name + ".webp";
    DP.set(name, d);
  }
  return d.n === 2 ? d : null;
}
export function drawBg(ctx, name, cam, sceneW = 1280, t = 0) {
  flat();
  const real = ART[name] ? name : BORROW[name];
  const im = ART[real];
  if (!im) return false;
  const w = (im.width * 900) / im.height;
  // 絵が場面より短いときは、絵をゆっくり流して、端から端まで1枚でもたせる（くり返さない）
  const span = Math.max(1, sceneW - 1280);
  const k = w >= sceneW ? 1 : Math.max(0, w - 1280) / span;
  const x = -Math.max(0, Math.min(w - 1280, cam * k));
  const d = depthOf(real.slice(3));
  const cv = d && relief(im, d.dp, d.bk, w, -x, t, Math.min(1, (performance.now() - d.at) / 1000));
  if (cv) ctx.drawImage(cv, 0, 0, 1280, 800);
  else ctx.drawImage(im, x, -100, w, 900);
  return true;
}

// 画面いっぱいの一枚絵（はみ出す分は切る）。描けたら true
export function drawFull(ctx, name, t = 0) {
  const im = ART[name];
  if (!im) return false;
  const k =
    Math.max(1280 / im.width, 720 / im.height) *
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

// 足もと (x, footY) に、高さ h で描く。描けたら true。puff＝息づかい（足もとを留めて、縦に少し伸ばす割合）
export function drawArt(ctx, name, x, footY, h, flip = false, puff = 0) {
  const im = ART[name];
  if (!im) return false;
  const w = (h * im.width) / im.height;
  h *= 1 + puff;
  if (flip) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, footY - h, w, h);
    ctx.restore();
  } else ctx.drawImage(im, x - w / 2, footY - h, w, h);
  return true;
}
