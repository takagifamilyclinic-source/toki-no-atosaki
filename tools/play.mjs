// スマホ横（844×390）で本物のページを開き、好きな場面・旗から始めて、指で操作しながら撮る。何本でも同時に走る
// 使い方: node tools/play.mjs <出力先> <仕事.json>
// 仕事 = [{name, scene, x, y?, flags:["z_asa"…], team?, party?, lv?, items?, cpu?, do:[[手, 引数…]…]}]
//   手: ["wait",ミリ秒] ["tap",x,y]（1280×720 の座標） ["talk",回数]（せりふを送る） ["walk",dx]（右左へ歩く。dx は歩く長さ）
//       ["fight",秒,"link"など]（戦いを自動で進める。れんけい・わざ・たたかうの順に選ぶ。鳴った音の名を出す）
//       ["shot",名前] ["act"]（右下の決定） ["fps",ミリ秒] ["snd",見出し]（鳴っている曲と、直前0.7秒の音の大きさ） ["run",出来事の命令の列]
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { chromium } = createRequire(path.join(os.homedir(), "pw-webkit-check/package.json"))("playwright");
const root = path.resolve(import.meta.dirname, "..");
const [out, file, wide] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(file, "utf8"));
fs.mkdirSync(out, { recursive: true });
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html", ".mp4": "video/mp4", ".txt": "text/plain", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg" };
const b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
let bad = 0;
async function one(job) {
  const cx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: wide ? 1.516 : 2, isMobile: true, hasTouch: true });
  const pg = await cx.newPage();
  pg.on("pageerror", (e) => { bad++; console.log(job.name, "例外", e.message, (e.stack || "").split("\n")[1] || ""); });
  pg.on("console", (m) => { if (m.type() === "error") { bad++; console.log(job.name, "エラー", m.text().slice(0, 200)); } });
  await pg.route("https://ev.test/**", (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname);
    if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
    const f = path.join(root, p === "/" ? "index.html" : p);
    const ok = fs.existsSync(f) && fs.statSync(f).isFile();
    if (!ok) console.log(job.name, "無い", p);
    ok ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
  });
  await pg.goto("https://ev.test/blank");
  await pg.evaluate(async (job) => {
    const { newState } = await import("/src/state.js");
    const { newHero, equipBest, gainExp, expNeed, restAll } = await import("/src/data/rpg.js");
    const { KEY, serialize } = await import("/src/save.js");
    const { SCENES } = await import("/src/data/scenes.js");
    const s = newState();
    const all = job.party || ["nagi", "sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura"];
    for (const h of all) { const st = (s.heroes[h] = newHero(h)); while (st.lv < (job.lv || 30)) gainExp(h, st, expNeed(st.lv) - st.exp); }
    s.party = all.slice(); s.team = job.team || all.slice(0, 3);
    for (const f of ["intro", "delivered", "gone", "cord", "wick", "watch", "moonwatch", "arrived_past", ...(job.flags || [])]) s.flags[f] = true;
    s.visited = ["now", "past", "dusk", "sail", "oya", "kodai", "taiko"];
    s.items = { ...s.items, ...(job.items || {}) };
    s.light = job.light || 0;
    s.gold = 500;
    if (equipBest) equipBest(s);
    restAll(s);
    if (job.scene) { s.mode = "scene"; s.sceneId = job.scene; s.era = SCENES[job.scene].era; s.x = job.x; s.y = job.y || 640; }
    localStorage.setItem(KEY, serialize(s));
  }, job);
  await pg.goto("https://ev.test/index.html");
  await pg.waitForFunction(() => document.getElementById("game"));
  await pg.waitForTimeout(job.load || 2600);
  if (job.cpu > 1) await (await cx.newCDPSession(pg)).send("Emulation.setCPUThrottlingRate", { rate: job.cpu });
  const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const P = (x, y) => [box.x + (x * box.w) / 1280, box.y + (y * box.h) / 720];
  const tap = (x, y) => pg.touchscreen.tap(...P(x, y));
  const el = job.full ? null : { x: box.x, y: box.y, width: box.w, height: box.h };
  let n = 0;
  await tap(640, 438); // つづきから
  await pg.waitForTimeout(700);
  for (const [k, a, c] of job.do || [["wait", 900], ["shot", ""]]) {
    if (k === "wait") await pg.waitForTimeout(a);
    else if (k === "tap") await tap(a, c);
    else if (k === "act") await tap(1186, 404);
    else if (k === "talk") for (let i = 0; i < a; i++) { await tap(640, 620); await pg.waitForTimeout(c || 330); }
    else if (k === "walk") {
      const at = P(640 + Math.sign(a) * 500, 640);
      const fire = (type, t) => pg.evaluate(([type, x, y, t]) => { const g = document.getElementById("game"); for (const w of t ? [g, window] : [g]) w.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 9, bubbles: true })); }, [type, ...at, t]);
      await fire("pointerdown", 0);
      await pg.waitForTimeout(Math.abs(a) * 3.2);
      await fire("pointerup", 1);
      await pg.waitForTimeout(400);
    } else if (k === "fps") console.log(job.name, await pg.evaluate((ms) => new Promise((done) => { let c = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { c++; worst = Math.max(worst, t - last); last = t; t - t0 < ms ? requestAnimationFrame(f) : done(`${Math.round((c * 1000) / (t - t0))}コマ/秒 最長${Math.round(worst)}ms`); }; requestAnimationFrame(f); }), a || 1500));
    else if (k === "run") await pg.evaluate((ev) => window.__toki.start(ev), a);
    else if (k === "fight") {
      const got = {};
      for (const t0 = Date.now(); Date.now() - t0 < a * 1000; ) {
        const q = await pg.evaluate((want) => {
          const T = window.__toki, B = T.battle;
          for (const n of T.heard ? T.heard() : []) (window.__heard ||= []).push(n);
          if (!B) return null;
          if (B.report || B.battle.result) return { x: 900, y: 350, w: 1, h: 1, end: B.battle.result };
          if (B.pick) { const j = B.battle.foes.findIndex((f) => f.hp > 0); const p = B.pick.side === "foe" ? B.foePos(j) : B.heroPos(0); return { x: p.x, y: p.y - 55, w: 1, h: 1 }; }
          const L = B.buttons().filter((b) => !b.off);
          if (!L.length) return { none: true };
          const root = B.page === "root";
          const pick = root ? L.find((b) => b.go === (want || (Math.random() < 0.6 ? "tech" : "")) ) || L.find((b) => b.go === "link") || L.find((b) => b.needsFoe) || L[0] : L[Math.floor(Math.random() * Math.max(1, L.length))];
          return { x: pick.x + 20, y: pick.y + pick.h / 2, w: 1, h: 1 };
        }, c);
        if (!q) break;
        if (!q.none) await tap(q.x, q.y);
        await pg.waitForTimeout(q.none ? 60 : 110);
      }
      for (const n of await pg.evaluate(() => window.__heard || [])) got[n] = (got[n] || 0) + 1;
      console.log(job.name, "鳴った音", Object.entries(got).map(([n, v]) => n + v).join(" "));
    } else if (k === "snd") console.log(job.name, a || "", await pg.evaluate(() => {
      const t = window.__toki, st = t.sound();
      if (!st.ctx) return "音はまだ始まっていない";
      if (!window.__an) { window.__an = t.soundTap(); return `曲=${st.bgm} 環境=${st.amb}（大きさは次から測れる）`; }
      const an = (window.__an ||= t.soundTap()), d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d);
      let e = 0, m = 0; for (const v of d) { e += v * v; m = Math.max(m, Math.abs(v)); }
      return `曲=${st.bgm}${st.bgm === st.want ? "" : "（ほしい曲 " + st.want + "）"} 環境=${st.amb} ${st.hushed ? "無音の場面 " : ""}大きさ${(10 * Math.log10(e / d.length + 1e-12)).toFixed(1)}dB 山${m.toFixed(2)} ずれ${(st.shift * 1000).toFixed(1)}ms ${st.ctx}${st.bad.length ? " 読めない:" + st.bad : ""}`;
    }));
    else if (k === "shot") await pg.screenshot({ path: path.join(out, `${job.name}_${n++}${a ? "_" + a : ""}.jpg`), type: "jpeg", quality: 88, ...(el ? { clip: el } : {}) });
  }
  await cx.close();
}
// 3本ずつ並べて走らせる（PCに負担をかけすぎない）
const rest = jobs.slice();
await Promise.all([0, 1, 2].map(async () => { while (rest.length) await one(rest.shift()); }));
console.log(jobs.length + "本", "エラー", bad);
await b.close();
