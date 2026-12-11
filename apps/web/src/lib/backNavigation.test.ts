import assert from "node:assert/strict";
import test from "node:test";
import { resolveBackNavigation } from "./backNavigation.ts";

test("native Back exits only from the Home screen", () => {
  assert.equal(resolveBackNavigation("/", false), "exit");
  assert.equal(resolveBackNavigation("/", true), "exit");
});

test("native Back returns a deep-linked screen Home instead of exiting", () => {
  assert.equal(resolveBackNavigation("/game", false), "home");
  assert.equal(resolveBackNavigation("/settings", false), "home");
});

test("native Back uses internal history from non-Home screens", () => {
  assert.equal(resolveBackNavigation("/game/lightning", true), "history");
  assert.equal(resolveBackNavigation("/friends", true), "history");
});
