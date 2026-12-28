# イーブンタイド

潮の引いた浜から時代を渡る、小さな RPG。ブラウザで動く（スマホは横向き）。
https://takagifamilyclinic-source.github.io/toki-no-atosaki/

- `index.html`・`src/`：本体。組み立ての手順は無く、そのまま動く
- `sw.js`・`kura.json`：一度読んだ絵と曲をスマホに残して、電波が弱くても遊べるようにする役と、その表。コードや絵を直したら `node tools/kura.mjs` で作り直す
- `tests/`：`node --test tests/`
- `tools/`：絵の奥行き・人物のコマ・音楽・画面の確認に使う道具

## 音

曲・環境音・効果音は `tools/music/` の楽譜から書き出している。
楽器の音の材料は、CC0 で公開されている次の2つを使わせてもらった。

- VSCO 2: Community Edition（Versilian Studios） https://github.com/sgossner/VSCO-2-CE
- Versilian Community Sample Library https://github.com/sgossner/VCSL
