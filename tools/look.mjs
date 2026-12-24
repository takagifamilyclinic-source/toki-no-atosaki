// 画面を撮って確かめる（ブラウザの中で部品を直接動かす。サーバーは立てない）
// 使い方: node tools/look.mjs <出力先> walk | battle:<組>:<戦いid>:<attack|tech|duo|trio>[:<ミリ秒,…>]
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { chromium } = createRequire(path.join(os.homedir(), "pw-webkit-check/package.json"))("playwright");
const root = path.resolve(import.meta.dirname, "..");
const [out, ...jobs] = process.argv.slice(2);
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html" };
const b = await chromium.launch({ channel: "chrome" });
await Promise.all(jobs.map(async (job, n) => {
  const pg = await b.newPage({ viewport: { width: 1280, height: 720 } });
  pg.on("pageerror", (e) => console.log(job, "例外", e.message));
  pg.on("console", (m) => m.type() === "error" && console.log(job, m.text().slice(0, 200)));
  await pg.route("https://ev.test/**", (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname);
    if (p === "/look") return r.fulfill({ contentType: "text/html", body: '<body style="margin:0;background:#000"><canvas id="c" width="1280" height="720"></canvas>' });
    const f = path.join(root, p);
    fs.existsSync(f) ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
  });
  await pg.goto("https://ev.test/look");
  const urls = await pg.evaluate(async (job) => {
    const [kind, team, id, act, at] = job.split(":");
    const A = await import("/src/art.js");
    const R = await import("/src/render.js");
    const { newState } = await import("/src/state.js");
    const { newHero: hero0, gainExp, expNeed } = await import("/src/data/rpg.js");
    const newHero = (h, lv) => { const st = hero0(h); while (st.lv < lv) gainExp(h, st, expNeed(st.lv) - st.exp); return st; };
    const { SCENES } = await import("/src/data/scenes.js");
    A.loadArt();
    const need = A.HAVE.filter((x) => /^(pc|st|at|foe|npc|walk|hero)_|bg_(port|mio|hill|iso)_/.test(x));
    for (let i = 0; i < 400 && !need.every((x) => A.ART[x]); i++) await new Promise((r) => setTimeout(r, 50));
    const miss = need.filter((x) => !A.ART[x]);
    if (miss.length) console.error("絵が無い " + miss.join());
    const c = document.querySelector("#c"), g = c.getContext("2d");
    const pics = [];
    const snap = (label) => { g.fillStyle = "#fff"; g.strokeStyle = "#000"; g.font = "bold 26px sans-serif"; g.textAlign = "left"; g.lineWidth = 5; g.strokeText(label, 12, 32); g.fillText(label, 12, 32); pics.push(c.toDataURL("image/jpeg", 0.9)); };
    const s = newState();
    const ids = (team || "nagi+sayo+hayase").split("+");
    for (const h of ids) s.heroes[h] = newHero(h, 30);
    s.party = ids.slice(); s.team = ids.slice();
    if (kind === "walk") {
      const all = ["nagi", "sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura"];
      for (let f = 0; f < 40; f++) {
        const x = 760 + f * 5;
        const act = all.map((h, i) => ({ id: h, x: x - i * 92, y: 600 + (i % 2) * 40, dir: 1, moving: f < 34, color: "#888" }));
        R.drawScene(g, s, SCENES.port_now, f / 60, act, x - 270);
        if ([6, 12, 18, 38].includes(f)) snap("歩き " + f);
      }
      return pics;
    }
    const { createSession } = await import("/src/battleui.js");
    const ses = createSession(s, id);
    let t = 0;
    const scene = SCENES.port_now;
    const draw = () => { g.save(); g.translate(0, -100); R.drawScene(g, s, scene, t, [], 1500, true); g.restore(); ses.draw(g, t); };
    const run = (ms) => { for (let u = 0; u < ms; u += 16) { ses.update(16); t += 0.016; } };
    const tap = (f) => { const k = ses.buttons().find(f); if (!k) return false; ses.tap(k.x + 5, k.y + 5); return true; };
    for (const f of ses.battle.foes) { f.maxHp *= 40; f.hp = f.maxHp; f.gauge = -1e9; }
    for (const h of ses.battle.heroes) { h.gauge = 99; h.tp = h.maxTp = 99; }
    if (act === "trio") ses.battle.tide = 100;
    for (let i = 0; i < 400 && !(ses.battle.active && ses.buttons().length); i++) run(16);
    for (const h of ses.battle.heroes) h.gauge = 100;
    let ok;
    if (act === "attack") ok = tap((k) => k.cmd && k.cmd.type === "attack");
    else { ok = tap((k) => k.go === (act === "tech" ? "tech" : "link")); ok = ok && tap((k) => k.cmd && k.cmd.type === act); }
    if (ses.pick && ses.pick.side === "foe") ses.tap(ses.foePos(0).x, ses.foePos(0).y - 50);
    if (!ok) console.error("押せない " + JSON.stringify(ses.buttons().map((k) => k.label)));
    let was = 0;
    for (const ms of (at || "200,300,380,700").split(",").map(Number)) { run(ms - was); was = ms; draw(); snap(`${id} ${act} ${ms}ms`); }
    run(4000); draw();
    if (ses.battle.result) console.error("決着 " + ses.battle.result);
    return pics;
  }, job);
  const name = job.replace(/[:+,]/g, "_").slice(0, 60);
  urls.forEach((u, i) => fs.writeFileSync(path.join(out, `L${n}_${i}.jpg`), Buffer.from(u.split(",")[1], "base64")));
  console.log(name, urls.length + "枚");
  await pg.close();
}));
await b.close();
