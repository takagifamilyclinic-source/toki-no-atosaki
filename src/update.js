export const VERSION = "0.33.1";

// 配信側の version.txt と違えば、1回だけ読み直す（古い版が残るのを防ぐ）
export async function checkUpdate() {
  try {
    const res = await fetch("./version.txt?t=" + Date.now(), {
      cache: "no-store",
    });
    if (!res.ok) return;
    const remote = (await res.text()).trim();
    if (
      remote &&
      remote !== VERSION &&
      sessionStorage.getItem("toki.reloaded") !== remote
    ) {
      sessionStorage.setItem("toki.reloaded", remote);
      location.reload();
    }
  } catch {
    // つながらないときは何もしない
  }
}
