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
