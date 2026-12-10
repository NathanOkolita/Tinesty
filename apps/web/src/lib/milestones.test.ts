import assert from "node:assert/strict";
import test from "node:test";

import { advanceWordMilestones } from "./milestones.ts";

test("awards milestones for 10, 20, 30, and 40 simultaneous words", () => {
  assert.deepEqual(advanceWordMilestones(0, 9), { level: 0, newlyEarned: 0 });
  assert.deepEqual(advanceWordMilestones(0, 10), { level: 1, newlyEarned: 1 });
  assert.deepEqual(advanceWordMilestones(1, 30), { level: 3, newlyEarned: 2 });
  assert.deepEqual(advanceWordMilestones(3, 40), { level: 4, newlyEarned: 1 });
  assert.deepEqual(advanceWordMilestones(4, 100), { level: 4, newlyEarned: 0 });
});

test("does not re-award a milestone after dropping below its threshold", () => {
  assert.deepEqual(advanceWordMilestones(1, 7), { level: 1, newlyEarned: 0 });
  assert.deepEqual(advanceWordMilestones(1, 10), { level: 1, newlyEarned: 0 });
});
