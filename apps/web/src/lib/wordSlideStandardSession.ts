import type { LocalGameStatus } from "./localGameRepository.ts";

export const WORD_SLIDE_STANDARD_RULES_VERSION = "standard-session-1";
export const WORD_SLIDE_STANDARD_SAVE_KEY = "word-slide-standard";

export type WordSlideStandardDifficulty = "easy" | "medium" | "hard";
export type WordSlideStandardPace = "timed" | "casual";
export type WordSlideCell = string | null;
export type WordSlidePosition = Readonly<{ r: number; c: number }>;
export type WordSlideRecordedMove = Readonly<{
  from: WordSlidePosition;
  to: WordSlidePosition;
  elapsedMs: number;
}>;

export type WordSlideStandardSession = Readonly<{
  rulesVersion: typeof WORD_SLIDE_STANDARD_RULES_VERSION;
  difficulty: WordSlideStandardDifficulty;
  pace: WordSlideStandardPace;
  grid: WordSlideCell[][];
  initialGrid: WordSlideCell[][];
  moves: WordSlideRecordedMove[];
  remainingMs: number;
  elapsedMs: number;
  milestonesEarned: number;
  discoveredWordRuns: string[];
  status: "playing" | "stopped" | "completed";
  boardCompleted: boolean;
  recordedStats: boolean;
  postingEligible: boolean;
  attemptId: string | null;
  postedBoardId: string | null;
}>;

const ROWS = 11;
const COLS = 7;
const ROUND_MS = 120_000;
const MILESTONE_BONUS_MS = 20_000;
const MILESTONE_COUNT = 4;
const LETTER_COUNTS: Readonly<Record<WordSlideStandardDifficulty, number>> = {
  easy: 30,
  medium: 40,
  hard: 50,
};
const SESSION_KEYS = [
  "rulesVersion",
  "difficulty",
  "pace",
  "grid",
  "initialGrid",
  "moves",
  "remainingMs",
  "elapsedMs",
  "milestonesEarned",
  "discoveredWordRuns",
  "status",
  "boardCompleted",
  "recordedStats",
  "postingEligible",
  "attemptId",
  "postedBoardId",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function validateGrid(value: unknown, difficulty: WordSlideStandardDifficulty): WordSlideCell[][] {
  if (!Array.isArray(value) || value.length !== ROWS) {
    throw new Error("Saved Word Slide game contains an invalid board");
  }
  const grid = value.map((candidate) => {
    if (!Array.isArray(candidate) || candidate.length !== COLS) {
      throw new Error("Saved Word Slide game contains an invalid board");
    }
    return candidate.map((cell) => {
      if (cell !== null && (typeof cell !== "string" || !/^[A-Z]$/.test(cell))) {
        throw new Error("Saved Word Slide game contains an invalid tile");
      }
      return cell as WordSlideCell;
    });
  });
  const letterCount = grid.flat().filter((cell) => cell !== null).length;
  if (letterCount !== LETTER_COUNTS[difficulty]) {
    throw new Error("Saved Word Slide game has an invalid tile count");
  }
  return grid;
}

function cellInventory(grid: WordSlideCell[][]): string {
  return grid.flat().filter((cell): cell is string => cell !== null).sort().join("");
}

function validatePosition(value: unknown): WordSlidePosition {
  if (!isRecord(value)
    || !hasExactKeys(value, ["r", "c"])
    || !Number.isInteger(value.r) || (value.r as number) < 0 || (value.r as number) >= ROWS
    || !Number.isInteger(value.c) || (value.c as number) < 0 || (value.c as number) >= COLS) {
    throw new Error("Saved Word Slide game contains an invalid move position");
  }
  return { r: value.r as number, c: value.c as number };
}

function validateMoves(value: unknown): WordSlideRecordedMove[] {
  if (!Array.isArray(value)) throw new Error("Saved Word Slide game contains an invalid move history");
  let priorElapsed = 0;
  return value.map((candidate) => {
    if (!isRecord(candidate)
      || !hasExactKeys(candidate, ["from", "to", "elapsedMs"])
      || !Number.isInteger(candidate.elapsedMs)
      || (candidate.elapsedMs as number) < priorElapsed) {
      throw new Error("Saved Word Slide game contains an invalid move history");
    }
    priorElapsed = candidate.elapsedMs as number;
    const from = validatePosition(candidate.from);
    const to = validatePosition(candidate.to);
    if (from.r === to.r && from.c === to.c) {
      throw new Error("Saved Word Slide game contains an invalid move");
    }
    return { from, to, elapsedMs: candidate.elapsedMs as number };
  });
}

function nullableNonemptyString(value: unknown, label: string): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || value.length === 0 || value.length > 256) {
    throw new Error(`Saved Word Slide game contains an invalid ${label}`);
  }
  return value;
}

/**
 * Strict persistence boundary for newly-created Standard Word Slide sessions.
 * Unknown, historical, and internally inconsistent snapshots are rejected and
 * left untouched by the shared repository for later recovery.
 */
export function validateWordSlideStandardSession(value: unknown): WordSlideStandardSession {
  if (!isRecord(value)
    || !hasExactKeys(value, SESSION_KEYS)
    || value.rulesVersion !== WORD_SLIDE_STANDARD_RULES_VERSION
    || (value.difficulty !== "easy" && value.difficulty !== "medium" && value.difficulty !== "hard")
    || (value.pace !== "timed" && value.pace !== "casual")
    || (value.status !== "playing" && value.status !== "stopped" && value.status !== "completed")
    || typeof value.boardCompleted !== "boolean"
    || typeof value.recordedStats !== "boolean"
    || typeof value.postingEligible !== "boolean"
    || !Number.isInteger(value.remainingMs) || (value.remainingMs as number) < 0
    || !Number.isInteger(value.elapsedMs) || (value.elapsedMs as number) < 0
    || !Number.isInteger(value.milestonesEarned)
    || (value.milestonesEarned as number) < 0
    || (value.milestonesEarned as number) > MILESTONE_COUNT
    || !Array.isArray(value.discoveredWordRuns)) {
    throw new Error("Saved Word Slide game is incompatible or invalid");
  }

  const difficulty = value.difficulty;
  const grid = validateGrid(value.grid, difficulty);
  const initialGrid = validateGrid(value.initialGrid, difficulty);
  if (cellInventory(grid) !== cellInventory(initialGrid)) {
    throw new Error("Saved Word Slide game does not conserve its tiles");
  }
  if ((value.remainingMs as number) > ROUND_MS + (value.milestonesEarned as number) * MILESTONE_BONUS_MS) {
    throw new Error("Saved Word Slide game contains impossible bonus time");
  }
  const finished = value.boardCompleted || (value.pace === "timed" && value.remainingMs === 0);
  if ((value.status === "completed") !== finished) {
    throw new Error("Saved Word Slide game has an inconsistent status");
  }
  if (value.status === "playing" && value.boardCompleted) {
    throw new Error("Saved Word Slide game cannot be playing after completion");
  }

  const attemptId = nullableNonemptyString(value.attemptId, "attempt reservation");
  const postedBoardId = nullableNonemptyString(value.postedBoardId, "posted board identity");
  if (value.postingEligible && attemptId === null) {
    throw new Error("Saved Word Slide game has inconsistent posting eligibility");
  }
  const discoveredWordRuns = value.discoveredWordRuns.map((run) => {
    if (typeof run !== "string" || run.length === 0 || run.length > 512) {
      throw new Error("Saved Word Slide game contains invalid discovered-word data");
    }
    return run;
  });
  if (new Set(discoveredWordRuns).size !== discoveredWordRuns.length) {
    throw new Error("Saved Word Slide game contains duplicate discovered-word data");
  }

  return {
    rulesVersion: WORD_SLIDE_STANDARD_RULES_VERSION,
    difficulty,
    pace: value.pace,
    grid,
    initialGrid,
    moves: validateMoves(value.moves),
    remainingMs: value.remainingMs as number,
    elapsedMs: value.elapsedMs as number,
    milestonesEarned: value.milestonesEarned as number,
    discoveredWordRuns,
    status: value.status,
    boardCompleted: value.boardCompleted,
    recordedStats: value.recordedStats,
    postingEligible: value.postingEligible,
    attemptId,
    postedBoardId,
  };
}

export function wordSlideStandardSaveStatus(session: WordSlideStandardSession): LocalGameStatus {
  return session.status === "completed" ? "completed" : "active";
}

/** App-restored sessions are always paused and permanently unpostable. */
export function resumeWordSlideStandardSession(session: WordSlideStandardSession): WordSlideStandardSession {
  if (session.status === "completed") return session;
  return {
    ...session,
    status: "stopped",
    postingEligible: false,
    attemptId: null,
  };
}
