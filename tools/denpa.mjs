// 電波が弱い時・無い時・版が変わった時を、本物のブラウザとサーバーで確かめる（一度読んだ物を残す役 sw.js の点検）
// 使い方: node tools/denpa.mjs [名,名…]　（書かなければ全部。頭に KIKAI=iphone を付けると WebKit）
// サーバーは空いている番号を自動で使い、終わったら消える。ROOT=場所 で、ほかの版を配る
import { hiraku, IPHONE } from "./hiraku.mjs";
import { tsukuru, atsumeru } from "./kura.mjs";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
const root = pathToFileURL(path.resolve(process.env.ROOT || path.join(import.meta.dirname, "..")) + "/");
const TYPE = { ".js": "text/javascript", ".jpg": "image/jpeg", ".webp": "image/webp", ".png": "image/png", ".html": "text/html", ".mp4": "video/mp4", ".mp3": "audio/mpeg", ".txt": "text/plain", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const BASHO = "/toki-no-atosaki/";
export const matsu = (ms) => new Promise((done) => setTimeout(done, ms));
// 画面の中で調べて、本当にそうなるまで待つ。
// （Playwright の waitForFunction に async の関数を渡すと、答えを待たずに「できた」と返る。約束そのものを「真」と見るため。だから使わない）
export async function naru(pg, fn, arg = null, { timeout = 60000, polling = 50 } = {}) {
  const t0 = Date.now();
  for (;;) {
    const v = await pg.evaluate(fn, arg);
    if (v) return v;
    if (Date.now() - t0 > timeout) throw new Error(`${timeout / 1000}秒待っても、そうならない：` + String(fn).replace(/\s+/g, " ").slice(0, 120));
    await matsu(polling);
  }
}

// 配信のまね。kbs＝1秒に届くKB（みんなで1本の管）、denpa＝false で切れる、kae＝差しかえた中身、henji＝なんでも返す中身
export async function server() {
  const o = { denpa: true, kbs: 0, okure: 0, kae: {}, henji: null, log: [], jikan: 600 };
  let kuda = 0; // 管が空く時刻
  const sv = http.createServer(async (rq, rs) => {
    if (!o.denpa) return void rq.socket.destroy();
    if (o.okure) await matsu(o.okure); // 行って帰る時間
    const u = decodeURIComponent(rq.url.split("?")[0]);
    const na = u.startsWith(BASHO) ? u.slice(BASHO.length) || "index.html" : null;
    let body = null;
    if (na === "blank") return void rs.writeHead(200, { "Content-Type": "text/html" }).end("<body></body>");
    try { body = na && (o.kae[na] ?? fs.readFileSync(new URL(na, root))); } catch { /* 無い */ }
    if (o.henji) body = Buffer.from(o.henji);
    o.log.push(na);
    if (o.kiroku) { o.kiroku(na, "始"); rs.on("finish", () => o.kiroku(na, "終", (body || "").length / 1024)); }
    if (body === null) return void rs.writeHead(404).end();
    body = Buffer.from(body);
    const type = o.henji ? "text/html" : TYPE[path.extname(na)] || "application/octet-stream";
    // 公開先（GitHub Pages）と同じ、10分の持ち時間（jikan）と、中身のしるし
    const h = { "Content-Type": type, "Cache-Control": "max-age=" + o.jikan, ETag: `"${body.length}-${body.subarray(0, 64).toString("hex").slice(0, 20)}-${body.at(-9) ?? 0}"`, "Accept-Ranges": "bytes" };
    if (rq.headers["if-none-match"] === h.ETag) return void rs.writeHead(304, h).end();
    let kara = 0, made = body.length - 1, code = 200;
    const m = /^bytes=(\d*)-(\d*)$/.exec(rq.headers.range || "");
    if (m) { kara = +m[1] || 0; made = m[2] ? Math.min(+m[2], made) : made; code = 206; h["Content-Range"] = `bytes ${kara}-${made}/${body.length}`; }
    rs.writeHead(code, { ...h, "Content-Length": made - kara + 1 });
    if (!o.kbs) return void rs.end(body.subarray(kara, made + 1));
    for (let i = kara; i <= made; i += 8192) {
      const n = Math.min(8192, made + 1 - i);
      kuda = Math.max(Date.now(), kuda) + (n / 1024 / o.kbs) * 1000;
      await matsu(kuda - Date.now());
      if (!o.denpa || rs.destroyed) return void rq.socket.destroy();
      rs.write(body.subarray(i, i + n));
    }
    rs.end();
  });
  await new Promise((done) => sv.listen(0, "127.0.0.1", done));
  o.url = `http://127.0.0.1:${sv.address().port}${BASHO}`;
  o.owari = () => { sv.closeAllConnections(); sv.close(); };
  // 新しい版に差しかえる。kae＝{名: 中身}
  o.han = (version, kae) => {
    const L = { ...atsumeru(root), ...kae };
    L["src/update.js"] = Buffer.from(String(L["src/update.js"]).replace(/VERSION = ".*?"/, `VERSION = "${version}"`));
    const { json, han } = tsukuru(L, version);
    const sw = fs.readFileSync(new URL("sw.js", root), "utf8").replace(/^const HAN = ".*";/m, `const HAN = "${han}";`);
    return { ...kae, "src/update.js": L["src/update.js"], "kura.json": json, "sw.js": sw, "version.txt": version + "\n" };
  };
  return o;
}

// 1〜2章の、ある場面から始まる記録を入れておく
const KIROKU = async (scene) => {
  const { newState } = await import("./src/state.js");
  const { newHero, restAll } = await import("./src/data/rpg.js");
  const { KEY, serialize } = await import("./src/save.js");
  const { SCENES } = await import("./src/data/scenes.js");
  const s = newState();
  for (const h of ["nagi", "sayo", "hayase"]) s.heroes[h] = newHero(h);
  s.party = ["nagi", "sayo", "hayase"]; s.team = s.party.slice();
  for (const f of ["intro", "delivered", "gone", "cord", "wick", "watch", "moonwatch", "arrived_past", "sayo", "hayase"]) s.flags[f] = true;
  s.visited = ["now", "past"];
  restAll(s);
  Object.assign(s, { mode: "scene", sceneId: scene, era: SCENES[scene].era, x: 900, y: 640 });
  localStorage.setItem(KEY, serialize(s));
  localStorage.setItem("toki.yomi.v1", JSON.stringify({ t: Date.now(), log: [] }));
};

export const brauzer = await hiraku(["--autoplay-policy=no-user-gesture-required"]);
export async function sumaho() {
  const cx = await brauzer.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const o = { cx, rei: [] };
  // アプリを開く。題の画面が描けるまで待つ
  o.aku = async (sv, { scene, kiroku = true } = {}) => {
    const pg = await cx.newPage();
    pg.on("pageerror", (e) => o.rei.push(e.message));
    pg.on("console", (m) => m.type() === "error" && !/Failed to load|net::|ERR_|access control|network connection|Load failed|Failed to fetch/i.test(m.text()) && o.rei.push(m.text().slice(0, 200)));
    if (kiroku && scene) {
      await pg.goto(sv.url + "blank");
      await pg.evaluate(KIROKU, scene);
    }
    const t0 = Date.now();
    await pg.goto(sv.url, { waitUntil: "commit" });
    await pg.waitForFunction(() => window.__toki, null, { timeout: 60000 });
    o.dai = Date.now() - t0;
    return pg;
  };
  o.tojiru = async (pg) => { await pg.close(); await matsu(300); };
  return o;
}
// 残っている物の数（コードの版の名・絵と曲の数）
export const hako = (pg) => pg.evaluate(async () => {
  const L = {};
  for (const k of await caches.keys()) L[k.replace("tokinoatosaki-", "")] = (await (await caches.open(k)).keys()).map((r) => r.url.split("/toki-no-atosaki/")[1].split("?")[0]);
  return L;
});
// 残す役が動き出すまで待つ
export const ugoku = (pg) => pg.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 30000 });
// 画面の1点（1280×720 の座標）を押す
export async function osu(pg, x, y) {
  const q = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return [r.left, r.top, r.width, r.height, window.__toki.haba().OX]; });
  await pg.touchscreen.tap(q[0] + ((x + q[4]) * q[2]) / (1280 + 2 * q[4]), q[1] + (y * q[3]) / 720);
}
// 続きから始めて、場面の絵が出るまでの時間（ミリ秒）
export async function tsuzuki(pg, scene, kagiri = 60000) {
  const t0 = Date.now();
  await osu(pg, 640, 438);
  await naru(pg, async (na) => {
    const { ART } = await import("./src/art.js");
    return window.__toki.screen === "play" && !!ART["bg_" + na];
  }, scene, { timeout: kagiri });
  return Date.now() - t0;
}
const han = (pg) => pg.evaluate(async () => (await import("./src/update.js")).VERSION);
const eAru = (pg, na) => pg.evaluate(async (n) => !!(await import("./src/art.js")).ART[n], na);
// 先読みの絵がぜんぶ届き、その全部が残るまで待つ。残っている絵と曲の数を返す
// （役が動き出した瞬間に読んでいた途中の絵は、20秒後の2回目の知らせで残る。だから、それより長く待つ）
async function ochitsuku(pg, byou = 40) {
  await naru(pg, async () => { const A = await import("./src/art.js"); return A.HAVE.every((n) => A.ART[n]); }, null, { timeout: byou * 1000, polling: 300 });
  const nokori = async () => {
    const L = new Set(((await hako(pg)).mono || []).map((f) => f.replace(/^assets\//, "").replace(/\.\w+$/, "")));
    return (await pg.evaluate(async () => (await import("./src/art.js")).HAVE)).filter((n) => !L.has(n));
  };
  let L = await nokori();
  for (let i = 0; i < 60 && L.length; i++) { await matsu(500); L = await nokori(); }
  if (L.length) throw new Error(`読んだのに残っていない絵 ${L.length}：` + L.slice(0, 6).join(" "));
  return (await hako(pg)).mono.length;
}

const D = process.env.OUT || "";
const utsusu = async (pg, na) => D && (await pg.screenshot({ path: path.join(D, `${IPHONE ? "wk_" : ""}${na}.png`) }));
const BA = {
  // はじめて開く → ぜんぶ残る → 電波なしで開いて、そのまま遊べる
  async hajimete(ok) {
    const sv = await server(), sm = await sumaho();
    let pg = await sm.aku(sv, { scene: "port_past" });
    await ugoku(pg);
    await tsuzuki(pg, "port_past");
    const n = await ochitsuku(pg);
    const h = await hako(pg), code = Object.keys(h).find((k) => k.startsWith("code-"));
    const q = JSON.parse(fs.readFileSync(new URL("kura.json", root)));
    ok(h[code].length === Object.keys(q.code).length + 1, `コード ${h[code].length}`);
    ok(n > 380, `絵と曲 ${n}`);
    ok(h.mono.includes("assets/title.jpg"), "役が動き出す前に読んだ、題の絵も残っている");
    await sm.tojiru(pg);
    sv.denpa = false; // 機内モード
    sv.log = [];
    pg = await sm.aku(sv);
    ok(await naru(pg, async () => !!(await import("./src/art.js")).ART.title, null, { timeout: 5000 }).then(() => true, () => false), `電波なしで題の画面まで ${sm.dai}ミリ秒`);
    await utsusu(pg, "nashi_dai");
    const ms = await tsuzuki(pg, "port_past", 8000).catch(() => null);
    ok(ms !== null, `つづきの場面まで ${ms}ミリ秒`);
    await matsu(1500);
    await utsusu(pg, "nashi_bamen");
    ok(await eAru(pg, "pc_nagi") && await eAru(pg, "pc_sayo"), "人の絵もある");
    const oto = await pg.evaluate(() => window.__toki.sound());
    ok(true, "鳴っている曲 " + JSON.stringify(oto).slice(0, 90));
    ok(sv.log.length === 0 && !sm.rei.length, "例外 " + sm.rei.length);
    sv.owari();
  },
  // 新しい版が出た。題の画面で替わり、変わった物だけ読む
  async kawaru(ok) {
    const sv = await server(), sm = await sumaho();
    let pg = await sm.aku(sv, { scene: "port_past" });
    await ugoku(pg);
    await tsuzuki(pg, "port_past");
    const n = await ochitsuku(pg);
    const atta = (await hako(pg)).mono;
    const mae = await han(pg);
    await sm.tojiru(pg);
    const title = Buffer.concat([fs.readFileSync(new URL("assets/title.jpg", root)), Buffer.from("描き直した")]);
    sv.kae = sv.han("9.9.9", { "assets/title.jpg": title });
    sv.log = [];
    pg = await sm.aku(sv);
    const t0 = Date.now();
    let v = "";
    while (Date.now() - t0 < 9000 && v !== "9.9.9") { await matsu(100); v = await han(pg).catch(() => ""); }
    ok(v === "9.9.9", `${mae} → ${v} 題の画面のまま ${Date.now() - t0}ミリ秒で替わった`);
    await matsu(1500);
    const h = await hako(pg);
    ok(Object.keys(h).filter((k) => k.startsWith("code-")).length === 1, "前の版のコードは残っていない");
    ok(h.mono.length >= n - 1, `絵と曲 ${n} → ${h.mono.length}`);
    const yonda = [...new Set(sv.log)].filter((x) => !/mp4$|version|icon/.test(x) && (atta.includes(x) || !x.startsWith("assets/")));
    // 入れ替わりの一瞬に、前の版の画面が頼んだ数枚は、網へ聞きに行くことがある
    ok(yonda.length <= 15 && yonda.includes("assets/title.jpg"), `残してあった ${n} のうち読み直した物 ${yonda.length}：` + yonda.join(" "));
    ok(!sm.rei.length, "例外 " + sm.rei.join(" "));
    sv.owari();
  },
  // 遊んでいる途中に新しい版がそろっても、画面は変わらない。次に開くと替わる
  async tochu(ok) {
    const sv = await server(), sm = await sumaho();
    let pg = await sm.aku(sv, { scene: "port_past" });
    await ugoku(pg);
    await matsu(1500);
    await sm.tojiru(pg);
    sv.kae = sv.han("9.9.9", {});
    sv.okure = 400; // 新しい版がそろう前に、遊び始める
    pg = await sm.aku(sv);
    await tsuzuki(pg, "port_past");
    let kieta = false;
    pg.on("framenavigated", () => (kieta = true));
    await matsu(6000);
    const machi = await pg.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()).waiting);
    ok(!kieta && (await han(pg)) !== "9.9.9", "遊んでいる画面は、そのまま");
    ok(machi, "新しい版は、裏でそろって待っている");
    await sm.tojiru(pg);
    sv.okure = 0;
    pg = await sm.aku(sv);
    await matsu(2500);
    ok((await han(pg)) === "9.9.9", "次に開いたら " + (await han(pg)));
    ok(!sm.rei.length, "例外 " + sm.rei.join(" "));
    sv.owari();
  },
  // 公開の途中（一部のファイルだけ新しい）。前の版のまま遊べて、そろったら替わる
  async tochuhan(ok) {
    const sv = await server(), sm = await sumaho();
    let pg = await sm.aku(sv, { scene: "port_past" });
    await ugoku(pg);
    await matsu(1000);
    const mae = await han(pg);
    await sm.tojiru(pg);
    const atarashii = sv.han("9.9.9", { "src/hito.js": fs.readFileSync(new URL("src/hito.js", root)) + "\n// 直した" });
    const { "src/hito.js": x, ...tarinai } = atarashii;
    sv.kae = tarinai; // hito.js だけ、まだ古い
    pg = await sm.aku(sv);
    await matsu(3000);
    ok((await han(pg)) === mae, "そろうまでは " + (await han(pg)));
    await tsuzuki(pg, "port_past");
    await sm.tojiru(pg);
    sv.kae = atarashii;
    pg = await sm.aku(sv);
    await matsu(3000);
    ok((await han(pg)) === "9.9.9", "そろったら " + (await han(pg)));
    ok(!sm.rei.length, "例外 " + sm.rei.join(" "));
    sv.owari();
  },
  // 駅の Wi-Fi（何を頼んでも、案内の画面が返る）
  async annai(ok) {
    const sv = await server(), sm = await sumaho();
    let pg = await sm.aku(sv, { scene: "port_past" });
    await ugoku(pg);
    await tsuzuki(pg, "port_past");
    const n = await ochitsuku(pg);
    await sm.tojiru(pg);
    sv.henji = "<html>ログインしてください</html>";
    pg = await sm.aku(sv);
    await tsuzuki(pg, "port_past");
    await matsu(2500);
    ok((await hako(pg)).mono.length === n, `絵と曲 ${n} のまま`);
    await sm.tojiru(pg);
    sv.henji = null;
    pg = await sm.aku(sv);
    ok(await tsuzuki(pg, "port_past", 8000), "案内が消えたあとも、ふつうに開く");
    ok(!sm.rei.length, "例外 " + sm.rei.join(" "));
    sv.owari();
  },
  // 同じ配信元の、ほかのアプリに、控えを丸ごと消された
  async kieta(ok) {
    const sv = await server(), sm = await sumaho();
    let pg = await sm.aku(sv, { scene: "port_past" });
    await ugoku(pg);
    await matsu(1500);
    await pg.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); });
    await sm.tojiru(pg);
    pg = await sm.aku(sv);
    ok(await tsuzuki(pg, "port_past", 9000), "開いて、続きから遊べる");
    await matsu(2500);
    const h = await hako(pg), code = Object.keys(h).find((k) => k.startsWith("code-"));
    ok(code && h[code].includes("kura.json"), "コードを作り直した " + (code ? h[code].length : 0));
    await sm.tojiru(pg);
    sv.denpa = false;
    pg = await sm.aku(sv);
    ok((await pg.evaluate(() => window.__toki.screen)) === "title", "そのあとは、電波なしでも開く");
    ok(!sm.rei.length, "例外 " + sm.rei.join(" "));
    sv.owari();
  },
  // 遊んでいる途中で切れて、20秒でもどる
  async kireru(ok) {
    const sv = await server(), sm = await sumaho();
    sv.kbs = 900; // はじめて遊ぶ人。まだ、ほとんど読めていない
    const pg = await sm.aku(sv, { scene: "port_past" });
    await tsuzuki(pg, "port_past");
    sv.denpa = false;
    await matsu(20000);
    const nai = await pg.evaluate(async () => { const A = await import("./src/art.js"); return A.HAVE.filter((n) => !A.ART[n]).length; });
    sv.denpa = true;
    sv.kbs = 0;
    await matsu(16000);
    const ato = await pg.evaluate(async () => { const A = await import("./src/art.js"); return A.HAVE.filter((n) => !A.ART[n]); });
    ok(nai > 50 && ato.length === 0, `切れているあいだ、まだの絵 ${nai} → もどって16秒 ${ato.length} ${ato.slice(0, 5).join(" ")}`);
    ok(!sm.rei.length, "例外 " + sm.rei.join(" "));
    sv.owari();
  },
  // 遅い電波（1秒80KB・行って帰るのに0.3秒）で、翌日また開く。osoi＝ブラウザの手元に、きのう読んだ物が残っている／osoi2＝もう捨てられている
  osoi: (ok) => osoi(ok, 0),
  osoi2: (ok) => osoi(ok, "0, no-store"),
};
async function osoi(ok, jikan) {
  const sv = await server(), sm = await sumaho();
  sv.jikan = jikan;
  let pg = await sm.aku(sv, { scene: "port_past" });
  if (fs.existsSync(new URL("sw.js", root))) await ugoku(pg);
  await tsuzuki(pg, "port_past");
  await matsu(6000);
  await sm.tojiru(pg);
  sv.kbs = 80;
  sv.okure = 300;
  const t2 = Date.now();
  pg = await sm.aku(sv);
  await naru(pg, async () => !!(await import("./src/art.js")).ART.title);
  sm.daiE = Date.now() - t2;
  const ms = await tsuzuki(pg, "port_past");
  const t1 = Date.now();
  await naru(pg, async () => { const { ART } = await import("./src/art.js"); return !!(ART.pc_nagi && ART.pc_sayo && ART.pc_hayase); });
  ok(true, `題の画面まで ${(sm.dai / 1000).toFixed(1)}秒（題の絵が出るまで ${(sm.daiE / 1000).toFixed(1)}秒）、つづきの場面まで さらに ${(ms / 1000).toFixed(1)}秒、人の絵まで さらに ${((Date.now() - t1) / 1000).toFixed(1)}秒`);
  sv.owari();
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const na = process.argv[2] ? process.argv[2].split(",") : Object.keys(BA);
  let ng = 0;
  await Promise.all(na.map(async (n) => {
    const L = [];
    const t0 = Date.now();
    try { await BA[n]((yoi, bun) => { L.push((yoi ? "○ " : "× ") + bun); if (!yoi) ng++; }); } catch (e) { ng++; L.push("× 止まった " + e.message.split("\n")[0]); }
    console.log(`【${n}】${((Date.now() - t0) / 1000).toFixed(0)}秒\n  ` + L.join("\n  "));
  }));
  await brauzer.close();
  console.log(ng ? `だめ ${ng}` : "ぜんぶ○");
  process.exit(ng ? 1 : 0);
}
