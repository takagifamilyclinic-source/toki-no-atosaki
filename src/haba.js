// 画面の幅。文字・ボタン・人の居場所は、どの画面でも 1280×720 の枠で考える。
// 横に長いスマホでは、枠の左右に OX ずつ広げて、背景だけを画面のはしまで描く（左右の黒い余りを無くす）。
// 描く紙の原点は枠の左上。だから、広げた所は x が -OX〜0 と 1280〜1280+OX になる。
const W = 1280;
const H = 720;
export const HABA_MAX = 160; // 片側に広げられる長さ。背景の絵が1600なので、ここまで
export let OX = 0;
export let HL = 0; // 左右のはしのボタンを、外へ寄せる長さ（切り欠きと角の丸みの分は寄せない）

// w・h＝窓の大きさ、inset＝切り欠きのための余白（どれもCSSの点）
export function hakaru(w, h, inset = 0) {
  const ox = Math.max(0, Math.min(HABA_MAX, Math.floor(((w * H) / h - W) / 2)));
  const scale = Math.min(w / (W + 2 * ox), h / H);
  const soto = (w - (W + 2 * ox) * scale) / 2; // それでも残る余り
  return { OX: ox, HL: Math.max(0, Math.min(ox, Math.floor(ox - Math.max(0, inset - soto) / scale))), scale };
}
export function setHaba(w, h, inset = 0) {
  const q = hakaru(w, h, inset);
  OX = q.OX;
  HL = q.HL;
  return q;
}

// 寄って見せる絵（名前の流れ）では、枠の外がほとんど映らない。そのあいだだけ、広げる長さを替える
export function kari(ox, fn) {
  const o = OX;
  OX = ox;
  try {
    return fn();
  } finally {
    OX = o;
  }
}
// 端から端まで塗る（ゆれる画面でも、はしが空かないように20ずつ余分に）
export const nuru = (ctx, y = 0, h = H) => ctx.fillRect(-OX - 20, y, W + 2 * OX + 40, h);

// 絵を横の帯に分けて描く時は、帯の境目を、画面の点の境目に合わせる（合わせないと、帯と帯のあいだに細い線が出る）。
// かえり値＝たての位置を合わせる関数
export function sen(ctx) {
  const m = ctx.getTransform();
  const d = m.d || 1;
  return (y) => (Math.round(y * d + m.f) - m.f) / d;
}

// 枠の中だけに描いた絵（全体図・一枚絵など）の外がわを、絵のはしを折り返してうめる。外へ行くほど、ぼけて暗い。
// haba＝画面のはしから、絵のはしまで。kage＝暗くする強さ。
// tsugi＝"nijimi" 折り返した絵を、だんだんぼかす（hayasa＝どこでぼけきるか。はしに字がある絵は小さく）／"kami" はしの色をのばす（紙）
const ko = [];
const tane = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
export function fuchi(ctx, { kage = 0.5, haba = OX, tsugi = "nijimi", hayasa = 0.7 } = {}) {
  if (haba < 1) return;
  const el = ctx.canvas;
  const hh = el.height;
  const n = Math.ceil((haba * hh) / H) + 2; // 折り返す所は、絵のはしより少し内がわ（はしの点は、外の色がまじっている）
  const w = 28;
  const h = 144;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  for (const i of [0, 1]) {
    // ここから先は、画面のはしから測る。i＝1（右）は、裏返して同じ向きで考える：x＝0 が画面のはし、n が絵のはし
    const moto = i ? el.width - 2 * n : n;
    if (tsugi === "kami") {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(el, i ? el.width - n - 3 : n + 1, 0, 2, hh, i ? el.width - n - 1 : 0, 0, n + 1, hh);
    } else {
      const [a, b] = (ko[i] ||= [tane(w * 2, h * 2), tane(w, h)]);
      const p = a.getContext("2d");
      const q = b.getContext("2d");
      p.imageSmoothingQuality = q.imageSmoothingQuality = "high";
      p.drawImage(el, moto, 0, n, hh, 0, 0, w * 2, h * 2);
      // 少しずつずらして重ねて、ぼかす
      q.globalCompositeOperation = "source-over";
      let k = 0;
      for (const dx of [0, -2.4, 2.4]) for (const dy of [0, -2.4, 2.4]) {
        q.globalAlpha = 1 / ++k;
        q.drawImage(a, dx - 3, dy - 3, w + 6, h + 6);
      }
      // 絵のはしの側は、うすく
      const g = q.createLinearGradient(i ? w : 0, 0, i ? 0 : w, 0);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(hayasa, "#000");
      q.globalAlpha = 1;
      q.globalCompositeOperation = "destination-in";
      q.fillStyle = g;
      q.fillRect(0, 0, w, h);
      ctx.setTransform(-1, 0, 0, 1, i ? el.width : n, 0);
      ctx.drawImage(el, moto, 0, n, hh, 0, 0, n, hh);
      ctx.drawImage(b, 0, 0, n, hh);
    }
    ctx.setTransform(i ? -1 : 1, 0, 0, 1, i ? el.width : 0, 0);
    const g = ctx.createLinearGradient(n, 0, 0, 0);
    g.addColorStop(0, "rgba(5,7,13,0)");
    g.addColorStop(1, `rgba(5,7,13,${kage})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, hh);
  }
  ctx.restore();
}

// 上から見た図（全体図・内海の図）の外がわ。折り返しただけでは左右対称が目につくので、ぼかした上に、はしへ雲をかける。
// 雲は、空から見た雲海。大小のむらを重ねて作り、外へ行くほど厚い。左上からの光で、もり上がりを付ける。
const KW = 150; // 雲の絵の大きさ。たては、つながっている
const KH = 400;
const TEN = 2; // 雲の絵の1つの点を、画面のいくつに広げるか
const kumoE = new Map();
function kumoTane(iro) {
  const key = iro.join("/");
  if (kumoE.has(key)) return kumoE.get(key);
  const r = (x, y) => {
    const v = Math.sin(x * 127.1 + y * 311.7 + 11.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const S = (u) => u * u * (3 - 2 * u);
  // むら：目の細かさを変えて5枚重ねる
  const mura = new Float32Array(KW * KH);
  let oomi = 0;
  for (const [me, o] of [[40, 1], [20, 0.55], [10, 0.3], [5, 0.15], [2.5, 0.07]]) {
    oomi += o;
    const n = KH / me;
    for (let y = 0; y < KH; y++) {
      const fy = y / me;
      const j = Math.floor(fy);
      const v = S(fy - j);
      for (let x = 0; x < KW; x++) {
        const fx = x / me;
        const i = Math.floor(fx);
        const u = S(fx - i);
        const a = r(i + me * 7, j % n);
        const b = r(i + 1 + me * 7, j % n);
        const c = r(i + me * 7, (j + 1) % n);
        const d = r(i + 1 + me * 7, (j + 1) % n);
        mura[y * KW + x] += o * (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v);
      }
    }
  }
  const at = (x, y) => mura[((y + KH) % KH) * KW + Math.max(0, Math.min(KW - 1, x))] / oomi;
  const c = tane(KW, KH);
  const q = c.getContext("2d");
  const g = q.createImageData(KW, KH);
  for (let y = 0; y < KH; y++)
    for (let x = 0; x < KW; x++) {
      const soto = 1 - x / KW; // 1＝画面のはし、0＝絵の内がわ
      const m = at(x, y);
      const a = Math.max(0, Math.min(1, (m - 0.5) * 3.4 + (soto - 0.42) * 3.1));
      const hi = Math.max(0, Math.min(1, 0.55 + (at(x + 2, y + 3) - at(x - 2, y - 3)) * -4.2 + (m - 0.5) * 0.9));
      const k = (y * KW + x) * 4;
      for (let e = 0; e < 3; e++) g.data[k + e] = iro[1][e] + (iro[0][e] - iro[1][e]) * hi;
      g.data[k + 3] = 255 * a * a * (3 - 2 * a) * Math.min(1, (KW - x) / 14);
    }
  q.putImageData(g, 0, 0);
  kumoE.set(key, c);
  return c;
}
const HIRU = [[250, 252, 254], [160, 182, 205]]; // 明るい所・かげ
export const SUNA = [[150, 104, 90], [66, 41, 46]]; // 暮れ残りの砂ぼこり
const chizu = new WeakMap(); // 図ごとの、はしをぼかした絵（左・右）
// kiru＝図の上と下で、使わない行の数
export function kumo(ctx, t, im, iro = HIRU, kiru = 0) {
  if (OX < 1) return;
  let soto = chizu.get(im);
  if (!soto || soto.ox !== OX) {
    // 絵のはしは、はっきり折り返して続け（つぎ目が出ない）、すぐにぼかす
    const w = (im.width * OX) / W;
    soto = { ox: OX, e: [0, 1].map((i) => {
      const [c, boke, chiisai] = [tane(OX, H), tane(OX, H), tane(22, 90)];
      const [q, p, o] = [c, boke, chiisai].map((v) => v.getContext("2d"));
      q.imageSmoothingQuality = p.imageSmoothingQuality = o.imageSmoothingQuality = "high";
      const x = i ? im.width - w : 0;
      q.drawImage(im, x, kiru, w, im.height - 2 * kiru, 0, 0, OX, H);
      o.drawImage(im, x, kiru, w, im.height - 2 * kiru, 0, 0, 22, 90);
      p.drawImage(chiisai, 0, 0, OX, H);
      const g = p.createLinearGradient(i ? OX : 0, 0, i ? 0 : OX, 0);
      g.addColorStop(0, "rgba(0,0,0,0)");
      g.addColorStop(0.3, "#000");
      p.globalCompositeOperation = "destination-in";
      p.fillStyle = g;
      p.fillRect(0, 0, OX, H);
      q.drawImage(boke, 0, 0);
      return c;
    }) };
    chizu.set(im, soto);
  }
  const c = kumoTane(iro);
  const tate = sen(ctx);
  const usui = iro[0].map((v, i) => Math.round((v + iro[1][i]) / 2)).join(",");
  for (const i of [0, 1]) {
    ctx.save();
    // どちらの側も「絵のはしが x=0、外が左」として描く（右は、裏返しておく）
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    if (i) {
      ctx.translate(W, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(soto.e[1], -OX, 0, OX + 1, H); // 1つ重ねて、すきまの線を出さない
    } else {
      ctx.save();
      ctx.scale(-1, 1);
      ctx.drawImage(soto.e[0], -1, 0, OX + 1, H);
      ctx.restore();
    }
    // 雲の下の、うすいもや
    const g = ctx.createLinearGradient(-OX, 0, 60, 0);
    g.addColorStop(0, `rgba(${usui},0.7)`);
    g.addColorStop(OX / (OX + 60), `rgba(${usui},0.34)`);
    g.addColorStop(1, `rgba(${usui},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(-OX - 20, 0, OX + 80, H);
    // 奥と手前の2枚が、ちがう速さで流れる
    const w = KW * TEN;
    const h = KH * TEN;
    const x0 = 146 - w; // 雲の先は、絵の内がわへ少しだけ
    for (const [v, a, dx, ue] of [[4, 0.7, 0, 300], [-2.4, 0.95, -40, 0]]) {
      const y = (((t * v + ue + i * 430) % h) + h) % h;
      ctx.globalAlpha = a;
      for (let k = y - h; k < H; k += h) {
        const y0 = tate(k);
        ctx.drawImage(c, x0 + dx, y0, w, tate(k + h) - y0);
      }
    }
    ctx.restore();
  }
}
