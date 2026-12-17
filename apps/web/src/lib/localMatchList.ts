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

const PUBLIC_PROGRESS_LABELS: Readonly<Record<GameId, readonly RegExp[]>> = {
  "word-slide": [
    /^(Easy|Medium|Hard) · (Timed|Casual)$/,
    /^Stage ([1-9]|10) of 10$/,
    /^\d+ unique words?$/,
  ],
  "investment-dynasty": [/^Turn [1-9]\d*$/],
  "high-roller": [/^Turn [1-9]\d* · (fast|normal|extended)$/],
  "transport-tinesty": [
    /^Round [1-9]\d* · Turn [1-9]\d*$/,
    /^Village [1-4] of [2-4]$/,
  ],
  "run-down": [/^Turn [1-9]\d*$/],
  frustration: [/^Round [1-9]\d* · Turn [1-9]\d*$/],
};

export function publicLocalProgressLabel(gameId: GameId, value: string | undefined): string | undefined {
  return value && PUBLIC_PROGRESS_LABELS[gameId].some((pattern) => pattern.test(value)) ? value : undefined;
}

export function buildLocalMatchList(saves: readonly LocalGameSaveSummary[]): LocalMatchListEntry[] {
  return saves.flatMap((save) => {
    if (save.status !== "active") return [];
    const game = GAME_REGISTRY.find((candidate) => candidate.id === save.gameId);
    if (!game?.route.href) return [];
    const presentation = game.id === "word-slide"
      ? wordSlidePresentation(save.id)
      : { gameName: game.name, href: game.route.href };
    const href = game.id === "high-roller"
      ? `${presentation.href}?resume=${encodeURIComponent(save.id)}`
      : presentation.href;
    return [{
      saveId: save.id,
      gameId: game.id,
      gameName: presentation.gameName,
      href,
      updatedAt: save.updatedAt,
      progressLabel: publicLocalProgressLabel(game.id, save.progressLabel),
    }];
  }).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}
