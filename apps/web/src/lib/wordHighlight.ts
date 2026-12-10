/** 7 columns wide (portrait), 11 rows tall — optimized for phone portrait. */
export const COLS = 7;
export const ROWS = 11;

type Cell = string | null;

const cellKey = (r: number, c: number) => `${r},${c}`;

export type ValidWordRun = {
  word: string;
  length: number;
  cells: [number, number][];
};

/**
 * Per-word points: `10 * length` if length ≤ 4, else `10 * length²`.
 * Final round score = sum of these × word count (see `computeGameScore`).
 */
export function scoreWordLength(length: number): number {
  if (length > 4) return 10 * length * length;
  return 10 * length;
}

function considerRun(
  cells: [number, number][],
  raw: string,
  wordSet: Set<string>,
  out: ValidWordRun[],
): void {
  if (cells.length < 2) return;
  const word = raw.toLowerCase();
  if (wordSet.has(word)) {
    out.push({ word, length: cells.length, cells });
  }
}

/**
 * Finds dictionary words formed by complete horizontal and vertical contiguous
 * letter groups in portrait reading order. Empty cells are word boundaries, so
 * a dictionary substring touching extra letters does not count.
 */
export function findValidWordRuns(
  grid: Cell[][],
  wordSet: Set<string>,
): ValidWordRun[] {
  const runs: ValidWordRun[] = [];
  const rowCount = grid.length;
  const columnCount = grid.reduce((largest, row) => Math.max(largest, row.length), 0);

  for (let r = 0; r < rowCount; r++) {
    let c = 0;
    while (c < columnCount) {
      while (c < columnCount && grid[r]?.[c] == null) c++;
      if (c >= columnCount) break;
      const cells: [number, number][] = [];
      let word = "";
      while (c < columnCount && grid[r]?.[c] != null) {
        cells.push([r, c]);
        word += grid[r]![c]!;
        c++;
      }
      considerRun(cells, word, wordSet, runs);
    }
  }

  for (let col = 0; col < columnCount; col++) {
    let r = 0;
    while (r < rowCount) {
      while (r < rowCount && grid[r]?.[col] == null) r++;
      if (r >= rowCount) break;
      const cells: [number, number][] = [];
      let word = "";
      while (r < rowCount && grid[r]?.[col] != null) {
        cells.push([r, col]);
        word += grid[r]![col]!;
        r++;
      }
      considerRun(cells, word, wordSet, runs);
    }
  }

  return runs;
}

export type GameScore = {
  runs: ValidWordRun[];
  /** Sum of per-word scores (before word-count multiplier). */
  sumWordScores: number;
  wordCount: number;
  /** sumWordScores × wordCount (0 if no words). */
  finalScore: number;
  usedTileCount: number;
  totalTileCount: number;
  allTilesUsed: boolean;
  completionBonus: number;
  timeBonus: number;
};

export function computeGameScore(
  grid: Cell[][],
  wordSet: Set<string>,
  remainingMs = 0,
): GameScore {
  const runs = findValidWordRuns(grid, wordSet);
  let sumWordScores = 0;
  for (const run of runs) {
    sumWordScores += scoreWordLength(run.length);
  }
  const wordCount = runs.length;
  const baseScore = wordCount === 0 ? 0 : sumWordScores * wordCount;
  const usedCells = new Set(runs.flatMap((run) => run.cells.map(([r, c]) => cellKey(r, c))));
  const totalTileCount = grid.flat().filter((cell) => cell !== null).length;
  const usedTileCount = usedCells.size;
  const allTilesUsed = totalTileCount > 0 && usedTileCount === totalTileCount;
  const completionBonus = allTilesUsed ? 5_000 : 0;
  const timeBonus = allTilesUsed ? Math.floor(Math.max(0, remainingMs) / 1_000) * 500 : 0;
  return { runs, sumWordScores, wordCount, finalScore: baseScore + completionBonus + timeBonus, usedTileCount, totalTileCount, allTilesUsed, completionBonus, timeBonus };
}

/**
 * Finds tiles that are part of a dictionary word along a straight horizontal
 * or vertical run of orthogonally adjacent letters (runs stop at empty cells).
 */
export function computeValidWordCells(
  grid: Cell[][],
  wordSet: Set<string>,
): Set<string> {
  const out = new Set<string>();
  for (const run of findValidWordRuns(grid, wordSet)) {
    for (const [r, c] of run.cells) {
      out.add(cellKey(r, c));
    }
  }
  return out;
}
