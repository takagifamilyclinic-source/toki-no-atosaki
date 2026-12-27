// 記録の控えの画面。共有の画面とファイル選びは、本物のボタンからでないと動かないので、ここだけ HTML で作る
import { ima, tsukuru, yomu, modosu, mae, nokoru, susumi, irekae, gaiyo, hizuke, namae, saigo, shirusu } from "./hikae.js";

const CSS = `
#hikae{position:fixed;inset:0;z-index:5;box-sizing:border-box;display:flex;overflow:auto;background:rgba(5,8,18,.66);color:#fff;
padding:8px calc(var(--migi,0px) + 12px) 8px calc(var(--hidari,0px) + 12px);font:clamp(15px,min(4.3vh,2.2vw),24px)/1.45 sans-serif;touch-action:manipulation}
#hikae *{box-sizing:border-box;margin:0}
#hikae .mado{margin:auto;width:min(41em,100%);padding:.8em 1em .75em;border:2px solid #d9e2f2;border-radius:12px;
background:linear-gradient(#1c2848,#0c1224);box-shadow:inset 0 0 0 3px #131c36,inset 0 0 0 4px rgba(90,110,160,.9),0 .6em 2em rgba(0,0,0,.5)}
#hikae header{display:flex;align-items:center;justify-content:space-between;gap:1em;margin-bottom:.55em}
#hikae h2{font:bold 1.4em/1.3 serif;color:#e8c56a}
#hikae .naka{display:flex;flex-wrap:wrap;gap:.8em;align-items:stretch}
#hikae .fuda,#hikae .te{flex:1 1 15em;min-width:0}
#hikae .fuda{padding:.7em .9em;border-radius:9px;background:rgba(255,255,255,.06)}
#hikae .na{display:flex;justify-content:space-between;gap:1em;color:#b4c6d8;font-size:.88em}
#hikae .bu{margin-top:.35em;color:#e8c56a;font-family:serif}
#hikae .sho{font:bold 1.12em/1.4 serif;margin-bottom:.2em}
#hikae .te{display:flex;flex-direction:column;gap:.5em}
#hikae button{appearance:none;-webkit-appearance:none;min-height:2.9em;padding:.3em .9em;border:1px solid rgba(217,226,242,.34);border-radius:9px;
background:rgba(255,255,255,.09);color:#fff;font:inherit;line-height:1.3;text-align:left;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#hikae button:active{background:rgba(143,211,238,.3)}
#hikae button:disabled{color:#6d7994;border-color:rgba(217,226,242,.14)}
#hikae button small{display:block;font-size:.78em;color:#b4c6d8}
#hikae button:disabled small{color:#5f6b85}
#hikae .omo{border-color:#e8c56a;background:rgba(150,110,20,.55)}
#hikae .omo small{color:#f0e2bb}
#hikae .naka2 button,#hikae header button{text-align:center;min-width:7em}
#hikae .naka2{display:flex;gap:.8em;margin-top:.7em}
#hikae .naka2 button{flex:1}
#hikae .ato{margin-top:.6em;min-height:1.45em;color:#b4c6d8;font-size:.92em}
#hikae .ato span{display:inline-block}
#hikae .chui{color:#ffd27a}
#hikae input{display:none}`;

function tsuke(oya, na, kumi, moji) {
  const e = document.createElement(na);
  if (kumi) e.className = kumi;
  if (moji) e.textContent = moji;
  oya.append(e);
  return e;
}
const yubi = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

// oto＝音を鳴らす／tojita＝閉じた時に呼ぶ／yarinaosu＝記録を戻したあと、ページを読み直す
export function akeruHikae(storage, { oto = () => {}, tojita = () => {}, yarinaosu = () => location.reload() } = {}) {
  if (!document.getElementById("hikae-css")) tsuke(document.head, "style", "", CSS).id = "hikae-css";
  const oku = tsuke(document.body, "div");
  oku.id = "hikae";
  oku.setAttribute("role", "dialog");
  oku.setAttribute("aria-modal", "true");
  oku.setAttribute("aria-label", "記録の控え");
  const aita = performance.now();
  // 開いた時の指が、そのままボタンを押したことにならないように
  oku.addEventListener("click", (ev) => performance.now() - aita < 320 && (ev.stopPropagation(), ev.preventDefault()), true);
  const kagi = (ev) => ev.key === "Escape" && tojiru();
  addEventListener("keydown", kagi);
  function tojiru() {
    removeEventListener("keydown", kagi);
    oku.remove();
    tojita();
  }

  function mado(dai, toji) {
    oku.replaceChildren();
    const m = tsuke(oku, "div", "mado");
    const h = tsuke(m, "header");
    tsuke(h, "h2", "", dai);
    if (toji) botan(h, "とじる", "", () => (oto("close"), tojiru()));
    return m;
  }
  function botan(oya, moji, chiisai, fn, kumi = "") {
    const b = tsuke(oya, "button", kumi, moji);
    b.type = "button";
    if (chiisai) tsuke(b, "small", "", chiisai);
    b.addEventListener("click", fn);
    return b;
  }
  function fuda(oya, na, d) {
    const f = tsuke(oya, "section", "fuda");
    const ue = tsuke(f, "p", "na");
    tsuke(ue, "span", "", na);
    if (!d) return void tsuke(f, "p", "sho", "まだありません");
    const g = gaiyo(d);
    if (g.t) tsuke(ue, "span", "", hizuke(g.t));
    const [sho, dai] = g.sho.split("　"); // 「1章　王女が持ち出した鍵」は、2行に分ける
    tsuke(f, "p", "bu", sho);
    tsuke(f, "p", "sho", dai || "");
    tsuke(f, "p", "", `ナギ Lv ${g.lv}` + (g.nin ? `　仲間 ${g.nin}人` : ""));
  }

  // ---- はじめの画面 ----
  function omote(shirase = "", chui = false) {
    const m = mado("記録の控え", true);
    const naka = tsuke(m, "div", "naka");
    const d = ima(storage);
    fuda(naka, "いまの記録", d);
    const te = tsuke(naka, "div", "te");
    botan(te, "控えを書き出す", yubi() ? "「“ファイル”に保存」を選びます" : "ダウンロードに入ります", dasu, "omo").disabled = !d;
    const f = tsuke(te, "input");
    f.type = "file";
    f.accept = ".txt,.json,text/plain,application/json";
    f.addEventListener("change", async () => {
      const file = f.files && f.files[0];
      f.value = "";
      if (!file) return;
      let q = null;
      try {
        q = file.size < 2_000_000 ? yomu(await file.text()) : null;
      } catch {}
      if (q) tashikameru(q, "控えの記録", () => modosu(storage, q));
      else omote("この控えは、読めませんでした。", true);
    });
    botan(te, "控えから戻す", "書き出したファイルを選びます", () => (oto("ok"), f.click()));
    const k = mae(storage);
    if (k) {
      const g = gaiyo(k);
      botan(te, "1つ前の記録に戻す", [g.sho.split("　")[0], `Lv ${g.lv}`, hizuke(g.t)].filter(Boolean).join("　"), () => {
        oto("ok");
        tashikameru(k, "1つ前の記録", () => irekae(storage), true);
      });
    }
    const s = saigo(storage);
    tsuke(m, "p", "ato" + (chui ? " chui" : ""), shirase || (s.t ? "さいごの控え　" + hizuke(s.t) : "控えは、まだありません。"));
  }

  async function dasu() {
    oto("ok");
    const now = Date.now();
    const text = tsukuru(storage, now);
    if (!text) return;
    const na = namae(now);
    let file = null;
    try {
      file = new File([text], na, { type: "text/plain" });
    } catch {}
    if (file && yubi() && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        shirusu(storage, now);
        return void omote("書き出しました。　" + hizuke(now));
      } catch (e) {
        if (e && (e.name === "AbortError" || e.name === "InvalidStateError")) return; // やめた時
      }
    }
    const a = tsuke(document.body, "a");
    a.href = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    a.download = na;
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    shirusu(storage, now);
    omote("書き出しました。　" + hizuke(now));
  }

  // ---- 戻す前に、いまの記録と並べて見せる ----
  function tashikameru(d, na, fn, irekaeru = false) {
    const m = mado("この記録に戻しますか？", false);
    const naka = tsuke(m, "div", "naka");
    const i = ima(storage);
    fuda(naka, "いまの記録", i);
    fuda(naka, na, d);
    const te = tsuke(m, "div", "naka2");
    botan(te, "戻す", "", () => {
      oto("ok");
      if (!fn()) return void omote("この端末に、記録を書きこめませんでした。いまの記録は、そのままです。", true);
      const n = mado("記録を戻しました", false);
      tsuke(n, "p", "ato", "題の画面に戻ります。「つづきから」で始められます。");
      setTimeout(yarinaosu, 1300);
    }, "omo");
    botan(te, "やめる", "", () => (oto("close"), omote()));
    if (!i) return;
    const saki = susumi(i) > susumi(d);
    const nokori = irekaeru || nokoru(storage) ? "いまの記録は、1つ前の記録として残ります。" : "いまの記録は消えます。1つ前の記録は、そのまま残ります。";
    const p = tsuke(m, "p", "ato" + (saki ? " chui" : ""));
    if (saki) tsuke(p, "span", "", "いまの記録のほうが、先まで進んでいます。"); // 1文ずつ分けて、文の途中で折れないようにする
    tsuke(p, "span", "", nokori);
  }

  omote();
  return { tojiru };
}
