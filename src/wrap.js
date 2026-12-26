// せりふを、意味の切れ目で折る。どの端末でも同じ所で折れるように、辞書は使わず、字の種類だけで決める。
// 選ぶ順：文の終わり → 読点 → かなから漢字・カタカナへ変わる所（文節の頭）→ それ以外。
// 最後の行が1〜2字だけにならないようにもする。
const NO_HEAD = "。、」』）！？…‥ー〜～・々ゃゅょぁぃぅぇぉっャュョァィゥェォッ"; // 行の頭に置かない字
const NO_TAIL = "「『（"; // 行の終わりに置かない字
const HANG = "。、」』"; // 1字だけなら、右へはみ出してよい字
const NG = 1e6;

const kind = (c) =>
  !c
    ? ""
    : /[\u3041-\u309f]/.test(c)
      ? "h"
      : /[\u30a0-\u30ff]/.test(c)
        ? "k"
        : /[0-9０-９]/.test(c)
          ? "d"
          : /[\u4e00-\u9fff々]/.test(c)
            ? "c"
            : "o";

// cs の i 字目の前で折る時の、まずさ（0 がいちばん良い）
export function breakCost(cs, i) {
  const a = cs[i - 1];
  const b = cs[i];
  if (!a || !b) return 0;
  if (NO_HEAD.includes(b) || NO_TAIL.includes(a)) return NG;
  if (a === "　") return 0;
  if (b === "　") return NG;
  if ("。！？".includes(a)) return 0;
  if (a === "…") {
    // 文の頭の「……」は、うしろの言葉につく
    let j = i - 1;
    while (j > 0 && cs[j - 1] === "…") j--;
    return j === 0 || "。！？　「『」』".includes(cs[j - 1]) ? 500 : 8;
  }
  if (a === "、") return 8;
  if (a === "」" || a === "』") return kind(b) === "h" ? 260 : 12;
  if (b === "「" || b === "『") return a === "の" || kind(a) !== "h" ? 40 : 16;
  const x = kind(a);
  const y = kind(b);
  if (x === "d") return 900;
  if (x === "h" && (y === "c" || y === "k" || y === "d")) {
    // 「お父さん」「ご飯」の頭では折らない
    if ((a === "お" || a === "ご") && kind(cs[i - 2]) !== "h") return 700;
    if (a === "お") return 200;
    // 「取り出す」「引っ張る」のような、くっついた言葉は、なるべく折らない
    if ("りしきみちいびぎえけせれめべげっ".includes(a) && y === "c") return 95;
    return 30;
  }
  if (x === "h") {
    if (y !== "h") return 60;
    if (a === "を") return 34;
    if ("はがにでもと".includes(a) && kind(cs[i - 2]) !== "h") return 80;
    return 260;
  }
  if (x === y) return 700; // 漢字の言葉・カタカナの名の途中
  if (y === "h") return 600; // 送りがな・助詞の前
  return 220;
}

// text を maxW に収まるように折る。measure(文)＝幅。行の数は max まで。
// omo を大きくすると、句読点でない所で折るのを、そのぶん嫌がる（行が増えてもよい所で使う）
export function wrapText(text, measure, maxW, max = 3, omo = 1) {
  const cs = [...text];
  const n = cs.length;
  if (!n) return [];
  if (measure(text) <= maxW) return [text];
  const px = [0]; // 頭からの幅
  for (let i = 0; i < n; i++) px.push(px[i] + measure(cs[i]));
  const em = px[n] / n;
  const room = (from, to) => {
    // 行の終わりの句読点は、1字だけ、はみ出してよい
    const w = px[to] - px[from];
    return HANG.includes(cs[to - 1]) ? w - Math.min(34, px[to] - px[to - 1]) : w;
  };
  // best[l][i]＝l 行で i 字目までを収めた時の、いちばん良い点と、その行の頭
  const best = Array.from({ length: max + 1 }, () => new Array(n + 1).fill(null));
  best[0][0] = { c: 0, from: -1 };
  for (let l = 1; l <= max; l++)
    for (let i = 1; i <= n; i++) {
      const end = i === n;
      let cut = end ? 0 : breakCost(cs, i);
      if (cut >= NG) continue;
      if (!"。、".includes(cs[i - 1])) cut *= omo;
      for (let j = i - 1; j >= 0; j--) {
        const p = best[l - 1][j];
        const w = room(j, i);
        if (w > maxW) break;
        if (!p) continue;
        const fill = w / maxW;
        let c = p.c + cut + 130;
        if (!end) c += 200 * (1 - fill) ** 2;
        else if (l > 1) {
          const m = (px[i] - px[j]) / em;
          if (m < 5) c += 420;
          else if (m < 9) c += 60;
        }
        if (!best[l][i] || c < best[l][i].c) best[l][i] = { c, from: j };
      }
    }
  let l = 0;
  for (let k = 1; k <= max; k++)
    if (best[k][n] && (!l || best[k][n].c < best[l][n].c)) l = k;
  if (!l) return greedy(cs, px, maxW);
  const lines = [];
  for (let i = n; l > 0; l--) {
    const { from } = best[l][i];
    lines.unshift(cs.slice(from, i).join(""));
    i = from;
  }
  return lines;
}

// 長すぎて収まらない時だけ：幅いっぱいで折る
function greedy(cs, px, maxW) {
  const lines = [];
  let from = 0;
  for (let i = 1; i <= cs.length; i++)
    if (i === cs.length || px[i + 1] - px[from] > maxW) {
      lines.push(cs.slice(from, i).join(""));
      from = i;
    }
  return lines;
}
