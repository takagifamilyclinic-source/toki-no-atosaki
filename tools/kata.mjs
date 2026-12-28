// 人の絵に、体の形（miburi.js の KARA の数字）をそのまま当てて、並べて見る（しぐさの形を、目で選ぶため）
// 使い方: node tools/kata.mjs 出力.jpg 仕事.json　仕事＝{ px 1こまの大きさ, retsu 1段に何こま, okisa 切り出す大きさ, flip, cells: [[絵の名, 形, 見出し]…] }　形＝{ kubi: 5, … } か { shi: しぐさの名, u: 秒 } か { shigoto: 型の名, w: 秒 }
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), [out, inp] = process.argv.slice(2), J = JSON.parse(fs.readFileSync(inp));
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const b = await hiraku(), pg = await b.newPage();
pg.on("pageerror", (e) => console.log("例外", e.message));
pg.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname), f = path.join(root, p);
  if (p === "/look") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  fs.existsSync(f) ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
});
await pg.goto("https://ev.test/look");
const url = await pg.evaluate(async (J) => {
  const A = await import("/src/art.js"), K = await import("/src/karada.js"), M = await import("/src/miburi.js"), G = await import("/src/higoro.js");
  for (const n of new Set(J.cells.map((c) => c[0]))) {
    const im = new Image();
    im.src = "/assets/" + n + ".webp";
    await im.decode().catch(() => console.error("絵が無い " + n));
    A.ART[n] = im;
  }
  const P = J.px || 240, R = J.retsu || 8, c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = P * R;
  c.height = (P + 14) * Math.ceil(J.cells.length / R);
  g.fillStyle = J.iro || "#8d9aa3";
  g.fillRect(0, 0, c.width, c.height);
  J.cells.forEach(([name, v0, midashi], i) => {
    const m = K.motoOf(name), h = (P / (J.okisa || 1.15)) * 0.98, x = (i % R) * P + P / 2, y = Math.floor(i / R) * (P + 14) + P * 0.95, v = { ...M.KARA, ...(v0.shi ? G.S[v0.shi][1](v0.u) : v0.shigoto ? G.KATA[v0.shigoto].shigoto(v0.w) : v0) };
    const b = { name, g: M.newHone(m.r), s: 1, cel: null, cel0: m.cols > 1 ? 8 : 0 };
    M.kotsu(b.g, m.r, v, m.H, h);
    K.junbi(name, h, performance.now() + 4000);
    if (!K.yoi(g, [{ b, h }])) console.error("描けない " + name);
    g.save();
    g.beginPath(); g.rect((i % R) * P, Math.floor(i / R) * (P + 14), P, P); g.clip();
    K.oku(g, b, x, y + b.g.zen.dy, !!J.flip !== !!m.r.migi ? !!m.r.migi : false);
    g.restore();
    g.fillStyle = "#111"; g.font = "11px sans-serif"; g.fillText(midashi || JSON.stringify(v0).replace(/["{}]/g, ""), (i % R) * P + 3, Math.floor(i / R) * (P + 14) + P + 11);
  });
  return c.toDataURL("image/png");
}, J);
fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
console.log("できた", out);
await b.close();
