// 時を渡る時・ほかの時代が見える時の画面を、1コマずつ進めて絵にする
// 使い方: [KIKAI=iphone] [HIRA=1] node tools/watari.mjs 出力先 仕事.json [何番目 何人で分けるか]
//   仕事＝[{ na, scene, x, y, flags, party, st, run（命令の列）か ev（出来事の名）か era（月盤で渡る先）, toru: [ミリ秒…], nanme }]
//   toru＝歪みが始まってから何ミリ秒の所を撮るか。そこまでのせりふは、すぐに送る。nanme＝何番目の歪みか（書かなければ 1）。HIRA=1 は WebGL の無い端末のまね
import { hiraku } from "./hiraku.mjs";
import { koma } from "./koma.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [out, conf, I = "0", N = "1"] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
setTimeout(() => { console.log("時間切れ"); process.exit(1); }, 80000).unref();
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html", ".mp4": "video/mp4", ".mp3": "audio/mpeg" };
const b = await hiraku();
let warui = 0;
for (const q of JSON.parse(fs.readFileSync(conf)).filter((_, i) => i % +N === +I)) {
  const cx = await b.newContext({ viewport: { width: q.w || 844, height: q.h || 390 }, deviceScaleFactor: q.dpr || 2, isMobile: true, hasTouch: true });
  const pg = await cx.newPage();
  const ng = (s) => { warui++; console.log("例外", q.na, s.slice(0, 400)); };
  pg.on("pageerror", (e) => ng(e.message));
  pg.on("console", (m) => (m.type() === "error" ? !/Failed to load/.test(m.text()) && ng(m.text()) : m.type() === "warning" && /描く/.test(m.text()) && console.log(q.na, m.text())));
  if (process.env.HIRA) await pg.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; });
  await pg.route("https://ev.test/**", (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname), f = path.join(root, p);
    if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
    if (p === "/index.html") return r.fulfill({ contentType: TYPE[".html"], body: fs.readFileSync(f, "utf8").replace(/env\(safe-area-inset-(left|right), 0px\)/g, "47px") });
    r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
  });
  await pg.addInitScript(koma);
  await pg.exposeFunction("dasu", (na, url) => fs.writeFileSync(path.join(out, na + ".jpg"), Buffer.from(url.split(",")[1], "base64")));
  await pg.goto("https://ev.test/blank");
  await pg.evaluate(async (q) => {
    localStorage.setItem("toki.yomi.v1", JSON.stringify({ t: Date.now(), log: [] }));
    const [{ newState }, R, { KEY, serialize }, { SCENES }] = await Promise.all(["state", "data/rpg", "save", "data/scenes"].map((m) => import("/src/" + m + ".js")));
    const s = newState();
    for (const h of q.party || ["nagi"]) s.heroes[h] = R.newHero(h);
    s.party = (q.party || ["nagi"]).slice();
    s.team = s.party.slice(0, 3);
    for (const f of q.flags || []) s.flags[f] = true;
    R.restAll(s);
    Object.assign(s, { mode: "scene", sceneId: q.scene, era: q.scene ? SCENES[q.scene].era : "now", x: q.x, y: q.y || 640 }, q.st || {});
    localStorage.setItem(KEY, serialize(s));
  }, q);
  await pg.goto("https://ev.test/index.html", { waitUntil: "load" });
  await pg.waitForTimeout(1800);
  const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const osu = async (X, Y) => { const ox = await pg.evaluate(() => window.__toki.haba().OX); await pg.touchscreen.tap(box.x + ((X + ox) / (1280 + 2 * ox)) * box.w, box.y + (Y / 720) * box.h); };
  await osu(640, 438); // つづきから
  await pg.waitForTimeout(1200);
  const r = await pg.evaluate(async (q) => {
    const T = window.__toki, K = window.__koma, el = document.getElementById("game");
    const { EVENTS } = await import("/src/data/script.js"), { SCENES } = await import("/src/data/scenes.js");
    const ui = await import("/src/ui.js");
    // 行く先の絵は先に読んでおく（止めた時計では届かない）
    const A = await import("/src/art.js");
    const { test } = await import("/src/cond.js");
    // 出来事は、nanme 番目の歪みの2行手前から流す（それより前は、せりふと戦いをとばして、旗や人の動きだけ通す）
    const tane = (L, f, era) => {
      const R = [], iru = (M) => { for (const c of M) { if (c[0] === "if") iru((test(c[1], f) ? c[2] : c[3]) || []); else if (c[0] === "choice") iru((c[2][q.erabu || 0] || [])[1] || []); else { if (c[0] === "flag") f[c[1]] = true; R.push(c); } } };
      iru(L);
      let n = 0, i = -1;
      R.forEach((c, j) => { const e = c[0] === "goto" && SCENES[c[1]] ? SCENES[c[1]].era : c[0] === "era" || c[0] === "flash" ? c[1] : era; if (e !== era && ++n === (q.nanme || 1)) i = j; if (c[0] !== "flash") era = e; });
      if (i < 0) { console.error("歪みが見つからない " + q.ev); return []; }
      const iu = R.map((c, j) => (c[0] === "say" && j < i ? j : -1)).filter((j) => j >= 0), kara = iu.length > 1 ? iu[iu.length - 2] : 0;
      return [...R.slice(0, kara).filter((c) => !["say", "battle", "ma", "yori", "hiku", "shop", "sea", "beat", "roll", "pic", "snd", "bgm"].includes(c[0])), ...R.slice(kara, i + 9)];
    };
    const cmds = q.run || (q.ev ? tane(EVENTS[q.ev], { ...T.state.flags }, T.state.era) : []);
    const saki = [];
    const sagasu = (v) => { if (Array.isArray(v)) { if (v[0] === "goto" && SCENES[v[1]]) saki.push(SCENES[v[1]]); v.forEach(sagasu); } };
    sagasu(cmds);
    for (const n of q.yomu || []) saki.push(SCENES[n]);
    if (!q.okure) for (const sc of saki) for (const n of ["bg_" + sc.id, ...(sc.bgAlt || []).map((a) => "bg_" + a.name)]) A.wantBg(n);
    await new Promise((ok) => setTimeout(ok, 1500));
    K.tomeru();
    await new Promise((ok) => setTimeout(ok, 60));
    for (let i = 0; i < 6; i++) K.susumu(1000 / 60);
    // 着いた所で始まる話があれば、先に終わらせる
    for (let i = 0; i < 900 && T.busy; i++) { const v = T.view; if (v && v.kind === "say") { v.full = true; v.age = 999; T.tap(); } else if (v && v.kind === "ma") v.t = v.ms; else if (v && v.kind === "choice") T.choose(0); K.susumu(1000 / 60); }
    if (T.busy) console.error("始める前から、話か戦いの中 " + (T.view && T.view.kind));
    if (q.era) {
      const L = ui.menuRects ? ui.menuRects() : [];
      window.__oshi = { L };
      return { era: true };
    }
    T.start(cmds);
    return {};
  }, q);
  if (r.era) {
    // 右上の月盤 → 時代の札
    const P = await pg.evaluate(async (era) => { const ui = await import("/src/ui.js"); const { ERAS } = await import("/src/state.js"); let w = null, m = null; for (let x = 900; x < 1280 && !w; x += 6) for (let y = 0; y < 200; y += 6) if (ui.hitWatch && ui.hitWatch(x, y)) { w = [x + 20, y + 20]; break; } for (let x = 0; x < 1280 && !m; x += 8) for (let y = 0; y < 720; y += 8) if (ui.hitMenu(x, y) === era) { m = [x + 12, y + 10]; break; } return { w, m, HL: window.__toki.haba().HL }; }, q.era);
    if (!P.w || !P.m) { ng("月盤の場所が分からない " + JSON.stringify(P)); continue; }
    await osu(P.w[0] + P.HL, P.w[1]);
    await pg.evaluate(() => { for (let i = 0; i < 4; i++) window.__koma.susumu(1000 / 60); });
    await osu(P.m[0] + P.HL, P.m[1]);
  }
  const kiroku = await pg.evaluate(async (q) => {
    const T = window.__toki, K = window.__koma, el = document.getElementById("game"), L = [];
    const toru = q.toru.slice(), miru = () => !!T.watari || (!!T.view && T.view.kind === "flash" && T.view.era !== T.state.era);
    let kara = -1, mae = false, nan = 0;
    for (let n = 0; toru.length && n < 900; n++) {
      const t = (n * 1000) / 60;
      if (miru() && !mae && ++nan === (q.nanme || 1)) kara = t;
      mae = miru();
      if (kara >= 0 && t - kara >= toru[0] - 1) await window.dasu(q.na + "_" + String(toru.shift()).padStart(5, "0"), el.toDataURL("image/jpeg", 0.9));
      K.susumu(1000 / 60);
      L.push([Math.round(t), T.watari ? +T.watari.t.toFixed(3) : null, T.view ? T.view.kind : null, T.state.sceneId, T.state.era, +T.time().toFixed(3)]);
      const v = T.view;
      if (kara < 0 && v && v.kind === "say" && !miru() && n % 4 === 0) { v.full = true; v.age = 999; T.tap(); }
      else if (kara < 0 && v && v.kind === "ma") v.t = v.ms;
      else if (kara < 0 && v && v.kind === "choice") T.choose(q.erabu || 0);
    }
    const mx = 0;
    return { L, mx };
  }, q);
  fs.writeFileSync(path.join(out, q.na + ".json"), JSON.stringify(kiroku.L));
  const W = kiroku.L.filter((v) => v[1] !== null);
  console.log(q.na, "歪み", W.length ? W[0][0] + "〜" + W.at(-1)[0] + "ms" : "なし", "見える", kiroku.L.filter((v) => v[2] === "flash").length + "コマ", "着いた所", kiroku.L.at(-1).slice(3, 5).join("/"));
  await cx.close();
}
await b.close();
console.log(warui ? "例外 " + warui : "例外なし");
process.exit(warui ? 1 : 0);
