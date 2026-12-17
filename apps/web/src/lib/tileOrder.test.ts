import assert from "node:assert/strict";
import test from "node:test";
import { moveTileInOrder, moveTileToIndex, reconcileTileOrder } from "../components/useReorderableTiles.ts";

test("reconcileTileOrder retains surviving choices and appends newly drawn tiles", () => {
  assert.deepEqual(reconcileTileOrder(["c", "a", "gone"], ["a", "b", "c", "d"]), ["c", "a", "b", "d"]);
});

test("moveTileInOrder moves one position without wrapping", () => {
  assert.deepEqual(moveTileInOrder(["a", "b", "c"], "b", -1), ["b", "a", "c"]);
  assert.deepEqual(moveTileInOrder(["a", "b", "c"], "b", 1), ["a", "c", "b"]);
  assert.deepEqual(moveTileInOrder(["a", "b", "c"], "a", -1), ["a", "b", "c"]);
});

test("moveTileToIndex supports direct drag destinations in either direction", () => {
  assert.deepEqual(moveTileToIndex(["a", "b", "c", "d"], "a", 2), ["b", "c", "a", "d"]);
  assert.deepEqual(moveTileToIndex(["a", "b", "c", "d"], "d", 1), ["a", "d", "b", "c"]);
  assert.deepEqual(moveTileToIndex(["a", "b", "c"], "missing", 1), ["a", "b", "c"]);
});
