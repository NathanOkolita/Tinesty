import assert from "node:assert/strict";
import test from "node:test";
import {
  resumeWordSlideStandardSession,
  validateWordSlideStandardSession,
  WORD_SLIDE_STANDARD_RULES_VERSION,
  type WordSlideStandardSession,
} from "./wordSlideStandardSession.ts";

function mediumGrid(): (string | null)[][] {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMN".split("");
  return Array.from({ length: 11 }, (_, row) =>
    Array.from({ length: 7 }, (_, column) => letters[row * 7 + column] ?? null),
  );
}

function session(overrides: Partial<WordSlideStandardSession> = {}): WordSlideStandardSession {
  const grid = mediumGrid();
  return {
    rulesVersion: WORD_SLIDE_STANDARD_RULES_VERSION,
    difficulty: "medium",
    pace: "timed",
    grid,
    initialGrid: grid.map((row) => [...row]),
    moves: [],
    remainingMs: 120_000,
    elapsedMs: 0,
    milestonesEarned: 0,
    discoveredWordRuns: [],
    status: "playing",
    boardCompleted: false,
    recordedStats: false,
    postingEligible: true,
    attemptId: "attempt-1",
    postedBoardId: null,
    ...overrides,
  };
}

test("validates a current Standard Word Slide snapshot", () => {
  const saved = session();
  assert.deepEqual(validateWordSlideStandardSession(saved), saved);
});

test("restored Standard games are paused and permanently unpostable", () => {
  const resumed = resumeWordSlideStandardSession(session());
  assert.equal(resumed.status, "stopped");
  assert.equal(resumed.postingEligible, false);
  assert.equal(resumed.attemptId, null);
  assert.equal(resumed.remainingMs, 120_000);
});

test("rejects unknown fields and impossible bonus time", () => {
  assert.throws(
    () => validateWordSlideStandardSession({ ...session(), unexpected: true }),
    /incompatible or invalid/,
  );
  assert.throws(
    () => validateWordSlideStandardSession(session({ remainingMs: 120_001 })),
    /impossible bonus time/,
  );
});

test("rejects tile loss and posting eligibility without a reservation", () => {
  const missingTile = mediumGrid();
  missingTile[0]![0] = null;
  assert.throws(
    () => validateWordSlideStandardSession(session({ grid: missingTile })),
    /invalid tile count/,
  );
  assert.throws(
    () => validateWordSlideStandardSession(session({ attemptId: null })),
    /posting eligibility/,
  );
});
