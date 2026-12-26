// 絵の読みこみの順番と、せりふの折り返し。ほかの試験に響かないよう、別のファイルで動かす
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { ART, HAVE, LATER, coming, bgComing, artBusy, loadArt, want, wantAll } from "../src/art.js";
import { wrapText, breakCost } from "../src/wrap.js";
import { EVENTS } from "../src/data/script.js";

test("画面で使おうとした絵は、列を飛ばして先に読む", () => {
  const got = [];
  globalThis.Image = class {
    set src(v) {
      this.url = v;
      got.push(this);
    }
  };
  try {
    loadArt();
    assert.equal(got.length, 6, "一度に頼むのは6枚まで");
    assert.ok(coming("bg_port_now") && !artBusy());
    assert.equal(ART.bg_port_now, undefined); // 使おうとすると、すぐ頼む
    const im = got.find((v) => v.url === "./assets/bg_port_now.jpg");
    assert.ok(im && im.fetchPriority === "high" && artBusy() && bgComing("bg_port_now"));
    im.onload();
    assert.ok(ART.bg_port_now === im && !coming("bg_port_now") && !artBusy());
    // 1枚終わるごとに、次を頼む。同じ絵は2度頼まない
    for (let i = 0; i < got.length; i++) if (got[i] !== im) got[i].onload();
    assert.equal(got.length, HAVE.length);
    want("bg_port_now");
    assert.equal(got.length, HAVE.length);
    wantAll();
    for (let i = HAVE.length; i < got.length; i++) got[i].onload();
    assert.equal(got.length, HAVE.length + LATER.length);
    assert.equal(new Set(got.map((v) => v.url)).size, got.length);
    assert.ok(!coming("bg_nai_e"), "無い絵は待たない");
  } finally {
    delete globalThis.Image;
  }
});

const width = (px) => (v) => [...v].reduce((n, c) => n + (/[0-9 -~]/.test(c) ? px * 0.6 : px), 0);
test("せりふは3行までに収まり、行の頭に句読点が来ず、最後の行が1〜2字にならない", () => {
  let n = 0;
  const see = (c, id) => {
    if (!Array.isArray(c)) return;
    if (c[0] !== "say" || typeof c[2] !== "string") return c.forEach((v) => see(v, id));
    const L = wrapText(c[2], width(c[1] ? 30 : 28), 1044);
    assert.equal(L.join(""), c[2], id);
    assert.ok(L.length <= 3, id + " " + L.length + "行 " + c[2]);
    if (L.length < 2) return;
    n++;
    for (const v of L.slice(1)) assert.ok(!/^[。、」』）！？…ー　]/.test(v), id + " " + L.join("／"));
    assert.ok([...L.at(-1)].length > 3, id + " " + L.join("／"));
  };
  for (const [id, cmds] of Object.entries(EVENTS)) see(cmds, id);
  assert.ok(n > 500);
});

test("折る所は、文の終わり・読点・文節の頭の順に選ぶ", () => {
  const at = (v) => breakCost([...v.replace("|", "")], [...v].indexOf("|"));
  assert.ok(at("出た。|海だ") < at("出た、|海だ") && at("出た、|海だ") < at("父の|海だ"));
  assert.ok(at("父の|海だ") < at("海|鳴り") && at("お|父さん") > at("父の|海だ"));
  assert.ok(at("20|年") > 500 && at("ナギ|は") > 400 && at("海だ|。") > 1000 && at("「|海だ") > 1000);
  const em = (v) => [...v].length;
  assert.deepEqual(wrapText("父の手のひらは、すりむけている。", em, 14), ["父の手のひらは、", "すりむけている。"]);
  assert.deepEqual(wrapText("短い。", em, 14), ["短い。"]);
  assert.equal(wrapText("あ".repeat(80), em, 14).join(""), "あ".repeat(80)); // 収まらない長さでも、字は落とさない
});

test("もとの .png を直したら、軽い .webp も作り直してある（python tools/webp.py）", () => {
  const oboe = JSON.parse(fs.readFileSync(new URL("../tools/webp.json", import.meta.url)));
  const at = new URL("../assets/", import.meta.url);
  const moto = fs.readdirSync(at).filter((f) => f.endsWith(".png"));
  assert.ok(moto.length > 100);
  for (const f of moto) {
    const n = f.slice(0, -4);
    assert.ok(fs.existsSync(new URL(n + ".webp", at)), n + ".webp が無い");
    const s = createHash("sha1").update(fs.readFileSync(new URL(f, at))).digest("hex");
    assert.equal(oboe[n], s, n + ".webp が古い");
  }
});
