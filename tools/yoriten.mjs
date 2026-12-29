// 話の山場の寄り（yori.js）の総点検：台本の寄りを、全部、本物の画面で流して確かめる
// 使い方: node tools/yoriten.mjs 仕事.json 出力先のフォルダ [何番目 何人で分けるか]
//   仕事＝[{id 出来事の名, s 始まりの形（sceneId・x・flags・party・team）}…]（tools/miburi.mjs と同じ。寄りの無い話は、とばす）
//   寄りごとに、寄る前（_a）と寄りきった所（_b）の画面を jpg に残し、相手の居場所・倍・画面のどこに来たかを、出力先/何番目.json に書く
//   HAYAI=1 を付けると、絵は残さず、せりふを 0.35秒ごとに送る（寄る途中・引く途中で次へ進んでも、画面が飛ばないか）
//   DAKE=話の名,話の名 を付けると、その話だけ
//   HABA=画面の幅（高さは390）、KIKAI=iphone で WebKit、HIRA=1 で奥行きの使えない端末（WebGL なし）、ROOT=別の版の場所
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = process.env.ROOT || path.resolve(import.meta.dirname, "..");
const [inp, out, ban = "0", kazu = "1"] = process.argv.slice(2), HAYAI = !!process.env.HAYAI, DAKE = process.env.DAKE?.split(",");
setTimeout(() => { console.log("時間切れ", ban); process.exit(1); }, 1000 * +(process.env.BYOU || 170)).unref();
fs.mkdirSync(out, { recursive: true });
const { EVENTS } = await import("../src/data/script.js");
const aru = (c) => c.some((q) => q[0] === "yori" || (q[0] === "hiku" && q[2] !== undefined) || (q[0] === "choice" && q[2].some((o) => aru(o[1] || []))) || (q[0] === "if" && (aru(q[2] || []) || aru(q[3] || []))));
// 寄りごとに、そこを通るための旗の条件 [[条件, 真か偽か]…] を集める
const michi = (c, p, L) => {
  for (const q of c) {
    if (q[0] === "if") { michi(q[2] || [], [...p, [q[1], true]], L); michi(q[3] || [], [...p, [q[1], false]], L); }
    else if (q[0] === "choice") for (const o of q[2]) michi(o[1] || [], p, L);
    else if (q[0] === "yori" || (q[0] === "hiku" && q[2] !== undefined)) L.push(p);
  }
  return L;
};
const { test } = await import("../src/cond.js");
// 旗を、その条件が want になるように直す
const naosu = (c, want, f) => {
  if (c === undefined || c === null || test(c, f) === want) return;
  if (typeof c === "string") { if (want) f[c] = true; else delete f[c]; }
  else if ("not" in c) naosu(c.not, !want, f);
  else if ((c.all && want) || (c.any && !want)) for (const v of c.all || c.any) naosu(v, want, f);
  else {
    // どれか1つを変えればよい時は、いま立っている旗を外すほうを先に（話を先へ進めすぎない）
    const L = c.all || c.any;
    naosu(L.find((v) => typeof v === "string" && f[v] && !want) ?? L.filter((v) => typeof v === "string" || "not" in v).pop() ?? L[0], want, f);
  }
};
const { SCENES } = await import("../src/data/scenes.js");
const jobs = [];
for (const j of JSON.parse(fs.readFileSync(inp))) {
  if (!j || !EVENTS[j.id] || !aru(EVENTS[j.id]) || (DAKE && !DAKE.includes(j.id))) continue;
  const michis = michi(EVENTS[j.id], [], []), sumi = new Set();
  // 話しかける人・調べる物が、そこにいる条件も合わせる
  const mono = Object.values(SCENES[j.s.sceneId].objs || []).filter((o) => o.event === j.id);
  for (const p of michis) {
    const f = { ...j.s.flags };
    for (let k = 0; k < 4; k++) { if (mono.length && !mono.some((o) => test(o.when, f))) naosu(mono[0].when, true, f); for (const [c, w] of p) naosu(c, w, f); }
    const key = Object.keys(f).sort().join();
    if (sumi.has(key)) continue;
    sumi.add(key);
    const bad = p.filter(([c, w]) => test(c, f) !== w);
    if (bad.length) console.log("旗がそろわない", j.id, JSON.stringify(bad).slice(0, 200));
    jobs.push({ ...j, na: j.id + (sumi.size > 1 ? "-" + sumi.size : ""), s: { ...j.s, flags: f } });
  }
}
jobs.splice(0, jobs.length, ...jobs.filter((j, i) => i % +kazu === +ban));
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".html": "text/html" };
const b = await hiraku();
const cx = await b.newContext({ viewport: { width: +(process.env.HABA || 844), height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const pg = await cx.newPage();
let ayamari = 0;
pg.on("pageerror", (x) => { ayamari++; console.log("例外", x.message); });
pg.on("console", (m) => m.type() === "error" && !/404/.test(m.text()) && ++ayamari <= 3 && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname), f = path.join(root, p);
  if (p === "/blank") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  if (/\.(mp3|m4a|mp4)$/.test(p) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
  if (p === "/index.html") return r.fulfill({ contentType: TYPE[".html"], body: fs.readFileSync(f, "utf8").replace(/env\(safe-area-inset-(left|right), 0px\)/g, "47px") });
  // 時計を1コマ33ミリ秒で進めるので、そのままだと「重い端末」と思われて、しばらく奥行きなしの絵になる。その切り替えを止める
  if (p === "/src/relief.js") {
    // __oku＝いま、奥行きがどれだけ効いているか（0＝平らな絵〜1）。奥行きの絵が届くのを待つのに使う
    let t = fs.readFileSync(f, "utf8");
    for (const [a, b] of [["if (m > 24)", "if (m > 9e9)"], ["  now = null;\n", "  now = null;\n  globalThis.__oku = 0;\n"], ["  now = { dp, w, x, v, k };\n", "  now = { dp, w, x, v, k };\n  globalThis.__oku = k;\n"]]) {
      if (t.split(a).length !== 2) throw new Error("relief.js の形が変わっている：" + a);
      t = t.replace(a, b);
    }
    return r.fulfill({ contentType: TYPE[".js"], body: t });
  }
  r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
});
if (process.env.HIRA) await pg.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return /webgl/.test(k) ? null : g.call(this, k, ...a); }; });
await pg.addInitScript(() => {
  const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window);
  const K = (window.__koma = { te: false, now: 0, cb: [] });
  performance.now = () => (K.te ? K.now : now());
  window.requestAnimationFrame = (f) => (K.te ? K.cb.push(f) : raf(f));
  K.tomeru = () => { K.now = now(); K.te = true; };
  K.susumu = (ms) => { K.now += ms; const L = K.cb.splice(0); for (const f of L) f(K.now); };
});
await pg.exposeFunction("dasu", (na, url) => fs.writeFileSync(path.join(out, na + ".jpg"), Buffer.from(url.split(",")[1], "base64")));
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
const res = await pg.evaluate(async ([jobs, HAYAI, HIRA]) => {
  const T = window.__toki, K = window.__koma, el = document.getElementById("game");
  const [{ EVENTS }, A, R, { newState }, { SCENES }, Kao, COND, MB, { DEPTHS }] = await Promise.all(["data/script", "art", "data/rpg", "state", "data/scenes", "kao", "cond", "miburi", "data/depths"].map((m) => import("/src/" + m + ".js")));
  const nete = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const NUKU = ["shop", "beat", "roll", "sea", "bgm", "snd", "keep"]; // 戦いは、始めて、すぐ勝ったことにする（終わったあとの画面の戻り方まで見る）
  // 寄りの前に、しるしの旗を置いて、いつ始まったかが分かるようにする
  const M = [];
  const hiraku = (c) => c.flatMap((q) => {
    if (q[0] === "choice") return q[2].flatMap((o) => hiraku(o[1] || []));
    if (NUKU.includes(q[0])) return [];
    if (q[0] === "if") return [["if", q[1], hiraku(q[2] || []), hiraku(q[3] || [])]];
    if (q[0] !== "yori" && q[0] !== "hiku") return [q];
    M.push(q);
    return [["flag", "_yo" + (M.length - 1)], q];
  });
  for (let i = 0; i < 80 && T.screen !== "play"; i++) await nete(50);
  if (T.screen !== "play") throw new Error("遊びの画面に入れない");
  K.tomeru();
  await nete(60);
  const out = [], oya = T.state;
  for (const j of jobs) {
    // 前の話や、場面に入ると自動で始まる話を、送ってしまう
    const okuru = () => {
      for (let i = 0; i < 900 && T.busy; i++) { const v = T.view; for (const k of ["battle", "shop", "beat", "roll"]) if (T[k]) T[k].done = "win"; if (v && v.kind === "choice") T.choose(0); else { if (v) { v.full = true; v.age = 999; v.t = 9999; } T.tap(); } K.susumu(33); }
    };
    const soroeru = () => {
      const s0 = newState();
      for (const k of Object.keys(oya)) delete oya[k];
      Object.assign(oya, s0, { sceneId: j.s.sceneId === "port_now" ? "hill_now" : "port_now", era: "now", mode: "scene", x: 400, y: 640 });
      K.susumu(16);
      Object.assign(oya, JSON.parse(JSON.stringify(j.s)), { mode: "scene", y: Math.max(SCENES[j.s.sceneId].band[0] + 10, Math.min(SCENES[j.s.sceneId].band[1], j.s.y || 620)) });
      T.lead0();
      oya.heroes = {};
      for (const h of oya.party) oya.heroes[h] = R.newHero(h);
    };
    okuru();
    soroeru();
    M.length = 0;
    const c = hiraku(EVENTS[j.id]);
    const haikei = () => { const e = SCENES[oya.sceneId], v = (e.bgAlt || []).find((q) => COND.test(q.when, oya.flags)); return v ? v.name : e.id; };
    // 奥行きの絵が届いて、すっかり効くまで待つ（時間を一気に進めるので、待たないと、平らな絵のまま写してしまう）
    const okuMatsu = async (fn) => { for (let i = 0; i < 150 && !HIRA && !T.pic && DEPTHS.includes(haikei()) && !(globalThis.__oku >= 1); i++) { await nete(12); fn(16); } };
    const yobu = new Set(Kao.kaoSaki([c]));
    for (let i = 0; i < 6; i++) K.susumu(33);
    yobu.forEach(A.want);
    const e0 = SCENES[j.s.sceneId], kae = (e0.bgAlt || []).find((v) => COND.test(v.when, oya.flags)), bg = "bg_" + (kae ? kae.name : e0.id);
    for (let i = 0; i < 400 && (A.bgComing(bg) || A.artBusy() || [...yobu].some((n) => !A.ART[n] && !A.todokanai(n))); i++) await nete(25);
    for (let i = 0; i < 40; i++) K.susumu(33); // 前の話からの溶け替えが、終わってから
    await okuMatsu(K.susumu);
    c.push(["flag", "_owari"]); // このあと、続けて始まる話は見ない
    c.moto = EVENTS[j.id];
    if (T.busy) { okuru(); soroeru(); } // 絵を待つうちに、場面の話が先に始まっていたら、そろえ直す
    if (!T.start(c)) { out.push({ id: j.na, moto: j.id, ng: "始まらない" }); continue; }
    const mita = new Set(), tobi = [];
    let mae = null, saigo = "";
    // 1コマ進めて、画面が飛んでいないかを見る（場面が替わった時・はじめから寄る時は数えない）
    const susumu = (ms, yurusu) => {
      K.susumu(ms);
      const y = T.yori(), at = oya.sceneId + (T.pic || "") + oya.mode + (T.battle ? "戦" : ""), q = { ...y, at, c: T.cam() };
      if (mae && mae.at === at && !yurusu) {
        // 画面のまん中と四すみの点が、1コマでどれだけ動いたか（場面が歩いて動いた分は引く）
        let d = 0;
        for (const X of [0, 640, 1280]) for (const Y of [0, 512]) d = Math.max(d, Math.hypot(((X + mae.c - q.c) * q.S + q.ox) - (X * mae.S + mae.ox) - (mae.c - q.c), Y * q.S + q.oy - (Y * mae.S + mae.oy)));
        if (d > 0.6 * ms) tobi.push([Math.round(d), saigo.slice(0, 24), +mae.S.toFixed(3), +q.S.toFixed(3)]);
      }
      mae = q;
    };
    const atarashii = () => { for (const k in oya.flags) if (k.startsWith("_yo") && !mita.has(k)) { mita.add(k); return +k.slice(3); } return -1; };
    const toru = (na) => (HAYAI ? 0 : window.dasu(na, el.toDataURL("image/jpeg", 0.9)));
    for (let i = 0; i < 9000 && T.busy && (mita.size < M.length || !oya.flags._owari); i++) {
      if (T.matsuE) { await nete(20); susumu(16); continue; }
      const n = atarashii();
      if (n >= 0) {
        const m = M[n], who = m[0] === "yori" ? m[1] : m[2], na = `${j.na}_${String(n).padStart(2, "0")}`, oku = m[0] === "hiku" && m[2] !== undefined;
        susumu(16, oku);
        for (let k = 0; k < 60 && (T.matsuE || A.artBusy()); k++) { await nete(20); susumu(16, oku); }
        if (!HAYAI) await okuMatsu((ms) => susumu(ms, oku));
        const v = T.view, r = { id: j.na, n, m, scene: oya.sceneId, go: v && v.text ? v.text.slice(0, 26) : v && v.kind };
        saigo = r.go || "";
        if (m[0] === "yori" || oku) {
          r.x = T.yoriX(who);
          r.maeS = +T.yori().S.toFixed(3);
          await toru(na + "_a");
          if (!HAYAI) {
            const byou = m[0] === "yori" ? m[3] ?? 6 : m[1];
            for (let t = 0; t < byou * 1000 + 300; t += 33) { susumu(33); if (T.matsuE) await nete(10); if (T.view && T.view.kind === "say") { T.view.full = true; T.view.age = 999; } }
            const y = T.yori(), x = T.yoriX(who);
            Object.assign(r, { oku: DEPTHS.includes(haikei()) && !T.pic ? +(globalThis.__oku || 0).toFixed(2) : null, S: +y.S.toFixed(3), ox: Math.round(y.ox), oy: Math.round(y.oy), gx: x === null ? null : Math.round((x - T.cam()) * y.S + y.ox), gyou: T.view && T.view.text ? T.view.text.slice(0, 26) : T.view && T.view.kind });
            // 見せたい人が、手前の人の真うしろに隠れていないか
            r.kakure = String(who).split("+").flatMap((w) => { const p = /^\d+$/.test(w) ? null : MB.dokoni(w); return p ? MB.minna().filter((o) => o.key !== p.key && o.y > p.y - 2 && Math.abs(o.x - p.x) < 40).map((o) => w + "の前に" + o.key + "（" + Math.round(o.x - p.x) + "）") : []; });
            await toru(na + "_b");
          }
        }
        out.push(r);
        continue;
      }
      const v = T.view;
      if (!v || v.kind !== "say") { for (const k of ["battle", "shop", "beat", "roll"]) if (T[k]) T[k].done = "win"; susumu(HAYAI ? 16.7 : 33); if (v && v.kind === "choice") T.choose(0); if (i % 12 === 0 && A.artBusy()) await nete(20); continue; }
      saigo = v.text;
      if (HAYAI) for (let t = 0; t < 350; t += 16.7) susumu(16.7);
      v.full = true; v.age = 999;
      T.tap();
      susumu(16);
    }
    out.push({ id: j.na, moto: j.id, tobi, mada: M.map((m, n) => (mita.has("_yo" + n) ? null : n)).filter((n) => n !== null), S: T.yori().S, busy: T.busy });
  }
  return out;
}, [jobs, HAYAI, !!process.env.HIRA]);
fs.writeFileSync(path.join(out, ban + ".json"), JSON.stringify(res));
console.log(`${ban}/${kazu}`, jobs.length + "本", res.filter((r) => r.m).length + "か所", "エラー", ayamari, process.env.KIKAI || "");
await b.close();
process.exit(0);
