// 戦いの画面を、1コマずつ進めて撮る（同じ手を、いつでも同じ形で見られる）
// 使い方: node tools/tatakai.mjs 出力.jpg "行,行…" [1まいの幅=420] [ミリ秒_ミリ秒…]
//   行 = 戦いの名:相手の番号:手[:背景]
//   手 = hit big all ebb pin mist weaken tame drum heal shell（相手の手） / utare（打たれる） / owari（倒れる） / mushi（何もしない）
//   KIRI=x,y,幅,高さ … その所だけ切り出す（1280×720 の座標。書かなければ画面ぜんぶ）
//   WEBGL=0 … WebGL の無い端末のまね ／ KIKAI=iphone … WebKit で撮る
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [out, rows, haba = "420", ms = "0_90_170_260_420_640"] = process.argv.slice(2);
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const b = await hiraku();
const pg = await b.newPage();
pg.on("pageerror", (e) => console.log("例外", e.message, (e.stack || "").split("\n")[1] || ""));
pg.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/look") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  const f = path.join(root, p);
  fs.existsSync(f) ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
});
if (process.env.WEBGL === "0") await pg.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : g.call(this, k, o); }; if (window.OffscreenCanvas) { const h = OffscreenCanvas.prototype.getContext; OffscreenCanvas.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : h.call(this, k, o); }; } });
await pg.goto("https://ev.test/look");
const url = await pg.evaluate(async ([rows, S, ms, kiri]) => {
  const [A, U, { newState }, R, H, B] = await Promise.all(["art", "battleui", "state", "data/rpg", "haba", "battle"].map((n) => import("/src/" + n + ".js")));
  H.setHaba(844, 390, 47);
  const OX = H.OX, W = 1280 + 2 * OX;
  const list = rows.split(",").map((r) => { const [id, j = "0", te = "hit", bg = "bg_port_now"] = r.split(":"); return { id, j: +j, te, bg }; });
  const team = ["nagi", "sayo", "hayase"];
  let tane = 7; // いつも同じ並びの、でたらめ
  Math.random = () => ((tane = (tane * 16807) % 2147483647) % 100000) / 100000;
  const names = new Set(["nagi", "sayo", "hayase", "ganji", "migiwa", "tsugumi", "homura", "touma"].flatMap((h) => ["at_" + h, "st_" + h, "hero_" + h]));
  for (const r of list) { names.add(r.bg); for (const f of B.BATTLES[r.id].foes) { const k = typeof f === "string" ? f : f.key; const e = B.FOES[k]; names.add("foe_" + (e.art || k)); if (e.shell) names.add("foe_" + (e.art || k) + "_w"); } }
  for (const n of names) A.want(n);
  for (let i = 0; i < 160 && [...names].some((n) => A.coming(n)); i++) await new Promise((ok) => setTimeout(ok, 50));
  const [kx, ky, kw, kh] = kiri ? kiri.split(",").map(Number) : [-OX, 0, W, 720];
  const cols = ms.split("_").map(Number), h = Math.round((S * kh) / kw);
  const c = document.createElement("canvas"); c.width = cols.length * S; c.height = list.length * h;
  const g = c.getContext("2d");
  const p = document.createElement("canvas"); p.width = Math.round(W * 1.2); p.height = 864;
  const q = p.getContext("2d");
  list.forEach((r, i) => {
    const s = newState();
    for (const id of team) { const st = (s.heroes[id] = R.newHero(id)); while (st.lv < 20) R.gainExp(id, st, R.expNeed(st.lv) - st.exp); }
    s.party = team.slice(); s.team = team.slice();
    if (R.equipBest) R.equipBest(s);
    R.restAll(s);
    const ses = U.createSession(s, r.id), e = ses.battle, f = e.foes[r.j];
    let now = 0;
    const step = (t) => { for (let k = 0; k < t; k += 10) { ses.update(10); now += 0.01; } };
    e.heroes.forEach((x) => (x.gauge = 0));
    e.foes.forEach((x) => (x.gauge = 0));
    const slow = () => e.heroes.forEach((x) => (x.gauge = Math.min(x.gauge, 1)));
    const mae = () => { for (let k = 0; k < 60; k++) { e.foes.forEach((x, n) => n !== r.j && (x.gauge = 0)); slow(); step(10); } };
    if (["utare", "owari"].includes(r.te)) {
      if (r.te === "owari") f.hp = 1;
      e.heroes[0].gauge = 99.9;
      for (let k = 0; k < 40 && !e.active; k++) step(10);
      const btn = ses.buttons().find((x) => x.cmd && x.cmd.type === "attack");
      ses.tap(btn.x + 6, btn.y + 6);
      ses.tap(ses.foePos(r.j).x, ses.foePos(r.j).y - 50);
      step(300);
    } else if (r.te !== "mushi") {
      if (r.te === "big") { f.charging = true; f.burst = f.burst || "ひと呑み"; }
      else if (r.te === "tame") f.pattern = ["charge"];
      else if (r.te === "all") { f.pattern = ["all"]; f.all = f.all || "なぎ払い"; }
      else if (r.te === "heal") { f.heals = f.heals || 0.2; e.foes.forEach((x) => (x.hp *= 0.4)); }
      else if (r.te === "shell") { f.shellOn = false; f.shellT = 99; }
      else if (r.te !== "drum") { f.pattern = [r.te]; f.drum = 0; f.heals = 0; }
      f.step = 0;
      f.gauge = 80 - (f.spd || 1) * 2;
      let k = 0;
      while (e.acts.length === 0 && !ses.te && k++ < 400) { e.foes.forEach((x, n) => n !== r.j && (x.gauge = 0)); slow(); const g0 = f.gauge; ses.update(10); now += 0.01; if (f.gauge < g0) break; }
      if (k > 390) console.error("手が出ない " + r.id + " " + r.te);
    } else mae();
    let t = 0;
    cols.forEach((at, j) => {
      while (t < at) { ses.update(10); t += 10; now += 0.01; }
      q.setTransform(1.2, 0, 0, 1.2, OX * 1.2, 0);
      q.globalAlpha = 1;
      if (!A.drawBg(q, r.bg, 0, 1280, now)) { q.fillStyle = "#54718a"; q.fillRect(-OX, 0, W, 720); }
      ses.draw(q, now);
      g.imageSmoothingQuality = "high";
      g.drawImage(p, (kx + OX) * 1.2, ky * 1.2, kw * 1.2, kh * 1.2, j * S, i * h, S, h);
      g.fillStyle = "#fff"; g.font = "bold 13px sans-serif"; g.strokeStyle = "#000"; g.lineWidth = 3;
      const lab = (j ? "" : `${r.id} ${f.name} ${r.te} `) + at;
      g.strokeText(lab, j * S + 6, i * h + 15); g.fillText(lab, j * S + 6, i * h + 15);
    });
  });
  return c.toDataURL("image/jpeg", 0.9);
}, [rows, +haba, ms, process.env.KIRI || ""]);
fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
await b.close();
