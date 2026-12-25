// 名前の流れ（src/roll.js）を、ブラウザの中で決めた秒の所だけ描かせて、1枚の表にして撮る
// 使い方: node tools/nagare.mjs <出力.jpg> "秒,秒,…" [列の数=2] ['{"light":0,"waits":128,"flags":{…}}']
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { chromium } = createRequire(path.join(os.homedir(), "pw-webkit-check/package.json"))("playwright");
const root = path.resolve(import.meta.dirname, "..");
const [out, secs, cols = "2", st = "{}"] = process.argv.slice(2);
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
const url = await pg.evaluate(async ([secs, cols, st]) => {
  const A = await import("/src/art.js");
  const R = await import("/src/roll.js");
  const { newState } = await import("/src/state.js");
  const s = { ...newState(), waits: 128, light: 0, ...st };
  A.loadArt();
  A.wantAll();
  const names = [...new Set(R.ROLL_ART())];
  names.filter((n) => n.startsWith("bg_")).forEach(A.wantBg);
  for (let i = 0; i < 400 && R.rollMissing().length; i++) await new Promise((r) => setTimeout(r, 40));
  if (R.rollMissing().length) console.error("届かない " + R.rollMissing().join());
  await new Promise((r) => setTimeout(r, 2500));
  const roll = R.createRoll(s);
  const g = document.querySelector("#c").getContext("2d");
  const W = 1280 / cols, H = W * 0.5625;
  const sheet = document.createElement("canvas");
  sheet.width = 1280;
  sheet.height = Math.ceil(secs.length / cols) * H;
  const q = sheet.getContext("2d");
  let slow = 0, n = 0;
  for (let i = 0; i < secs.length; i++) {
    for (let k = 40; k >= 0; k--) {
      roll.T = secs[i] - k / 30;
      if (secs[i] >= 0 && roll.T < 0) roll.T = 0;
      const a = performance.now();
      roll.draw(g, 60 + secs[i] - k / 30);
      slow += performance.now() - a;
      if (++n % 3 === 0) await new Promise(requestAnimationFrame);
    }
    q.drawImage(g.canvas, (i % cols) * W, Math.floor(i / cols) * H, W, H);
    q.font = "bold 15px sans-serif";
    q.lineWidth = 4;
    q.strokeStyle = "#000";
    q.fillStyle = "#ffe08a";
    q.strokeText(secs[i] + "秒", (i % cols) * W + 8, Math.floor(i / cols) * H + 18);
    q.fillText(secs[i] + "秒", (i % cols) * W + 8, Math.floor(i / cols) * H + 18);
  }
  console.error("1こま平均 " + (slow / n).toFixed(1) + "ms");
  return sheet.toDataURL("image/jpeg", 0.9);
}, [secs.split(",").map(Number), Number(cols), JSON.parse(st)]);
fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
await b.close();
