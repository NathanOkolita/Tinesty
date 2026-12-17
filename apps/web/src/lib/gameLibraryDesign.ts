import type { GameId } from "./gameRegistry.ts";

/**
 * Owner-approved home library captured in
 * docs/design/assets/approved-game-library.png. Registry status must not
 * regroup, relabel, or replace this ordered two-column composition.
 */
export const APPROVED_GAME_LIBRARY = [
  { id: "word-slide", imageSrc: "/game-library/word-slide.png" },
  { id: "investment-dynasty", imageSrc: "/game-library/investment-tinesty.png" },
  { id: "high-roller", imageSrc: "/game-library/busted.png" },
  { id: "transport-tinesty", imageSrc: "/game-library/transport-tinesty.png" },
  { id: "run-down", imageSrc: "/game-library/run-down-v2.png" },
  { id: "frustration", imageSrc: "/game-library/frustration.png" },
] as const satisfies readonly Readonly<{ id: GameId; imageSrc: string }>[];

export const APPROVED_GAME_LIBRARY_LAYOUT = "two-column-six-game-v1";
