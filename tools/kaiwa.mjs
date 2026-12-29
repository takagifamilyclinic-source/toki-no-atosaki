// 本物のゲームの会話を、1コマずつ進めて動画用の絵にする（人に見せる短い動画のため。音は入らない）
// 使い方: node tools/kaiwa.mjs 出力フォルダ '{"scene":"hama","x":600,"ev":"sayo","sec":30,"flags":[],"matsu":700}'
//   gyou:true＝動画ではなく、1行につき1枚（字が出きった所）を撮る。mae＝撮る前に進めるコマ数（一枚絵が出そろうまで待つ時に増やす）。made＝はじめの何行まで
//   ev＝出来事の名（run に命令の列でもよい）。matsu＝字が出きってから次へ送るまでのミリ秒。tobu＝はじめに飛ばす行の数。w・h＝画面の大きさ。tsuzuki:true＝話が終わっても撮りつづける（着いた所で自動で始まる話まで見る時）
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [out, conf] = process.argv.slice(2);
const q = JSON.parse(conf);
fs.mkdirSync(out, { recursive: true });
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html", ".mp4": "video/mp4", ".mp3": "audio/mpeg", ".m4a": "audio/mp4" };
const b = await hiraku();
const cx = await b.newContext({ viewport: { width: q.w || 844, height: q.h || 390 }, deviceScaleFactor: q.dpr || 2, isMobile: true, hasTouch: true });
const pg = await cx.newPage();
pg.on("pageerror", (e) => console.log("例外", e.message));
pg.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  const f = path.join(root, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
  if (p === "/index.html") return r.fulfill({ contentType: TYPE[".html"], body: fs.readFileSync(f, "utf8").replace(/env\(safe-area-inset-(left|right), 0px\)/g, `${q.sm ?? 47}px`) });
  r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
});
// 時計を、手で進められるようにする
await pg.addInitScript(() => {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  const K = (window.__koma = { te: false, now: 0, cb: [] });
  performance.now = () => (K.te ? K.now : now());
  window.requestAnimationFrame = (f) => (K.te ? K.cb.push(f) : raf(f));
  K.tomeru = () => { K.now = now(); K.te = true; };
  K.susumu = (ms) => { K.now += ms; const L = K.cb.splice(0); for (const f of L) f(K.now); };
});
let n = 0;
const gyou = []; // どのコマから、どのせりふか
await pg.exposeFunction("kaku", (who, iro, text) => gyou.push([n, who, iro || "", text]));
await pg.exposeFunction("dasu", (url) => fs.writeFileSync(path.join(out, `f_${String(n++).padStart(4, "0")}.jpg`), Buffer.from(url.split(",")[1], "base64")));
await pg.goto("https://ev.test/blank");
await pg.evaluate(async (q) => {
  localStorage.setItem("toki.yomi.v1", JSON.stringify({ t: Date.now(), log: [] }));
  const [{ newState }, R, { KEY, serialize }, { SCENES }] = await Promise.all(["state", "data/rpg", "save", "data/scenes"].map((m) => import("/src/" + m + ".js")));
  const s = newState();
  for (const h of q.party || ["nagi"]) s.heroes[h] = R.newHero(h);
  s.party = (q.party || ["nagi"]).slice(); s.team = s.party.slice(0, 3);
  for (const f of q.flags || []) s.flags[f] = true;
  s.items = { ...s.items, ...(q.items || {}) };
  R.restAll(s);
  s.mode = "scene"; s.sceneId = q.scene; s.era = SCENES[q.scene].era; s.x = q.x; s.y = q.y || 640;
  localStorage.setItem(KEY, serialize(s));
}, q);
await pg.goto("https://ev.test/index.html", { waitUntil: "load" });
await pg.waitForTimeout(2600);
const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await pg.touchscreen.tap(box.x + box.w / 2, box.y + (438 / 720) * box.h); // つづきから
await pg.waitForTimeout(1500);
await pg.evaluate(async (q) => {
  const T = window.__toki, K = window.__koma;
  const { EVENTS } = await import("/src/data/script.js");
  const [{ ART, want }, { kaoSaki }] = await Promise.all([import("/src/art.js"), import("/src/kao.js")]);
  const kao = kaoSaki([q.run || EVENTS[q.ev]]); // 止めた時計では絵が届かないので、顔は先に読んでおく
  kao.forEach(want);
  for (let i = 0; i < 100 && kao.some((n) => !ART[n]); i++) await new Promise((ok) => setTimeout(ok, 30));
  K.tomeru();
  await new Promise((ok) => setTimeout(ok, 60));
  T.start(q.run || EVENTS[q.ev]);
  for (let i = 0; i < (q.tobu || 0); i++) { K.susumu(1000 / 60); if (T.view && T.view.kind === "say") { T.view.full = true; T.view.age = 999; T.tap(); } }
  const el = document.getElementById("game");
  let full = 0, mae = null;
  if (q.gyou) {
    let m = 0;
    for (let i = 0; i < 4000 && T.busy && m < (q.made || 1e9); i++) {
      const v = T.view;
      if (!v || v.kind !== "say") { K.susumu(1000 / 60); if (v && v.kind === "choice") T.choose(0); continue; }
      v.full = true; v.age = Math.max(v.age, 400);
      for (let k = 0; k < (q.mae || 14); k++) K.susumu(1000 / 60);
      await window.dasu(el.toDataURL("image/jpeg", 0.92));
      m++;
      T.tap();
    }
    return;
  }
  for (let f = 0; f < q.sec * 30; f++) {
    for (let k = 0; k < 2; k++) K.susumu(1000 / 60);
    const v = T.view;
    if (v && v !== mae && v.kind === "say") { mae = v; await window.kaku(v.who, v.iro, v.text); }
    if (v && v.kind === "say" && v.full) { if ((full += 1000 / 30) > (q.matsu || 700) + Math.min(600, v.text.length * 8)) { T.tap(); full = 0; } } else full = 0;
    if (!T.busy && !q.tsuzuki) break;
    await window.dasu(el.toDataURL("image/jpeg", 0.92));
  }
}, q);
fs.writeFileSync(path.join(out, "gyou.json"), JSON.stringify(gyou));
console.log(out.split("/").pop(), n + "コマ");
await b.close();
