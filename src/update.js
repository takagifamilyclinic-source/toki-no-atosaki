export const VERSION = "0.59.0";
const BASHO = "/toki-no-atosaki/"; // 公開先の場所の名。残す役（sw.js）は、ここに置いた時だけ使う（開発中のサーバーに居座らせない）

// 新しい版が出ていたら、読み直して替わる。
// yoi()＝いま読み直してよいか（題の画面にいるあいだだけ。遊んでいる途中なら、次に開いた時に替わる）
export async function checkUpdate(yoi = () => true) {
  const sw = location.pathname.includes(BASHO) ? navigator.serviceWorker : null;
  if (sw) await tsukau(sw, yoi).catch(() => {}); // 使えない端末・切れている時は、そのまま進む
  if (sw && sw.controller) return;
  // 残す役がまだいない時は、版の札（version.txt）と見くらべて、1回だけ読み直す（古い版が残るのを防ぐ）
  try {
    const res = await fetch("./version.txt?t=" + Date.now(), { cache: "no-store" });
    const saki = res.ok ? (await res.text()).trim() : "";
    if (/^\d+\.\d+\.\d+$/.test(saki) && saki !== VERSION && yoi() && sessionStorage.getItem("toki.reloaded") !== saki) {
      sessionStorage.setItem("toki.reloaded", saki);
      location.reload();
    }
  } catch {
    // つながらないときは何もしない
  }
}

// 一度読んだ絵と曲をスマホに残す役を使う
async function tsukau(sw, yoi) {
  const kawaru = (fn) => sw.addEventListener("controllerchange", fn, { once: true });
  const hajimete = !sw.controller;
  if (hajimete) {
    // はじめて動き出した。ここまでに読んだ絵と曲も、残しておいてもらう
    const okuru = () => {
      const L = performance.getEntriesByType("resource").map((v) => v.name.split(BASHO + "assets/")[1]);
      if (sw.controller) sw.controller.postMessage({ nokosu: L.filter((v) => v && !v.includes("?")) });
    };
    kawaru(() => {
      okuru();
      setTimeout(okuru, 20000); // 動き出した時に、読んでいる途中だった分
    });
  }
  const reg = await sw.register("./sw.js");
  if (hajimete) return;
  // 新しい版は、裏でぜんぶそろってから替わる。画面とコードの版がまざらないよう、替わったらすぐ読み直す
  const sorotta = (w) => {
    if (!w || w.state !== "installed" || !yoi()) return;
    kawaru(() => yoi() && location.reload());
    w.postMessage("kirikae");
  };
  reg.addEventListener("updatefound", () => {
    const w = reg.installing;
    if (w) w.addEventListener("statechange", () => sorotta(w));
  });
  sorotta(reg.waiting);
  reg.update().catch(() => {});
}
