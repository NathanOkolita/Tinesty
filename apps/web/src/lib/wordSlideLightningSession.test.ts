import assert from "node:assert/strict";
import test from "node:test";
import {
  resumeWordSlideLightningSession,
  validateWordSlideLightningSession,
  WORD_SLIDE_LIGHTNING_RULES_VERSION,
  type LightningCell,
  type LightningStage,
  type WordSlideLightningSession,
} from "./wordSlideLightningSession.ts";

function boardFor(word: string): LightningCell[][] {
  const board = Array.from({ length: 11 }, () => Array<LightningCell>(7).fill(null));
  word.toUpperCase().split("").forEach((letter, index) => {
    board[Math.floor(index / 7)]![index % 7] = letter;
  });
  return board;
}

function stages(): LightningStage[] {
  return Array.from({ length: 10 }, (_, index) => {
    const word = "a".repeat(index + 2);
    return { word, initialBoard: boardFor(word) };
  });
}

function session(overrides: Partial<WordSlideLightningSession> = {}): WordSlideLightningSession {
  const sequence = stages();
  return {
    rulesVersion: WORD_SLIDE_LIGHTNING_RULES_VERSION,
    pace: "timed",
    stages: sequence,
    stage: 0,
    completed: 0,
    board: boardFor(sequence[0]!.word),
    moves: [],
    remainingMs: 120_000,
    elapsedMs: 0,
    score: 0,
    completedWords: [],
    status: "playing",
    recordedStats: false,
    postingEligible: true,
    attemptId: "attempt-1",
    boardId: null,
    ...overrides,
  };
}

test("validates a current Lightning session", () => {
  const saved = session();
  assert.deepEqual(validateWordSlideLightningSession(saved), saved);
});

test("restoring Lightning pauses play and removes posting authority", () => {
  const restored = resumeWordSlideLightningSession(session());
  assert.equal(restored.status, "stopped");
  assert.equal(restored.postingEligible, false);
  assert.equal(restored.attemptId, null);
});

test("rejects changed stage schedules and impossible progress", () => {
  const changedStages = stages();
  changedStages[3] = { word: "aaa", initialBoard: boardFor("aaa") };
  assert.throws(() => validateWordSlideLightningSession(session({ stages: changedStages })), /invalid stage/);
  assert.throws(
    () => validateWordSlideLightningSession(session({ stage: 1 })),
    /inconsistent stage progress/,
  );
});

test("rejects posting eligibility without a reservation", () => {
  assert.throws(
    () => validateWordSlideLightningSession(session({ attemptId: null })),
    /posting eligibility/,
  );
});
