import { GAME_REGISTRY, type GameId } from "./gameRegistry.ts";
import type { LocalGameSaveSummary } from "./localGameRepository.ts";

export type LocalMatchListEntry = Readonly<{
  saveId: string;
  gameId: GameId;
  gameName: string;
  href: string;
  updatedAt: string;
}>;

export function buildLocalMatchList(saves: readonly LocalGameSaveSummary[]): LocalMatchListEntry[] {
  return saves.flatMap((save) => {
    if (save.status !== "active") return [];
    const game = GAME_REGISTRY.find((candidate) => candidate.id === save.gameId);
    if (!game?.route.href) return [];
    return [{
      saveId: save.id,
      gameId: game.id,
      gameName: game.name,
      href: game.route.href,
      updatedAt: save.updatedAt,
    }];
  }).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}
