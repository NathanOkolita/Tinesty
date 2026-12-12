import { GAME_REGISTRY, type GameId } from "./gameRegistry.ts";
import type { LocalGameSaveSummary } from "./localGameRepository.ts";

export type LocalMatchListEntry = Readonly<{
  saveId: string;
  gameId: GameId;
  gameName: string;
  href: string;
  updatedAt: string;
  progressLabel?: string;
}>;

function wordSlidePresentation(saveId: string): Readonly<{ gameName: string; href: string }> {
  if (saveId.startsWith("word-slide-lightning:")) {
    return { gameName: "Word Slide — Lightning", href: "/game/lightning" };
  }
  if (saveId.startsWith("word-slide-waterfall:")) {
    return { gameName: "Word Slide — Waterfall", href: "/game/waterfall" };
  }
  return { gameName: "Word Slide", href: "/game" };
}

export function buildLocalMatchList(saves: readonly LocalGameSaveSummary[]): LocalMatchListEntry[] {
  return saves.flatMap((save) => {
    if (save.status !== "active") return [];
    const game = GAME_REGISTRY.find((candidate) => candidate.id === save.gameId);
    if (!game?.route.href) return [];
    const presentation = game.id === "word-slide"
      ? wordSlidePresentation(save.id)
      : { gameName: game.name, href: game.route.href };
    return [{
      saveId: save.id,
      gameId: game.id,
      gameName: presentation.gameName,
      href: presentation.href,
      updatedAt: save.updatedAt,
      progressLabel: save.progressLabel,
    }];
  }).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}
