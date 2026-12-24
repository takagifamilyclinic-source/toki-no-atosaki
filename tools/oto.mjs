// 書き出した音の、くり返しのつなぎ目を本物のブラウザで確かめる。つなぎ目の前後 0.25 秒ずつが、同じ波形かどうか
// 使い方: node tools/oto.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
const { chromium } = createRequire(path.join(os.homedir(), "pw-webkit-check/package.json"))("playwright");
const root = path.resolve(import.meta.dirname, "..");
const { BGM, AMB, SE } = await import("../src/data/sounds.js");
const b = await chromium.launch({ channel: "chrome", args: ["--autoplay-policy=no-user-gesture-required"] });
const list = [...Object.entries(BGM).map(([n, v]) => ["bgm_" + n, v.loop, v.sec]), ...Object.entries(AMB).map(([n, v]) => ["amb_" + n, v.loop, 0]), ["se", null, 0]];
const run = async (part) => {
  const pg = await (await b.newContext()).newPage();
  await pg.route("https://ev.test/**", (r) => { const f = path.join(root, new URL(r.request().url()).pathname); fs.existsSync(f) && fs.statSync(f).isFile() ? r.fulfill({ contentType: "audio/mpeg", body: fs.readFileSync(f) }) : r.fulfill({ contentType: "text/html", body: "<body></body>" }); });
  await pg.goto("https://ev.test/x");
  for (const [n, loop, sec] of part) console.log(await pg.evaluate(async ([n, loop, sec, SE]) => {
    const ac = new OfflineAudioContext(2, 1, 44100), buf = await ac.decodeAudioData(await (await fetch("/assets/" + n + ".mp3")).arrayBuffer());
    const d = buf.getChannelData(0), R = buf.sampleRate; let s = `${n} ${buf.duration.toFixed(2)}秒`;
    if (sec && Math.abs(buf.duration - sec) > 0.1) s += ` ×長さが表と違う(${sec})`;
    if (loop) {
      const a = Math.round(loop[0] * R), e = Math.round(loop[1] * R), w = Math.round(0.25 * R); let x = 0, y = 0;
      for (let i = -w; i < w; i++) { const p = d[a + i] || 0, q = d[e + i] || 0; x += (p - q) ** 2; y += p * p + q * q; }
      s += ` つなぎ目のずれ ${(10 * Math.log10((2 * x) / (y + 1e-12) + 1e-9)).toFixed(0)}dB${2 * x > y * 0.1 ? " ×" : ""}`;
    }
    if (n === "se") { let h = 0; while (Math.abs(d[h]) < 0.2) h++; s += ` 合図 ${((h / R) * 1000).toFixed(1)}ms（100のはず）`; for (const k in SE) if (SE[k][0] + SE[k][1] > buf.duration + 0.02) s += " ×" + k; }
    return s;
  }, [n, loop, sec, SE]));
};
await Promise.all([0, 1, 2].map((k) => run(list.filter((_, i) => i % 3 === k))));
await b.close();
