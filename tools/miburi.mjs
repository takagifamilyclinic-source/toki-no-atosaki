// 会話の身ぶりの総点検：全部の出来事を本物の画面で流し、せりふごとに「だれが・どの絵で・画面のどこに立って話しているか」を書き出す
// 使い方: node tools/miburi.mjs 仕事.json 出力.json [何番目 何人で分けるか] [絵のフォルダ] [コマの秒,秒…]
//   仕事＝[{id 出来事の名, s 始まりの形（sceneId・x・flags・party・team）}…]。絵のフォルダを書くと、話している人の所だけ切り出して並べた絵も作る
//   HITOTSU=1 を付けると、絵と表情の同じ組み合わせは1度だけ切り出す
//   MINNA=1 を付けると、その時に描かれている全員（奥から順）と、窓に出ている顔の絵の四角も書き出す（隠れていないかを数えるため）
//   MATSU=1.2 を付けると、1行ごとに、その秒だけ待ってから書き出す（読む速さ。歩いている途中の人を数えないため）
//   SAKI=3 を付けると、1つの出来事につき、はじめの3行だけ見る
//   ZENTAI=1 を付けると（絵のフォルダも書く）、切り出しではなく、1行につき1枚の画面全体を並べる
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [inp, out, ban = "0", kazu = "1", e = "", byou = "0.2,1.1"] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(inp)).filter((j, i) => j && i % +kazu === +ban);
if (e) fs.mkdirSync(e, { recursive: true });
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html" };
const b = await hiraku();
const cx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pg = await cx.newPage();
pg.on("pageerror", (x) => console.log("例外", x.message));
let ayamari = 0;
pg.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && ++ayamari <= 3 && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname), f = path.join(root, p);
  if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  if (/\.(mp3|m4a|mp4)$/.test(p) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
  if (p === "/index.html") return r.fulfill({ contentType: TYPE[".html"], body: fs.readFileSync(f, "utf8").replace(/env\(safe-area-inset-(left|right), 0px\)/g, "47px") });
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
let mai = 0;
await pg.exposeFunction("dasu", (url) => fs.writeFileSync(path.join(e, `${ban}_${String(mai++).padStart(3, "0")}.jpg`), Buffer.from(url.split(",")[1], "base64")));
// 記録を1つ置いて、「つづきから」で入る
await pg.goto("https://ev.test/blank");
await pg.evaluate(async () => {
  const [{ newState }, R, { KEY, serialize }] = await Promise.all(["state", "data/rpg", "save"].map((m) => import("/src/" + m + ".js")));
  const s = newState();
  s.heroes.nagi = R.newHero("nagi"); s.party = ["nagi"]; s.team = ["nagi"]; s.flags.intro = true; s.mode = "scene"; s.sceneId = "port_now"; s.era = "now"; s.x = 900; s.y = 640;
  localStorage.setItem(KEY, serialize(s));
  localStorage.setItem("toki.yomi.v1", JSON.stringify({ t: Date.now(), log: [] }));
});
await pg.goto("https://ev.test/index.html", { waitUntil: "load" });
await pg.waitForTimeout(1500);
const box = await pg.evaluate(() => { const r = document.getElementById("game").getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
await pg.touchscreen.tap(box.x + box.w / 2, box.y + (438 / 720) * box.h);
await pg.waitForTimeout(500);
const res = await pg.evaluate(async ([jobs, toru, byou, hitotsu, minna, matsu, saki, zentai]) => {
  const sumi = new Set();
  const T = window.__toki, K = window.__koma, el = document.getElementById("game");
  const [{ EVENTS }, A, H, MB, { NA }, R, { newState }, { SCENES }, Kao, UI, COND] = await Promise.all(["data/script", "art", "hito", "miburi", "data/kao_na", "data/rpg", "state", "data/scenes", "kao", "ui", "cond"].map((m) => import("/src/" + m + ".js")));
  const nete = (ms) => new Promise((ok) => setTimeout(ok, ms));
  // 描かれた人を控える
  let L = [];
  A.setHito((g, name, i, x, y, h, flip, puff, put) => {
    if (g.canvas === el) { const m = g.getTransform(); L.push([name, Math.round(m.a * x + m.c * y + m.e), Math.round(m.b * x + m.d * y + m.f), Math.round(Math.abs(m.d) * h), m.a * (flip ? -1 : 1) < 0 ? 1 : 0, i, MB.miburiOf(name) ? 1 : 0]); }
    return H.hito(g, name, i, x, y, h, flip, puff, put);
  });
  const hiraku = (c) => c.flatMap((q) => (q[0] === "choice" ? q[2].flatMap((o) => hiraku(o[1] || [])) : ["battle", "shop", "beat", "roll", "sea", "bgm", "snd", "keep"].includes(q[0]) ? [] : q[0] === "if" ? [["if", q[1], hiraku(q[2] || []), hiraku(q[3] || [])]] : [q]));
  for (let i = 0; i < 80 && T.screen !== "play"; i++) await nete(50);
  if (T.screen !== "play") throw new Error("遊びの画面に入れない");
  K.tomeru();
  await nete(60);
  const gyou = [], S = { c: null, g: null, n: 0 }, HAKO = 190, RETSU = 12, DAN = 7;
  const kami = () => { S.c = document.createElement("canvas"); S.c.width = HAKO * RETSU; S.c.height = (HAKO + 16) * DAN; S.g = S.c.getContext("2d"); S.g.fillStyle = "#181c26"; S.g.fillRect(0, 0, S.c.width, S.c.height); S.n = 0; };
  const dasu = async () => { if (S.n) await window.dasu(S.c.toDataURL("image/jpeg", 0.86)); S.c = null; };
  const nuku = async (p, fuda) => { if (!S.c) kami(); const c = S.n % RETSU, r = Math.floor(S.n / RETSU), w = p[3] * 1.5; S.g.drawImage(el, p[1] - w / 2, p[2] - w * 0.86, w, w, c * HAKO + 1, r * (HAKO + 16), HAKO - 2, HAKO); S.g.fillStyle = "#ffd98a"; S.g.font = "11px sans-serif"; S.g.fillText(fuda, c * HAKO + 3, r * (HAKO + 16) + HAKO + 12); if (++S.n >= RETSU * DAN) await dasu(); };
  // 画面全体を、横4・たて7に並べる
  const zenbu = async (fuda) => {
    const w = 468, h = Math.round((w * el.height) / el.width);
    if (!S.c) { S.c = document.createElement("canvas"); S.c.width = (w + 4) * 4; S.c.height = (h + 18) * 7; S.g = S.c.getContext("2d"); S.g.fillStyle = "#181c26"; S.g.fillRect(0, 0, S.c.width, S.c.height); S.n = 0; }
    const x = (S.n % 4) * (w + 4), y = Math.floor(S.n / 4) * (h + 18);
    S.g.imageSmoothingQuality = "high"; S.g.drawImage(el, x, y, w, h); S.g.fillStyle = "#ffe070"; S.g.font = "12px sans-serif"; S.g.fillText(fuda, x + 3, y + h + 13);
    if (++S.n === 28) { await dasu(); S.n = 0; }
  };
  // 窓に出ている顔の絵の四角 [左, 上, 右, 下]（画面の点）
  const kaoHako = (v) => {
    const k = Kao.kaoOf(v);
    if (!k) return null;
    const { x } = UI.sayMado(), { OX, dpr } = T.haba(), { w, h, ten, yoru } = k.q;
    const x0 = x + 6 + yoru * ten;
    return [x0, 683 - h * ten, x0 + w * ten, 683].map((n, i) => Math.round((n + (i % 2 ? 0 : OX)) * dpr));
  };
  const oya = T.state; // 遊びの記録（中身を入れ替えて使う）
  for (const j of jobs) {
    for (let i = 0; i < 900 && T.busy; i++) { const v = T.view; for (const k of ["battle", "shop", "beat", "roll"]) if (T[k]) T[k].done = "win"; if (v && v.kind === "choice") T.choose(0); else { if (v) { v.full = true; v.age = 999; v.t = 9999; } T.tap(); } K.susumu(33); }
    const s0 = newState();
    for (const k of Object.keys(oya)) delete oya[k];
    Object.assign(oya, s0, { sceneId: j.s.sceneId === "port_now" ? "hill_now" : "port_now", era: "now", mode: "scene", x: 400, y: 640 });
    K.susumu(16);
    Object.assign(oya, JSON.parse(JSON.stringify(j.s)), { mode: "scene", y: Math.max(SCENES[j.s.sceneId].band[0] + 10, Math.min(SCENES[j.s.sceneId].band[1], j.s.y || 620)) });
    T.lead0();
    oya.heroes = {};
    for (const h of oya.party) oya.heroes[h] = R.newHero(h);
    const c = hiraku(EVENTS[j.id]);
    // 使う絵を先に読む
    const yobu = new Set(Kao.kaoSaki([c]));
    for (let i = 0; i < 6; i++) K.susumu(33);
    for (const [n] of L) yobu.add(n);
    yobu.forEach(A.want);
    const ima = SCENES[j.s.sceneId], kae = (ima.bgAlt || []).find((v) => COND.test(v.when, oya.flags)), bg = "bg_" + (kae ? kae.name : ima.id);
    for (let i = 0; i < 400 && (A.bgComing(bg) || A.artBusy() || [...yobu].some((n) => !A.ART[n] && !A.todokanai(n))); i++) await nete(25);
    c.moto = EVENTS[j.id]; // もとの出来事（どの人・物に話しかけたかが、分かるように）
    if (!T.start(c)) { gyou.push([j.id, -1, "始まらない"]); continue; }
    let n = 0;
    for (let i = 0; i < 6000 && T.busy && n < saki; i++) {
      if (T.matsuE) { await nete(20); K.susumu(16); continue; } // 早送りの途中でも、絵が届くのは本当に待つ
      const v = T.view;
      if (!v || v.kind !== "say") { L = []; K.susumu(33); if (v && v.kind === "choice") T.choose(0); if (i % 12 === 0 && A.artBusy()) await nete(20); continue; }
      const id = (v.iro || "").split(":")[0] === "無" || !v.who ? null : (v.iro || "").split(":")[1] || NA[v.who] || null;
      if (!v.who) { v.full = true; v.age = 999; T.tap(); L = []; K.susumu(16); continue; }
      // 立つ所へ寄るのを待ってから
      if (!n) for (let k = 0; k < 24; k++) K.susumu(33);
      for (let k = 0; k < matsu * 30; k++) K.susumu(33);
      v.full = !toru || (hitotsu && !L.some(([a]) => MB.hitoNa(a) === id && !sumi.has(a + "|" + (v.iro || "").split(":")[0]))); v.age = 999;
      const at = byou.slice();
      let u = 0;
      const kiroku = () => L.filter(([a]) => /^(pc|walk|npc|mu|foe|hero)_/.test(a));
      L = []; K.susumu(16); u += 0.016; L = []; K.susumu(16); u += 0.016;
      const P = kiroku(), mine = P.filter(([a]) => MB.hitoNa(a) === id);
      gyou.push([j.id, n, v.who, id, v.iro || "", oya.sceneId, mine, mine.length ? null : [...new Set(P.map((p) => p[0]))], v.text.slice(0, 30), T.pic || null, ...(minna ? [P, kaoHako(v)] : [])]);
      if (toru && zentai) await zenbu(`${j.id}#${n} ${v.who} ${oya.sceneId}`);
      const kono = mine.find((p) => p[6]) || mine[0];
      const kumi = kono && kono[0] + "|" + (v.iro || "").split(":")[0];
      if (toru && !zentai && mine.length && !(hitotsu && sumi.has(kumi))) for (const t of (sumi.add(kumi), at)) { while (u < t) { K.susumu(16); u += 0.016; } await nuku(kono, `${j.id}#${n} ${v.iro || "-"} ${t}`); }
      n++;
      v.full = true; v.age = 999; T.tap();
    }
  }
  await dasu();
  return gyou;
}, [jobs, !!e, byou.split(",").map(Number), !!process.env.HITOTSU, !!process.env.MINNA, +(process.env.MATSU || 0), +(process.env.SAKI || 1e9), !!process.env.ZENTAI]);
fs.writeFileSync(out, JSON.stringify(res));
console.log(`${ban}/${kazu}`, jobs.length + "本", res.length + "行", mai ? mai + "枚" : "", "エラー", ayamari);
await b.close();
