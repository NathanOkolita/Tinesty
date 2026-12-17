import assert from "node:assert/strict";
import test from "node:test";
import { transportOwnershipPattern } from "./appearance.ts";

test("Transport ownership patterns remain distinct without relying on color", () => {
  const patterns = [0, 1, 2, 3].map(transportOwnershipPattern);
  assert.deepEqual(patterns.map(({ name }) => name), ["solid", "forward stripes", "backward stripes", "dots"]);
  assert.equal(new Set(patterns.map(({ style }) => style.backgroundImage)).size, 4);
});

test("Transport ownership patterns repeat safely and reject invalid indexes", () => {
  assert.deepEqual(transportOwnershipPattern(4), transportOwnershipPattern(0));
  assert.throws(() => transportOwnershipPattern(-1), /player index/);
  assert.throws(() => transportOwnershipPattern(1.5), /player index/);
});
