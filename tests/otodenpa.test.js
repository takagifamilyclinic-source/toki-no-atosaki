// 電波が弱い時の音。ほかの試験に響かないよう、別のファイルで動かす
import test, { mock } from "node:test";
import assert from "node:assert/strict";

let denpa = false;
let narasu = 0; // 音を鳴らした回数
const tanomi = [];
const atai = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
const node = (o = {}) => ({ connect() {}, disconnect() {}, gain: atai(), ...o });
globalThis.window = {
  AudioContext: class {
    state = "running";
    currentTime = 1;
    sampleRate = 44100;
    createGain() { return node(); }
    createDynamicsCompressor() { return node({ threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} }); }
    createBufferSource() { return node({ playbackRate: {}, start: () => narasu++, stop() {} }); }
    decodeAudioData(b, ok) { ok({ duration: 60, length: 60 * 44100, sampleRate: 44100, numberOfChannels: 1, getChannelData: () => new Float32Array(44100).fill(0.5) }); }
    resume() { return Promise.resolve(); }
  },
};
globalThis.fetch = async (url) => {
  tanomi.push(url);
  if (!denpa) throw new TypeError("切れている");
  return new Response(new Uint8Array(8));
};
mock.timers.enable({ apis: ["Date"], now: 1e12 });
const e = []; // 頼んだ絵
globalThis.Image = class { set src(v) { this.url = v; e.push(this); } };
const { unlock, sfx, updateSound, setBgm } = await import("../src/sound.js");
const { want } = await import("../src/art.js");
const matsu = (ms) => new Promise((done) => setTimeout(done, ms));
const sukoshi = () => matsu(5);

test("効果音は、最初に届かなくても、電波がもどれば鳴る", async () => {
  unlock();
  await sukoshi();
  sfx("ok");
  updateSound();
  await sukoshi();
  assert.deepEqual([narasu, tanomi.length], [0, 1], "失敗したすぐあとは、頼み直さない");
  denpa = true;
  mock.timers.tick(16000);
  updateSound(); // 毎コマ呼ばれる所。ここで頼み直す
  await sukoshi();
  sfx("ok");
  assert.equal(narasu, 1);
  assert.equal(tanomi.length, 2);
});

test("画面が待っている絵があるあいだは、曲を頼まない。絵が届いたら頼む", async () => {
  denpa = true;
  tanomi.length = 0;
  want("bg_mio_now");
  setBgm("past");
  updateSound();
  await matsu(150);
  assert.deepEqual(tanomi, []);
  e.find((v) => /bg_mio_now/.test(v.url)).onload();
  await matsu(150);
  assert.deepEqual(tanomi, ["assets/bgm_past.mp3"]);
});

test("絵がなかなか届かなくても、曲は10秒で頼む", async () => {
  tanomi.length = 0;
  want("bg_mio_past");
  setBgm("port");
  updateSound();
  await matsu(150);
  mock.timers.tick(9000);
  await matsu(150);
  assert.deepEqual(tanomi, []);
  mock.timers.tick(1001);
  await matsu(150);
  assert.deepEqual(tanomi, ["assets/bgm_port.mp3"]);
});
