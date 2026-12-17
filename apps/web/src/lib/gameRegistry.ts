export type GameAvailability = "available" | "playable-preview" | "foundation" | "planned";

export type GameRoute = {
  /** Player-facing entry point. Omitted until a game has a usable local screen. */
  href?: string;
  /** Existing route prefix retained as a compatibility identifier. */
  compatibilityPrefix?: string;
};

export type GameRegistryEntry = {
  /**
   * Stable internal identifier. Historical identifiers remain unchanged even
   * when the player-facing game name changes.
   */
  id: string;
  name: string;
  description: string;
  symbol: string;
  availability: GameAvailability;
  route: GameRoute;
};

export const GAME_REGISTRY = [
  {
    id: "word-slide",
    name: "Word Slide",
    description: "Slide letters into words, chase high scores, and share boards with friends.",
    symbol: "WS",
    availability: "available",
    route: { href: "/game", compatibilityPrefix: "/game" },
  },
  {
    id: "investment-dynasty",
    name: "Investment Tinesty",
    description: "Found dynasties, invest strategically, and build the most valuable empire.",
    symbol: "ID",
    availability: "playable-preview",
    route: {
      href: "/games/investment-dynasty",
      compatibilityPrefix: "/games/investment-dynasty",
    },
  },
  {
    id: "high-roller",
    name: "Busted",
    description: "Reveal number tiles, build scoring combinations, and bank before you bust.",
    symbol: "B",
    availability: "playable-preview",
    route: {
      href: "/games/high-roller",
      compatibilityPrefix: "/games/high-roller",
    },
  },
  {
    id: "transport-tinesty",
    name: "Transport Tinesty",
    description: "Build transportation routes, connect towns, and grow a thriving network.",
    symbol: "TT",
    availability: "playable-preview",
    route: {
      href: "/games/transport-tinesty",
      compatibilityPrefix: "/games/transport-tinesty",
    },
  },
  {
    id: "run-down",
    name: "Run Down",
    description: "Outplay your opponents in a tactical shedding-card game.",
    symbol: "RD",
    availability: "playable-preview",
    route: { href: "/games/run-down", compatibilityPrefix: "/games/run-down" },
  },
  {
    id: "frustration",
    name: "Frustration",
    description: "Complete escalating sets and runs while keeping the lowest score.",
    symbol: "F",
    availability: "playable-preview",
    route: { href: "/games/frustration", compatibilityPrefix: "/games/frustration" },
  },
] as const satisfies readonly GameRegistryEntry[];

export type GameId = (typeof GAME_REGISTRY)[number]["id"];

const GAMES_BY_ID = new Map<GameId, (typeof GAME_REGISTRY)[number]>(
  GAME_REGISTRY.map((game) => [game.id, game]),
);

export function getGame(gameId: GameId) {
  return GAMES_BY_ID.get(gameId);
}

export function getGameForPath(pathname: string) {
  return GAME_REGISTRY.find(({ route }) => {
    const prefix = route.compatibilityPrefix;
    return prefix && (pathname === prefix || pathname.startsWith(`${prefix}/`));
  });
}
