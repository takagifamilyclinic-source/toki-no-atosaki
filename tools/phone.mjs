// スマホ横（844×390）で本物のページを開き、続きから→歩く→戦う→2人技まで指で操作して撮る。速さも測る
// 使い方: node tools/phone.mjs <出力先> [cpuの遅さ=1] [walk|duo|fps|at:場面:x,x…]（at=その場面のその位置に立って撮る, duo=2人技を撮る, fps=撮らずに速さだけ）
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { chromium } = createRequire(path.join(os.homedir(), "pw-webkit-check/package.json"))("playwright");
const root = path.resolve(import.meta.dirname, "..");
const [out, slow = "1", what = "walk"] = process.argv.slice(2);
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html", ".mp4": "video/mp4", ".txt": "text/plain" };
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist"] });
const cx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pg = await cx.newPage();
let bad = 0;
pg.on("pageerror", (e) => { bad++; console.log("例外", e.message); });
pg.on("console", (m) => { if (m.type() === "error") { bad++; console.log("エラー", m.text().slice(0, 200)); } });
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  const f = path.join(root, p === "/" ? "index.html" : p);
  if (/bgm_/.test(p) && !fs.existsSync(f)) return r.fulfill({ status: 204, body: "" }); // 曲はまだ無い
  if (!fs.existsSync(f)) console.log("無い", p);
  fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
});
await pg.goto("https://ev.test/blank");
await pg.evaluate(async (what) => {
  const { newState } = await import("/src/state.js");
  const { newHero: hero0, gainExp, expNeed } = await import("/src/data/rpg.js");
  const newHero = (h, lv) => { const st = hero0(h); while (st.lv < lv) gainExp(h, st, expNeed(st.lv) - st.exp); return st; };
  const { KEY, serialize } = await import("/src/save.js");
  const s = newState();
  for (const h of ["nagi", "sayo", "hayase"]) { s.heroes[h] = newHero(h, 4); s.heroes[h].hp = 9999; }
  s.party = ["nagi", "sayo", "hayase"]; s.team = s.party.slice();
  Object.assign(s.flags, { intro: true, delivered: true, gone: true, cord: true, wick: true, watch: true, moonwatch: true, end: false, arrived_past: true });
  s.visited = ["now", "past"];
  s.sceneId = "port_now"; s.x = 700; s.y = 640;
  if (what !== "walk") { s.era = "past"; s.sceneId = "port_past"; s.x = 1960; s.flags.pile = true; for (const h of s.party) s.heroes[h] = newHero(h, 12); }
  if (what.startsWith("at:")) {
    const { SCENES } = await import("/src/data/scenes.js");
    const [, id, xs] = what.split(":");
    s.sceneId = id; s.era = SCENES[id].era; s.x = +xs.split(",")[0]; s.flags.pile = false;
  }
  localStorage.setItem(KEY, serialize(s));
}, what);
await pg.goto("https://ev.test/index.html");
await pg.waitForTimeout(2500);
if (+slow > 1) await (await cx.newCDPSession(pg)).send("Emulation.setCPUThrottlingRate", { rate: +slow });
const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
const P = (x, y) => [box.x + (x * box.w) / 1280, box.y + (y * box.h) / 720];
const tap = async (x, y) => pg.touchscreen.tap(...P(x, y));
let n = 0;
const shot = async (name) => pg.screenshot({ path: path.join(out, `P${String(n++).padStart(2, "0")}_${name}.png`) });
const fps = (ms) => pg.evaluate((ms) => new Promise((done) => { let c = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { c++; worst = Math.max(worst, t - last); last = t; t - t0 < ms ? requestAnimationFrame(f) : done(`${Math.round((c * 1000) / (t - t0))}コマ/秒 最長${Math.round(worst)}ms`); }; requestAnimationFrame(f); }), ms);
await shot("title");
await tap(640, 438);
await pg.waitForTimeout(1500);
await shot("scene");
if (what.startsWith("at:")) {
  const xs = what.split(":")[2].split(",").map(Number);
  for (let i = 1; i < xs.length; i++) {
    // 次の位置まで押しつづけて歩く
    const go = Math.sign(xs[i] - xs[i - 1]);
    await pg.evaluate(([x, y]) => { const c = document.getElementById("game"); c.dispatchEvent(new PointerEvent("pointerdown", { clientX: x, clientY: y, pointerId: 9, bubbles: true })); }, P(640 + go * 500, 640));
    await pg.waitForTimeout(Math.abs(xs[i] - xs[i - 1]) * 3.2);
    await pg.evaluate(([x, y]) => { const c = document.getElementById("game"); for (const w of [c, window]) w.dispatchEvent(new PointerEvent("pointerup", { clientX: x, clientY: y, pointerId: 9, bubbles: true })); }, P(640 + go * 500, 640));
    await pg.waitForTimeout(500);
    await shot("at" + i);
  }
  console.log(what, await fps(1500));
} else if (what === "walk") {
  await tap(1100, 640);
  console.log("歩き", await fps(1500));
  await shot("walk");
} else {
  await tap(1186, 404); // 決定＝小頭に話しかける
  for (let i = 0; i < 14; i++) { await pg.waitForTimeout(420); await tap(640, 620); } // せりふを送る
  await pg.waitForTimeout(3500); // 最初の人の番が来るまで（選んでいるあいだは時が止まる）
  await tap(90, 548 + 12 + 96 + 20); // まつ → 次の人のゲージがたまる
  await pg.waitForTimeout(1500);
  await shot("menu");

  await tap(16 + 14 + 60, 548 + 12 + 48 + 20); // れんけい
  await pg.waitForTimeout(250);
  await shot("list");
  await tap(200, 548 - 10 - 58 * 2 + 24); // いちばん上の2人技
  await pg.waitForTimeout(200);
  await shot("aim");
  await tap(900, 430);
  const run = fps(2000);
  if (what === "duo") for (const [ms, name] of [[350, "band"], [600, "hit1"], [250, "hit2"], [250, "last"]]) { await pg.waitForTimeout(ms); await shot(name); }
  console.log(what, await run);
}
console.log("画面", JSON.stringify(box), "エラー", bad);
await b.close();
