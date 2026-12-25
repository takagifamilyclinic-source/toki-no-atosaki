// 終章の一枚絵を、ブラウザの中で描かせて、1枚の表にして撮る（時間は早送り）
// 使い方: node tools/ichimai.mjs <出力.jpg> '<仕事のJSON>'
// 仕事 = [[絵の名, [撮る秒…], [[秒, 文]…], {旗}]…]。続けて書いた絵は、つづきとして流す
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
  const O = await import("/src/opening.js");
  A.wantAll();
  A.want("npc_hakari");
  const need = [...A.LATER.filter((n) => /^(gt_|op_)/.test(n)), "npc_hakari"];
  for (let i = 0; i < 300 && !need.every((x) => A.ART[x]); i++) await new Promise((r) => setTimeout(r, 40));
  const miss = need.filter((x) => !A.ART[x]);
  if (miss.length) console.error("届かない " + miss.join());
  const g = document.querySelector("#c").getContext("2d");
  const n = jobs.reduce((s, j) => s + j[1].length, 0);
  const W = 1280 / cols, H = W * 0.5625;
  const sheet = document.createElement("canvas");
  sheet.width = 1280;
  sheet.height = Math.ceil(n / cols) * H;
  const q = sheet.getContext("2d");
  let t = 3, i = 0, slow = 0, count = 0;
  for (const [name, at, says = [], flags = {}] of jobs) {
    const t0 = t;
    let text = "", view = null;
    for (const s of at) {
      while (t - t0 < s) {
        for (const v of says) if (t - t0 >= v[0]) ((text = v[1]), (view = v));
        const a = performance.now();
        O.drawMovie(g, name, t, text, flags, view);
        slow += performance.now() - a;
        t += 1 / 30;
        if (++count % 3 === 0) await new Promise(requestAnimationFrame); // 命令をためこまない
      }
      q.drawImage(g.canvas, (i % cols) * W, Math.floor(i / cols) * H, W, H);
      q.font = "bold 15px sans-serif";
      q.lineWidth = 4;
      q.strokeStyle = "#000";
      q.fillStyle = "#ffe08a";
      const lab = name + " " + s + "秒 " + text.slice(0, 18);
      q.strokeText(lab, (i % cols) * W + 8, Math.floor(i / cols) * H + 18);
      q.fillText(lab, (i % cols) * W + 8, Math.floor(i / cols) * H + 18);
      i++;
    }
  }
  console.error("1こま平均 " + (slow / count).toFixed(1) + "ms（命令を出すまで）");
  return sheet.toDataURL("image/jpeg", 0.9);
}, [JSON.parse(jobs), Number(cols)]);
fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
await b.close();
