// 確かめに使うブラウザを開く。Windows は入っている Chrome、Mac は Playwright の Chrome（どちらも、絵は本物の GPU で描く）
// 頭に KIKAI=iphone を付けて走らせると、iPhone と同じ種類のブラウザ（WebKit）で開く
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
const pw = createRequire(path.join(os.homedir(), "pw-webkit-check/package.json"))("playwright");
export const IPHONE = process.env.KIKAI === "iphone";
export function hiraku(args = []) {
  if (IPHONE) return pw.webkit.launch();
  const win = process.platform === "win32";
  return pw.chromium.launch({ channel: win ? "chrome" : "chromium", args: [win ? "--use-angle=d3d11" : "--use-angle=metal", "--ignore-gpu-blocklist", ...args] });
}
