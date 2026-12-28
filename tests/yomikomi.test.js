// 電波が弱い時・切れた時の、絵の読みこみ。ほかの試験に響かないよう、別のファイルで動かす
import test, { mock } from "node:test";
import assert from "node:assert/strict";

const tanomi = []; // 頼んだ絵（まだ届いていない物も）
const mimi = {}; // online の知らせを聞く所
let denpa = true;
globalThis.addEventListener = (na, fn) => (mimi[na] = fn);
globalThis.Image = class {
  set src(v) {
    this.url = v;
    this.mada = true;
    tanomi.push(this);
  }
};
const { ART, HAVE, LATER, artBusy, coming, loadArt, todokanai, want, wantAll, wantBg } = await import("../src/art.js");
const na = (im) => im.url.replace(/^.*\/|\.\w+$/g, "");
const mada = () => tanomi.filter((v) => v.mada);
// いま頼んである物に、返事をする（電波があれば届き、無ければ切れる）
const henji = (L = mada()) => L.forEach((im) => ((im.mada = false), denpa ? im.onload() : im.onerror()));
// 秒を進める。頼んだ物には、そのつど返事をする
const susumu = (byou) => { for (let i = 0; i < byou * 10; i++) { mock.timers.tick(100); henji(); } };

mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1e12 });

test("画面が待っている絵があるあいだは、先読みを足さない", () => {
  loadArt();
  assert.equal(tanomi.length, 6);
  want("bg_mio_now");
  const [im] = tanomi.slice(-1);
  assert.equal(na(im), "bg_mio_now");
  henji(mada().filter((v) => v !== im)); // 先読みの6枚が届いた
  assert.deepEqual(mada(), [im], "待っている絵に、電波をぜんぶ使う");
  henji([im]);
  assert.equal(mada().length, 6, "届いたら、先読みの続き");
});

test("3回届かなければ、待つのをやめて仮の形で進める", () => {
  denpa = false;
  want("bg_home_now");
  henji();
  assert.ok(coming("bg_home_now") && !todokanai("bg_home_now") && artBusy(), "1回めは、まだ待つ");
  susumu(6);
  assert.ok(!coming("bg_home_now") && todokanai("bg_home_now") && !artBusy());
});

test("切れているあいだ、頼みすぎない", () => {
  const n = tanomi.length;
  susumu(120);
  const kazu = tanomi.length - n;
  assert.ok(kazu > 0 && kazu <= 7 * 12, "7本の列で、1本あたり10秒に1回まで。2分で " + kazu + "回");
});

test("電波がもどれば、あきらめた絵も届く", () => {
  denpa = true;
  susumu(16);
  assert.ok(ART.bg_home_now && !todokanai("bg_home_now") && !coming("bg_home_now"));
  susumu(30);
  for (const v of HAVE) assert.ok(ART[v], v);
});

test("つながった知らせが来たら、待たずに読み直す", () => {
  denpa = false;
  want("npc_father_ito"); // 起動の時には読まない絵
  susumu(60);
  assert.ok(!ART.npc_father_ito);
  denpa = true;
  mimi.online();
  henji();
  assert.ok(ART.npc_father_ito);
  const n = tanomi.length;
  susumu(60);
  assert.equal(tanomi.length, n, "届いた絵は、もう頼まない");
});

test("電波が弱い時は、先読みを2枚ずつに減らし、背景を人の絵より先に読む", () => {
  const n = tanomi.length;
  const na2 = () => tanomi.slice(n).map(na);
  want("gt_fune");
  mock.timers.tick(3000); // 1枚に3秒かかった
  henji();
  wantAll(); // 先読み
  assert.equal(mada().length, 2);
  const mae = mada();
  want("bg_kuchi_naka"); // 場面の背景と、そこにいる人
  want("npc_father_te");
  want("npc_father_hiku");
  assert.deepEqual(na2().slice(-1), ["bg_kuchi_naka"], "人の絵は、まだ頼まない");
  assert.ok(coming("npc_father_te") && artBusy());
  henji(mae);
  assert.deepEqual(mada().map(na), ["bg_kuchi_naka"], "先読みも足さない");
  mock.timers.tick(3000);
  henji();
  assert.deepEqual(mada().map(na).sort(), ["npc_father_hiku", "npc_father_te"], "背景のあとは、すぐに人");
  henji(); // 今度は速い
  assert.equal(mada().length, 6, "電波がよくなれば、6枚ずつに戻る");
  susumu(20);
  for (const v of LATER) assert.ok(ART[v], v);
});

test("奥行きの絵は、届かなくても、あとで読み直す", () => {
  const oku = () => tanomi.filter((v) => /(dp|bk)_mio_now\.webp$/.test(v.url));
  denpa = false;
  wantBg("bg_mio_now");
  assert.equal(oku().length, 2);
  henji();
  wantBg("bg_mio_now");
  assert.equal(oku().length, 2, "失敗したすぐあとは、頼み直さない");
  denpa = true;
  mock.timers.tick(20000);
  wantBg("bg_mio_now"); // 場面を描くたびに呼ばれる所
  assert.equal(oku().length, 4);
  henji();
  wantBg("bg_mio_now");
  assert.equal(oku().length, 4, "届いた絵は、もう頼まない");
});
