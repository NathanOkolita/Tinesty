import type { LocalCareerResult } from "./localCareer.ts";

export const LOCAL_PLAY_PERSONALITY_VERSION = 1 as const;

export type LocalPlayPersonality = Readonly<{
  version: typeof LOCAL_PLAY_PERSONALITY_VERSION;
  gamesCompleted: number;
  wins: number;
  gameCounts: Readonly<Record<string, number>>;
  opponentIds: readonly string[];
  updatedAt: string;
}>;

export function emptyLocalPlayPersonality(now = new Date().toISOString()): LocalPlayPersonality {
  return { version: 1, gamesCompleted: 0, wins: 0, gameCounts: {}, opponentIds: [], updatedAt: now };
}

export function applyLocalPlayPersonalityResult(
  current: LocalPlayPersonality | null,
  result: LocalCareerResult,
  now = new Date().toISOString(),
): LocalPlayPersonality {
  const base = current ?? emptyLocalPlayPersonality(now);
  return {
    ...base,
    gamesCompleted: base.gamesCompleted + 1,
    wins: base.wins + (result.won === true ? 1 : 0),
    gameCounts: { ...base.gameCounts, [result.gameId]: (base.gameCounts[result.gameId] ?? 0) + 1 },
    opponentIds: [...new Set([...base.opponentIds, ...(result.opponentIds ?? [])])].sort(),
    updatedAt: now,
  };
}

export function parseLocalPlayPersonality(value: unknown): LocalPlayPersonality {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Local play personality data is invalid");
  const candidate = value as Record<string, unknown>;
  if (candidate.version !== 1 || !Number.isInteger(candidate.gamesCompleted) || (candidate.gamesCompleted as number) < 0
    || !Number.isInteger(candidate.wins) || (candidate.wins as number) < 0 || (candidate.wins as number) > (candidate.gamesCompleted as number)
    || !candidate.gameCounts || typeof candidate.gameCounts !== "object" || Array.isArray(candidate.gameCounts)
    || Object.entries(candidate.gameCounts as Record<string, unknown>).some(([id, count]) => !id || !Number.isInteger(count) || (count as number) < 0)
    || !Array.isArray(candidate.opponentIds) || candidate.opponentIds.some((id) => typeof id !== "string")
    || typeof candidate.updatedAt !== "string" || !candidate.updatedAt) {
    throw new Error("Local play personality data is invalid");
  }
  return {
    version: 1,
    gamesCompleted: candidate.gamesCompleted as number,
    wins: candidate.wins as number,
    gameCounts: candidate.gameCounts as Record<string, number>,
    opponentIds: [...new Set(candidate.opponentIds as string[])],
    updatedAt: candidate.updatedAt as string,
  };
}

const GAME_NAMES: Record<string, string> = {
  "word-slide": "Word Slide",
  "investment-dynasty": "Investment Tinesty",
  "high-roller": "Busted",
  transport: "Transport Tinesty",
  "run-down": "Run Down",
  "transport-tinesty": "Transport Tinesty",
  frustration: "Frustration",
};

export function localPlayBiography(personality: LocalPlayPersonality | null): string {
  if (!personality || personality.gamesCompleted === 0) {
    return "Their Tinesty story is just beginning. Complete games to reveal the way they like to play.";
  }
  const games = Object.entries(personality.gameCounts).sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]));
  const favorite = GAME_NAMES[games[0]?.[0] ?? ""] ?? games[0]?.[0] ?? "Tinesty";
  const traits: string[] = [];
  if (games.length >= 4) traits.push("an adventurous explorer of many games");
  else if (games.length >= 2) traits.push("a versatile player who enjoys variety");
  else traits.push(`a ${favorite} enthusiast`);
  if (personality.gamesCompleted >= 10) traits.push("persistent at the table");
  if (personality.gamesCompleted >= 5 && personality.wins / personality.gamesCompleted >= 0.6) traits.push("a spirited competitor");
  if (personality.opponentIds.length >= 3) traits.push("always ready to meet a new rival");
  return `${traits.join(", ")}. This portrait is based on ${personality.gamesCompleted} completed ${personality.gamesCompleted === 1 ? "game" : "games"} and will keep evolving as they play.`;
}
