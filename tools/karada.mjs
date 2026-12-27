// 敵のしぐさを、1体1列の絵にして確かめる。使い方: node tools/karada.mjs 出力.jpg 名前,名前… [1まいの幅=300] [gyou=待つ,構え,…|koma:手]
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [out, names, haba = "300", gyou = ""] = process.argv.slice(2);
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const b = await hiraku();
const pg = await b.newPage();
pg.on("pageerror", (e) => console.log("例外", e.message));
pg.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/look") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  const f = path.join(root, p);
  fs.existsSync(f) ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
});
await pg.goto("https://ev.test/look");
const url = await pg.evaluate(async ([names, S, gyou]) => {
  const A = await import("/src/art.js"), K = await import("/src/karada.js"), G = await import("/src/shigusa.js");
  const { ART_H } = await import("/src/data/takasa.js");
  const list = names.split(",");
  for (const n of list) {
    const im = new Image();
    im.src = "/assets/foe_" + n + ".webp";
    await im.decode().catch(() => console.error("絵が無い " + n));
    A.ART["foe_" + n] = im;
  }
  const te = (kind) => (t) => ({ te: { kind, t } });
  const RETSU = {
    待つ: [[0.9, {}]], 待つ2: [[1.75, {}]], 構え: [[0.6, { kamae: 1 }]],
    打つ60: [[0.5, { kamae: 1 }], ["te", "hit", 70]], 当たり: [[0.5, { kamae: 1 }], ["te", "hit", 130]], 戻り: [[0.5, { kamae: 1 }], ["te", "hit", 330]],
    ため: [[1.1, { tame: true }]], 特大: [[1.0, { tame: true }], ["te", "big", 180]],
    全体: [[0.4, { kamae: 1 }], ["te", "all", 130]], 全体2: [[0.4, { kamae: 1 }], ["te", "all", 250]],
    唱える: [[0.4, {}], ["te", "cast", 300]], 打たれ: [[0.7, {}], ["hit"], [0.06, {}]], 歩く: [[0.62, { aruku: 1 }]], 歩く2: [[0.85, { aruku: 1 }]],
    消える: [[0.5, {}], ["kie", 0.35]], 消える2: [[0.5, {}], ["kie", 0.65]],
  };
  let cols = gyou ? gyou.split("_") : Object.keys(RETSU);
  if (cols[0].startsWith("koma")) { const [, kind, n = 10, to = 700] = cols[0].split("-"); cols = Array.from({ length: +n }, (_, i) => { const ms = Math.round((i * to) / (n - 1)); RETSU[kind + ms] = kind === "idle" ? [[0.4 + ms / 1000, {}]] : [[0.4, { kamae: 1 }], ["te", kind, ms]]; return kind + ms; }); }
  const c = document.createElement("canvas"), H = Math.round(S * 0.86);
  c.width = cols.length * S; c.height = list.length * H;
  const g = c.getContext("2d");
  g.fillStyle = "#8fa0ae"; g.fillRect(0, 0, c.width, c.height);
  list.forEach((n, i) => cols.forEach((col, j) => {
    const big = (ART_H[n] || 150) > 215, h = big ? S * 0.58 : S * 0.56, z = h / (ART_H[n] || 150);
    const b = K.karada(n, 0);
    let kie = 0;
    const q = (o) => ({ ...o, high: ART_H[n] || 150, reach: 30 });
    for (const st of RETSU[col]) {
      if (st[0] === "te") for (let t = 0; t <= st[2]; t += 10) G.susumeru(b.g, q(te(st[1])(t)), 0.01);
      else if (st[0] === "hit") G.utareru(b.g);
      else if (st[0] === "kie") kie = st[1];
      else for (let t = 0; t < st[0]; t += 0.016) G.susumeru(b.g, q(st[1]), 0.016);
    }
    const x = j * S + S * 0.56, y = i * H + H * 0.86;
    g.save();
    g.beginPath(); g.rect(j * S, i * H, S, H); g.clip();
    g.strokeStyle = "rgba(255,255,255,.3)"; g.beginPath(); g.moveTo(j * S, y); g.lineTo(j * S + S, y); g.stroke();
    g.fillStyle = "rgba(10,12,28,.28)"; g.beginPath(); g.ellipse(x + b.g.zen.dx * z, y, h * 0.36, h * 0.07, 0, 0, 7); g.fill();
    const ok = K.yoi(g, [{ b, h, kie, tasu: b.g.C > 0.05 ? [1, 0.3, 0.1, 0.09 * b.g.C] : null }]);
    if (!ok) console.error("描けない " + n);
    const X = x + b.g.zen.dx * z, Y = y + b.g.zen.dy * z;
    K.oku(g, b, X, Y);
    if (!kie) { K.tsuru(g, b, X, Y); K.tomosu(g, b, X, Y); }
    g.restore();
    g.fillStyle = "#fff"; g.font = "bold 14px sans-serif"; g.fillText((j ? "" : n + " ") + col, j * S + 5, i * H + 16);
  }));
  return c.toDataURL("image/jpeg", 0.9);
}, [names, +haba, gyou]);
fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
console.log("できた", out);
await b.close();
