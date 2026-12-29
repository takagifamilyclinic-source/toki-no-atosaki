// 一度読んだ絵と曲をスマホに残して、電波が弱い時・無い時も遊べるようにする役（サービスワーカー）
// ・コード一式は、版ごとに丸ごと残す。1つでも欠けたり、ちがう中身がまざったりした版は使わない
// ・絵と曲は、遊んだ所から1つずつ残す。表（kura.json）のしるしと中身が合う物だけを残し、版が変わったら、変わった物だけ捨てる
// ・動画は残さない（届かなければ、ゲームの側が絵で見せる）
// 版のしるし。tools/kura.mjs が書きかえる（手では直さない）
const HAN = "0.59.0-d46ef93dd0";
const ATAMA = "tokinoatosaki-"; // 同じ配信元に、ほかのアプリもある。自分の控えの名には、かならずこれを付ける
const CODE = ATAMA + "code-" + HAN;
const MONO = ATAMA + "mono";
const BASHO = self.registration.scope; // このゲームの場所（終わりは「/」）

const kagi = (na, h) => BASHO + na + (h ? "?" + h : "");
const tsutsumu = (buf, res) => new Response(buf, { headers: { "Content-Type": res.headers.get("Content-Type") || "application/octet-stream" } });
async function shirushi(buf) {
  const b = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
  return Array.from(b.subarray(0, 5), (v) => v.toString(16).padStart(2, "0")).join("");
}

// 控えから1つ探す。読み出しが返って来ない・失敗した時は、無いものとして進む
const sagasu = (hako, k) =>
  Promise.race([caches.open(hako).then((c) => c.match(k)), new Promise((ok) => setTimeout(ok, 4000))]).catch(() => undefined);

let hyoP = null;
async function hyo() {
  hyoP ||= sagasu(CODE, kagi("kura.json")).then((r) => r.json());
  try {
    return await hyoP;
  } catch {
    hyoP = null; // 表が無い（控えが消えている）
    return null;
  }
}

// 網から1つ読み、表のしるしと合う時だけ返す。ブラウザの手元に古い物が残っていたら、1回だけ読み直す
async function toru(na, h) {
  for (const cache of ["default", "reload"]) {
    const res = await fetch(kagi(na), { cache });
    if (!res.ok) throw new Error(na + " " + res.status);
    const buf = await res.arrayBuffer();
    if ((await shirushi(buf)) === h) return tsutsumu(buf, res);
  }
  throw new Error(na + " の中身が、表と合わない");
}

// この版のコード一式を入れる。途中で切れたら、次は残りだけを読む
async function ireru() {
  const c = await caches.open(CODE);
  const hyoRes = await toru("kura.json", HAN.split("-").pop());
  const { code } = await hyoRes.clone().json();
  const mae = []; // 前の版の控え。変わっていないファイルは、ここから写す
  for (const k of await caches.keys()) {
    if (!k.startsWith(ATAMA + "code-") || k === CODE) continue;
    const o = await caches.open(k);
    const t = await o.match(kagi("kura.json"));
    if (t) mae.push([o, (await t.json()).code]);
  }
  const nokori = Object.entries(code);
  const hakobu = async () => {
    for (let v; (v = nokori.shift()); ) {
      const [na, h] = v;
      if (await c.match(kagi(na))) continue;
      const o = mae.find(([, t]) => t[na] === h);
      await c.put(kagi(na), (o && (await o[0].match(kagi(na)))) || (await toru(na, h)));
    }
  };
  // 1つ切れても、ほかの列は続けて、届く分は受け取っておく
  const ng = (await Promise.allSettled(Array.from({ length: 6 }, hakobu))).find((v) => v.reason);
  if (ng) throw ng.reason;
  await c.put(kagi("kura.json"), hyoRes); // 表は最後に入れる（これがある＝そろっている）
  hyoP = null;
}

// 使い始める時の片付け。前の版のコードと、中身の変わった絵・曲を捨てる
async function kataduke() {
  for (const k of await caches.keys()) if (k.startsWith(ATAMA) && k !== CODE && k !== MONO) await caches.delete(k);
  const q = await hyo();
  if (q) {
    const m = await caches.open(MONO);
    const ima = new Set(Object.entries(q.assets).map(([na, h]) => kagi("assets/" + na, h)));
    for (const r of await m.keys()) if (!ima.has(r.url)) await m.delete(r);
  }
  await self.clients.claim();
}

// 中身が表と合う物だけを残す。途中で切れた時・空きが無い時は、残さずに進む
async function nokosu(na, h, res) {
  try {
    const buf = await res.arrayBuffer();
    if ((await shirushi(buf)) === h) await (await caches.open(MONO)).put(kagi(na, h), tsutsumu(buf, res));
  } catch {
    // 次に読んだ時に、また残す
  }
}

// 返す物（res）と、返したあとの仕事（ato）
async function mono(r, na) {
  const q = await hyo();
  const h = q && q.assets[na.slice(7)];
  const hit = h && (await sagasu(MONO, kagi(na, h)));
  if (hit) return { res: hit };
  // ブラウザの手元（10分の控え）に古い絵が残っていることがあるので、変わっていないかを確かめて読む
  const res = await fetch(r, { cache: "no-cache" });
  return { res, ato: h && res.ok ? nokosu(na, h, res.clone()) : null };
}
async function code(r, na) {
  const hit = await sagasu(CODE, kagi(na));
  if (hit) return { res: hit };
  // 控えが消えている時（同じ配信元の、ほかのアプリが丸ごと消すことがある）は、網から返して、うしろで作り直す
  const res = await fetch(r);
  return { res, ato: r.mode === "navigate" ? ireru().catch(() => {}) : null };
}

self.addEventListener("install", (e) => e.waitUntil(ireru()));
self.addEventListener("activate", (e) => e.waitUntil(kataduke()));
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(BASHO)) return;
  const na = r.url.slice(BASHO.length).replace(/[?#].*$/, "") || "index.html";
  if (na === "version.txt" || na.endsWith(".mp4")) return;
  const k = na.startsWith("assets/") ? mono(r, na) : code(r, na);
  e.respondWith(k.then((v) => v.res));
  e.waitUntil(k.then((v) => v.ato, () => {}));
});

// 画面からの知らせ（src/update.js）
self.addEventListener("message", (e) => {
  if (e.data === "kirikae") self.skipWaiting(); // 題の画面にいるので、いま新しい版に替わってよい
  else if (e.data && e.data.nokosu) e.waitUntil(ato(e.data.nokosu)); // この役が動き出す前に読んだ絵と曲も、残しておく
});
async function ato(L) {
  const q = await hyo();
  for (const na of L) {
    const h = q && q.assets[na];
    if (!h || (await sagasu(MONO, kagi("assets/" + na, h)))) continue;
    const res = await fetch(kagi("assets/" + na), { cache: "force-cache" }).catch(() => null);
    if (res && res.ok) await nokosu("assets/" + na, h, res);
  }
}
