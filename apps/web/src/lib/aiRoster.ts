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
