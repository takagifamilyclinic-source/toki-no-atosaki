// 全部の戦いで、とどめ・2人技・3人技を1回ずつ試す（例外・終わらない戦い・長さ・画面のはしの空きを見る）
// 使い方: node tools/zentatakai.mjs [何番目 何人で分けるか]　（KAKU=名 で、1回ごとの長さを 名_0.json … に書く。ROOT=場所 で、ほかの版を試す。TANE=数 で乱数の並びを変える、DAKE=名 でその戦いだけ）
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = process.env.ROOT || path.resolve(import.meta.dirname, "..");
const [ban = "0", kazu = "1"] = process.argv.slice(2);
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp" };
const b = await hiraku();
const pg = await b.newPage();
let ex = 0;
pg.on("pageerror", (e) => { ex++; console.log("例外", e.message, (e.stack || "").split("\n")[1] || ""); });
pg.on("console", (m) => { if (m.type() === "error" && !/Failed to load/.test(m.text()) && ++ex <= 5) console.log("例外", m.text().slice(0, 300)); }); // 毎コマの処理は、落ちても止まらず、ここにだけ残る
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/look") return r.fulfill({ contentType: "text/html", body: "<body></body>" });
  const f = path.join(root, p);
  fs.existsSync(f) ? r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) }) : r.fulfill({ status: 404, body: "" });
});
await pg.goto("https://ev.test/look");
const O = await pg.evaluate(async ([ban, kazu, tane0, dake]) => {
  const [A, U, { newState }, R, H, B] = await Promise.all(["art", "battleui", "state", "data/rpg", "haba", "battle"].map((n) => import("/src/" + n + ".js")));
  H.setHaba(844, 390, 47);
  let tane = +tane0;
  Math.random = () => ((tane = (tane * 16807) % 2147483647) % 100000) / 100000;
  const c = document.createElement("canvas"); c.width = 1688; c.height = 780;
  const g = c.getContext("2d"), k = 780 / 720, out = [];
  const L = Object.keys(B.BATTLES).flatMap((id) => ["attack", "duo", "trio"].map((te) => [id, te])).filter((_, i) => i % +kazu === +ban).filter(([id]) => !dake || id === dake);
  for (const [id, te] of L) {
    const s = newState(), T = ["nagi", "sayo", "hayase"];
    for (const h of T) { const st = (s.heroes[h] = R.newHero(h)); while (st.lv < 40) R.gainExp(h, st, R.expNeed(st.lv) - st.exp); }
    s.party = T.slice(); s.team = T.slice(); R.restAll(s);
    const S = U.createSession(s, id), bt = S.battle; let t = 0, saki = 0, atta = null;
    const susumu = () => { for (const f of bt.foes) f.gauge = 0; S.update(1000 / 60); t += 1000 / 60; if (Math.round(t / (1000 / 60)) % 4 === 0) { g.setTransform(k, 0, 0, k, H.OX * k, 0); g.fillStyle = "#223"; g.fillRect(-H.OX, 0, 1280 + 2 * H.OX, 720); S.draw(g, t / 1000); } };
    try {
      bt.foes.forEach((f) => { f.hp = 1; if (f.shell) f.shellOn = false; });
      for (let i = 0; i < 20; i++) susumu();
      let te1 = te;
      for (let n = 0; n < 30 && !bt.result; n++) {
        bt.heroes.forEach((h) => { h.gauge = 100; h.tp = h.maxTp; h.hp = h.maxHp; }); if (te === "trio") bt.tide = 100;
        for (let i = 0; i < 400 && !S.buttons().length && !bt.result; i++) susumu();
        const osu = (l) => { const q = S.buttons().find((v) => v.label.includes(l) && !v.off); if (q) S.tap(q.x + 9, q.y + 9); return !!q; };
        let ok = te1 === "attack" ? osu("たたかう") : osu("れんけい") && osu(te1 === "duo" ? "2人技" : "3人技");
        if (!ok) { if (S.page !== "root") osu("もどる"); ok = osu("たたかう"); }
        if (S.pick) { const j = bt.foes.findIndex((f) => f.hp > 0), p = S.foePos(j); S.tap(p.x, p.y - 50); }
        te1 = "attack"; saki = t;
        for (let i = 0; i < 20; i++) susumu();
      }
      while (t - saki < 9000 && !S.done) { susumu(); if (S.report && atta === null) atta = Math.round(t - saki); if (bt.result === "win") S.tap(640, 300); }
      out.push([id, te, S.done || "おわらない", bt.result, atta, Math.round(t - saki), !!bt.foes[0].isari, S.done ? "" : bt.foes.map((f) => [f.name, f.hp, f.shellOn ? "から" : ""].join(":")).join(" ")]);
    } catch (e) { out.push([id, te, "例外 " + e.message, (e.stack || "").split("\n")[1], 0, 0]); }
  }
  return out;
}, [ban, kazu, process.env.TANE || 11, process.env.DAKE]);
const warui = O.filter((o) => o[2] !== "win"); const n = O.filter((o) => o[2] === "win").map((o) => o[5]);
console.log(`${ban}/${kazu} ${O.length}回 例外${ex} うまくいかない${warui.length} 手を出してから次へ進めるまで ${Math.min(...n)}〜${Math.max(...n)}`, warui.slice(0, 6).map((o) => o.join(" ")).join(" ｜ "));
if (process.env.KAKU) fs.writeFileSync(`${process.env.KAKU}_${ban}.json`, JSON.stringify(O));
await b.close();
