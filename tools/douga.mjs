// 戦いの画面を、1コマずつ進めて動画用の絵にする（人に見せる短い動画のため。音は入らない）
// 使い方: node tools/douga.mjs 出力フォルダ '{"id":"cellar","bg":"bg_hillcellar_now","sec":6,"lv":6,"team":["nagi","sayo","hayase"],"heroes":[70,30,0],"foes":[{"gauge":80}]}'
//   foes の1つずつに、始まりの gauge・hp・pattern・charging などを書ける。味方は、番が来たら「たたかう」で手前から打つ（waza:"わざの名" で、わざ）
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [out, conf] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const b = await hiraku();
const pg = await b.newPage();
pg.on("pageerror", (e) => console.log("例外", e.message));
pg.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/look") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  const f = path.join(root, p);
  fs.existsSync(f) ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
});
let n = 0;
await pg.exposeFunction("dasu", (url) => fs.writeFileSync(path.join(out, `f_${String(n++).padStart(4, "0")}.jpg`), Buffer.from(url.split(",")[1], "base64")));
await pg.goto("https://ev.test/look");
await pg.evaluate(async (q) => {
  const [A, U, { newState }, R, H, B] = await Promise.all(["art", "battleui", "state", "data/rpg", "haba", "battle"].map((m) => import("/src/" + m + ".js")));
  let tane = q.tane || 11;
  Math.random = () => ((tane = (tane * 16807) % 2147483647) % 100000) / 100000;
  H.setHaba(844, 390, 47);
  const OX = H.OX, W = 1280 + 2 * OX, team = q.team || ["nagi", "sayo", "hayase"];
  const names = new Set([q.bg, ...team.flatMap((h) => ["at_" + h, "st_" + h, "hero_" + h]), ...B.BATTLES[q.id].foes.map((f) => "foe_" + (B.FOES[f.key || f].art || f.key || f))]);
  for (const m of names) A.want(m);
  for (let i = 0; i < 160 && [...names].some((m) => A.coming(m)); i++) await new Promise((ok) => setTimeout(ok, 50));
  const s = newState();
  for (const id of team) { const st = (s.heroes[id] = R.newHero(id)); while (st.lv < (q.lv || 6)) R.gainExp(id, st, R.expNeed(st.lv) - st.exp); }
  s.party = team.slice(); s.team = team.slice();
  if (R.equipBest) R.equipBest(s);
  R.restAll(s);
  const ses = U.createSession(s, q.id), e = ses.battle;
  (q.heroes || []).forEach((g, i) => (e.heroes[i].gauge = g));
  (q.foes || []).forEach(({ hayai, ...o }, i) => { Object.assign(e.foes[i], o); if (hayai) e.foes[i].spd *= hayai; }); // hayai＝手を出す速さを何倍にするか（印は出ない）
  const c = document.createElement("canvas"); c.width = W; c.height = 720;
  const g = c.getContext("2d");
  let now = 0, matsu = 0;
  for (let f = 0; f < q.sec * 30; f++) {
    for (let k = 0; k < 2; k++) { ses.update(1000 / 60); now += 1 / 60; }
    if (e.active && !e.result) {
      if (ses.pick) { if ((matsu += 1) > 5) { const j = q.nerau ? q.nerau.find((x) => e.foes[x].hp > 0) : e.foes.findIndex((x) => x.hp > 0); ses.tap(ses.foePos(j).x, ses.foePos(j).y - 50); matsu = 0; } }
      else { const L = ses.buttons(); if (L.length && (matsu += 1) > 9) { const w = L.find((x) => x.cmd && x.cmd.type === "attack"); ses.tap(w.x + 6, w.y + 6); matsu = 0; } }
    }
    g.setTransform(1, 0, 0, 1, OX, 0);
    g.globalAlpha = 1;
    A.drawBg(g, q.bg, q.cam || 0, 1280, now);
    ses.draw(g, now);
    await window.dasu(c.toDataURL("image/jpeg", 0.9));
  }
}, JSON.parse(conf));
console.log(out.split("/").pop(), n + "コマ");
await b.close();
