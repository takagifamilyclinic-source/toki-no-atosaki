// 本物のゲームを、本当の時間で動かして、絵と音を一緒に録る（人に見せる動画のため）
// 使い方: node tools/rokuga.mjs 出力先 仕事.json [何番目 何人で分けるか]
//   仕事＝[{ na, scene, x, y, flags, party, st, items, do: [...] }] → 出力先/名.webm（絵と音）と 名.json（字幕と、押した所の時刻）
//   do＝["wait",ミリ秒]／["roku"]（ここから録る）／["fuda","字幕"]／["osu",枠x,枠y]／["osuE","式"]（{x,y,w,h} を返す式。そのまん中を押す）
//      ["aruku",場面x]（地面を1回押して、着くまで待つ。人や出口から離れた所を選ぶ）／["osaete",場面x]（右の地面を押さえたまま、そこまで歩く）／["run","式"]／["yomu",行の数,字が出きってから待つミリ秒]（会話を送る）／["matsu","式",長くてもミリ秒]（本当になるまで）
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [out, conf, I = "0", N = "1"] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
setTimeout(() => { console.log("時間切れ"); process.exit(1); }, 110000);
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html", ".mp4": "video/mp4", ".mp3": "audio/mpeg", ".m4a": "audio/mp4" };
const matsu = (ms) => new Promise((ok) => setTimeout(ok, ms));
const b = await hiraku(["--autoplay-policy=no-user-gesture-required"]);
for (const q of JSON.parse(fs.readFileSync(conf)).filter((_, i) => i % +N === +I)) {
  const cx = await b.newContext({ viewport: { width: q.w || 844, height: q.h || 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const pg = await cx.newPage();
  pg.on("pageerror", (e) => console.log("例外", e.message));
  pg.on("console", (m) => m.type() === "error" && !/Failed to load/.test(m.text()) && console.log("例外", m.text().slice(0, 300)));
  await pg.route("https://ev.test/**", (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname), f = path.join(root, p);
    if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
    if (p === "/index.html") return r.fulfill({ contentType: TYPE[".html"], body: fs.readFileSync(f, "utf8").replace(/env\(safe-area-inset-(left|right), 0px\)/g, "47px") });
    r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
  });
  // 音の出口へつなぐ時、録る口へもつなぐ
  await pg.addInitScript(() => {
    const tsunagu = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (d, ...a) {
      if (d instanceof AudioDestinationNode) tsunagu.call(this, (window.__kuchi ||= this.context.createMediaStreamDestination()));
      return tsunagu.call(this, d, ...a);
    };
  });
  const L = [];
  await pg.exposeFunction("kire", (s) => void L.push(Buffer.from(s, "base64")));
  await pg.goto("https://ev.test/blank");
  await pg.evaluate(async (q) => {
    localStorage.setItem("toki.yomi.v1", JSON.stringify({ t: Date.now(), log: [] }));
    const [{ newState }, R, { KEY, serialize }, { SCENES }] = await Promise.all(["state", "data/rpg", "save", "data/scenes"].map((m) => import("/src/" + m + ".js")));
    const s = newState();
    for (const h of q.party || ["nagi"]) s.heroes[h] = R.newHero(h);
    s.party = (q.party || ["nagi"]).slice();
    s.team = s.party.slice(0, 3);
    for (const f of q.flags || []) s.flags[f] = true;
    Object.assign(s.items, q.items || {});
    R.restAll(s);
    Object.assign(s, { mode: "scene", sceneId: q.scene, era: SCENES[q.scene].era, x: q.x, y: q.y || 640, safe: 999 }, q.st || {});
    localStorage.setItem(KEY, serialize(s));
  }, q);
  await pg.goto("https://ev.test/index.html", { waitUntil: "load" });
  await matsu(1600);
  const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  let t0 = 0;
  const K = { fuda: [], osu: [] }, ima = () => (t0 ? (Date.now() - t0) / 1000 : -1);
  const osu = async (X, Y, miseru = true) => {
    const ox = await pg.evaluate(() => window.__toki.haba().OX), u = (X + ox) / (1280 + 2 * ox), v = Y / 720;
    if (t0 && miseru) K.osu.push([ima(), u, v]);
    await pg.touchscreen.tap(box.x + u * box.w, box.y + v * box.h);
  };
  const naru = async (shiki, ms) => { for (const t = Date.now(); Date.now() - t < ms; await matsu(40)) if (await pg.evaluate((e) => !!eval(e), shiki)) return true; console.log(q.na, "ならない", shiki); return false; };
  await osu(640, 438); // つづきから
  await matsu(1200);
  const roku = async () => {
    await naru("window.__toki.sound().loaded.includes('ashi')", 8000);
    await pg.evaluate(() => {
      const el = document.getElementById("game"), e = el.captureStream(60);
      const M = (window.__roku = new MediaRecorder(new MediaStream([...e.getVideoTracks(), ...window.__kuchi.stream.getAudioTracks()]), { mimeType: "video/webm;codecs=vp9,opus", videoBitsPerSecond: 4e7, audioBitsPerSecond: 256000 }));
      window.__ato = Promise.resolve();
      M.ondataavailable = ({ data }) => { window.__ato = window.__ato.then(async () => { const u = new Uint8Array(await data.arrayBuffer()); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); await window.kire(btoa(s)); }); };
      window.__owari = new Promise((ok) => (M.onstop = () => ok(window.__ato)));
      return new Promise((ok) => { M.onstart = ok; M.start(500); });
    });
    t0 = Date.now();
  };
  for (const [nani, ...a] of q.do) {
    if (nani === "wait") await matsu(a[0]);
    if (nani === "roku") await roku();
    if (nani === "fuda") K.fuda.push([ima(), a[0]]);
    if (nani === "osu") await osu(...a);
    if (nani === "osuE") { const r = await pg.evaluate((e) => { const r = eval(e); return r && { x: r.x, y: r.y, w: r.w || 0, h: r.h || 0 }; }, a[0]); if (r) await osu(r.x + r.w / 2, r.y + r.h / 2); else console.log(q.na, "押す所が無い", a[0]); }
    if (nani === "run") await pg.evaluate((e) => { eval(e); }, a[0]);
    if (nani === "matsu") await naru(a[0], a[1] || 5000);
    if (nani === "aruku") {
      const cam = await pg.evaluate(() => window.__toki.cam());
      await osu(a[0] - cam, q.y || 640, false);
      await naru(`Math.abs(window.__toki.state.x - ${a[0]}) < 14`, 9000);
    }
    if (nani === "osaete") {
      const c = await cx.newCDPSession(pg), ox = await pg.evaluate(() => window.__toki.haba().OX), migi = await pg.evaluate((x) => x > window.__toki.state.x, a[0]);
      const ten = [{ x: box.x + (((migi ? 1180 : 700) + ox) / (1280 + 2 * ox)) * box.w, y: box.y + ((q.y || 640) / 720) * box.h }];
      await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: ten });
      await naru(`window.__toki.state.x ${migi ? ">=" : "<="} ${a[0]}`, 9000);
      await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
    if (nani === "yomu") for (let i = 0; i < a[0]; i++) {
      await naru("window.__toki.view && window.__toki.view.kind === 'say' && window.__toki.view.full", 9000);
      await matsu(a[1]);
      await pg.evaluate(() => window.__toki.tap());
      await matsu(60);
    }
  }
  if (t0) {
    K.nagasa = ima();
    await pg.evaluate(() => { window.__roku.stop(); return window.__owari; });
    fs.writeFileSync(path.join(out, q.na + ".webm"), Buffer.concat(L));
    fs.writeFileSync(path.join(out, q.na + ".json"), JSON.stringify(K));
    console.log(q.na, K.nagasa.toFixed(1) + "秒", Math.round(Buffer.concat(L).length / 1e6) + "MB", "字幕", K.fuda.length, "押した所", K.osu.length);
  }
  await cx.close();
}
await b.close();
process.exit(0);
