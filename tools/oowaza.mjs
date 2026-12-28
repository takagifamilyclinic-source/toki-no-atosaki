// 本物のゲームの戦いを、1コマずつ進めて撮る（合体技・とどめ・主の大技の見え方を確かめる。人に見せる動画にも使う。音は入らない）
// 使い方: node tools/oowaza.mjs 出力フォルダ '{"scene":"port_past","x":1500,"battle":"scouts","party":["nagi","sayo","hayase"],"te":["attack"],"hp":[0,0,5],"sec":2.5}'
//   te＝こちらの手の列："attack" "tech:名" "duo:相手" "trio" "wait"、相手の手："foe:番号:big"（ためた一撃）"foe:番号:hit"、"yarinaosu"＝負けたあとに押してやり直す。jibun＝味方の体力、hp＝相手の体力（書かなければそのまま。0＝はじめから倒れている）
//   lv＝レベル、matsu＝手と手のあいだのミリ秒、sec＝さいごの手のあと何秒まで撮るか、mae＝手を出す前に何ミリ秒撮るか、fps＝1秒に何コマ（既定30）、bgtime＝場面に入ってから待つミリ秒、map:true＝海の上、nogl:true＝3D の描画が使えない端末のまね
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = process.env.ROOT || path.resolve(import.meta.dirname, "..");
const [out, conf] = process.argv.slice(2);
const q = JSON.parse(conf);
fs.mkdirSync(out, { recursive: true });
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html", ".mp4": "video/mp4", ".mp3": "audio/mpeg", ".m4a": "audio/mp4" };
const b = await hiraku();
const cx = await b.newContext({ viewport: { width: q.w || 844, height: q.h || 390 }, deviceScaleFactor: q.dpr || 2, isMobile: true, hasTouch: true });
const pg = await cx.newPage();
// nogl:true＝3D の描画（WebGL）が使えない端末のまね
if (q.nogl) await pg.addInitScript(() => { for (const C of [HTMLCanvasElement, self.OffscreenCanvas].filter(Boolean)) { const f = C.prototype.getContext; C.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : f.call(this, k, ...a); }; } });
pg.on("pageerror", (e) => console.log("例外", e.message, (e.stack || "").split("\n")[1] || ""));
pg.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  const f = path.join(root, p);
  if (!fs.existsSync(f)) { console.log("無い物", p); return r.fulfill({ status: 404, body: "" }); }
  if (p === "/index.html") return r.fulfill({ contentType: TYPE[".html"], body: fs.readFileSync(f, "utf8").replace(/env\(safe-area-inset-(left|right), 0px\)/g, `${q.sm ?? 47}px`) });
  r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
});
await pg.addInitScript(() => {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  const K = (window.__koma = { te: false, now: 0, cb: [] });
  performance.now = () => (K.te ? K.now : now());
  window.requestAnimationFrame = (f) => (K.te ? K.cb.push(f) : raf(f));
  K.tomeru = () => { K.now = now(); K.te = true; };
  K.susumu = (ms) => { K.now += ms; const L = K.cb.splice(0); for (const f of L) f(K.now); };
});
let n = 0;
await pg.exposeFunction("dasu", (url) => fs.writeFileSync(path.join(out, `f_${String(n++).padStart(4, "0")}.jpg`), Buffer.from(url.split(",")[1], "base64")));
await pg.goto("https://ev.test/blank");
await pg.evaluate(async (q) => {
  localStorage.setItem("toki.yomi.v1", JSON.stringify({ t: Date.now(), log: [] }));
  const [{ newState }, R, { KEY, serialize }, { SCENES }] = await Promise.all(["state", "data/rpg", "save", "data/scenes"].map((m) => import("/src/" + m + ".js")));
  const s = newState(), P = q.party || ["nagi", "sayo", "hayase"];
  for (const h of P) { const st = (s.heroes[h] = R.newHero(h)); while (st.lv < (q.lv || 12)) R.gainExp(h, st, R.expNeed(st.lv) - st.exp); }
  s.party = P.slice(); s.team = P.slice(0, 3);
  for (const f of ["intro", "delivered", "gone", "cord", "wick", "watch", "moonwatch", "arrived_past", ...(q.flags || [])]) s.flags[f] = true;
  s.visited = ["now", "past", "dusk", "sail", "oya", "kodai", "taiko"];
  R.restAll(s);
  s.mode = "scene"; s.sceneId = q.scene; s.era = SCENES[q.scene].era; s.x = q.x; s.y = q.y || 640;
  if (q.map) s.mode = "map"; // 海の上
  localStorage.setItem(KEY, serialize(s));
}, q);
await pg.goto("https://ev.test/index.html", { waitUntil: "load" });
await pg.waitForTimeout(2200);
const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await pg.touchscreen.tap(box.x + box.w / 2, box.y + (438 / 720) * box.h); // つづきから
await pg.waitForTimeout(q.bgtime || 1300);
const sirabe = await pg.evaluate(async (q) => {
  const T = window.__toki, K = window.__koma, el = document.getElementById("game"), A = await import("/src/art.js");
  let tane = 7;
  Math.random = () => ((tane = (tane * 16807) % 2147483647) % 100000) / 100000;
  T.start([["battle", q.battle]]);
  for (let i = 0; i < 60; i++) await new Promise((ok) => requestAnimationFrame(ok));
  const S = T.battle, B = () => S.battle;
  const names = B().foes.map((f) => "foe_" + (f.art || f.key)).concat(B().heroes.flatMap((h) => ["st_" + h.id, "at_" + h.id]));
  names.forEach((x) => A.want(x));
  for (let i = 0; i < 100 && names.some((x) => A.coming(x)); i++) await new Promise((ok) => setTimeout(ok, 50));
  if (q.hp) B().foes.forEach((f, j) => { if (q.hp[j] !== undefined && q.hp[j] !== null) f.hp = Math.min(f.maxHp, q.hp[j]); });
  if (q.jibun) B().heroes.forEach((h, j) => { h.hp = Math.min(h.maxHp, q.jibun[j] ?? h.hp); });
  await new Promise((ok) => setTimeout(ok, 1200)); // はじめから倒れている相手が、消えるまで
  K.tomeru();
  await new Promise((ok) => setTimeout(ok, 60));
  const O = [], fps = q.fps || 30, ko = Math.max(1, Math.round(60 / fps));
  let t = 0;
  let ugoku = -1; // いま手を出してよい相手
  const osaeru = () => B().foes.forEach((f, j) => { if (j !== ugoku) f.gauge = 0; });
  const susumu = async (ms, toru = true) => { for (let v = 0; v < ms - 1; v += (1000 / 60) * ko) { for (let k = 0; k < ko; k++) { osaeru(); K.susumu(1000 / 60); t += 1000 / 60; } if (toru) await window.dasu(el.toDataURL("image/jpeg", 0.92)); if (!T.battle) break; } };
  const osu = (label) => { const k = S.buttons().find((v) => v.label.includes(label)); if (!k) { O.push(["ボタンが無い", label, S.buttons().map((v) => v.label).join("・")]); return false; } S.tap(k.x + 10, k.y + 10); return true; };
  await susumu(q.mae ?? 300);
  for (const te of q.te) {
    const [k, a, c] = te.split(":");
    if (k === "foe") { // 相手の手：big＝力をためた一撃、hit＝ふつうの手
      const f = B().foes[+a]; ugoku = +a; B().active = null; f.charging = c === "big"; f.gauge = 99.5;
      B().heroes.forEach((h) => { h.gauge = 0; });
      const t0 = t; O.push([te, true, Math.round(t)]);
      while (t - t0 < (te === q.te.at(-1) ? (q.sec || 2.5) * 1000 : q.matsu || 1600)) { B().heroes.forEach((h) => { h.gauge = 0; }); await susumu(34); if (f.gauge < 90) ugoku = -1; }
      continue;
    }
    if (k === "yarinaosu") { // 負けの知らせが出るのを待って、左（もういちど）を押す
      O.push(["負け", B().result, Math.round(t)]);
      await susumu(1200);
      S.tap(400, 350);
      O.push([te, B().result, Math.round(t)]);
      await susumu((q.sec || 2.5) * 1000);
      continue;
    }
    B().heroes.forEach((h) => { h.gauge = 100; h.tp = h.maxTp; h.hold = false; }); if (k === "trio") B().tide = 100;
    if (k === "tech") { // そのわざを使える人の番にする
      const { TECHS } = await import("/src/data/rpg.js");
      B().heroes.forEach((h) => { if (!(TECHS[h.id] || []).some((v) => v.name === a)) h.gauge = 0; });
      B().active = null;
    }
    for (let i = 0; i < 40 && !S.buttons().length; i++) await susumu(16, false);
    let ok = false;
    if (k === "attack") ok = osu("たたかう");
    else if (k === "tech") ok = osu("わざ") && osu(a);
    else if (k === "duo") ok = osu("れんけい") && osu(a || "2人技");
    else if (k === "trio") ok = osu("れんけい") && osu("3人技");
    if (S.pick && S.pick.side === "foe") { const j = B().foes.findIndex((f) => f.hp > 0), p = S.foePos(j); S.tap(p.x, p.y - 50); }
    O.push([te, ok, Math.round(t)]);
    const t0 = t;
    if (te !== q.te.at(-1)) await susumu(q.matsu || 1600);
    else for (; t - t0 < (q.sec || 2.5) * 1000 && T.battle; ) { await susumu(34); if (!O.some((v) => v[0] === "勝ち") && B().result) O.push(["勝ち", B().result, Math.round(t - t0)]); if (t - t0 > 60 && S.buttons().length && !O.some((v) => v[0] === "つぎの番")) O.push(["つぎの番", 1, Math.round(t - t0)]); if (S.report && !O.some((v) => v[0] === "知らせ")) O.push(["知らせ", 1, Math.round(t - t0)]); }
  }
  return O;
}, q);
console.log(out.split("/").pop(), n + "コマ", JSON.stringify(sirabe));
await b.close();
