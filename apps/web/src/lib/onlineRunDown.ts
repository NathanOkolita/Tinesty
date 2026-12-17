export type OnlineRunDownTile = Readonly<{ id: string; deck: number; color: "violet" | "cyan" | "amber" | "rose"; rank: string }>;
export type OnlineRunDownPlayer = Readonly<{
  playerId: string;
  displayName: string;
  setupConfirmed: boolean;
  setupCount: number;
  handCount: number;
  faceDownCount: number;
  setupCards?: readonly OnlineRunDownTile[];
  hand?: readonly OnlineRunDownTile[];
  faceUp: readonly OnlineRunDownTile[];
}>;
export type OnlineRunDownView = Readonly<{
  rulesVersion: string;
  phase: "setup" | "playing" | "finished";
  players: readonly OnlineRunDownPlayer[];
  drawPileCount: number;
  pile: readonly OnlineRunDownTile[];
  clearedCount: number;
  currentPlayerId: string;
  turnNumber: number;
  winnerPlayerId?: string;
}>;

const STRENGTH: Readonly<Record<string, number>> = { "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8, "9": 9, J: 11, Q: 12, K: 13, A: 14 };

export function runDownRankIsPlayable(rank: string, pile: readonly OnlineRunDownTile[]) {
  if (rank === "2" || rank === "10" || pile.length === 0) return true;
  const top = pile[pile.length - 1]!.rank;
  if (top === "2") return true;
  return STRENGTH[rank] !== undefined && STRENGTH[top] !== undefined && STRENGTH[rank]! >= STRENGTH[top]!;
}

export function runDownViewerStage(view: OnlineRunDownView, playerId: string) {
  const player = view.players.find((candidate) => candidate.playerId === playerId);
  if (!player) return "waiting" as const;
  if (view.phase === "setup") return player.setupConfirmed ? "waiting" as const : "setup" as const;
  if (view.phase === "finished") return "finished" as const;
  if (player.handCount > 0 || view.drawPileCount > 0) return "hand" as const;
  if (player.faceUp.length > 0) return "face-up" as const;
  if (player.faceDownCount > 0) return "face-down" as const;
  return "finished" as const;
}
