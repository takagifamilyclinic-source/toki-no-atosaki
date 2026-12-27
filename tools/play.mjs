// スマホ横（844×390）で本物のページを開き、好きな場面・旗から始めて、指で操作しながら撮る。何本でも同時に走る
// 使い方: node tools/play.mjs <出力先> <仕事.json>
// 仕事に dai:ミリ秒 を入れると、題の画面も撮る（clear:true＝結末を見たあと、eve:"記録.json"＝「前の日から」の控え）
// 仕事に slow:KB毎秒 を入れると、遅い電波のまねをする
// 仕事に save:"記録.json"（tools/tooshi.mjs が書いた物）を入れると、その続きから始める。8章と終章は、開いているものとして動かす
// 仕事 = [{name, scene, x, y?, flags:["z_asa"…], team?, party?, lv?, items?, cpu?, do:[[手, 引数…]…]}]
// 仕事に w・h・sm を入れると、画面の大きさと、左右の切り欠きの幅を変えられる（書かなければ 844×390・47）
//   手: ["wait",ミリ秒] ["tap",x,y]（1280×720 の座標） ["talk",回数]（せりふを送る） ["walk",dx]（右左へ歩く。dx は歩く長さ）
//       ["fight",秒,"link"など]（戦いを自動で進める。れんけい・わざ・たたかうの順に選ぶ。鳴った音の名を出す）
//       ["kiku"]→["fight",秒,"link"]→["kiita"]（合体技の音が、始まりから何ミリ秒で鳴ったか）
//       ["ev","出来事の名"]（歩かずに、その出来事を始める）
//       ["till","文の一部"か"@battle""@beat""@choice""@roll""@end",上限秒,着いてから待つミリ秒（書かなければ700）]（そこまで、せりふを送る。戦いは勝ったことに、選択肢は上を、一拍はちょうどに）
//       ["zenbu",上限秒,行ごとに待つミリ秒]（話し手のいない地の文を、1行ずつ全部撮りながら進む）
//       ["koma",枚数,1枚ごとのせりふの数]（送りながら、続けて撮る）
//       ["shot",名前] ["act"]（右下の決定） ["fps",ミリ秒] ["snd",見出し]（鳴っている曲と、直前0.7秒の音の大きさ） ["run",出来事の命令の列]
import { hiraku, IPHONE } from "./hiraku.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [out, file, wide] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(file, "utf8"));
fs.mkdirSync(out, { recursive: true });
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html", ".mp4": "video/mp4", ".txt": "text/plain", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".ogg": "audio/ogg" };
const b = await hiraku(["--autoplay-policy=no-user-gesture-required"]);
let bad = 0;
async function one(job) {
  const cx = await b.newContext({ viewport: { width: job.w || 844, height: job.h || 390 }, deviceScaleFactor: wide ? 1.516 : 2, isMobile: true, hasTouch: true });
  const pg = await cx.newPage();
  pg.on("pageerror", (e) => { bad++; console.log(job.name, "例外", e.message, (e.stack || "").split("\n")[1] || ""); });
  pg.on("console", (m) => { if (m.type() === "error") { bad++; console.log(job.name, "エラー", m.text().slice(0, 200)); } });
  let pipe = 0; // slow＝1秒に届くKB。頼んだ順に、1本の管を通ってくる
  await pg.route("https://ev.test/**", async (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname);
    if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
    const f = path.join(root, p === "/" ? "index.html" : p);
    const ok = fs.existsSync(f) && fs.statSync(f).isFile();
    if (!ok) console.log(job.name, "無い", p);
    if (job.slow && ok && /assets/.test(p)) {
      if (job.log) console.log(job.name, "頼んだ", p.split("/").pop(), Math.round(fs.statSync(f).size / 1024) + "KB", "待ち", Math.max(0, Math.round((pipe - Date.now()) / 100) / 10) + "秒");
      pipe = Math.max(Date.now(), pipe) + (fs.statSync(f).size / 1024 / job.slow) * 1000;
      await new Promise((done) => setTimeout(done, pipe - Date.now()));
    }
    // 左右の切り欠きのまね（sm＝その幅。書かなければ、iPhone の横持ちと同じ 47）
    if (p === "/index.html") return r.fulfill({ contentType: TYPE[".html"], body: fs.readFileSync(f, "utf8").replace(/env\(safe-area-inset-(left|right), 0px\)/g, `${job.sm ?? 47}px`) });
    if (/data\/ch[89]\.js$/.test(p)) return r.fulfill({ contentType: TYPE[".js"], body: fs.readFileSync(f, "utf8").replace(/CH([89])_OPEN = false/, "CH$1_OPEN = true") });
    ok ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
  });
  await pg.goto("https://ev.test/blank");
  // zenkai:true＝間を空けて始めた時の「前回まで」を見せる（書かなければ、すぐ場面から始まる）
  if (!job.zenkai) await pg.evaluate(() => localStorage.setItem("toki.yomi.v1", JSON.stringify({ t: Date.now(), log: [] })));
  if (job.hajime) await pg.evaluate(() => localStorage.clear()); // hajime:true＝記録の無い人が「はじめから」を押す
  else if (job.save) await pg.evaluate((str) => localStorage.setItem("toki.save.v1", str), fs.readFileSync(job.save, "utf8"));
  else await pg.evaluate(async (job) => {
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
  // clear＝結末まで見た印（灯台に灯がともる）／eve＝「前の日から」の控え（記録.json）
  if (job.clear || job.eve) await pg.evaluate(([c, e]) => { if (c) localStorage.setItem("toki.clear.v1", JSON.stringify({ light: 0, waits: 128 })); if (e) localStorage.setItem("toki.eve.v1", e); }, [!!job.clear, job.eve ? fs.readFileSync(job.eve, "utf8") : ""]);
  await pg.goto("https://ev.test/index.html", { waitUntil: job.slow ? "domcontentloaded" : "load" });
  await pg.waitForFunction(() => document.getElementById("game"));
  await pg.waitForTimeout(job.load || 2600);
  if (job.cpu > 1 && !IPHONE) await (await cx.newCDPSession(pg)).send("Emulation.setCPUThrottlingRate", { rate: job.cpu });
  const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const haba = await pg.evaluate(() => (window.__toki && window.__toki.haba ? window.__toki.haba() : { OX: 0, HL: 0 })); // 枠の外へ広げた幅
  const P = (x, y) => [box.x + ((x + haba.OX) * box.w) / (1280 + 2 * haba.OX), box.y + (y * box.h) / 720];
  const tap = (x, y) => pg.touchscreen.tap(...P(x, y));
  const el = job.full ? null : { x: box.x, y: box.y, width: box.w, height: box.h };
  let n = 0;
  if (job.dai) { // 題の画面だけを撮る
    await pg.waitForTimeout(job.dai);
    fs.writeFileSync(path.join(out, `${job.name}_dai.jpg`), await pg.screenshot({ type: "jpeg", quality: 90, ...(el ? { clip: el } : {}) }));
  }
  await tap(640, job.hajime ? 538 : 438); // つづきから
  await pg.waitForTimeout(700);
  for (const [k, a, c, d] of job.do || [["wait", 900], ["shot", ""]]) {
    if (k === "wait") await pg.waitForTimeout(a);
    else if (k === "tap") await tap(a, c);
    else if (k === "act") await tap(1186 + haba.HL, 404);
    else if (k === "talk") for (let i = 0; i < a; i++) { await tap(640, 620); await pg.waitForTimeout(c || 330); }
    else if (k === "x") await pg.evaluate((x) => { window.__toki.state.x = x; }, a); // ["x",場所]（その場所へすぐ移る）
    else if (k === "koma") for (let i = 0; i < a; i++) { // ["koma",枚数,1枚ごとのせりふの数]
      for (let m = 0; m < c * 2; m++) { await tap(640, 620); await pg.waitForTimeout(150); }
      await pg.waitForTimeout(500);
      await pg.screenshot({ path: path.join(out, `${job.name}_${String(n++).padStart(2, "0")}.jpg`), type: "jpeg", quality: 85, ...(el ? { clip: el } : {}) });
    }
    else if (k === "walk") {
      const at = P(640 + Math.sign(a) * 500, 640);
      const fire = (type, t) => pg.evaluate(([type, x, y, t]) => { const g = document.getElementById("game"); for (const w of t ? [g, window] : [g]) w.dispatchEvent(new PointerEvent(type, { clientX: x, clientY: y, pointerId: 9, bubbles: true })); }, [type, ...at, t]);
      await fire("pointerdown", 0);
      await pg.waitForTimeout(Math.abs(a) * 3.2);
      await fire("pointerup", 1);
      await pg.waitForTimeout(400);
    } else if (k === "fps") console.log(job.name, await pg.evaluate((ms) => new Promise((done) => { let c = 0, worst = 0, last = performance.now(); const t0 = last; const f = (t) => { c++; worst = Math.max(worst, t - last); last = t; t - t0 < ms ? requestAnimationFrame(f) : done(`${Math.round((c * 1000) / (t - t0))}コマ/秒 最長${Math.round(worst)}ms`); }; requestAnimationFrame(f); }), a || 1500));
    else if (k === "ev") await pg.evaluate(async (id) => window.__toki.start((await import("/src/data/script.js")).EVENTS[id]), a);
    else if (k === "till") {
      const at = await pg.evaluate(async ([goal, sec]) => {
        const T = window.__toki;
        const end = performance.now() + sec * 1000;
        const hit = () => {
          const v = T.view;
          if (goal === "@end") return !T.busy;
          if (!v) return false;
          if (goal[0] === "@") return v.kind === goal.slice(1);
          return v.kind === "say" && v.text.includes(goal);
        };
        let idle = 0; // 出来事が何も動いていないまま3秒たったら、あきらめる
        while (performance.now() < end) {
          if (T.busy || T.view) idle = performance.now();
          else if (idle && performance.now() - idle > 3000) break;
          else idle = idle || performance.now();
          if (hit()) {
            if (T.view && T.view.kind === "say") T.view.full = true;
            return "";
          }
          const v = T.view;
          if (v && v.kind === "say") { v.full = true; v.age = 999; T.tap(); }
          else if (v && v.kind === "choice") T.choose(0);
          else if (v && v.kind === "battle" && T.battle) T.battle.done = "win";
          else if (v && v.kind === "beat" && T.beat) T.beat.done = true;
          else if (v && v.kind === "roll" && T.roll) T.roll.done = true;
          await new Promise(requestAnimationFrame);
        }
        return `着かなかった（${T.view ? T.view.kind + " " + (T.view.text || T.view.id || "") : "出来事なし"} 場面${T.state.sceneId}）`;
      }, [a, c || 40]);
      if (at) { bad++; console.log(job.name, a, at); }
      await pg.waitForTimeout(d ?? 700);
    } else if (k === "zenbu") {
      const t1 = Date.now() + a * 1000;
      for (let hima = 0, mae = null, j = 0; Date.now() < t1 && hima < 25; ) {
        const v = await pg.evaluate((mae) => {
          const T = window.__toki, v = T.view;
          if (!v) return T.busy ? "" : null;
          if (v.kind === "say") {
            if (!v.name && !v.who && v.text !== mae) return { t: v.text };
            v.full = true; v.age = 999; T.tap();
          } else if (v.kind === "choice") T.choose(0);
          else if (v.kind === "battle" && T.battle) T.battle.done = "win";
          else if (v.kind === "beat" && T.beat) T.beat.done = true;
          else if (v.kind === "roll" && T.roll) T.roll.done = true;
          return "";
        }, mae);
        hima = v === null ? hima + 1 : 0;
        if (v && v.t) {
          await pg.evaluate(() => { if (window.__toki.view) window.__toki.view.full = true; });
          await pg.waitForTimeout(c || 900);
          await pg.screenshot({ path: path.join(out, `${job.name}_${String(j++).padStart(3, "0")}.jpg`), type: "jpeg", quality: 85, ...(el ? { clip: el } : {}) });
          mae = v.t;
        } else await pg.waitForTimeout(v === null ? 120 : 30);
      }
    } else if (k === "run") await pg.evaluate((ev) => window.__toki.start(ev), a);
    else if (k === "kiku") await pg.evaluate(() => { window.__toki.heard(); window.__kiku = []; const f = () => { for (const n of window.__toki.heard()) { (window.__heard ||= []).push(n); window.__kiku.push([n, Math.round(performance.now())]); } setTimeout(f, 3); }; f(); });
    else if (k === "kiita2") console.log(job.name, "鳴った音", await pg.evaluate(() => window.__kiku.map((v) => v[0] + " " + (v[1] - window.__kiku[0][1])).join(" / "))); // 鳴った順に全部
    else if (k === "kiita") console.log(job.name, "鳴った時刻", await pg.evaluate(() => { const L = window.__kiku, i = L.findIndex((v) => v[0] === "link"); return i < 0 ? "合体技なし" : L.slice(i).filter((v) => v[1] - L[i][1] < 2600).map((v) => v[0] + " " + (v[1] - L[i][1])).join(" / "); }));
    else if (k === "fight") {
      const got = {};
      for (const t0 = Date.now(); Date.now() - t0 < a * 1000; ) {
        const q = await pg.evaluate((want) => {
          const T = window.__toki, B = T.battle;
          if (!window.__kiku) for (const n of T.heard ? T.heard() : []) (window.__heard ||= []).push(n);
          if (!B) return null;
          if (B.report || B.battle.result) return { x: 900, y: 350, w: 1, h: 1, end: B.battle.result };
          if (B.pick) { const j = B.battle.foes.findIndex((f) => f.hp > 0); const p = B.pick.side === "foe" ? B.foePos(j) : B.heroPos(0); return { x: p.x, y: p.y - 55, w: 1, h: 1 }; }
          const L = B.buttons().filter((b) => !b.off);
          if (!L.length) return { none: true };
          const root = B.page === "root";
          if (root && want === "link" && !L.some((b) => b.go === "link")) { const w = L.find((b) => b.cmd && b.cmd.type === "wait"); return w ? { x: w.x + 20, y: w.y + w.h / 2, w: 1, h: 1 } : { none: true }; } // 2人そろうまで待つ
          const pick = root ? L.find((b) => b.go === (want || (Math.random() < 0.6 ? "tech" : "")) ) || L.find((b) => b.go === "link") || L.find((b) => b.needsFoe) || L[0] : L[Math.floor(Math.random() * Math.max(1, L.length))];
          return { x: pick.x + 20, y: pick.y + pick.h / 2, w: 1, h: 1 };
        }, c);
        if (!q) break;
        if (!q.none) await tap(q.x, q.y);
        await pg.waitForTimeout(q.none ? 60 : 110);
      }
      for (const n of await pg.evaluate(() => window.__heard || [])) got[n] = (got[n] || 0) + 1;
      console.log(job.name, "鳴った音", Object.entries(got).map(([n, v]) => n + "×" + v).join(" "));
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
await Promise.all(Array.from({ length: Math.max(3, Math.min(6, Math.floor(os.cpus().length / 3))) }).map(async () => { while (rest.length) await one(rest.shift()); }));
console.log(jobs.length + "本", "エラー", bad);
await b.close();
