import { scoreWordLength } from "./wordHighlight.ts";

type Cell = string | null;

export type BoardPotential = {
  formableWordCount: number;
  potentialWordCount: number;
  projectedHighScore: number;
  longestFormableWord: number;
  possibleWords: string[];
};

type Candidate = {
  word: string;
  length: number;
  points: number;
  letters: Map<string, number>;
};

function letterCounts(value: string): Map<string, number> {
  const counts = new Map<string, number>();
  for (const letter of value) counts.set(letter, (counts.get(letter) ?? 0) + 1);
  return counts;
}

function fits(candidate: Candidate, available: Map<string, number>): boolean {
  for (const [letter, needed] of candidate.letters) {
    if ((available.get(letter) ?? 0) < needed) return false;
  }
  return true;
}

function selectWords(
  candidates: Candidate[],
  inventory: Map<string, number>,
  letterBudget: number,
): { wordCount: number; score: number } {
  const remaining = new Map(inventory);
  let used = 0;
  let sumWordScores = 0;
  let wordCount = 0;

  for (const candidate of candidates) {
    if (used + candidate.length > letterBudget || !fits(candidate, remaining)) continue;
    for (const [letter, count] of candidate.letters) {
      remaining.set(letter, (remaining.get(letter) ?? 0) - count);
    }
    used += candidate.length;
    sumWordScores += candidate.points;
    wordCount++;
  }

  return {
    wordCount,
    score: wordCount === 0 ? 0 : sumWordScores * wordCount,
  };
}

/**
 * Estimates board potential from its tile inventory. It deliberately does not
 * claim an exact maximum: simultaneous row/column placement and legal slide
 * paths make exhaustive search impractical on a phone.
 */
export function analyzeBoardPotential(
  grid: Cell[][],
  wordSet: Set<string>,
): BoardPotential {
  const letters = grid.flat().filter((cell): cell is string => cell !== null);
  const inventory = letterCounts(letters.join("").toLowerCase());
  const maximumRunLength = Math.max(grid.length, ...grid.map((row) => row.length));
  const candidates: Candidate[] = [];

  for (const word of wordSet) {
    if (word.length < 2 || word.length > maximumRunLength) continue;
    const candidate = {
      word,
      length: word.length,
      points: scoreWordLength(word.length),
      letters: letterCounts(word),
    };
    if (fits(candidate, inventory)) candidates.push(candidate);
  }

  const shortestFirst = [...candidates].sort(
    (left, right) => left.length - right.length || left.word.localeCompare(right.word),
  );
  const pointsFirst = [...candidates].sort(
    (left, right) => right.points - left.points || left.length - right.length,
  );
  const efficiencyFirst = [...candidates].sort(
    (left, right) =>
      right.points / right.length - left.points / left.length ||
      right.length - left.length,
  );

  const countProjection = selectWords(shortestFirst, inventory, letters.length);
  const scoreProjections = [
    countProjection,
    selectWords(pointsFirst, inventory, letters.length),
    selectWords(efficiencyFirst, inventory, letters.length),
  ];
  const bestScore = scoreProjections.reduce(
    (best, current) => current.score > best.score ? current : best,
    scoreProjections[0] ?? { wordCount: 0, score: 0 },
  );

  return {
    formableWordCount: candidates.length,
    potentialWordCount: countProjection.wordCount,
    projectedHighScore: bestScore.score,
    longestFormableWord: candidates.reduce(
      (longest, candidate) => Math.max(longest, candidate.length),
      0,
    ),
    possibleWords: candidates.map((candidate) => candidate.word).sort(),
  };
}
