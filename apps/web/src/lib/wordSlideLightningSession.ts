import type { LocalGameStatus } from "./localGameRepository.ts";

export const WORD_SLIDE_LIGHTNING_RULES_VERSION = "lightning-session-1";
export const WORD_SLIDE_LIGHTNING_SAVE_KEY = "word-slide-lightning";

export type LightningCell = string | null;
export type LightningStage = Readonly<{ word: string; initialBoard: LightningCell[][] }>;
export type LightningMove = Readonly<{
  stage: number;
  from: Readonly<{ r: number; c: number }>;
  to: Readonly<{ r: number; c: number }>;
  elapsedMs: number;
}>;
export type LightningCompletedWord = Readonly<{
  word: string;
  length: number;
  wordPoints: number;
  stageBonus: number;
}>;

export type WordSlideLightningSession = Readonly<{
  rulesVersion: typeof WORD_SLIDE_LIGHTNING_RULES_VERSION;
  pace: "timed" | "casual";
  stages: LightningStage[];
  stage: number;
  completed: number;
  board: LightningCell[][];
  moves: LightningMove[];
  remainingMs: number;
  elapsedMs: number;
  score: number;
  completedWords: LightningCompletedWord[];
  status: "playing" | "stopped" | "completed";
  recordedStats: boolean;
  postingEligible: boolean;
  attemptId: string | null;
  boardId: string | null;
}>;

const ROWS = 11;
const COLS = 7;
const ROUND_MS = 120_000;
const KEYS = [
  "rulesVersion", "pace", "stages", "stage", "completed", "board", "moves",
  "remainingMs", "elapsedMs", "score", "completedWords", "status",
  "recordedStats", "postingEligible", "attemptId", "boardId",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function exactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const actual = Object.keys(value).sort();
  const expected = [...keys].sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

function validateBoard(value: unknown, letters: string): LightningCell[][] {
  if (!Array.isArray(value) || value.length !== ROWS) throw new Error("Saved Lightning game contains an invalid board");
  const board = value.map((candidate) => {
    if (!Array.isArray(candidate) || candidate.length !== COLS) throw new Error("Saved Lightning game contains an invalid board");
    return candidate.map((cell) => {
      if (cell !== null && (typeof cell !== "string" || !/^[A-Z]$/.test(cell))) {
        throw new Error("Saved Lightning game contains an invalid tile");
      }
      return cell as LightningCell;
    });
  });
  const actual = board.flat().filter((cell): cell is string => cell !== null).sort().join("");
  const expected = letters.toUpperCase().split("").sort().join("");
  if (actual !== expected) throw new Error("Saved Lightning game does not conserve its stage letters");
  return board;
}

function position(value: unknown): Readonly<{ r: number; c: number }> {
  if (!isRecord(value) || !exactKeys(value, ["r", "c"])
    || !Number.isInteger(value.r) || (value.r as number) < 0 || (value.r as number) >= ROWS
    || !Number.isInteger(value.c) || (value.c as number) < 0 || (value.c as number) >= COLS) {
    throw new Error("Saved Lightning game contains an invalid move position");
  }
  return { r: value.r as number, c: value.c as number };
}

function nullableString(value: unknown, label: string): string | null {
  if (value === null) return null;
  if (typeof value !== "string" || value.length === 0 || value.length > 256) {
    throw new Error(`Saved Lightning game contains an invalid ${label}`);
  }
  return value;
}

export function validateWordSlideLightningSession(value: unknown): WordSlideLightningSession {
  if (!isRecord(value) || !exactKeys(value, KEYS)
    || value.rulesVersion !== WORD_SLIDE_LIGHTNING_RULES_VERSION
    || (value.pace !== "timed" && value.pace !== "casual")
    || (value.status !== "playing" && value.status !== "stopped" && value.status !== "completed")
    || !Array.isArray(value.stages) || value.stages.length !== 10
    || !Number.isInteger(value.stage) || (value.stage as number) < 0 || (value.stage as number) > 9
    || !Number.isInteger(value.completed) || (value.completed as number) < 0 || (value.completed as number) > 10
    || !Number.isInteger(value.remainingMs) || (value.remainingMs as number) < 0 || (value.remainingMs as number) > ROUND_MS
    || !Number.isInteger(value.elapsedMs) || (value.elapsedMs as number) < 0
    || !Number.isInteger(value.score) || (value.score as number) < 0
    || !Array.isArray(value.moves) || value.moves.length > 50_000
    || !Array.isArray(value.completedWords)
    || typeof value.recordedStats !== "boolean"
    || typeof value.postingEligible !== "boolean") {
    throw new Error("Saved Lightning game is incompatible or invalid");
  }

  const stages = value.stages.map((candidate, index): LightningStage => {
    if (!isRecord(candidate) || !exactKeys(candidate, ["word", "initialBoard"])
      || typeof candidate.word !== "string"
      || !/^[a-z]+$/.test(candidate.word)
      || candidate.word.length !== index + 2) {
      throw new Error("Saved Lightning game contains an invalid stage");
    }
    return { word: candidate.word, initialBoard: validateBoard(candidate.initialBoard, candidate.word) };
  });
  const stage = value.stage as number;
  const completed = value.completed as number;
  if (stage !== Math.min(completed, 9)) throw new Error("Saved Lightning game has inconsistent stage progress");
  const board = validateBoard(value.board, stages[stage]!.word);

  let priorElapsed = 0;
  const moves = value.moves.map((candidate): LightningMove => {
    if (!isRecord(candidate) || !exactKeys(candidate, ["stage", "from", "to", "elapsedMs"])
      || !Number.isInteger(candidate.stage) || (candidate.stage as number) < 0 || (candidate.stage as number) > stage
      || !Number.isInteger(candidate.elapsedMs) || (candidate.elapsedMs as number) < priorElapsed) {
      throw new Error("Saved Lightning game contains an invalid move history");
    }
    priorElapsed = candidate.elapsedMs as number;
    const from = position(candidate.from);
    const to = position(candidate.to);
    if (from.r === to.r && from.c === to.c) throw new Error("Saved Lightning game contains an invalid move");
    return { stage: candidate.stage as number, from, to, elapsedMs: candidate.elapsedMs as number };
  });

  const completedWords = value.completedWords.map((candidate, index): LightningCompletedWord => {
    if (!isRecord(candidate) || !exactKeys(candidate, ["word", "length", "wordPoints", "stageBonus"])
      || typeof candidate.word !== "string" || !/^[a-z]+$/.test(candidate.word)
      || candidate.word.split("").sort().join("") !== stages[index]?.word.split("").sort().join("")
      || candidate.length !== index + 2
      || candidate.wordPoints !== ((candidate.length as number) > 4
        ? 10 * (candidate.length as number) * (candidate.length as number)
        : 10 * (candidate.length as number))
      || candidate.stageBonus !== 1000) {
      throw new Error("Saved Lightning game contains invalid completed-word data");
    }
    return {
      word: candidate.word,
      length: candidate.length as number,
      wordPoints: candidate.wordPoints as number,
      stageBonus: 1000,
    };
  });
  if (completedWords.length !== completed) throw new Error("Saved Lightning game has inconsistent completed words");
  const baseScore = completedWords.reduce((total, word) => total + word.wordPoints + word.stageBonus, 0);
  if ((completed < 10 && value.score !== baseScore) || (completed === 10 && (value.score as number) < baseScore + 10_000)) {
    throw new Error("Saved Lightning game has an inconsistent score");
  }
  const finished = completed === 10 || (value.pace === "timed" && value.remainingMs === 0);
  if ((value.status === "completed") !== finished) throw new Error("Saved Lightning game has an inconsistent status");

  const attemptId = nullableString(value.attemptId, "attempt reservation");
  if (value.postingEligible && attemptId === null) throw new Error("Saved Lightning game has inconsistent posting eligibility");
  return {
    rulesVersion: WORD_SLIDE_LIGHTNING_RULES_VERSION,
    pace: value.pace,
    stages,
    stage,
    completed,
    board,
    moves,
    remainingMs: value.remainingMs as number,
    elapsedMs: value.elapsedMs as number,
    score: value.score as number,
    completedWords,
    status: value.status,
    recordedStats: value.recordedStats,
    postingEligible: value.postingEligible,
    attemptId,
    boardId: nullableString(value.boardId, "board identity"),
  };
}

export function wordSlideLightningSaveStatus(session: WordSlideLightningSession): LocalGameStatus {
  return session.status === "completed" ? "completed" : "active";
}

export function resumeWordSlideLightningSession(session: WordSlideLightningSession): WordSlideLightningSession {
  if (session.status === "completed") return session;
  return { ...session, status: "stopped", postingEligible: false, attemptId: null };
}
