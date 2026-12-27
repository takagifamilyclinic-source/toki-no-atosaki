// 台本を、読める文のまま書くための小さな読み手（終章で使う）。
//   名前「せりふ」       せりふ
//   名前（悲）「せりふ」 表情つき（会話の顔。src/data/kao_na.js）
//   ・地の文             地の文（名札なし）
//   @flag x_a            命令。@goto 場面 x ／ @snd 名 ／ @bgm 名（@bgm だけなら場面の曲へもどす、null は無音）
//   ?a & !b  :  ;        分かれ道（:＝でなければ、;＝おわり）。条件は & か | のどちらか一方でつなぐ
//   ??問い  >札  ;       選択肢
//   +名                  2つめの引数で渡した、ほかの出来事の列をここへ入れる
//   #                    おぼえ書き（読まない）
const val = (v) => (/^[[{]/.test(v) ? JSON.parse(v) : v === "null" ? null : /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v);

export function cond(q) {
  q = q.trim();
  if (q.includes("|")) return { any: q.split("|").map(cond) };
  if (q.includes("&")) return { all: q.split("&").map(cond) };
  return q[0] === "!" ? { not: q.slice(1).trim() } : q;
}

export function T(text, parts = {}) {
  const root = [];
  const stack = [{ at: root }];
  const bad = (why, l) => {
    throw new Error("台本が読めない（" + why + "）: " + l);
  };
  for (const raw of text.split("\n")) {
    const l = raw.trim();
    if (!l || l[0] === "#") continue;
    const top = stack[stack.length - 1];
    if (l.startsWith("??")) {
      const c = ["choice", l.slice(2).trim(), []];
      top.at.push(c);
      stack.push({ pick: c, at: null });
    } else if (l[0] === "?") {
      const c = ["if", cond(l.slice(1)), [], []];
      top.at.push(c);
      stack.push({ fork: c, at: c[2] });
    } else if (l === ":") {
      if (!top.fork) bad("「:」の相手が無い", l);
      top.at = top.fork[3];
    } else if (l === ";") {
      if (stack.length < 2) bad("「;」が多い", l);
      stack.pop();
    } else if (l[0] === ">") {
      if (!top.pick) bad("「>」の問いが無い", l);
      const o = [l.slice(1).trim(), []];
      top.pick[2].push(o);
      top.at = o[1];
    } else if (!top.at) bad("札より先に文がある", l);
    else if (l[0] === "+") {
      if (!parts[l.slice(1)]) bad("その名の列が無い", l);
      top.at.push(...parts[l.slice(1)]);
    } else if (l[0] === "@") {
      const [name, ...a] = l.slice(1).split(/\s+/);
      top.at.push([name, ...a.map(val)]);
    } else if (l[0] === "・") top.at.push(["say", "", l.slice(1)]);
    else {
      const m = /^([^「」（）]+)(?:（([^（）]+)）)?「(.*)」$/.exec(l);
      if (!m) bad("形がちがう", l);
      top.at.push(m[2] ? ["say", m[1], m[3], m[2]] : ["say", m[1], m[3]]);
    }
  }
  if (stack.length !== 1) bad("閉じていない所がある", JSON.stringify(stack[stack.length - 1].fork || stack[stack.length - 1].pick).slice(0, 80));
  return root;
}
