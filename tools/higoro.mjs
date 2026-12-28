// 町の人のふだんの動きを、時間を止めてコマ送りし、1人だけ切り出して並べる（目で見て直すため）
// 使い方: node tools/higoro.mjs 出力先 仕事.json
//   仕事＝[{ name 絵の名, scene, x 先頭の人の居場所, id だれ（場面の id。@x を付けると、その居場所の人）, flags, team, kara 何秒目から, ma 何ミリ秒おき, n 何コマ, okisa 切り出す大きさ（背の高さの何倍）, retsu 1段に何コマ, px 1コマの大きさ, iku [[何秒目, x]…]＝主人公を置く, osu [[何秒目, 枠のx, y]…]＝画面を押す, hanasu [何秒目, 話の名か台本の並び]＝話を始める, okuru 何秒おきに、話を次へ送る, koko 切り出す所の x（0＝話の中で歩いている、その人に付いていく） }]
//   ZEN=1 を付けると、切り出さずに、画面ぜんぶを1コマずつ jpg で出す（動画にするため）
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, ".."), [out, inp] = process.argv.slice(2), jobs = JSON.parse(fs.readFileSync(inp));
fs.mkdirSync(out, { recursive: true });
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html" };
const b = await hiraku(), ZEN = !!process.env.ZEN;
async function yaru(j) {
  const cx = await b.newContext({ viewport: { width: j.w || 844, height: j.h || 390 }, deviceScaleFactor: j.dsf || 3, isMobile: true, hasTouch: true }), pg = await cx.newPage();
  let bad = 0;
  pg.on("pageerror", (x) => { bad++; console.log("例外", j.name, x.message); });
  await pg.route("https://ev.test/**", (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname), f = path.join(root, p);
    if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
    if (/\.(mp3|m4a|mp4)$/.test(p) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
    if (p === "/index.html") return r.fulfill({ contentType: TYPE[".html"], body: fs.readFileSync(f, "utf8").replace(/env\(safe-area-inset-(left|right), 0px\)/g, "47px") });
    r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
  });
  await pg.addInitScript(() => {
    const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window), K = (window.__koma = { te: false, now: 0, cb: [] });
    performance.now = () => (K.te ? K.now : now());
    window.requestAnimationFrame = (f) => (K.te ? K.cb.push(f) : raf(f));
    K.tomeru = () => { K.now = now(); K.te = true; };
    K.susumu = (ms) => { K.now += ms; for (const f of K.cb.splice(0)) f(K.now); };
  });
  await pg.goto("https://ev.test/blank");
  await pg.evaluate(async (j) => {
    const [{ newState }, R, { KEY, serialize }, { SCENES }] = await Promise.all(["state", "data/rpg", "save", "data/scenes"].map((m) => import("/src/" + m + ".js")));
    const s = newState(), all = ["nagi", "sayo", "hayase", ...(j.heroes || [])];
    for (const h of all) s.heroes[h] = R.newHero(h);
    s.party = all; s.team = j.team || ["nagi"];
    for (const f of j.flags || ["intro", "delivered", "gone", "cord", "wick", "watch", "moonwatch", "arrived_past", "met_sayo", "sayo", "end", "pile"]) s.flags[f] = true;
    Object.assign(s, { mode: "scene", sceneId: j.scene, era: SCENES[j.scene].era, x: j.x, y: j.y || 640 });
    localStorage.setItem(KEY, serialize(s));
    localStorage.setItem("toki.yomi.v1", JSON.stringify({ t: Date.now(), log: [] }));
  }, j);
  await pg.goto("https://ev.test/index.html", { waitUntil: "load" });
  await pg.waitForTimeout(1500);
  const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await pg.touchscreen.tap(box.x + box.w / 2, box.y + (438 / 720) * box.h);
  await pg.waitForTimeout(1300);
  let mai = 0;
  await pg.exposeFunction("dasu", (u) => fs.writeFileSync(path.join(out, ZEN ? `${j.name}_${String(mai++).padStart(4, "0")}.jpg` : j.name + ".jpg"), Buffer.from(u.split(",")[1], "base64")));
  const res = await pg.evaluate(async ([j, ZEN]) => {
    const T = window.__toki, K = window.__koma, el = document.getElementById("game"), [V, H, { SCENES }, U] = await Promise.all(["scene", "higoro", "data/scenes", "ugoki"].map((m) => import("/src/" + m + ".js"))), nete = (ms) => new Promise((ok) => setTimeout(ok, ms));
    if (T.screen !== "play") throw new Error("遊びの画面に入れない");
    K.tomeru();
    await nete(60);
    const s = T.state, sc = SCENES[j.scene], [id, x0] = (j.id || "").split("@"), dare = () => [...V.visibleObjs(sc, s.flags), ...V.visibleHito(sc, s.flags)].find((o) => o.id === id && (!x0 || (o.x0 ?? o.x) === +x0));
    if (T.busy) { for (let i = 0; i < 400 && T.busy; i++) { K.susumu(40); T.tap(); } }
    s.x = j.x;
    const F = 1000 / 60, iku = (j.iku || []).slice();
    let ima = 0, okutta = 0;
    const osu = (j.osu || []).slice(), hanasu = (j.hanasu || []).slice(), { EVENTS } = hanasu.length ? await import("/src/data/script.js") : {};
    const oseru = (x, y) => { const r = el.getBoundingClientRect(), { OX } = T.haba(), k = r.height / 720; for (const n of ["pointerdown", "pointerup"]) el.dispatchEvent(new PointerEvent(n, { clientX: r.x + (x + OX) * k, clientY: r.y + y * k, pointerId: 1, isPrimary: true, bubbles: true })); };
    const susumu = (ms) => { for (let t = 0; t < ms - 1; t += F) {
      while (iku.length && ima >= iku[0][0] * 1000) s.x = iku.shift()[1];
      while (osu.length && ima >= osu[0][0] * 1000) oseru(...osu.shift().slice(1));
      if (hanasu.length && ima >= hanasu[0] * 1000) { const v = hanasu.splice(0)[1]; T.start(Array.isArray(v) ? v : EVENTS[v]); }
      if (j.okuru && T.busy && ima - okutta >= j.okuru * 1000) { okutta = ima; T.tap(); }
      if (!T.busy) okutta = ima;
      K.susumu(F); ima += F;
    } };
    susumu((j.kara ?? 2) * 1000);
    if (ZEN) { for (let i = 0; i < j.n; i++) { await window.dasu(el.toDataURL("image/jpeg", 0.92)); susumu(j.ma || F); } return j.n; }
    const P = j.px || 240, R = j.retsu || 8, D = Math.ceil(j.n / R), c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = P * R; c.height = (P + 14) * D;
    g.fillStyle = "#181c26"; g.fillRect(0, 0, c.width, c.height);
    const at = [];
    for (let i = 0; i < j.n; i++) {
      const o = dare(), { OX, dpr } = T.haba(), w = 132 * (j.okisa || 1.35) * dpr, p = j.koko === 0 && U.ugokiAt(j.scene, T.time())?.get(id), X = ((j.koko || (p ? p.x : o.x)) - T.cam() + OX) * dpr, Y = ((o.y || sc.footY || 568) + (j.dy || 0)) * dpr;
      g.drawImage(el, X - w / 2, Y - w * 0.93, w, w, (i % R) * P + 1, Math.floor(i / R) * (P + 14), P - 2, P);
      g.fillStyle = "#ffd98a"; g.font = "11px sans-serif"; g.fillText((ima / 1000).toFixed(2) + "秒", (i % R) * P + 4, Math.floor(i / R) * (P + 14) + P + 11);
      at.push(Math.round(o.x));
      susumu(j.ma || 100);
    }
    await window.dasu(c.toDataURL("image/jpeg", 0.9));
    return at;
  }, [j, ZEN]);
  console.log(j.name, "エラー", bad, JSON.stringify(res).slice(0, 200));
  await cx.close();
}
for (let i = 0; i < jobs.length; i += 5) await Promise.all(jobs.slice(i, i + 5).map((j) => yaru(j).catch((e) => console.log("できない", j.name, e.message.slice(0, 200)))));
await b.close();
