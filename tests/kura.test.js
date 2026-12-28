// 一度読んだ絵と曲を残す役（sw.js）と、その表（kura.json）。本物の sw.js を、まねの控え・まねの網につないで動かす
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { tsukuru, atsumeru } from "../tools/kura.mjs";
import { VERSION } from "../src/update.js";
import { HAVE, LATER, fileOf } from "../src/art.js";
import { DEPTHS } from "../src/data/depths.js";
import { BGM, AMB } from "../src/data/sounds.js";

const root = new URL("../", import.meta.url);
const SW = fs.readFileSync(new URL("sw.js", root), "utf8");
const BASHO = "https://ex.test/toki-no-atosaki/";
const TYPE = { js: "text/javascript", html: "text/html", jpg: "image/jpeg", mp3: "audio/mpeg" };

// 配信している側。mono＝名と中身。cut＝この数だけ返したら切れる
function haishin(mono, version = "1.0.0") {
  const files = Object.fromEntries(Object.entries(mono).map(([na, v]) => [na, Buffer.from(v)]));
  const { json, han } = tsukuru(files, version);
  return { files: { ...files, "kura.json": Buffer.from(json) }, han, denpa: true, cut: Infinity, temoto: {}, tanomi: [] };
}
const V1 = { "index.html": "入口1", "src/main.js": "main1", "src/hito.js": "人", "assets/bg_a.jpg": "絵A", "assets/bg_b.jpg": "絵B", "assets/bgm_a.mp3": "曲A", "assets/title.mp4": "動画" };
const V2 = { ...V1, "index.html": "入口2", "src/main.js": "main2", "assets/bg_a.jpg": "絵Aを描き直した" };

// スマホの側。控え（hako）は、sw.js の版が変わっても、そのまま残る
function sumaho() {
  const hako = new Map();
  const url = (k) => (typeof k === "string" ? k : k.url);
  const o = { hako, ippai: false, tomaru: false };
  const matsu = () => (o.tomaru ? new Promise(() => {}) : null);
  o.caches = {
    async open(na) {
      await matsu();
      if (!hako.has(na)) hako.set(na, new Map());
      const m = hako.get(na);
      return {
        async match(k) { await matsu(); return m.has(url(k)) ? m.get(url(k)).clone() : undefined; },
        async put(k, res) { if (o.ippai) throw new Error("QuotaExceededError"); m.set(url(k), new Response(await res.arrayBuffer(), { headers: res.headers })); },
        async delete(k) { return m.delete(url(k)); },
        async keys() { return [...m.keys()].map((u) => new Request(u)); },
      };
    },
    async keys() { return [...hako.keys()]; },
    async delete(na) { return hako.delete(na); },
  };
  o.aru = (atama) => [...hako].filter(([na]) => na.startsWith(atama)).flatMap(([, m]) => [...m.keys()].map((u) => u.slice(BASHO.length).split("?")[0])).sort();
  return o;
}

// sw.js を1つ動かす。ev(名, 中身)＝出来事を起こして、終わるまで待つ。get(名)＝画面が1つ読む
function hataraku(sv, sm) {
  const mimi = {};
  const o = { kirikae: 0, claim: 0 };
  const self = {
    registration: { scope: BASHO },
    clients: { claim: async () => void o.claim++ },
    skipWaiting: async () => void o.kirikae++,
    addEventListener: (na, fn) => (mimi[na] = fn),
  };
  const fetch = async (input, init = {}) => {
    const u = typeof input === "string" ? input : input.url;
    const na = u.slice(BASHO.length).split("?")[0] || "index.html";
    sv.tanomi.push(na);
    if (!sv.denpa || sv.cut-- <= 0) throw new TypeError("Failed to fetch");
    const furui = !["reload", "no-cache"].includes(init.cache) && sv.temoto[na]; // ブラウザの手元に残っている、古い物
    const b = furui ? Buffer.from(furui) : sv.files[na];
    return b ? new Response(b, { headers: { "Content-Type": TYPE[na.split(".").pop()] || "text/plain" } }) : new Response("無い", { status: 404 });
  };
  new Function("self", "caches", "fetch", SW.replace(/^const HAN = .*$/m, `const HAN = "${sv.han}";`))(self, sm.caches, fetch);
  o.ev = async (na, q = {}) => {
    const L = [];
    let henji = null;
    mimi[na]({ ...q, waitUntil: (p) => L.push(p), respondWith: (p) => (henji = p) });
    const res = henji && (await henji);
    if (!sm.tomaru) await Promise.all(L);
    return res;
  };
  o.get = async (na, mode = "no-cors", method = "GET") => {
    const res = await o.ev("fetch", { request: { url: BASHO + na, method, mode } });
    return res ? { ok: res.ok, type: res.headers.get("Content-Type"), text: await res.text() } : null;
  };
  o.ireru = async () => { await o.ev("install"); await o.ev("activate"); return o; };
  return o;
}
const hajime = async (mono = V1) => {
  const sv = haishin(mono);
  const sm = sumaho();
  return { sv, sm, sw: await hataraku(sv, sm).ireru() };
};
const CODE = "tokinoatosaki-code-";
const MONO = "tokinoatosaki-mono";

test("はじめて入れた時は、コード一式がそろい、絵と曲はまだ入れない", async () => {
  const { sm, sw } = await hajime();
  assert.deepEqual(sm.aru(CODE), ["index.html", "kura.json", "src/hito.js", "src/main.js"]);
  assert.deepEqual(sm.aru(MONO), []);
  assert.equal(sw.claim, 1, "いま開いている画面から、すぐ使う");
  assert.equal(sw.kirikae, 0);
});

test("電波が無くても、入口・コード・いちど読んだ絵と曲が返る", async () => {
  const { sv, sm } = await hajime();
  const sw = hataraku(sv, sm); // アプリを開き直したので、sw.js も新しく動き出す
  await sw.get("assets/bg_a.jpg");
  await sw.get("assets/bgm_a.mp3");
  sv.denpa = false;
  assert.deepEqual(await sw.get("", "navigate"), { ok: true, type: "text/html", text: "入口1" });
  assert.deepEqual(await sw.get("src/main.js"), { ok: true, type: "text/javascript", text: "main1" });
  assert.deepEqual(await sw.get("assets/bg_a.jpg"), { ok: true, type: "image/jpeg", text: "絵A" });
  assert.deepEqual(await sw.get("assets/bgm_a.mp3"), { ok: true, type: "audio/mpeg", text: "曲A" });
  await assert.rejects(sw.get("assets/bg_b.jpg"), TypeError, "まだ読んでいない絵は、止まらずに失敗で返る");
});

test("いちど読んだ物は、電波があっても、もう取りに行かない", async () => {
  const { sv, sw } = await hajime();
  await sw.get("assets/bg_a.jpg");
  const n = sv.tanomi.length;
  for (const na of ["", "src/main.js", "assets/bg_a.jpg"]) assert.ok((await sw.get(na, na ? "no-cors" : "navigate")).ok);
  assert.equal(sv.tanomi.length, n);
});

test("入れる途中で切れたら使い始めず、次は残りだけを読む", async () => {
  const sv = haishin(V1);
  const sm = sumaho();
  sv.cut = 2; // 表と、コード1つだけ届いて切れる
  await assert.rejects(hataraku(sv, sm).ev("install"));
  assert.ok(!sm.aru(CODE).includes("kura.json"), "そろっていないうちは、表を入れない");
  const [aru] = sm.aru(CODE);
  assert.ok(aru);
  sv.cut = Infinity;
  sv.tanomi = [];
  await hataraku(sv, sm).ireru();
  assert.equal(sm.aru(CODE).length, 4);
  assert.ok(!sv.tanomi.includes(aru), "届いていた分は、読み直さない");
});

test("駅の Wi-Fi の案内画面など、ちがう中身が届いても残さない", async () => {
  const { sv, sm, sw } = await hajime();
  const moto = sv.files["assets/bg_a.jpg"];
  sv.files["assets/bg_a.jpg"] = Buffer.from("<html>ログインしてください</html>");
  await sw.get("assets/bg_a.jpg");
  assert.deepEqual(sm.aru(MONO), []);
  sv.files["assets/bg_a.jpg"] = moto;
  assert.equal((await sw.get("assets/bg_a.jpg")).text, "絵A");
  assert.deepEqual(sm.aru(MONO), ["assets/bg_a.jpg"]);
});

test("コードに1つでもちがう中身があれば、その版は使わない", async () => {
  const { sv, sm } = await hajime();
  const v2 = haishin(V2, "1.0.1");
  v2.files["src/main.js"] = Buffer.from("main1"); // 公開の途中で、まだ古い
  await assert.rejects(hataraku(v2, sm).ev("install"));
  sv.denpa = false;
  const sw = hataraku(sv, sm);
  assert.equal((await sw.get("", "navigate")).text, "入口1", "前の版のまま遊べる");
  assert.equal((await sw.get("src/main.js")).text, "main1");
});

test("ブラウザの手元に古いコードが残っていても、読み直して正しい物を入れる", async () => {
  const sv = haishin(V2, "1.0.1");
  sv.temoto = { "src/main.js": "main1", "kura.json": "{}" };
  const sm = sumaho();
  const sw = await hataraku(sv, sm).ireru();
  assert.equal((await sw.get("src/main.js")).text, "main2");
});

test("ブラウザの手元に古い絵が残っていても、描き直した絵を出して、残す", async () => {
  const { sv, sm, sw } = await hajime(V2);
  sv.temoto = { "assets/bg_a.jpg": "絵A" };
  assert.equal((await sw.get("assets/bg_a.jpg")).text, "絵Aを描き直した");
  assert.deepEqual(sm.aru(MONO), ["assets/bg_a.jpg"]);
});

test("版が変わったら、変わったコードだけ読み、変わった絵だけ捨てる", async () => {
  const { sv, sm, sw } = await hajime();
  for (const na of ["bg_a.jpg", "bg_b.jpg", "bgm_a.mp3"]) await sw.get("assets/" + na);
  const v2 = haishin(V2, "1.0.1");
  const sw2 = hataraku(v2, sm);
  await sw2.ev("install");
  assert.deepEqual(v2.tanomi.sort(), ["index.html", "kura.json", "src/main.js"]);
  sv.denpa = false;
  assert.equal((await sw.get("src/main.js")).text, "main1", "替わるまでは、前の版がそろったまま");
  assert.equal((await sw.get("assets/bg_a.jpg")).text, "絵A");
  await sw2.ev("activate");
  assert.equal(sm.aru(CODE).length, 4, "前の版のコードは残らない");
  assert.deepEqual(sm.aru(MONO), ["assets/bg_b.jpg", "assets/bgm_a.mp3"]);
  assert.equal((await sw2.get("", "navigate")).text, "入口2");
  assert.equal((await sw2.get("assets/bg_a.jpg")).text, "絵Aを描き直した");
  assert.equal(sm.aru(MONO).length, 3);
});

test("ほかのアプリの控えには、触らない", async () => {
  const sv = haishin(V1);
  const sm = sumaho();
  await (await sm.caches.open("manabi-quest-v1")).put(BASHO + "x", new Response("ほか"));
  await hataraku(sv, sm).ireru();
  assert.equal(sm.hako.get("manabi-quest-v1").size, 1);
});

test("控えが丸ごと消されても、網から返して、作り直す", async () => {
  const { sv, sm } = await hajime();
  sm.hako.clear(); // 同じ配信元の、ほかのアプリが消すことがある
  const sw = hataraku(sv, sm);
  assert.equal((await sw.get("", "navigate")).text, "入口1");
  assert.equal((await sw.get("assets/bg_a.jpg")).text, "絵A");
  assert.equal(sm.aru(CODE).length, 4);
  sv.denpa = false;
  assert.equal((await sw.get("src/main.js")).text, "main1");
});

test("動画・版の札・よその場所・送る頼みには、手を出さない", async () => {
  const { sw } = await hajime();
  assert.equal(await sw.get("assets/title.mp4"), null);
  assert.equal(await sw.get("version.txt?t=1"), null);
  assert.equal(await sw.get("src/main.js", "no-cors", "POST"), null);
  assert.equal(await sw.ev("fetch", { request: { url: "https://ex.test/yume-yama/index.html", method: "GET", mode: "navigate" } }), null);
});

test("表に無い物も、網から返る", async () => {
  const { sv, sm, sw } = await hajime();
  sv.files["assets/atarashii.webp"] = Buffer.from("新しい絵");
  assert.equal((await sw.get("assets/atarashii.webp")).text, "新しい絵");
  assert.deepEqual(sm.aru(MONO), []);
});

test("空きが無くて残せなくても、絵は返る", async () => {
  const { sm, sw } = await hajime();
  sm.ippai = true;
  assert.equal((await sw.get("assets/bg_a.jpg")).text, "絵A");
});

test("使い始める前に読んだ物も、知らせがあれば残す", async () => {
  const { sv, sm, sw } = await hajime();
  await sw.ev("message", { data: { nokosu: ["bg_a.jpg", "bgm_a.mp3", "title.mp4", "nai.jpg"] } });
  assert.deepEqual(sm.aru(MONO), ["assets/bg_a.jpg", "assets/bgm_a.mp3"]);
  const n = sv.tanomi.length;
  await sw.ev("message", { data: { nokosu: ["bg_a.jpg"] } });
  assert.equal(sv.tanomi.length, n, "もうある物は、読み直さない");
});

test("合図があるまでは、前の版と入れ替わらない", async () => {
  const { sw } = await hajime();
  await sw.ev("message", { data: "ちがう言葉" });
  assert.equal(sw.kirikae, 0);
  await sw.ev("message", { data: "kirikae" });
  assert.equal(sw.kirikae, 1);
});

test("控えの読み出しが返って来ない時は、待ち続けずに網から返す", { timeout: 9000 }, async () => {
  const { sm, sw } = await hajime();
  sm.tomaru = true;
  const [a, b] = await Promise.all([sw.get("", "navigate"), sw.get("assets/bg_a.jpg")]);
  assert.deepEqual([a.text, b.text], ["入口1", "絵A"]);
});

// ---- 本物のファイル ----
test("kura.json と sw.js は、いまのファイルから作った物（直したら node tools/kura.mjs）", () => {
  const { json, han } = tsukuru(atsumeru(root), VERSION);
  assert.equal(SW.match(/^const HAN = "(.*)";/m)[1], han);
  assert.equal(fs.readFileSync(new URL("kura.json", root), "utf8"), json);
  assert.equal(fs.readFileSync(new URL("version.txt", root), "utf8").trim(), VERSION);
});

test("ゲームが読む物は、ぜんぶ表にある", () => {
  const { code, assets } = JSON.parse(fs.readFileSync(new URL("kura.json", root), "utf8"));
  const L = [...HAVE, ...LATER].map(fileOf);
  for (const n of DEPTHS) L.push(`dp_${n}.webp`, `bk_${n}.webp`);
  for (const n of Object.keys(BGM)) L.push(`bgm_${n}.mp3`);
  for (const n of Object.keys(AMB)) L.push(`amb_${n}.mp3`);
  assert.deepEqual([...L, "se.mp3"].filter((n) => !assets[n]), []);
  const src = fs.readdirSync(new URL("src/", root), { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => "src/" + f);
  assert.deepEqual(["index.html", "manifest.webmanifest", ...src].filter((n) => !code[n]), []);
  assert.ok(!Object.keys(assets).some((n) => /\.(png|mp4)$/.test(n)), "使わない物・残さない物は、表に入れない");
});
