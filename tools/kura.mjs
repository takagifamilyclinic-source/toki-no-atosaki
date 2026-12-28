// 一度読んだ絵と曲をスマホに残す役（sw.js）の表を作る。公開の前に、かならず走らせる（忘れると tests/kura.test.js が教える）
// 使い方: node tools/kura.mjs
// kura.json ＝ { code: {名: しるし}, assets: {名: しるし} }。しるし＝中身の SHA-256 の頭10字
// sw.js の HAN と version.txt も、src/update.js の VERSION に合わせて書きかえる
import { createHash } from "node:crypto";
import fs from "node:fs";
import { pathToFileURL } from "node:url";

const shirushi = (b) => createHash("sha256").update(b).digest("hex").slice(0, 10);

// 名 → 中身 の一覧から、表と、版のしるしを作る。動画と、役そのもの・表・版の札は入れない
export function tsukuru(files, version) {
  const hyo = { code: {}, assets: {} };
  for (const na of Object.keys(files).sort()) {
    if (/\.mp4$|^(sw\.js|kura\.json|version\.txt)$/.test(na)) continue;
    if (na.startsWith("assets/")) hyo.assets[na.slice(7)] = shirushi(files[na]);
    else hyo.code[na] = shirushi(files[na]);
  }
  const json = JSON.stringify(hyo, null, 1) + "\n";
  return { json, han: `${version}-${shirushi(json)}` };
}

// ゲームが読むファイルを集める（もとの .png とアイコンは、画面では使わないので入れない）
export function atsumeru(root) {
  const o = {};
  const ireru = (dir, yoi) => {
    for (const f of fs.readdirSync(new URL(dir, root), { recursive: true })) if (yoi.test(f)) o[dir + f] = fs.readFileSync(new URL(dir + f, root));
  };
  for (const f of ["index.html", "manifest.webmanifest"]) o[f] = fs.readFileSync(new URL(f, root));
  ireru("src/", /\.js$/);
  ireru("assets/", /\.(jpg|webp|mp3)$/);
  return o;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = new URL("../", import.meta.url);
  const { VERSION } = await import(new URL("src/update.js", root));
  const { json, han } = tsukuru(atsumeru(root), VERSION);
  const sw = new URL("sw.js", root);
  fs.writeFileSync(new URL("kura.json", root), json);
  fs.writeFileSync(sw, fs.readFileSync(sw, "utf8").replace(/^const HAN = ".*";/m, `const HAN = "${han}";`));
  fs.writeFileSync(new URL("version.txt", root), VERSION + "\n");
  const q = JSON.parse(json);
  console.log(`${han}　コード ${Object.keys(q.code).length}・絵と曲 ${Object.keys(q.assets).length}`);
}
