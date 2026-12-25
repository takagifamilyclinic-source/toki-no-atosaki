// 一拍（石を割る・糸の根を斬る）の画面を、決めた瞬間だけ描かせて、1枚の表にして撮る
// 使い方: node tools/ippaku.mjs <出力.jpg> '[["ishi","wait",500],["ishi","hit",140]…]' [列=2]   （[どちら, 段, その段に入ってからのミリ秒]）
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { chromium } = createRequire(path.join(os.homedir(), "pw-webkit-check/package.json"))("playwright");
const root = path.resolve(import.meta.dirname, "..");
const [out, jobs, cols = "2"] = process.argv.slice(2);
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
pg.on("pageerror", (e) => console.log("例外", e.message, (e.stack || "").split("\n")[1] || ""));
pg.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/look") return r.fulfill({ contentType: "text/html", body: '<body style="margin:0;background:#000"><canvas id="c" width="1280" height="720"></canvas>' });
  const f = path.join(root, p);
  if (!fs.existsSync(f)) console.log("無い", p);
  fs.existsSync(f) ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
});
await pg.goto("https://ev.test/look");
const url = await pg.evaluate(async ([jobs, cols]) => {
  const A = await import("/src/art.js");
  const { createBeat } = await import("/src/beat.js");
  const need = ["bg_hillcellar_now", "op_nodo", "gt_ude", "gt_tsuchi", "gt_nomi"];
  need.forEach(A.want);
  for (let i = 0; i < 300 && !need.every((x) => A.ART[x]); i++) await new Promise((r) => setTimeout(r, 40));
  const miss = need.filter((x) => !A.ART[x]);
  if (miss.length) console.error("届かない " + miss.join());
  const g = document.querySelector("#c").getContext("2d");
  const W = 1280 / cols, H = W * 0.5625;
  const sheet = document.createElement("canvas");
  sheet.width = 1280;
  sheet.height = Math.ceil(jobs.length / cols) * H;
  const q = sheet.getContext("2d");
  jobs.forEach(([id, phase, ms], i) => {
    const bt = createBeat(id, { snd() {}, rng: () => 0.5 });
    bt.phase = phase;
    bt.t = ms;
    if (id === "ne" && phase === "wait") bt.update(1);
    bt.draw(g, 3 + ms / 1000);
    q.drawImage(g.canvas, (i % cols) * W, Math.floor(i / cols) * H, W, H);
    q.font = "bold 15px sans-serif";
    q.fillStyle = "#ffe08a";
    q.fillText(`${id} ${phase} ${ms}`, (i % cols) * W + 8, Math.floor(i / cols) * H + 18);
  });
  return sheet.toDataURL("image/jpeg", 0.92);
}, [JSON.parse(jobs), Number(cols)]);
fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
await b.close();
