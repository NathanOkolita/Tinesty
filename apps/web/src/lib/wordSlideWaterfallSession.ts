import type { LocalGameStatus } from "./localGameRepository.ts";

export const WORD_SLIDE_WATERFALL_RULES_VERSION = "waterfall-session-1";
export const WORD_SLIDE_WATERFALL_SAVE_KEY = "word-slide-waterfall";

export type WaterfallCell = string | null;
export type WaterfallBatch = Readonly<{ letters: string; columns: number[] }>;
export type WaterfallMove = Readonly<{
  from: Readonly<{ r: number; c: number }>;
  to: Readonly<{ r: number; c: number }>;
  elapsedMs: number;
}>;
export type WaterfallFoundWord = Readonly<{ word: string; points: number }>;
export type WordSlideWaterfallSession = Readonly<{
  rulesVersion: typeof WORD_SLIDE_WATERFALL_RULES_VERSION;
  schedule: WaterfallBatch[];
  board: WaterfallCell[][];
  moves: WaterfallMove[];
  foundWords: WaterfallFoundWord[];
  remainingMs: number;
  elapsedMs: number;
  nextDrop: number;
  milestonesEarned: number;
  status: "playing" | "stopped" | "completed";
  recordedStats: boolean;
  postingEligible: boolean;
  attemptId: string | null;
  boardId: string | null;
}>;

const ROWS = 11;
const COLS = 7;
const BASE_MS = 120_000;
const BONUS_MS = 20_000;
const KEYS = [
  "rulesVersion", "schedule", "board", "moves", "foundWords", "remainingMs",
  "elapsedMs", "nextDrop", "milestonesEarned", "status", "recordedStats",
  "postingEligible", "attemptId", "boardId",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function validateBoard(value: unknown): WaterfallCell[][] {
  if (!Array.isArray(value) || value.length !== ROWS) throw new Error("Saved Waterfall game contains an invalid board");
  return value.map((candidate) => {
    if (!Array.isArray(candidate) || candidate.length !== COLS) throw new Error("Saved Waterfall game contains an invalid board");
    return candidate.map((cell) => {
      if (cell !== null && (typeof cell !== "string" || !/^[A-Z]$/.test(cell))) {
        throw new Error("Saved Waterfall game contains an invalid tile");
      }
      return cell as WaterfallCell;
    });
  });
}

function position(value: unknown): Readonly<{ r: number; c: number }> {
  if (!isRecord(value) || !exactKeys(value, ["r", "c"])
    || !Number.isInteger(value.r) || (value.r as number) < 0 || (value.r as number) >= ROWS
    || !Number.isInteger(value.c) || (value.c as number) < 0 || (value.c as number) >= COLS) {
    throw new Error("Saved Waterfall game contains an invalid move position");
  }
  return { r: value.r as number, c: value.c as number };
}

function nullableString(value: unknown, label: string): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || value.length === 0 || value.length > 256) {
    throw new Error(`Saved Waterfall game contains an invalid ${label}`);
  }
  return value;
}

export function validateWordSlideWaterfallSession(value: unknown): WordSlideWaterfallSession {
  if (!isRecord(value) || !exactKeys(value, KEYS)
    || value.rulesVersion !== WORD_SLIDE_WATERFALL_RULES_VERSION
    || !Array.isArray(value.schedule) || value.schedule.length !== 24
    || !Array.isArray(value.moves) || value.moves.length > 50_000
    || !Array.isArray(value.foundWords)
    || !Number.isInteger(value.remainingMs) || (value.remainingMs as number) < 0
    || !Number.isInteger(value.elapsedMs) || (value.elapsedMs as number) < 0
    || !Number.isInteger(value.nextDrop) || (value.nextDrop as number) < 1
    || !Number.isInteger(value.milestonesEarned) || (value.milestonesEarned as number) < 0
    || (value.status !== "playing" && value.status !== "stopped" && value.status !== "completed")
    || typeof value.recordedStats !== "boolean"
    || typeof value.postingEligible !== "boolean") {
    throw new Error("Saved Waterfall game is incompatible or invalid");
  }

  const schedule = value.schedule.map((candidate): WaterfallBatch => {
    if (!isRecord(candidate) || !exactKeys(candidate, ["letters", "columns"])
      || typeof candidate.letters !== "string" || !/^[A-Z]{3}$/.test(candidate.letters)
      || !Array.isArray(candidate.columns) || candidate.columns.length !== 3
      || !candidate.columns.every((column) => Number.isInteger(column) && column >= 0 && column < COLS)
      || new Set(candidate.columns).size !== 3) {
      throw new Error("Saved Waterfall game contains an invalid drop schedule");
    }
    return { letters: candidate.letters, columns: candidate.columns as number[] };
  });

  let priorElapsed = 0;
  const moves = value.moves.map((candidate): WaterfallMove => {
    if (!isRecord(candidate) || !exactKeys(candidate, ["from", "to", "elapsedMs"])
      || !Number.isInteger(candidate.elapsedMs) || (candidate.elapsedMs as number) < priorElapsed
      || (candidate.elapsedMs as number) > (value.elapsedMs as number)) {
      throw new Error("Saved Waterfall game contains an invalid move history");
    }
    priorElapsed = candidate.elapsedMs as number;
    const from = position(candidate.from);
    const to = position(candidate.to);
    if (from.r === to.r && from.c === to.c) throw new Error("Saved Waterfall game contains an invalid move");
    return { from, to, elapsedMs: candidate.elapsedMs as number };
  });

  const foundWords = value.foundWords.map((candidate): WaterfallFoundWord => {
    if (!isRecord(candidate) || !exactKeys(candidate, ["word", "points"])
      || typeof candidate.word !== "string" || !/^[a-z]{2,}$/.test(candidate.word)
      || candidate.points !== (candidate.word.length > 4
        ? 10 * candidate.word.length * candidate.word.length
        : 10 * candidate.word.length)) {
      throw new Error("Saved Waterfall game contains invalid found-word data");
    }
    return { word: candidate.word, points: candidate.points as number };
  });
  if (new Set(foundWords.map(({ word }) => word)).size !== foundWords.length) {
    throw new Error("Saved Waterfall game contains duplicate found words");
  }
  const milestonesEarned = value.milestonesEarned as number;
  if (milestonesEarned !== Math.floor(foundWords.length / 10)
    || (value.remainingMs as number) > BASE_MS + milestonesEarned * BONUS_MS) {
    throw new Error("Saved Waterfall game contains inconsistent milestone time");
  }
  if ((value.status === "completed") !== (value.remainingMs === 0)) {
    throw new Error("Saved Waterfall game has an inconsistent status");
  }
  const attemptId = nullableString(value.attemptId, "attempt reservation");
  if (value.postingEligible && attemptId === null) throw new Error("Saved Waterfall game has inconsistent posting eligibility");

  return {
    rulesVersion: WORD_SLIDE_WATERFALL_RULES_VERSION,
    schedule,
    board: validateBoard(value.board),
    moves,
    foundWords,
    remainingMs: value.remainingMs as number,
    elapsedMs: value.elapsedMs as number,
    nextDrop: value.nextDrop as number,
    milestonesEarned,
    status: value.status,
    recordedStats: value.recordedStats,
    postingEligible: value.postingEligible,
    attemptId,
    boardId: nullableString(value.boardId, "board identity"),
  };
}

export function wordSlideWaterfallSaveStatus(session: WordSlideWaterfallSession): LocalGameStatus {
  return session.status === "completed" ? "completed" : "active";
}

export function resumeWordSlideWaterfallSession(session: WordSlideWaterfallSession): WordSlideWaterfallSession {
  if (session.status === "completed") return session;
  return { ...session, status: "stopped", postingEligible: false, attemptId: null };
}
