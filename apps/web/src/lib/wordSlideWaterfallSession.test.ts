import assert from "node:assert/strict";
import test from "node:test";
import {
  resumeWordSlideWaterfallSession,
  validateWordSlideWaterfallSession,
  WORD_SLIDE_WATERFALL_RULES_VERSION,
  type WaterfallCell,
  type WordSlideWaterfallSession,
} from "./wordSlideWaterfallSession.ts";

function schedule() {
  return Array.from({ length: 24 }, (_, index) => ({
    letters: String.fromCharCode(65 + (index % 26)).repeat(3),
    columns: [0, 2, 4],
  }));
}

function board(): WaterfallCell[][] {
  const value = Array.from({ length: 11 }, () => Array<WaterfallCell>(7).fill(null));
  value[0]![0] = "A";
  value[0]![2] = "A";
  value[0]![4] = "A";
  return value;
}

function session(overrides: Partial<WordSlideWaterfallSession> = {}): WordSlideWaterfallSession {
  return {
    rulesVersion: WORD_SLIDE_WATERFALL_RULES_VERSION,
    schedule: schedule(),
    board: board(),
    moves: [],
    foundWords: [],
    remainingMs: 120_000,
    elapsedMs: 0,
    nextDrop: 1,
    milestonesEarned: 0,
    status: "playing",
    recordedStats: false,
    postingEligible: true,
    attemptId: "attempt-1",
    boardId: null,
    ...overrides,
  };
}

test("validates a current Waterfall session", () => {
  const saved = session();
  assert.deepEqual(validateWordSlideWaterfallSession(saved), saved);
});

test("restoring Waterfall pauses play and removes posting authority", () => {
  const restored = resumeWordSlideWaterfallSession(session());
  assert.equal(restored.status, "stopped");
  assert.equal(restored.postingEligible, false);
  assert.equal(restored.attemptId, null);
  assert.equal(restored.nextDrop, 1);
});

test("rejects invalid schedules and inconsistent milestones", () => {
  const invalidSchedule = schedule();
  invalidSchedule[0] = { letters: "AAA", columns: [0, 0, 4] };
  assert.throws(
    () => validateWordSlideWaterfallSession(session({ schedule: invalidSchedule })),
    /invalid drop schedule/,
  );
  assert.throws(
    () => validateWordSlideWaterfallSession(session({ milestonesEarned: 1, remainingMs: 140_000 })),
    /inconsistent milestone time/,
  );
});

test("rejects posting eligibility without a reservation", () => {
  assert.throws(
    () => validateWordSlideWaterfallSession(session({ attemptId: null })),
    /posting eligibility/,
  );
});
