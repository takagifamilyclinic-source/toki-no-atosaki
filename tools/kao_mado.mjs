// 会話の窓に顔を入れて、一覧の絵にする（ゲームを始めずに、窓だけを描いて見る）
// 使い方: node tools/kao_mado.mjs 出力.png '[["ハヤセ","せりふ","怒",true],…]' [列の数] [画面 844x390]
//   3つめ＝表情のしるし（src/data/kao.js の KAO。省くと、ふつうの顔）、4つめ＝話しているとちゅう（口を開けた形）
import { hiraku } from "./hiraku.mjs";
import fs from "node:fs";
import path from "node:path";
const root = path.resolve(import.meta.dirname, "..");
const [out, L, retsu = "2", waku = "844x390"] = process.argv.slice(2);
const TYPE = { ".js": "text/javascript", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const b = await hiraku();
const pg = await (await b.newContext({ viewport: { width: 800, height: 600 } })).newPage();
pg.on("pageerror", (e) => console.log("例外", e.message));
pg.on("console", (m) => m.type() === "error" && console.log(m.text().slice(0, 300)));
await pg.route("https://ev.test/**", (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === "/blank") return r.fulfill({ contentType: "text/html", body: '<body><canvas id="game" width="1280" height="720"></canvas></body>' });
  const f = path.join(root, p);
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: "" });
  r.fulfill({ contentType: TYPE[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
});
await pg.goto("https://ev.test/blank");
const url = await pg.evaluate(
  async ([L, retsu, waku]) => {
    const [U, A, K, H] = await Promise.all(["ui", "art", "kao", "data/kao_na"].map((m) => import("/src/" + m + ".js")));
    const [sw0, sh0] = waku.split("x").map(Number);
    (await import("/src/haba.js")).setHaba(sw0, sh0, sw0 / sh0 > 2 ? 47 : 0);
    for (const [who] of L) for (let i = 0; i < 200 && H.NA[who] && !A.ART["kao_" + H.NA[who]]; i++) { K.kaoOf({ who, text: "" }); await new Promise((ok) => setTimeout(ok, 20)); }
    const { x, w } = U.sayMado();
    const sw = w + 24, sh = 340, s = 0.75;
    const c = Object.assign(document.createElement("canvas"), { width: sw * retsu * s, height: sh * Math.ceil(L.length / retsu) * s });
    const g = c.getContext("2d");
    L.forEach(([who, text, iro, hanasu], i) => {
      g.save();
      g.scale(s, s);
      g.translate((i % retsu) * sw - x + 12, Math.floor(i / retsu) * sh - 364);
      g.fillStyle = i % 2 ? "#5a7f94" : "#6b8f70";
      g.fillRect(x - 12, 364, sw, sh);
      const view = { kind: "say", who, text, same: true, age: 380, full: !hanasu, shown: hanasu ? 2 : 0 };
      if (iro) view.iro = iro;
      U.drawSay(g, view, 1.5);
      g.restore();
    });
    return c.toDataURL("image/png");
  },
  [JSON.parse(L), +retsu, waku],
);
fs.writeFileSync(out, Buffer.from(url.split(",")[1], "base64"));
console.log(out);
await b.close();
