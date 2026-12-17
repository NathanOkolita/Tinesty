export type AiPersonality =
  | "enterprising"
  | "conservative"
  | "analytical"
  | "aggressive"
  | "balanced"
  | "methodical"
  | "optimistic"
  | "resourceful"
  | "calculating"
  | "patient"
  | "mathematical"
  | "cautious";

export type AiOpponent = {
  /** Stable cross-game identity; never derive persistence keys from the name. */
  id: string;
  name: string;
  personality: AiPersonality;
};

/**
 * Cross-game tendencies. Difficulty controls how well an opponent evaluates
 * the position; these values only choose among legal strategies so the same
 * character remains recognizable from one Tinesty game to another.
 */
export type AiBehaviorProfile = Readonly<{
  risk: -2 | -1 | 0 | 1 | 2;
  pace: -2 | -1 | 0 | 1 | 2;
  planning: 0 | 1 | 2;
  conservation: -2 | -1 | 0 | 1 | 2;
  opportunism: 0 | 1 | 2;
  preference: 0 | 1 | 2;
}>;

const AI_BEHAVIOR_BY_PERSONALITY: Readonly<Record<AiPersonality, AiBehaviorProfile>> = {
  enterprising: { risk: 1, pace: 1, planning: 1, conservation: -1, opportunism: 2, preference: 0 },
  conservative: { risk: -2, pace: -1, planning: 1, conservation: 2, opportunism: 0, preference: 1 },
  analytical: { risk: 0, pace: 0, planning: 2, conservation: 1, opportunism: 1, preference: 2 },
  aggressive: { risk: 2, pace: 2, planning: 0, conservation: -2, opportunism: 2, preference: 0 },
  balanced: { risk: 0, pace: 0, planning: 1, conservation: 0, opportunism: 1, preference: 1 },
  methodical: { risk: -1, pace: -1, planning: 2, conservation: 1, opportunism: 1, preference: 2 },
  optimistic: { risk: 2, pace: 1, planning: 0, conservation: -1, opportunism: 1, preference: 1 },
  resourceful: { risk: 1, pace: 1, planning: 1, conservation: 1, opportunism: 2, preference: 2 },
  calculating: { risk: 1, pace: 0, planning: 2, conservation: 0, opportunism: 2, preference: 0 },
  patient: { risk: -1, pace: -2, planning: 2, conservation: 2, opportunism: 0, preference: 1 },
  mathematical: { risk: 0, pace: -1, planning: 2, conservation: 0, opportunism: 1, preference: 2 },
  cautious: { risk: -2, pace: -2, planning: 1, conservation: 2, opportunism: 0, preference: 0 },
};

export const AI_OPPONENTS = [
  { id: "herbert-pocket", name: "Herbert Pocket", personality: "enterprising" },
  { id: "betsey-trotwood", name: "Betsey Trotwood", personality: "conservative" },
  { id: "inspector-bucket", name: "Inspector Bucket", personality: "analytical" },
  { id: "ralph-nickleby", name: "Ralph Nickleby", personality: "aggressive" },
  { id: "esther-summerson", name: "Esther Summerson", personality: "balanced" },
  { id: "samuel-pickwick", name: "Samuel Pickwick", personality: "methodical" },
  { id: "wilkins-micawber", name: "Wilkins Micawber", personality: "optimistic" },
  { id: "sam-weller", name: "Sam Weller", personality: "resourceful" },
  { id: "estella", name: "Estella", personality: "calculating" },
  { id: "agnes-wickfield", name: "Agnes Wickfield", personality: "patient" },
  { id: "thomas-gradgrind", name: "Thomas Gradgrind", personality: "mathematical" },
  { id: "arthur-clennam", name: "Arthur Clennam", personality: "cautious" },
] as const satisfies readonly AiOpponent[];

export type AiOpponentId = (typeof AI_OPPONENTS)[number]["id"];
export type AiDifficulty = "beginner" | "intermediate" | "expert";
export type AiSeatConfiguration = Readonly<{
  opponentId: AiOpponentId;
  difficulty: AiDifficulty;
}>;

const AI_OPPONENTS_BY_ID = new Map<AiOpponentId, (typeof AI_OPPONENTS)[number]>(
  AI_OPPONENTS.map((opponent) => [opponent.id, opponent]),
);

export function getAiOpponent(id: AiOpponentId) {
  return AI_OPPONENTS_BY_ID.get(id);
}

export function getAiBehaviorProfile(id: AiOpponentId): AiBehaviorProfile {
  const opponent = getAiOpponent(id);
  if (!opponent) throw new Error("AI opponent is not part of the approved roster");
  return AI_BEHAVIOR_BY_PERSONALITY[opponent.personality];
}

/** Stable, non-random tie breaker that lets personalities prefer different
 * equally evaluated legal options without making results device-dependent. */
export function aiPreferenceKey(value: string, preference: 0 | 1 | 2): number {
  let hash = 2_166_136_261 ^ (preference * 0x9e3779b9);
  for (const character of value) {
    hash ^= character.codePointAt(0)!;
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

export function getAiOpponentForSeat(computerSeatIndex: number) {
  if (!Number.isInteger(computerSeatIndex) || computerSeatIndex < 0) {
    throw new Error("Computer seat index must be a non-negative integer");
  }
  return AI_OPPONENTS[computerSeatIndex % AI_OPPONENTS.length]!;
}

export function isAiDifficulty(value: unknown): value is AiDifficulty {
  return value === "beginner" || value === "intermediate" || value === "expert";
}

export function defaultAiSeatConfigurations(count: number): AiSeatConfiguration[] {
  if (!Number.isInteger(count) || count < 0 || count > AI_OPPONENTS.length) {
    throw new Error("Computer seat count is outside the available opponent roster");
  }
  return Array.from({ length: count }, (_, index) => ({
    opponentId: getAiOpponentForSeat(index).id,
    difficulty: "intermediate",
  }));
}

/**
 * Randomized defaults are used only when a setup screen creates a fresh local
 * roster. Saved games and engine simulations continue to use stable opponent
 * ids, so replay and validation remain deterministic.
 */
export function randomizedAiSeatConfigurations(
  count: number,
  random: () => number = Math.random,
): AiSeatConfiguration[] {
  if (!Number.isInteger(count) || count < 0 || count > AI_OPPONENTS.length) {
    throw new Error("Computer seat count is outside the available opponent roster");
  }
  const opponents = [...AI_OPPONENTS];
  for (let index = opponents.length - 1; index > 0; index -= 1) {
    const sample = random();
    const normalized = Number.isFinite(sample) ? Math.min(Math.max(sample, 0), 0.999_999_999) : 0;
    const swapIndex = Math.floor(normalized * (index + 1));
    [opponents[index], opponents[swapIndex]] = [opponents[swapIndex]!, opponents[index]!];
  }
  return opponents.slice(0, count).map(({ id }) => ({
    opponentId: id,
    difficulty: "intermediate",
  }));
}

export function configuredAiSeats(
  count: number,
  options: Readonly<{
    opponentIds?: readonly AiOpponentId[];
    difficulties?: readonly AiDifficulty[];
  }> = {},
): AiSeatConfiguration[] {
  if ((options.opponentIds && options.opponentIds.length !== count)
    || (options.difficulties && options.difficulties.length !== count)) {
    throw new Error("Configured AI seats must provide one opponent and difficulty per computer");
  }
  const defaults = defaultAiSeatConfigurations(count);
  return validateAiSeatConfigurations(defaults.map((fallback, index) => ({
    opponentId: options.opponentIds?.[index] ?? fallback.opponentId,
    difficulty: options.difficulties?.[index] ?? fallback.difficulty,
  })), count);
}

export function validateAiSeatConfigurations(
  value: readonly AiSeatConfiguration[] | undefined,
  count: number,
): AiSeatConfiguration[] {
  const configurations = value ?? defaultAiSeatConfigurations(count);
  if (configurations.length !== count
    || configurations.some(({ opponentId, difficulty }) => !getAiOpponent(opponentId) || !isAiDifficulty(difficulty))
    || new Set(configurations.map(({ opponentId }) => opponentId)).size !== configurations.length) {
    throw new Error("Computer players must use different approved opponents and valid difficulties");
  }
  return configurations.map((configuration) => ({ ...configuration }));
}

export function reconcileAiSeatConfigurations(
  current: readonly AiSeatConfiguration[],
  count: number,
): AiSeatConfiguration[] {
  const defaults = defaultAiSeatConfigurations(count);
  const used = new Set<AiOpponentId>();
  return defaults.map((fallback, index) => {
    const candidate = current[index];
    const opponentId = candidate && !used.has(candidate.opponentId)
      ? candidate.opponentId
      : defaults.find(({ opponentId: id }) => !used.has(id))?.opponentId ?? fallback.opponentId;
    used.add(opponentId);
    return { opponentId, difficulty: candidate?.difficulty ?? fallback.difficulty };
  });
}
