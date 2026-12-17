import assert from "node:assert/strict";
import test from "node:test";
import { transportTutorialSteps } from "./tutorials.ts";

test("Transport tutorials progressively cover the approved preset topics", () => {
  assert.deepEqual(transportTutorialSteps("pioneer").map(({ id }) => id), [
    "routes", "bridges", "distribution-centers",
  ]);
  assert.deepEqual(transportTutorialSteps("merchant").map(({ id }) => id), [
    "routes", "bridges", "distribution-centers", "resources", "trading", "cards", "protection",
  ]);
  assert.deepEqual(transportTutorialSteps("dynasty").map(({ id }) => id), [
    "routes", "bridges", "distribution-centers", "resources", "trading", "cards", "protection",
    "development", "advanced-facilities",
  ]);
});

test("tutorial steps are mechanical guidance rather than hidden strategy advice", () => {
  for (const preset of ["pioneer", "merchant", "dynasty"] as const) {
    for (const step of transportTutorialSteps(preset)) {
      assert.ok(step.title.length > 0);
      assert.ok(step.description.length > 0);
      assert.ok(step.remember.length > 0);
      assert.equal(/best|optimal|should target|winning move/iu.test(`${step.description} ${step.remember}`), false);
    }
  }
});
