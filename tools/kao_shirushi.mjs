// 台本のせりふに、会話の顔の表情（漢字1字）を書きこむ・見る。
// 使い方: node tools/kao_shirushi.mjs miru src/data/ch1.js [はじめ-おわり]   … 番号・今のしるし・話し手・せりふ
//         node tools/kao_shirushi.mjs kaku src/data/ch1.js "12悲 13笑 15-"    … 番号のせりふに書く（- は消す。13悲:kane は、ほかの姿）
//   しるしは src/data/kao.js の KAO（笑 喜 怒 叫 驚 悲 伏 閉 困 焦 決 不 呆）と「無」（顔を出さない）
import fs from "node:fs";
import { KAO } from "../src/data/kao.js";
import { NA } from "../src/data/kao_na.js";

// src の "[" から、対になる "]" まで読み、いちばん外のコンマで分ける
function wakeru(s, i) {
  let d = 0, q = "", part = i + 1;
  const parts = [];
  for (let k = i; k < s.length; k++) {
    const c = s[k];
    if (q) { if (c === "\\") k++; else if (c === q) q = ""; continue; }
    if (c === '"' || c === "'" || c === "`") q = c;
    else if ("[({".includes(c)) d++;
    else if ("])}".includes(c)) { if (--d === 0) { if (s.slice(part, k).trim()) parts.push([part, k]); return { parts, end: k + 1 }; } }
    else if (c === "," && d === 1) { parts.push([part, k]); part = k + 1; }
  }
  throw new Error("閉じていない: " + s.slice(i, i + 60));
}
// 中身のある所だけに、範囲をせばめる
const kiru = (s, [a, b]) => { while (/\s/.test(s[a])) a++; while (/\s/.test(s[b - 1])) b--; return [a, b]; };

export function yomu(s) {
  const na = Object.fromEntries([...s.matchAll(/const (\w+) = "([^"]*)";/g)].map((m) => [m[1], m[2]]));
  const L = [];
  for (const m of s.matchAll(/\[\s*"say",/g)) {
    const { parts, end } = wakeru(s, m.index);
    if (parts.length < 3) continue;
    const [, w, t, r] = parts.map((p) => kiru(s, p));
    const who = s[w[0]] === '"' ? s.slice(w[0] + 1, w[1] - 1) : na[s.slice(...w)] ?? s.slice(...w);
    L.push({ at: m.index, end, who, text: s.slice(...t), t, r, iro: r ? s.slice(r[0] + 1, r[1] - 1) : "", kata: "js" });
  }
  // daihon.js の書き方：名前「せりふ」／名前（悲）「せりふ」
  for (const m of s.matchAll(/^([ \t]*)([^\s「」（）#・@?>;:+"'`,[\]{}=/][^「」（）"'`,[\]{}=]*)(?:（([^（）]*)）)?「(.*)」[ \t]*$/gm)) {
    const a = m.index + m[1].length;
    L.push({ at: m.index, end: m.index + m[0].length, who: m[2], text: m[4], t: null, r: null, na: [a, a + m[2].length + (m[3] !== undefined ? m[3].length + 2 : 0)], iro: m[3] || "", kata: "daihon" });
  }
  for (const m of s.matchAll(/^[ \t]*・(.*)$/gm)) L.push({ at: m.index, end: m.index + m[0].length, who: "", text: m[1], iro: "", kata: "daihon" });
  L.sort((a, b) => a.at - b.at);
  return L;
}

const [how, file, arg] = process.argv.slice(2);
if (how === "miru") {
  const s = fs.readFileSync(file, "utf8"), L = yomu(s);
  const [a, b] = (arg || "0-99999").split("-").map(Number);
  // あいだにある見出し（出来事の名・一枚絵・場面・選択肢）も出す
  let p = a ? L[a - 1].end : 0;
  L.forEach((v, n) => {
    if (n < a || n > b) return;
    for (const l of s.slice(p, v.at).split("\n")) {
      const m = /^ {2}"?(\w+)"?: (?:\[|T\(|\()/.exec(l) || /^(?:export )?(?:const|function) (\w+)/.exec(l);
      if (m) console.log("■" + m[1]);
      const k = /\["(pic|goto|battle|choice|if|flag)", ?(.{0,46})/.exec(l) || /^\s*(@(?:pic|goto|battle)|\?\??|:|;|>)(.{0,46})/.exec(l);
      if (k && !/flag/.test(k[1])) console.log("   <" + k[1] + " " + k[2] + ">");
    }
    p = v.end;
    const t = v.text.replace(/^"|"$/g, "");
    if (!v.who) console.log("   ・" + (t.length > 64 ? t.slice(0, 62) + "…" : t));
    else console.log(n + (v.iro ? "[" + v.iro + "]" : "") + " " + v.who + (NA[v.who] ? "" : "（顔なし）") + "「" + t + "」");
  });
} else if (how === "kaku") {
  let s = fs.readFileSync(file, "utf8");
  const L = yomu(s), W = [];
  for (const w of arg.trim().split(/\s+/)) {
    const m = /^(\d+)(.*)$/.exec(w), v = L[+m[1]], iro = m[2] === "-" ? "" : m[2];
    if (!v || !v.who) throw new Error("せりふでない: " + w);
    if (!(iro.split(":")[0] in KAO) && iro !== "無") throw new Error("無い表情: " + w);
    if (!NA[v.who] && iro) throw new Error("顔の無い人: " + w + " " + v.who);
    W.push([v, iro]);
  }
  W.sort((a, b) => b[0].at - a[0].at); // うしろから書きかえる
  for (const [v, iro] of W) {
    if (v.kata === "daihon") s = s.slice(0, v.na[0]) + v.who + (iro ? "（" + iro + "）" : "") + s.slice(v.na[1]);
    else {
      const e = v.r ? v.r[1] : v.t[1];
      const gyo = /^,?\n(\s*)\]/.exec(s.slice(e)); // 1つずつ改行してある書き方
      const mae = s.slice(0, v.t[1]);
      const hiki = /\n(\s*)[^\n]*$/.exec(s.slice(0, v.t[0] + 1));
      s = mae + (iro ? (gyo ? ",\n" + hiki[1] : ", ") + JSON.stringify(iro) : "") + s.slice(e);
    }
  }
  fs.writeFileSync(file, s);
  console.log(file.split("/").pop(), W.length + "行");
}
