// 絵の読み込み。assets/ に置いた絵だけを HAVE に書く（無い名前を読みに行かない）。
// 絵が無いあいだは、呼んだ側が仮の形を描く。
export const HAVE = [
  "hero_nagi",
  "hero_sayo",
  "hero_hayase",
  "foe_sunahami",
  "foe_kagehami",
  "foe_fujihami",
  "foe_yuhami",
  "foe_yobihami",
  "foe_tsubohami",
  "foe_shinhami",
  "foe_yodomi",
  "foe_koborebi",
  "foe_scout",
  "foe_yumimochi",
  "foe_tatemochi",
  "foe_kosyu",
  "foe_kogashira",
  "foe_isogani",
  "foe_arashidori",
  "foe_togeuo",
];

const ART = {};

export function loadArt() {
  if (typeof Image === "undefined") return;
  for (const name of HAVE) {
    const im = new Image();
    im.onload = () => {
      ART[name] = im;
    };
    im.src = "./assets/" + name + ".png";
  }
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
