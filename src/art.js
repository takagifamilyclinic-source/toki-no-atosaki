// 絵の読み込み。assets/ に置いた絵だけを HAVE に書く（無い名前を読みに行かない）。
// 絵が無いあいだは、呼んだ側が仮の形を描く。
export const HAVE = [
  "bg_cave",
  "bg_cellar",
  "bg_dusk",
  "bg_hill_now",
  "bg_hill_past",
  "bg_home",
  "bg_iso",
  "bg_port_now",
  "bg_port_past",
  "bg_shrine",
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
  "npc_mother",
  "npc_shop",
];

const ART = {};

export function loadArt() {
  if (typeof Image === "undefined") return;
  for (const name of HAVE) {
    const im = new Image();
    im.onload = () => {
      ART[name] = im;
    };
    im.src = "./assets/" + name + (name.startsWith("bg_") ? ".jpg" : ".png");
  }
}

// 場面の背景。絵の幅 1600（画面の単位）で、左右を鏡に返しながら並べる。描けたら true
// 絵の下3分の1が地面。画面では y=500 から下が地面になるよう、100 上へずらして描く
export function drawBg(ctx, name, cam) {
  const im = ART[name];
  if (!im) return false;
  const TW = 1600;
  const first = Math.floor(cam / TW);
  for (let k = first; k <= first + 1; k++) {
    const x = k * TW - cam;
    if (k % 2) {
      ctx.save();
      ctx.translate(x + TW, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(im, 0, -100, TW + 1, 900);
      ctx.restore();
    } else ctx.drawImage(im, x, -100, TW + 1, 900);
  }
  return true;
}

// 足もと (x, footY) に、高さ h で描く。描けたら true
export function drawArt(ctx, name, x, footY, h, flip = false) {
  const im = ART[name];
  if (!im) return false;
  const w = (h * im.width) / im.height;
  if (flip) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(im, -w / 2, footY - h, w, h);
    ctx.restore();
  } else ctx.drawImage(im, x - w / 2, footY - h, w, h);
  return true;
}
