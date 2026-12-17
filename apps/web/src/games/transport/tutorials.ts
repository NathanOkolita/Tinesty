import type { TransportPreset } from "./domain.ts";

export type TransportTutorialStep = Readonly<{
  id: string;
  level: TransportPreset;
  title: string;
  description: string;
  remember: string;
}>;

const PIONEER_STEPS: readonly TransportTutorialStep[] = [
  {
    id: "routes",
    level: "pioneer",
    title: "Connect towns with routes",
    description: "Choose an unclaimed starting village, then build an orthogonal route from it toward another town. A completed route begins earning income on later turns.",
    remember: "Amber cells are legal placements. Ordinary route cells cannot branch; towns and distribution centers are the junctions.",
  },
  {
    id: "bridges",
    level: "pioneer",
    title: "Cross declared bridge spans",
    description: "Build a normal approach to a highlighted water span. The bridge itself is one atomic action and is placed only when every tile, placement, and cost is available.",
    remember: "A failed bridge attempt never leaves a partial structure behind.",
  },
  {
    id: "distribution-centers",
    level: "pioneer",
    title: "Add a distribution center",
    description: "A completed town-to-town land route can support a separately owned distribution center. It adds storage and route-linked revenue and can become a junction for new routes.",
    remember: "Each player may build two centers during a match, and building one uses the primary action.",
  },
];

const MERCHANT_STEPS: readonly TransportTutorialStep[] = [
  {
    id: "resources",
    level: "merchant",
    title: "Manage materials",
    description: "Merchant and Dynasty routes collect wood, stone, and iron from their endpoints. Materials pay for advanced construction, and excess storage is sold automatically.",
    remember: "The Resources overlay shows public terrain output; private inventory remains in the active player's dashboard.",
  },
  {
    id: "trading",
    level: "merchant",
    title: "Trade with other players",
    description: "Public offers exchange fictional cash and materials. Your offered assets enter escrow immediately, and the first valid acceptance settles the trade atomically.",
    remember: "Creating or accepting an offer does not consume the primary action.",
  },
  {
    id: "cards",
    level: "merchant",
    title: "Draw and use action cards",
    description: "Drawing a private action card uses the primary action. The card becomes eligible on a later turn and retires permanently after it is played.",
    remember: "Hostile actions resolve after the target collects income and before that player begins regular actions.",
  },
  {
    id: "protection",
    level: "merchant",
    title: "Protect important routes",
    description: "Completed route cells may be protected individually, while bridges are protected atomically. Legal Protection can defend a pending hostile-action batch.",
    remember: "A whole route must be protected to block an ordinary or Hostile Takeover; Corporate Takeover overrides route protection.",
  },
];

const DYNASTY_STEPS: readonly TransportTutorialStep[] = [
  {
    id: "development",
    level: "dynasty",
    title: "Develop infrastructure levels",
    description: "Dynasty routes can advance from level one through level three. Development is tracked per physical cell, and a route uses its lowest complete-route level for economics.",
    remember: "Bridge spans develop atomically, and converting a road to rail preserves its development level.",
  },
  {
    id: "advanced-facilities",
    level: "dynasty",
    title: "Upgrade advanced facilities",
    description: "A basic distribution center may become a terminal and then a hub. Higher tiers increase storage and multiply qualifying facility-supported route revenue.",
    remember: "Every upgrade displays its complete cash, material, and development cost before confirmation.",
  },
];

export function transportTutorialSteps(preset: TransportPreset): readonly TransportTutorialStep[] {
  if (preset === "pioneer") return PIONEER_STEPS;
  if (preset === "merchant") return [...PIONEER_STEPS, ...MERCHANT_STEPS];
  return [...PIONEER_STEPS, ...MERCHANT_STEPS, ...DYNASTY_STEPS];
}
