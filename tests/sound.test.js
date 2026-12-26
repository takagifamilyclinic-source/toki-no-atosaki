import test from "node:test";
import assert from "node:assert/strict";
import { posOf } from "../src/sound.js";

test("曲が鳴り始める前に入れかわっても、続きの場所はマイナスにならない", () => {
  assert.equal(posOf({ from: 0, t0: 10.02 }, [1, 5], 10), 0);
  assert.equal(posOf({ from: 3, t0: 10.02 }, [1, 5], 10), 3);
});
test("くり返しの終わりを過ぎたら、くり返しの頭から数える", () => {
  assert.equal(posOf({ from: 0, t0: 10 }, [1, 5], 12), 2);
  assert.equal(posOf({ from: 0, t0: 10 }, [1, 5], 16), 2);
  assert.equal(posOf({ from: 0, t0: 10 }, null, 16), 6);
});
