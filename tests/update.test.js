// 新しい版に替わる時と、残す役（sw.js）を使い始める時の、ゲームの側
import test, { beforeEach, mock } from "node:test";
import assert from "node:assert/strict";
import { VERSION, checkUpdate } from "../src/update.js";

const matsu = () => new Promise((done) => setImmediate(done));
let yominaoshi, fuda, kioku;
class Mimi extends EventTarget {
  naru(na) { this.dispatchEvent(new Event(na)); }
}
class Yaku extends Mimi { // 残す役
  state = "installing";
  tegami = [];
  postMessage(v) { this.tegami.push(v); }
}
let sw, reg;
beforeEach(() => {
  yominaoshi = 0;
  fuda = VERSION;
  kioku = {};
  sw = Object.assign(new Mimi(), { controller: null, touroku: 0, async register() { this.touroku++; return reg; } });
  reg = Object.assign(new Mimi(), { waiting: null, installing: null, async update() {} });
  globalThis.location = { pathname: "/toki-no-atosaki/", reload: () => yominaoshi++ };
  globalThis.sessionStorage = { getItem: (k) => kioku[k] ?? null, setItem: (k, v) => (kioku[k] = v) };
  globalThis.fetch = async () => new Response(fuda);
  Object.defineProperty(globalThis, "navigator", { value: { serviceWorker: sw }, configurable: true });
});
// 新しい版を、裏で入れる
const atarashii = () => {
  const w = (reg.installing = new Yaku());
  reg.naru("updatefound");
  w.state = "installed";
  reg.waiting = w;
  w.naru("statechange");
  return w;
};

test("控えの使えない端末では、版の札がちがえば、1回だけ読み直す", async () => {
  Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
  await checkUpdate();
  assert.equal(yominaoshi, 0);
  fuda = "9.9.9\n";
  await checkUpdate();
  await checkUpdate();
  assert.equal(yominaoshi, 1);
});

test("遊び始めたあとで版の札が届いても、読み直さない", async () => {
  Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
  fuda = "9.9.9";
  await checkUpdate(() => false);
  assert.equal(yominaoshi, 0);
  await checkUpdate(() => true);
  assert.equal(yominaoshi, 1, "次に開いた時に替わる");
});

test("駅の Wi-Fi の案内画面が返って来ても、読み直さない", async () => {
  Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
  fuda = "<html>ログインしてください</html>";
  await checkUpdate();
  assert.equal(yominaoshi, 0);
});

test("公開先と同じ名の場所でなければ、残す役を使わない", async () => {
  location.pathname = "/index.html"; // 開発中のサーバー。同じ番号の、ほかのアプリに居座らないように
  await checkUpdate();
  assert.equal(sw.touroku, 0);
});

test("はじめて動き出した時は、読み直さずに、ここまでに読んだ絵と曲を知らせる", async () => {
  const moto = performance.getEntriesByType;
  const yonda = ["src/main.js", "assets/title.jpg", "assets/bgm_title.mp3", "assets/title.jpg?x"];
  performance.getEntriesByType = () => yonda.map((n) => ({ name: "https://ex.test/toki-no-atosaki/" + n }));
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    await checkUpdate();
    assert.equal(sw.touroku, 1);
    sw.controller = new Yaku();
    sw.naru("controllerchange");
    assert.deepEqual(sw.controller.tegami, [{ nokosu: ["title.jpg", "bgm_title.mp3"] }]);
    yonda.push("assets/bg_a.jpg"); // 動き出した時に、読んでいる途中だった絵
    mock.timers.tick(20000);
    assert.deepEqual(sw.controller.tegami[1], { nokosu: ["title.jpg", "bgm_title.mp3", "bg_a.jpg"] });
    assert.equal(yominaoshi, 0);
  } finally {
    mock.timers.reset();
    performance.getEntriesByType = moto;
  }
});

test("新しい版がそろった時、題の画面にいれば、替わって読み直す", async () => {
  sw.controller = new Yaku();
  await checkUpdate(() => true);
  const w = atarashii();
  assert.deepEqual(w.tegami, ["kirikae"]);
  assert.equal(yominaoshi, 0, "替わるまでは待つ");
  sw.naru("controllerchange");
  assert.equal(yominaoshi, 1);
});

test("前に開いた時にそろっていた版にも、題の画面で替わる", async () => {
  sw.controller = new Yaku();
  reg.waiting = Object.assign(new Yaku(), { state: "installed" });
  await checkUpdate(() => true);
  assert.deepEqual(reg.waiting.tegami, ["kirikae"]);
});

test("遊んでいる途中に新しい版がそろっても、替わらない", async () => {
  sw.controller = new Yaku();
  await checkUpdate(() => false);
  assert.deepEqual(atarashii().tegami, []);
  assert.equal(yominaoshi, 0);
});

test("合図を送ったあとに遊び始めていたら、読み直さない", async () => {
  let dai = true;
  sw.controller = new Yaku();
  await checkUpdate(() => dai);
  atarashii();
  dai = false;
  sw.naru("controllerchange");
  assert.equal(yominaoshi, 0);
});

test("電波が無くて確かめられなくても、そのまま遊べる", async () => {
  sw.controller = new Yaku();
  reg.update = async () => { throw new TypeError("Failed"); };
  globalThis.fetch = async () => { throw new TypeError("Failed"); };
  await checkUpdate();
  await matsu();
  sw.register = async () => { throw new TypeError("Failed"); };
  sw.controller = null;
  await checkUpdate();
  assert.equal(yominaoshi, 0);
});
