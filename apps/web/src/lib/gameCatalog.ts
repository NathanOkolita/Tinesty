export type GameAvailability = "available" | "development" | "planned";

export type GameCatalogEntry = {
  id: string;
  name: string;
  description: string;
  symbol: string;
  availability: GameAvailability;
  href?: string;
};

export const GAME_CATALOG: readonly GameCatalogEntry[] = [
  {
    id: "word-slide",
    name: "Word Slide",
    description: "Slide letters into words, chase high scores, and share boards with friends.",
    symbol: "WS",
    availability: "available",
    href: "/game",
  },
  {
    id: "investment-dynasty",
    name: "Investment Tinesty",
    description: "Found dynasties, invest strategically, and build the most valuable empire.",
    symbol: "ID",
    availability: "development",
    href: "/games/investment-dynasty",
  },
  {
    id: "transport-tinesty",
    name: "Transport Tinesty",
    description: "Build transportation routes, connect towns, and grow a thriving network.",
    symbol: "TT",
    availability: "development",
    href: "/games/transport-tinesty",
  },
  {
    id: "high-roller",
    name: "Busted",
    description: "Reveal number tiles, build scoring combinations, and bank before you bust.",
    symbol: "B",
    availability: "development",
    href: "/games/high-roller",
  },
  {
    id: "ten-two",
    name: "Ten-Two",
    description: "A fast shedding card game built around resets, clears, and hidden cards.",
    symbol: "10",
    availability: "planned",
  },
  {
    id: "dominoes",
    name: "Dominoes",
    description: "Traditional dominoes for relaxed, asynchronous matches with friends.",
    symbol: "••",
    availability: "planned",
  },
] as const;
