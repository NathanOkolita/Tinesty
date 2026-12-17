import { AI_OPPONENTS, type AiOpponentId } from "./aiRoster.ts";

export const LOCAL_CAREER_VERSION = 1 as const;
export const LOCAL_CAREER_MILESTONES = [10, 50, 100, 500] as const;

export type LocalCareerBest = Readonly<{
  label: string;
  value: number;
  unit: string;
  direction: "max" | "min";
}>;

export type LocalCareerOpponent = Readonly<{
  gamesCompleted: number;
  wins: number;
}>;

export type LocalGameCareer = Readonly<{
  version: typeof LOCAL_CAREER_VERSION;
  gameId: string;
  gamesCompleted: number;
  wins: number;
  personalBest: LocalCareerBest | null;
  achievements: readonly string[];
  opponents: Readonly<Partial<Record<AiOpponentId, LocalCareerOpponent>>>;
  updatedAt: string;
}>;

export type LocalCareerResult = Readonly<{
  gameId: string;
  completionKey: string;
  won: boolean | null;
  personalBest?: LocalCareerBest;
  opponentIds?: readonly AiOpponentId[];
  defeatedOpponentIds?: readonly AiOpponentId[];
  achievementIds?: readonly string[];
}>;

export function localCareerSeatProfiles(
  humanPlayerNames: readonly string[],
  profiles: readonly Readonly<{ id: string; displayName: string }>[],
  activeProfileId: string,
): ReadonlyArray<Readonly<{ playerName: string; profileId: string }>> {
  const matched = humanPlayerNames.flatMap((playerName) => {
    const profile = profiles.find(({ displayName }) => displayName === playerName);
    return profile ? [{ playerName, profileId: profile.id }] : [];
  });
  if (matched.length > 0 || humanPlayerNames.length !== 1 || activeProfileId === "guest") return matched;
  return [{ playerName: humanPlayerNames[0]!, profileId: activeProfileId }];
}

export function emptyLocalGameCareer(gameId: string, now = new Date().toISOString()): LocalGameCareer {
  return { version: 1, gameId, gamesCompleted: 0, wins: 0, personalBest: null, achievements: [], opponents: {}, updatedAt: now };
}

export function localCareerCompletionKey(gameId: string, finalState: unknown): string {
  const input = `${gameId}:${JSON.stringify(finalState)}`;
  let first = 2_166_136_261;
  let second = 2_166_136_261 ^ 0x9e3779b9;
  for (let index = 0; index < input.length; index += 1) {
    const code = input.charCodeAt(index);
    first = Math.imul(first ^ code, 16_777_619);
    second = Math.imul(second ^ (code + index), 16_777_619);
  }
  return `${(first >>> 0).toString(36)}${(second >>> 0).toString(36)}`;
}

function betterBest(current: LocalCareerBest | null, candidate?: LocalCareerBest): LocalCareerBest | null {
  if (!candidate || !Number.isFinite(candidate.value)) return current;
  if (!current || current.label !== candidate.label || current.unit !== candidate.unit || current.direction !== candidate.direction) return candidate;
  return candidate.direction === "max"
    ? (candidate.value > current.value ? candidate : current)
    : (candidate.value < current.value ? candidate : current);
}

export function applyLocalCareerResult(
  current: LocalGameCareer | null,
  result: LocalCareerResult,
  now = new Date().toISOString(),
): LocalGameCareer {
  const base = current ?? emptyLocalGameCareer(result.gameId, now);
  if (base.gameId !== result.gameId) throw new Error("Career result does not match the saved game career");
  const gamesCompleted = base.gamesCompleted + 1;
  const achievementSet = new Set(base.achievements);
  for (const milestone of LOCAL_CAREER_MILESTONES) {
    if (gamesCompleted >= milestone) achievementSet.add(`completed:${milestone}`);
  }
  for (const achievementId of result.achievementIds ?? []) {
    if (/^[a-z0-9-]+:[a-z0-9-]+$/.test(achievementId)) achievementSet.add(achievementId);
  }
  const opponents = { ...base.opponents };
  for (const opponentId of new Set(result.opponentIds ?? [])) {
    if (!AI_OPPONENTS.some(({ id }) => id === opponentId)) continue;
    const previous = opponents[opponentId] ?? { gamesCompleted: 0, wins: 0 };
    const defeated = result.defeatedOpponentIds?.includes(opponentId) ?? false;
    opponents[opponentId] = { gamesCompleted: previous.gamesCompleted + 1, wins: previous.wins + (defeated ? 1 : 0) };
    if (defeated) achievementSet.add(`defeated:${opponentId}`);
  }
  return {
    ...base,
    gamesCompleted,
    wins: base.wins + (result.won === true ? 1 : 0),
    personalBest: betterBest(base.personalBest, result.personalBest),
    achievements: [...achievementSet].sort(),
    opponents,
    updatedAt: now,
  };
}

export function parseLocalGameCareer(value: unknown, expectedGameId?: string): LocalGameCareer {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Local career data is invalid");
  const candidate = value as Record<string, unknown>;
  const gameId = candidate.gameId;
  if (candidate.version !== 1 || typeof gameId !== "string" || !gameId || (expectedGameId && gameId !== expectedGameId)
    || !Number.isInteger(candidate.gamesCompleted) || (candidate.gamesCompleted as number) < 0
    || !Number.isInteger(candidate.wins) || (candidate.wins as number) < 0 || (candidate.wins as number) > (candidate.gamesCompleted as number)
    || !Array.isArray(candidate.achievements) || candidate.achievements.some((entry) => typeof entry !== "string")
    || typeof candidate.updatedAt !== "string" || !candidate.updatedAt
    || !candidate.opponents || typeof candidate.opponents !== "object" || Array.isArray(candidate.opponents)) {
    throw new Error("Local career data is invalid");
  }
  const personalBest = candidate.personalBest;
  if (personalBest !== null && (!personalBest || typeof personalBest !== "object" || Array.isArray(personalBest)
    || typeof (personalBest as LocalCareerBest).label !== "string" || typeof (personalBest as LocalCareerBest).value !== "number"
    || typeof (personalBest as LocalCareerBest).unit !== "string"
    || !["max", "min"].includes((personalBest as LocalCareerBest).direction))) throw new Error("Local career data is invalid");
  const opponents: Partial<Record<AiOpponentId, LocalCareerOpponent>> = {};
  for (const [id, entry] of Object.entries(candidate.opponents as Record<string, unknown>)) {
    if (!AI_OPPONENTS.some((opponent) => opponent.id === id) || !entry || typeof entry !== "object"
      || !Number.isInteger((entry as LocalCareerOpponent).gamesCompleted) || !Number.isInteger((entry as LocalCareerOpponent).wins)) continue;
    opponents[id as AiOpponentId] = entry as LocalCareerOpponent;
  }
  return { version: 1, gameId, gamesCompleted: candidate.gamesCompleted as number, wins: candidate.wins as number,
    personalBest: personalBest as LocalCareerBest | null, achievements: [...new Set(candidate.achievements as string[])], opponents,
    updatedAt: candidate.updatedAt as string };
}
