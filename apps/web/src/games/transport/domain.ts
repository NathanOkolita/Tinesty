import { validateTransportRouteRecord, type TransportRouteRecord } from "./routes.ts";
import {
  projectTransportInfrastructure,
  transportCellOccupiedByOtherRoute,
  transportRouteCellDirections,
  type TransportCellModeRecord,
  type TransportCompetitorCrossingRecord,
} from "./infrastructure.ts";
import { planTransportDismantling, resolveTransportMaterialOverflow } from "./recovery.ts";
import {
  planTransportFacilityRemoval, transportFacilityDecommissionOptions, transportFacilityRecovery,
} from "./facilityDecommissioning.ts";
import {
  getAiOpponent, isAiDifficulty, type AiDifficulty, type AiOpponentId,
} from "../../lib/aiRoster.ts";
import {
  generatePlayerIdentities,
  validateHumanPlayerIdentity,
  type HumanPlayerIdentity,
  type PlayerAvatarBackgroundId,
  type PlayerAvatarId,
} from "../../lib/playerIdentities.ts";
import {
  TRANSPORT_ACTION_CARD_INSTANCE_IDS,
  getTransportActionCard,
  validateTransportActionCardOrder,
  type TransportActionCardInstanceId,
  type TransportHeldActionCard,
} from "./cards.ts";
import { transportSubsidizedCashCost } from "./discounts.ts";
import {
  assertTransportConstructionCardMayEndTurn,
  consumeTransportConstructionCardPlacements,
  createTransportConstructionCardDraft,
  validateTransportConstructionCardDraft,
  type TransportConstructionCardDraft,
} from "./constructionCards.ts";
import {
  planTransportAcquisitionTransfer,
  quoteTransportFacilityAcquisitions,
  quoteTransportRouteAcquisitions,
  transportAcquisitionContextFromState,
  type TransportAcquisitionFoothold,
  type TransportAcquisitionMode,
  type TransportAcquisitionTarget,
} from "./acquisitions.ts";

export const TRANSPORT_RULES = {
  version: "transport-local-31",
  boardWidth: 20,
  boardHeight: 20,
  minimumPlayers: 2,
  maximumPlayers: 4,
  startingCashCents: 1_000_000,
  startingRouteTiles: 5,
  startingMaterialStorage: 24,
  materialStoragePerOperationalRoute: 12,
  distributionCenterAllowances: 2,
  routeTilePurchaseCents: 50_000,
  routeTileSaleCents: 25_000,
  routeTileHandCap: 24,
  routeTileBuyLimit: 3,
  routeTileSellLimit: 3,
  materialPurchaseCents: 25_000,
  materialSaleCents: 12_500,
  materialOverflowSaleCents: 6_250,
  foodConversionCents: 12_500,
  roadMaintenanceCentsPerCell: 2_500,
  railConversionCashCentsPerCell: 50_000,
  railConversionStonePerCell: 2,
  railConversionIronPerCell: 2,
  railMaintenanceCentsPerCell: 7_500,
  protectionCashCentsPerCell: 50_000,
  infrastructureUpgradeCashCentsPerCell: 50_000,
  roadUpgradeStonePerCell: 4,
  railUpgradeStonePerCell: 2,
  railUpgradeIronPerCell: 2,
  shippingUpgradeWoodPerCell: 2,
  shippingUpgradeIronPerCell: 2,
  shippingPlacementCashCents: 50_000,
  shippingPlacementWood: 2,
  shippingPlacementIron: 2,
  shippingMaintenanceCentsPerCell: 5_000,
  distributionCenterCashCents: 200_000,
  distributionCenterMaterialCost: 4,
  distributionCenterStorage: 24,
  terminalUpgradeCashCents: 400_000,
  terminalUpgradeMaterialCost: 8,
  terminalUpgradeDevelopmentMoves: 3,
  terminalStorage: 48,
  hubUpgradeCashCents: 600_000,
  hubUpgradeMaterialCost: 12,
  hubUpgradeDevelopmentMoves: 6,
  hubStorage: 72,
  materialBuyLimit: 24,
  freeConstructionPlacements: 3,
  maximumConstructionPlacements: 6,
  additionalPlacementCents: 50_000,
  bridgeCashCentsPerWaterCell: 50_000,
  bridgePlacementAllowancesPerWaterCell: 2,
  bridgeStonePerWaterCell: 2,
  bridgeIronPerWaterCell: 2,
  competitorCrossingRouteTiles: 2,
  competitorCrossingPlacements: 2,
  competitorCrossingCashCents: 50_000,
  competitorCrossingStone: 2,
  competitorCrossingIron: 2,
} as const;

export const TRANSPORT_PRESETS = ["pioneer", "merchant", "dynasty"] as const;
export const TRANSPORT_VICTORIES = ["network", "wealth"] as const;
export const TRANSPORT_DENSITIES = ["sparse", "moderate", "dense"] as const;
export const TRANSPORT_GEOGRAPHY_FAMILIES = ["inland-plains", "river-valley", "mountain-pass", "coast-islands"] as const;
export const TRANSPORT_ROUND_CAPS = [15, 25, 40, 60, "unlimited"] as const;
export const TRANSPORT_RANDOM_STREAM_NAMES = ["setup", "resources", "cards", "map", "ai"] as const;

export type TransportPreset = (typeof TRANSPORT_PRESETS)[number];
export type TransportVictory = (typeof TRANSPORT_VICTORIES)[number];
export type TransportDensity = (typeof TRANSPORT_DENSITIES)[number];
export type TransportGeographyFamily = (typeof TRANSPORT_GEOGRAPHY_FAMILIES)[number];
export type TransportRoundCap = (typeof TRANSPORT_ROUND_CAPS)[number];
export type TransportRandomStreamName = (typeof TRANSPORT_RANDOM_STREAM_NAMES)[number];
export type TransportRandomStreams = Readonly<Record<TransportRandomStreamName, number>>;
export type TransportResource = "wood" | "stone" | "iron" | "food";
export type TransportMaterial = Exclude<TransportResource, "food">;

export const TRANSPORT_DENSITY_CONFIG: Readonly<Record<TransportDensity, Readonly<{
  townCount: number;
  tileBankCount: number;
  defaultRoundCap: Exclude<TransportRoundCap, "unlimited">;
}>>> = {
  sparse: { townCount: 10, tileBankCount: 90, defaultRoundCap: 15 },
  moderate: { townCount: 16, tileBankCount: 120, defaultRoundCap: 25 },
  dense: { townCount: 24, tileBankCount: 150, defaultRoundCap: 40 },
};

export const TRANSPORT_PRESET_FEATURES: Readonly<Record<TransportPreset, Readonly<{
  resources: boolean;
  trading: boolean;
  protection: boolean;
  hostileActions: boolean;
  actionCards: boolean;
  advancedInfrastructure: boolean;
}>>> = {
  pioneer: { resources: false, trading: false, protection: false, hostileActions: false, actionCards: false, advancedInfrastructure: false },
  merchant: { resources: true, trading: true, protection: true, hostileActions: true, actionCards: true, advancedInfrastructure: false },
  dynasty: { resources: true, trading: true, protection: true, hostileActions: true, actionCards: true, advancedInfrastructure: true },
};

export type TransportMatchConfig = Readonly<{
  rulesVersion: typeof TRANSPORT_RULES.version;
  playerCount: number;
  preset: TransportPreset;
  victory: TransportVictory;
  density: TransportDensity;
  roundCap: TransportRoundCap;
}>;

export type TransportTown = Readonly<{
  id: string;
  name: string;
  x: number;
  y: number;
  portEligible: boolean;
}>;

export type TransportBridgeSpan = Readonly<{
  id: string;
  cells: readonly Readonly<{ x: number; y: number }>[];
}>;

export type TransportMap = Readonly<{
  id: string;
  version: string;
  name: string;
  family: TransportGeographyFamily;
  density: TransportDensity;
  width: 20;
  height: 20;
  terrain: readonly ("land" | "water")[];
  towns: readonly TransportTown[];
  bridgeSpans: readonly TransportBridgeSpan[];
}>;

export type TransportSetupPlayer = Readonly<{
  id: string;
  name: string;
  kind: "human" | "computer";
  aiOpponentId: AiOpponentId | null;
  aiDifficulty: AiDifficulty | null;
  avatarId: PlayerAvatarId | null;
  avatarBackground: PlayerAvatarBackgroundId | null;
  startingVillageId: string | null;
  cashCents: number;
  routeTiles: number;
  materials: Readonly<{ wood: number; stone: number; iron: number }>;
  materialStorage: number;
  distributionCentersRemaining: number;
  actionCards: readonly TransportHeldActionCard[];
}>;

export type TransportTurnAllowances = Readonly<{
  primaryActionUsed: boolean;
  constructionPlacements: number;
  developmentMoves: number;
  routeTilesBought: number;
  routeTilesSold: number;
  materialsBought: number;
  regularActionCardPlayed: boolean;
}>;

export type TransportTownReward = Readonly<{
  townId: string;
  milestone: 1 | 2 | 3 | 4;
  cashCents: number;
  routeTiles: number;
}>;

export type TransportTownMilestoneAward = Readonly<{
  townId: string;
  milestone: 1 | 2 | 3 | 4;
}>;

export type TransportProductionBoom = Readonly<{
  cardId: TransportActionCardInstanceId;
  playerId: string;
  collectionsRemaining: 1 | 2 | 3;
}>;

export type TransportConstructionSubsidy = Readonly<{
  cardId: TransportActionCardInstanceId;
  playerId: string;
  turnsRemaining: 1 | 2 | 3;
}>;

export type TransportPendingLawyerAction = Readonly<{
  category: "lawyer";
  id: string;
  cardId: TransportActionCardInstanceId;
  attackerId: string;
  defenderId: string;
  kind: "production-restriction" | "cease-and-desist";
  duration: 1 | 2 | 3;
  initiatedTurn: number;
}>;

export type TransportPendingAcquisitionAction = Readonly<{
  category: "acquisition";
  id: string;
  cardId: TransportActionCardInstanceId | null;
  attackerId: string;
  defenderId: string;
  mode: TransportAcquisitionMode;
  target: TransportAcquisitionTarget;
  targetId: string;
  fixedPriceCents: number;
  foothold: TransportAcquisitionFoothold;
  initiatedTurn: number;
}>;

export type TransportPendingHostileAction = TransportPendingLawyerAction | TransportPendingAcquisitionAction;

export type TransportAcquisitionImmunity = Readonly<{
  target: TransportAcquisitionTarget;
  targetId: string;
  ownerId: string;
  expiresAfterRound: number;
}>;

export type TransportLegalProtection = Readonly<{
  playerId: string;
  roundsRemaining: number;
}>;

export type TransportCeaseAndDesist = Readonly<{
  playerId: string;
  turnsRemaining: number;
}>;

export type TransportProductionRestriction = Readonly<{
  playerId: string;
  collectionsRemaining: 1 | 2 | 3;
}>;

export type TransportTradeBundle = Readonly<{
  cashCents: number;
  wood: number;
  stone: number;
  iron: number;
}>;

export type TransportTradeOffer = Readonly<{
  id: string;
  version: number;
  ownerId: string;
  give: TransportTradeBundle;
  want: TransportTradeBundle;
  createdTurn: number;
}>;

export type TransportDistributionCenter = Readonly<{
  id: string;
  ownerId: string;
  supportingRouteId: string;
  cell: Readonly<{ x: number; y: number }>;
  tier: "basic" | "terminal" | "hub";
  createdSequence: number;
  sharedResourceTurnCount: number;
  decommissioning: Readonly<{ noticeRound: number; removalRound: number }> | null;
}>;

export type TransportProtectionRecord = Readonly<{
  routeId: string;
  cell: Readonly<{ x: number; y: number }>;
}>;

export type TransportInfrastructureLevel = 2 | 3;

export type TransportCellLevelRecord = Readonly<{
  routeId: string;
  cell: Readonly<{ x: number; y: number }>;
  level: TransportInfrastructureLevel;
}>;

export type TransportEndgameState = Readonly<{
  reason: "natural" | "countdown";
  initiatorId: string;
  triggeredRound: number;
  initialFinalRound: number;
  finalRound: number;
  secondedPlayerIds: readonly string[];
}>;

export type TransportEvent = Readonly<
  | { type: "starting-village-selected"; playerId: string; townId: string }
  | { type: "route-tiles-bought"; playerId: string; turnNumber: number; quantity: number }
  | { type: "route-tiles-sold"; playerId: string; turnNumber: number; quantity: number }
  | { type: "materials-bought"; playerId: string; turnNumber: number; material: TransportMaterial; quantity: number }
  | { type: "materials-sold"; playerId: string; turnNumber: number; material: TransportMaterial; quantity: number }
  | { type: "action-card-drawn"; playerId: string; turnNumber: number; cardId: TransportActionCardInstanceId }
  | { type: "action-card-railway-conversion-played"; playerId: string; turnNumber: number; cardId: TransportActionCardInstanceId; routeId: string; cells: readonly Readonly<{ x: number; y: number }>[] }
  | { type: "action-card-route-security-played"; playerId: string; turnNumber: number; cardId: TransportActionCardInstanceId; routeId: string; cells: readonly Readonly<{ x: number; y: number }>[] }
  | { type: "action-card-production-boom-played"; playerId: string; turnNumber: number; cardId: TransportActionCardInstanceId; collections: 1 | 2 | 3 }
  | { type: "action-card-construction-subsidy-played"; playerId: string; turnNumber: number; cardId: TransportActionCardInstanceId; turns: 1 | 2 | 3 }
  | { type: "action-card-construction-played"; playerId: string; turnNumber: number; cardId: TransportActionCardInstanceId; placementLimit: 6 | 9 }
  | { type: "action-card-legal-protection-played"; playerId: string; turnNumber: number; cardId: TransportActionCardInstanceId; rounds: 1 | 2 | 3; reactive: boolean }
  | { type: "action-card-hostile-lawyer-played"; playerId: string; turnNumber: number; cardId: TransportActionCardInstanceId; defenderId: string; kind: "production-restriction" | "cease-and-desist"; duration: 1 | 2 | 3; actionId: string }
  | { type: "acquisition-initiated"; playerId: string; turnNumber: number; actionId: string; mode: TransportAcquisitionMode; target: TransportAcquisitionTarget; targetId: string; defenderId: string; cardId: TransportActionCardInstanceId | null; fixedPriceCents: number; foothold: TransportAcquisitionFoothold }
  | { type: "pending-hostile-actions-resolved"; playerId: string; turnNumber: number; actionIds: readonly string[]; blocked: boolean; legalProtectionCardId: TransportActionCardInstanceId | null }
  | { type: "trade-offer-created"; playerId: string; turnNumber: number; offer: TransportTradeOffer }
  | { type: "trade-offer-modified"; playerId: string; turnNumber: number; offer: TransportTradeOffer; previousVersion: number }
  | { type: "trade-offer-withdrawn"; playerId: string; turnNumber: number; offerId: string; version: number }
  | { type: "trade-offer-accepted"; playerId: string; turnNumber: number; offerId: string; version: number; ownerId: string; give: TransportTradeBundle; want: TransportTradeBundle }
  | { type: "route-cell-placed"; playerId: string; turnNumber: number; route: TransportRouteRecord; absorbedRouteIds: readonly string[]; allowanceSource: "normal" | "card"; placementCostCents: number; townReward: TransportTownReward | null }
  | { type: "rail-cell-placed"; playerId: string; turnNumber: number; route: TransportRouteRecord; absorbedRouteIds: readonly string[]; allowanceSource: "normal" | "card"; placementFeeCents: number; railCashCostCents: number; stoneCost: number; ironCost: number; townReward: TransportTownReward | null }
  | { type: "shipping-cell-placed"; playerId: string; turnNumber: number; route: TransportRouteRecord; absorbedRouteIds: readonly string[]; allowanceSource: "normal" | "card"; placementFeeCents: number; shippingCashCostCents: number; woodCost: number; ironCost: number; townReward: TransportTownReward | null }
  | { type: "bridge-built"; playerId: string; turnNumber: number; route: TransportRouteRecord; spanId: string; shippingCrossings: readonly TransportCompetitorCrossingRecord[]; allowanceSource: "normal" | "card"; routeTileCost: number; placementAllowanceCost: number; cashCostCents: number; stoneCost: number; ironCost: number }
  | { type: "competitor-crossing-built"; playerId: string; turnNumber: number; route: TransportRouteRecord; absorbedRouteId: string; crossing: TransportCompetitorCrossingRecord; allowanceSource: "normal" | "card"; routeTileCost: number; placementAllowanceCost: number; cashCostCents: number; stoneCost: number; ironCost: number; townReward: TransportTownReward | null }
  | { type: "route-infrastructure-repositioned"; playerId: string; turnNumber: number; route: TransportRouteRecord; sourceCells: readonly Readonly<{ x: number; y: number }>[]; destinationCells: readonly Readonly<{ x: number; y: number }>[]; placementAllowanceCost: 2; placementFeeCents: number; modeCashCostCents: number; woodCost: number; stoneCost: number; ironCost: number; townReward: TransportTownReward | null }
  | { type: "bridge-infrastructure-repositioned"; playerId: string; turnNumber: number; route: TransportRouteRecord; sourceSpanId: string; destinationSpanId: string; removedCrossingIds: readonly string[]; shippingCrossings: readonly TransportCompetitorCrossingRecord[]; placementAllowanceCost: 2; placementFeeCents: number; bridgeCashCostCents: number; stoneCost: number; ironCost: number }
  | { type: "route-cells-converted-to-rail"; playerId: string; turnNumber: number; routeId: string; cells: readonly Readonly<{ x: number; y: number }>[]; developmentMoveCost: number; cashCostCents: number; stoneCost: number; ironCost: number }
  | { type: "route-cells-protected"; playerId: string; turnNumber: number; routeId: string; cells: readonly Readonly<{ x: number; y: number }>[]; developmentMoveCost: number; cashCostCents: number }
  | { type: "route-cells-upgraded"; playerId: string; turnNumber: number; routeId: string; mode: "road" | "rail" | "shipping"; cells: readonly Readonly<{ x: number; y: number }>[]; fromLevel: 1 | 2; toLevel: TransportInfrastructureLevel; developmentMoveCost: number; cashCostCents: number; woodCost: number; stoneCost: number; ironCost: number }
  | { type: "route-structure-dismantled"; playerId: string; turnNumber: number; routeId: string; cells: readonly Readonly<{ x: number; y: number }>[]; recoveredRouteTiles: number; placementAllowanceCost: number; recoveredCashCents: number; recoveredMaterials: Readonly<{ wood: number; stone: number; iron: number }>; overflowSold: Readonly<{ wood: number; stone: number; iron: number }>; overflowCashCents: number }
  | { type: "distribution-center-built"; playerId: string; turnNumber: number; facility: TransportDistributionCenter; cashCostCents: number; woodCost: number; stoneCost: number; ironCost: number }
  | { type: "distribution-center-upgraded"; playerId: string; turnNumber: number; facilityId: string; fromTier: "basic" | "terminal"; toTier: "terminal" | "hub"; cashCostCents: number; woodCost: number; stoneCost: number; ironCost: number; developmentMoveCost: number }
  | { type: "distribution-center-decommissioning-started"; playerId: string; turnNumber: number; facilityId: string; noticeRound: number; removalRound: number }
  | { type: "distribution-center-removed"; playerId: string; turnNumber: number; facilityId: string; facilityOwnerId: string; reason: "immediate" | "notice-expired" | "final-scoring"; recoveredCashCents: number; recoveredMaterials: Readonly<{ wood: number; stone: number; iron: number }>; overflowSold: Readonly<{ wood: number; stone: number; iron: number }>; overflowCashCents: number }
  | { type: "endgame-triggered"; playerId: string; turnNumber: number; reason: "natural" | "countdown"; triggeredRound: number; initialFinalRound: number }
  | { type: "endgame-countdown-seconded"; playerId: string; turnNumber: number }
  | { type: "endgame-naturalized"; playerId: string; turnNumber: number; finalRound: number }
  | { type: "turn-income-collected"; playerId: string; turnNumber: number; routeRevenueCents: number; facilityRevenueCents: number; sharedAccessRevenueCents: number; maintenanceCents: number; foodCashCents: number; materialsProduced: Readonly<{ wood: number; stone: number; iron: number }>; overflowSold: Readonly<{ wood: number; stone: number; iron: number }>; overflowCashCents: number; sharedAccessCounters: readonly Readonly<{ facilityId: string; count: number }>[] }
  | { type: "turn-ended"; playerId: string; turnNumber: number }
>;

export type TransportSetupState = Readonly<{
  rulesVersion: typeof TRANSPORT_RULES.version;
  status: "selecting-villages" | "playing" | "completed";
  config: TransportMatchConfig;
  map: TransportMap;
  resources: readonly TransportResource[];
  randomStreams: TransportRandomStreams;
  tileBankCount: number;
  actionCardOrder: readonly TransportActionCardInstanceId[];
  actionCardDrawCount: number;
  retiredActionCards: readonly TransportActionCardInstanceId[];
  productionBooms: readonly TransportProductionBoom[];
  constructionSubsidies: readonly TransportConstructionSubsidy[];
  legalProtections: readonly TransportLegalProtection[];
  ceaseAndDesists: readonly TransportCeaseAndDesist[];
  productionRestrictions: readonly TransportProductionRestriction[];
  pendingHostileActions: readonly TransportPendingHostileAction[];
  ordinaryAcquisitionPlayerIds: readonly string[];
  acquisitionImmunities: readonly TransportAcquisitionImmunity[];
  activeConstructionCard: TransportConstructionCardDraft | null;
  tradeOffers: readonly TransportTradeOffer[];
  players: readonly TransportSetupPlayer[];
  selectionOrder: readonly string[];
  selectionIndex: number;
  turnOrder: readonly string[];
  roundNumber: number;
  turnNumber: number;
  currentTurnIndex: number;
  turnAllowances: TransportTurnAllowances;
  routes: readonly TransportRouteRecord[];
  crossings: readonly TransportCompetitorCrossingRecord[];
  cellModes: readonly TransportCellModeRecord[];
  cellLevels: readonly TransportCellLevelRecord[];
  protectedCells: readonly TransportProtectionRecord[];
  distributionCenters: readonly TransportDistributionCenter[];
  endgame: TransportEndgameState | null;
  townMilestoneAwards: readonly TransportTownMilestoneAward[];
  events: readonly TransportEvent[];
}>;

export function createTransportTurnAllowances(): TransportTurnAllowances {
  return {
    primaryActionUsed: false,
    constructionPlacements: 0,
    developmentMoves: 0,
    routeTilesBought: 0,
    routeTilesSold: 0,
    materialsBought: 0,
    regularActionCardPlayed: false,
  };
}

function isTransportRoundCap(value: unknown): value is TransportRoundCap {
  return TRANSPORT_ROUND_CAPS.includes(value as TransportRoundCap);
}

export function createTransportMatchConfig(input: {
  playerCount: number;
  preset: TransportPreset;
  victory: TransportVictory;
  density: TransportDensity;
  roundCap?: TransportRoundCap;
}): TransportMatchConfig {
  const value: TransportMatchConfig = {
    rulesVersion: TRANSPORT_RULES.version,
    playerCount: input.playerCount,
    preset: input.preset,
    victory: input.victory,
    density: input.density,
    roundCap: input.roundCap ?? TRANSPORT_DENSITY_CONFIG[input.density]?.defaultRoundCap,
  };
  return validateTransportMatchConfig(value);
}

export function validateTransportMatchConfig(value: unknown): TransportMatchConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Transport match configuration is invalid");
  const record = value as Record<string, unknown>;
  if (record.rulesVersion !== TRANSPORT_RULES.version
    || !Number.isInteger(record.playerCount)
    || Number(record.playerCount) < TRANSPORT_RULES.minimumPlayers
    || Number(record.playerCount) > TRANSPORT_RULES.maximumPlayers
    || !TRANSPORT_PRESETS.includes(record.preset as TransportPreset)
    || !TRANSPORT_VICTORIES.includes(record.victory as TransportVictory)
    || !TRANSPORT_DENSITIES.includes(record.density as TransportDensity)
    || !isTransportRoundCap(record.roundCap)) {
    throw new Error("Transport match configuration is invalid");
  }
  return record as TransportMatchConfig;
}

export function multiplyTransportCents(cents: number, numerator: number, denominator: number): number {
  if (![cents, numerator, denominator].every(Number.isSafeInteger) || denominator <= 0 || numerator < 0) {
    throw new Error("Transport currency inputs must be safe integers with a positive denominator");
  }
  const product = BigInt(cents) * BigInt(numerator);
  const divisor = BigInt(denominator);
  let quotient = product / divisor;
  const remainder = product % divisor;
  if ((remainder < BigInt(0) ? -remainder : remainder) * BigInt(2) >= divisor) {
    quotient += product < BigInt(0) ? -BigInt(1) : BigInt(1);
  }
  const result = Number(quotient);
  if (!Number.isSafeInteger(result)) throw new Error("Transport currency result exceeds safe integer precision");
  return result;
}

export function validateTransportMap(value: unknown): TransportMap {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Transport map metadata is invalid");
  const candidate = value as Partial<TransportMap>;
  const density = TRANSPORT_DENSITY_CONFIG[candidate.density as TransportDensity];
  if (!candidate.id || !candidate.version || !candidate.name
    || !TRANSPORT_GEOGRAPHY_FAMILIES.includes(candidate.family as TransportGeographyFamily)
    || !Array.isArray(candidate.terrain) || !Array.isArray(candidate.towns) || !Array.isArray(candidate.bridgeSpans)
    || candidate.width !== TRANSPORT_RULES.boardWidth || candidate.height !== TRANSPORT_RULES.boardHeight
    || !density || candidate.terrain.length !== candidate.width * candidate.height
    || candidate.terrain.some((terrain) => terrain !== "land" && terrain !== "water")
    || candidate.towns.length !== density.townCount) {
    throw new Error("Transport map metadata is invalid");
  }
  const map = candidate as TransportMap;
  const ids = new Set<string>();
  const names = new Set<string>();
  const positions = new Set<string>();
  for (const town of map.towns) {
    const position = `${town.x},${town.y}`;
    if (!town.id || ids.has(town.id) || !town.name || names.has(town.name) || positions.has(position)
      || !Number.isInteger(town.x) || town.x < 0 || town.x >= map.width
      || !Number.isInteger(town.y) || town.y < 0 || town.y >= map.height
      || typeof town.portEligible !== "boolean"
      || map.terrain[town.y * map.width + town.x] !== "land") {
      throw new Error("Transport map contains an invalid town");
    }
    if (map.towns.some((other) => other.id !== town.id
      && Math.abs(other.x - town.x) + Math.abs(other.y - town.y) === 1)) {
      throw new Error("Transport map towns cannot be orthogonally adjacent");
    }
    const orthogonalNeighbors = [[town.x - 1, town.y], [town.x + 1, town.y], [town.x, town.y - 1], [town.x, town.y + 1]];
    const adjacentToWater = orthogonalNeighbors.some(([x, y]) => x! >= 0 && x! < map.width && y! >= 0 && y! < map.height
      && map.terrain[y! * map.width + x!] === "water");
    if (town.portEligible !== adjacentToWater) throw new Error("Transport town port eligibility does not match orthogonal water adjacency");
    ids.add(town.id);
    names.add(town.name);
    positions.add(position);
  }
  const spanIds = new Set<string>();
  const spanCells = new Set<string>();
  for (const span of map.bridgeSpans) {
    if (!span.id || spanIds.has(span.id) || !Array.isArray(span.cells) || span.cells.length < 1 || span.cells.length > 2) {
      throw new Error("Transport map contains an invalid bridge span");
    }
    const xs = new Set(span.cells.map(({ x }) => x));
    const ys = new Set(span.cells.map(({ y }) => y));
    const horizontal = ys.size === 1;
    const vertical = xs.size === 1;
    if ((!horizontal && !vertical)
      || span.cells.some(({ x, y }) => !Number.isInteger(x) || !Number.isInteger(y)
        || x < 0 || x >= map.width || y < 0 || y >= map.height
        || map.terrain[y * map.width + x] !== "water")) {
      throw new Error("Transport map contains an invalid bridge span");
    }
    const ordered = [...span.cells].sort((left, right) => horizontal ? left.x - right.x : left.y - right.y);
    if (ordered.some((cell, index) => index > 0
      && Math.abs(cell.x - ordered[index - 1]!.x) + Math.abs(cell.y - ordered[index - 1]!.y) !== 1)) {
      throw new Error("Transport bridge span cells must be contiguous");
    }
    const before = horizontal ? { x: ordered[0]!.x - 1, y: ordered[0]!.y } : { x: ordered[0]!.x, y: ordered[0]!.y - 1 };
    const after = horizontal
      ? { x: ordered[ordered.length - 1]!.x + 1, y: ordered[0]!.y }
      : { x: ordered[0]!.x, y: ordered[ordered.length - 1]!.y + 1 };
    if ([before, after].some(({ x, y }) => x < 0 || x >= map.width || y < 0 || y >= map.height
      || map.terrain[y * map.width + x] !== "land")) {
      throw new Error("Transport bridge span must connect land on both sides");
    }
    for (const cell of span.cells) {
      const key = `${cell.x},${cell.y}`;
      if (spanCells.has(key)) throw new Error("Transport bridge spans cannot overlap");
      spanCells.add(key);
    }
    spanIds.add(span.id);
  }
  return map;
}

function nextRandom(state: number): number {
  let next = state >>> 0 || 0x6d2b79f5;
  next ^= next << 13;
  next ^= next >>> 17;
  next ^= next << 5;
  return next >>> 0 || 0x6d2b79f5;
}

export function createTransportRandomStreams(seed: number): TransportRandomStreams {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) throw new Error("Transport seed must be an unsigned 32-bit integer");
  const streams = {} as Record<TransportRandomStreamName, number>;
  TRANSPORT_RANDOM_STREAM_NAMES.forEach((name, index) => {
    let state = (seed ^ Math.imul(0x9e37_79b9, index + 1)) >>> 0;
    for (let round = 0; round < 4; round += 1) state = nextRandom(state);
    streams[name] = state;
  });
  return streams;
}

export function drawTransportRandom(
  streams: TransportRandomStreams,
  stream: TransportRandomStreamName,
  upperExclusive: number,
): { value: number; streams: TransportRandomStreams } {
  if (!Number.isInteger(upperExclusive) || upperExclusive <= 0) throw new Error("Transport random bound must be a positive integer");
  const state = nextRandom(streams[stream]);
  return { value: state % upperExclusive, streams: { ...streams, [stream]: state } };
}

export function transportResourceForRoll(roll: number): TransportResource {
  if (!Number.isInteger(roll) || roll < 0 || roll >= 100) throw new Error("Transport resource roll must be from 0 through 99");
  if (roll < 30) return "wood";
  if (roll < 60) return "stone";
  if (roll < 75) return "iron";
  return "food";
}

export function transportResourceQuotas(landCellCount: number): Readonly<Record<TransportResource, number>> {
  if (!Number.isInteger(landCellCount) || landCellCount < 0) throw new Error("Transport land cell count must be a nonnegative integer");
  const targets = [
    { resource: "wood" as const, numerator: 30, order: 0 },
    { resource: "stone" as const, numerator: 30, order: 1 },
    { resource: "iron" as const, numerator: 15, order: 2 },
    { resource: "food" as const, numerator: 25, order: 3 },
  ];
  const quotas: Record<TransportResource, number> = { wood: 0, stone: 0, iron: 0, food: 0 };
  for (const target of targets) quotas[target.resource] = Math.floor(landCellCount * target.numerator / 100);
  const remaining = landCellCount - Object.values(quotas).reduce((sum, count) => sum + count, 0);
  const priority = [...targets].sort((left, right) => {
    const leftRemainder = landCellCount * left.numerator % 100;
    const rightRemainder = landCellCount * right.numerator % 100;
    return rightRemainder - leftRemainder || left.order - right.order;
  });
  for (let index = 0; index < remaining; index += 1) quotas[priority[index]!.resource] += 1;
  return quotas;
}

export function generateTransportResources(
  mapValue: unknown,
  initialStreams: TransportRandomStreams,
): { resources: TransportResource[]; streams: TransportRandomStreams } {
  const map = validateTransportMap(mapValue);
  let streams = initialStreams;
  const landCellCount = map.terrain.filter((terrain) => terrain === "land").length;
  const quotas = transportResourceQuotas(landCellCount);
  const bag: TransportResource[] = (["wood", "stone", "iron", "food"] as const)
    .flatMap((resource) => Array.from({ length: quotas[resource] }, () => resource));
  for (let index = bag.length - 1; index > 0; index -= 1) {
    const draw = drawTransportRandom(streams, "resources", index + 1);
    streams = draw.streams;
    [bag[index], bag[draw.value]] = [bag[draw.value]!, bag[index]!];
  }
  let landIndex = 0;
  const resources = map.terrain.map((terrain): TransportResource => terrain === "water" ? "food" : bag[landIndex++]!);
  return { resources, streams };
}

function validateTransportRandomStreams(value: unknown): TransportRandomStreams {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Transport random streams are invalid");
  const streams = value as Partial<TransportRandomStreams>;
  if (TRANSPORT_RANDOM_STREAM_NAMES.some((name) => !Number.isInteger(streams[name])
    || Number(streams[name]) <= 0 || Number(streams[name]) > 0xffff_ffff)) {
    throw new Error("Transport random streams are invalid");
  }
  return streams as TransportRandomStreams;
}

function shuffleIds(ids: readonly string[], initialStreams: TransportRandomStreams): { values: string[]; streams: TransportRandomStreams } {
  const values = [...ids];
  let streams = initialStreams;
  for (let index = values.length - 1; index > 0; index -= 1) {
    const draw = drawTransportRandom(streams, "setup", index + 1);
    streams = draw.streams;
    const swap = draw.value;
    [values[index], values[swap]] = [values[swap]!, values[index]!];
  }
  return { values, streams };
}

function shuffleTransportActionCards(initialStreams: TransportRandomStreams, enabled: boolean): {
  values: TransportActionCardInstanceId[];
  streams: TransportRandomStreams;
} {
  if (!enabled) return { values: [], streams: initialStreams };
  const values = [...TRANSPORT_ACTION_CARD_INSTANCE_IDS];
  let streams = initialStreams;
  for (let index = values.length - 1; index > 0; index -= 1) {
    const draw = drawTransportRandom(streams, "cards", index + 1);
    streams = draw.streams;
    [values[index], values[draw.value]] = [values[draw.value]!, values[index]!];
  }
  return { values, streams };
}

export function createTransportSetup(
  config: TransportMatchConfig,
  map: TransportMap,
  players: readonly Readonly<{
    id: string;
    name: string;
    kind: "human" | "computer";
    aiOpponentId?: AiOpponentId;
    aiDifficulty?: AiDifficulty;
    identity?: HumanPlayerIdentity;
  }>[],
  seed: number,
): TransportSetupState {
  validateTransportMatchConfig(config);
  validateTransportMap(map);
  const normalizedPlayers = players.map((player, index) => player.kind === "human" && !player.identity
    ? { ...player, identity: { ...generatePlayerIdentities(1, () => (index + 1) / (players.length + 1))[0]!, displayName: player.name } }
    : player);
  if (map.density !== config.density || normalizedPlayers.length !== config.playerCount
    || new Set(normalizedPlayers.map(({ id }) => id)).size !== normalizedPlayers.length
    || normalizedPlayers.some(({ id, name, kind, aiOpponentId, aiDifficulty, identity }) => !id || !name
      || (kind === "human" ? aiOpponentId !== undefined || aiDifficulty !== undefined
          || !identity || (players.some((candidate) => candidate.id === id && candidate.identity) && validateHumanPlayerIdentity(identity).displayName !== name)
        : !aiOpponentId || getAiOpponent(aiOpponentId)?.name !== name || !isAiDifficulty(aiDifficulty)))) {
    throw new Error("Transport setup does not match its configuration");
  }
  const shuffled = shuffleIds(normalizedPlayers.map(({ id }) => id), createTransportRandomStreams(seed));
  const generatedResources = generateTransportResources(map, shuffled.streams);
  const shuffledCards = shuffleTransportActionCards(generatedResources.streams, TRANSPORT_PRESET_FEATURES[config.preset].actionCards);
  return {
    rulesVersion: TRANSPORT_RULES.version,
    status: "selecting-villages",
    config,
    map,
    resources: generatedResources.resources,
    randomStreams: shuffledCards.streams,
    tileBankCount: TRANSPORT_DENSITY_CONFIG[config.density].tileBankCount,
    actionCardOrder: shuffledCards.values,
    actionCardDrawCount: 0,
    retiredActionCards: [],
    productionBooms: [],
    constructionSubsidies: [],
    legalProtections: [],
    ceaseAndDesists: [],
    productionRestrictions: [],
    pendingHostileActions: [],
    ordinaryAcquisitionPlayerIds: [],
    acquisitionImmunities: [],
    activeConstructionCard: null,
    tradeOffers: [],
    players: normalizedPlayers.map((player) => ({
      id: player.id,
      name: player.name,
      kind: player.kind,
      aiOpponentId: player.kind === "computer" ? player.aiOpponentId! : null,
      aiDifficulty: player.kind === "computer" ? player.aiDifficulty! : null,
      avatarId: player.kind === "human" ? player.identity!.avatarId : null,
      avatarBackground: player.kind === "human" ? player.identity!.avatarBackground : null,
      startingVillageId: null,
      cashCents: TRANSPORT_RULES.startingCashCents,
      routeTiles: TRANSPORT_RULES.startingRouteTiles,
      materials: { wood: 0, stone: 0, iron: 0 },
      materialStorage: TRANSPORT_RULES.startingMaterialStorage,
      distributionCentersRemaining: TRANSPORT_RULES.distributionCenterAllowances,
      actionCards: [],
    })),
    selectionOrder: shuffled.values,
    selectionIndex: 0,
    turnOrder: [],
    roundNumber: 0,
    turnNumber: 0,
    currentTurnIndex: 0,
    turnAllowances: createTransportTurnAllowances(),
    routes: [],
    crossings: [],
    cellModes: [],
    cellLevels: [],
    protectedCells: [],
    distributionCenters: [],
    endgame: null,
    townMilestoneAwards: [],
    events: [],
  };
}

export function transportTownRewardForCompletedRoute(
  previousRoutes: readonly TransportRouteRecord[],
  nextRoutes: readonly TransportRouteRecord[],
  awards: readonly TransportTownMilestoneAward[],
  tileBankCount: number,
  routeId: string,
): TransportTownReward | null {
  const route = nextRoutes.find(({ id }) => id === routeId);
  const previous = previousRoutes.find(({ id }) => id === routeId);
  if (!route || route.status !== "operational" || previous?.status === "operational" || route.destination?.kind !== "town") return null;
  const townId = route.destination.id;
  const connectionCount = nextRoutes.filter((candidate) => candidate.status === "operational"
    && (candidate.origin?.id === townId || candidate.destination?.id === townId)).length;
  const milestone = Math.min(4, connectionCount) as 1 | 2 | 3 | 4;
  if (milestone < 1 || awards.some((award) => award.townId === townId && award.milestone === milestone)) return null;
  return {
    townId,
    milestone,
    cashCents: milestone * 250_000,
    routeTiles: Math.min(milestone, tileBankCount),
  };
}

export function selectTransportStartingVillage(
  state: TransportSetupState,
  playerId: string,
  townId: string,
): TransportSetupState {
  if (state.status !== "selecting-villages" || state.selectionOrder[state.selectionIndex] !== playerId) {
    throw new Error("It is not this player's starting-village selection");
  }
  if (!state.map.towns.some(({ id }) => id === townId)) throw new Error("Select a town from the pinned Transport map");
  if (state.players.some(({ startingVillageId }) => startingVillageId === townId)) throw new Error("Each player needs a unique starting village");
  const players = state.players.map((player) => player.id === playerId ? { ...player, startingVillageId: townId } : player);
  const selectionIndex = state.selectionIndex + 1;
  const complete = selectionIndex === state.selectionOrder.length;
  const next: TransportSetupState = {
    ...state,
    status: complete ? "playing" : "selecting-villages",
    players,
    selectionIndex,
    turnOrder: complete ? [...state.selectionOrder].reverse() : state.turnOrder,
    roundNumber: complete ? 1 : 0,
    turnNumber: complete ? 1 : 0,
    currentTurnIndex: 0,
    turnAllowances: createTransportTurnAllowances(),
    events: [...state.events, { type: "starting-village-selected", playerId, townId }],
  };
  return complete ? collectTransportTurnIncome(next, next.turnOrder[0]!) : next;
}

export function currentTransportPlayer(state: TransportSetupState): TransportSetupPlayer | null {
  if (state.status !== "playing") return null;
  const id = state.turnOrder[state.currentTurnIndex];
  return state.players.find((player) => player.id === id) ?? null;
}

export function transportAllTownsConnected(state: TransportSetupState): boolean {
  return state.map.towns.every((town) => state.routes.some((route) => route.status === "operational"
    && (route.origin?.id === town.id || route.destination?.id === town.id)));
}

export function initiateTransportEndgameCountdown(state: TransportSetupState, playerId: string): TransportSetupState {
  requireCurrentTransportPlayer(state, playerId);
  if (state.endgame) throw new Error("Transport endgame has already been triggered");
  if (state.tileBankCount !== 0) throw new Error("The countdown is available only after the route-tile bank is empty");
  if (transportAllTownsConnected(state)) throw new Error("All towns are connected, so the natural final round applies");
  const initialFinalRound = state.roundNumber + 10;
  return validateTransportSetupState({
    ...state,
    endgame: {
      reason: "countdown",
      initiatorId: playerId,
      triggeredRound: state.roundNumber,
      initialFinalRound,
      finalRound: initialFinalRound,
      secondedPlayerIds: [],
    },
    events: [...state.events, {
      type: "endgame-triggered",
      playerId,
      turnNumber: state.turnNumber,
      reason: "countdown",
      triggeredRound: state.roundNumber,
      initialFinalRound,
    }],
  });
}

export function secondTransportEndgameCountdown(state: TransportSetupState, playerId: string): TransportSetupState {
  requireCurrentTransportPlayer(state, playerId);
  if (!state.endgame || state.endgame.reason !== "countdown") throw new Error("There is no countdown to second");
  if (state.endgame.initiatorId === playerId) throw new Error("The initiating player cannot second their own countdown");
  if (state.endgame.secondedPlayerIds.includes(playerId)) throw new Error("Each other player may second the countdown only once");
  return validateTransportSetupState({
    ...state,
    endgame: { ...state.endgame, secondedPlayerIds: [...state.endgame.secondedPlayerIds, playerId] },
    events: [...state.events, { type: "endgame-countdown-seconded", playerId, turnNumber: state.turnNumber }],
  });
}

export function transportCountdownFinalRoundAtBoundary(
  initialFinalRound: number,
  secondCount: number,
  completedRound: number,
): number {
  if (!Number.isInteger(initialFinalRound) || !Number.isInteger(secondCount) || !Number.isInteger(completedRound)
    || secondCount < 0) throw new Error("Transport countdown boundary is invalid");
  return Math.max(completedRound + 1, initialFinalRound - secondCount * 2);
}

function applyTransportNaturalEndgame(state: TransportSetupState, playerId: string): TransportSetupState {
  if (state.tileBankCount !== 0 || !transportAllTownsConnected(state) || state.endgame?.reason === "natural") return state;
  if (state.endgame?.reason === "countdown") return {
    ...state,
    endgame: { ...state.endgame, reason: "natural", finalRound: state.roundNumber },
    events: [...state.events, { type: "endgame-naturalized", playerId, turnNumber: state.turnNumber, finalRound: state.roundNumber }],
  };
  return {
    ...state,
    endgame: {
      reason: "natural",
      initiatorId: playerId,
      triggeredRound: state.roundNumber,
      initialFinalRound: state.roundNumber,
      finalRound: state.roundNumber,
      secondedPlayerIds: [],
    },
    events: [...state.events, {
      type: "endgame-triggered",
      playerId,
      turnNumber: state.turnNumber,
      reason: "natural",
      triggeredRound: state.roundNumber,
      initialFinalRound: state.roundNumber,
    }],
  };
}

export function transportMaterialStorageFor(
  playerId: string,
  routes: readonly TransportRouteRecord[],
  facilities: readonly TransportDistributionCenter[],
): number {
  return TRANSPORT_RULES.startingMaterialStorage
    + TRANSPORT_RULES.materialStoragePerOperationalRoute
      * routes.filter((route) => route.ownerId === playerId && route.status === "operational").length
    + facilities.filter(({ ownerId }) => ownerId === playerId).reduce((total, facility) => total + (
      facility.tier === "hub" ? TRANSPORT_RULES.hubStorage
        : facility.tier === "terminal" ? TRANSPORT_RULES.terminalStorage
          : TRANSPORT_RULES.distributionCenterStorage
    ), 0);
}

function settleTransportFacilityRemoval(
  state: TransportSetupState,
  actorId: string,
  facilityId: string,
  reason: "notice-expired" | "final-scoring",
): TransportSetupState {
  const plan = planTransportFacilityRemoval(state, facilityId);
  const owner = state.players.find(({ id }) => id === plan.facility.ownerId)!;
  const recovery = transportFacilityRecovery(state, facilityId);
  const materialStorage = transportMaterialStorageFor(owner.id, plan.routes, plan.distributionCenters);
  const overflow = resolveTransportMaterialOverflow({
    wood: owner.materials.wood + recovery.materials.wood,
    stone: owner.materials.stone + recovery.materials.stone,
    iron: owner.materials.iron + recovery.materials.iron,
  }, Math.max(0, materialStorage - transportReservedTradeMaterials(state, owner.id)));
  const overflowUnits = overflow.overflowSold.wood + overflow.overflowSold.stone + overflow.overflowSold.iron;
  const overflowCashCents = overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents;
  return {
    ...state,
    players: state.players.map((player) => player.id === owner.id ? {
      ...player,
      cashCents: player.cashCents + recovery.cashCents + overflowCashCents,
      materials: overflow.materials,
      materialStorage,
    } : player),
    routes: plan.routes,
    distributionCenters: plan.distributionCenters,
    events: [...state.events, {
      type: "distribution-center-removed",
      playerId: actorId,
      turnNumber: state.turnNumber,
      facilityId,
      facilityOwnerId: owner.id,
      reason,
      recoveredCashCents: recovery.cashCents,
      recoveredMaterials: recovery.materials,
      overflowSold: overflow.overflowSold,
      overflowCashCents,
    }],
  };
}

type TransportTurnIncome = Readonly<{
  routeRevenueCents: number;
  facilityRevenueCents: number;
  sharedAccessRevenueCents: number;
  maintenanceCents: number;
  foodCashCents: number;
  materialsProduced: Readonly<{ wood: number; stone: number; iron: number }>;
  overflowSold: Readonly<{ wood: number; stone: number; iron: number }>;
  overflowCashCents: number;
  resultingMaterials: Readonly<{ wood: number; stone: number; iron: number }>;
  sharedAccessCounters: readonly Readonly<{ facilityId: string; count: number }>[];
}>;

function transportTownBaseResources(state: TransportSetupState, town: TransportTown): Record<TransportResource, number> {
  const base: Record<TransportResource, number> = { wood: 0, stone: 0, iron: 0, food: 0 };
  for (let y = town.y - 1; y <= town.y + 1; y += 1) for (let x = town.x - 1; x <= town.x + 1; x += 1) {
    if ((x === town.x && y === town.y) || x < 0 || y < 0 || x >= state.map.width || y >= state.map.height
      || state.map.towns.some((candidate) => candidate.x === x && candidate.y === y)) continue;
    base[state.resources[y * state.map.width + x]!] += 1;
  }
  return base;
}

function transportRouteLevel(state: TransportSetupState, route: TransportRouteRecord): 1 | 2 | 3 {
  return Math.min(...route.cells.map((cell) => state.cellLevels.find((record) => record.routeId === route.id
    && record.cell.x === cell.x && record.cell.y === cell.y)?.level ?? 1)) as 1 | 2 | 3;
}

export type TransportRouteEconomy = Readonly<{
  revenueCents: number;
  maintenanceCents: number;
  production: Readonly<Record<TransportResource, number>>;
}>;

/** Public committed economics for one route, excluding facility/shared-access bonuses. */
export function calculateTransportRouteEconomy(state: TransportSetupState, routeId: string): TransportRouteEconomy {
  const route = state.routes.find(({ id }) => id === routeId);
  if (!route) throw new Error("Transport route does not exist");
  if (route.status !== "operational") {
    return { revenueCents: 0, maintenanceCents: 0, production: { wood: 0, stone: 0, iron: 0, food: 0 } };
  }
  const connectionCount = (townId: string) => state.routes.filter((candidate) => candidate.status === "operational"
    && (candidate.origin?.id === townId || candidate.destination?.id === townId)).length;
  const shipping = route.mode === "shipping";
  const fullyRail = route.mode === "rail" || route.cells.every((cell) => state.cellModes.some((record) => record.routeId === route.id
    && record.cell.x === cell.x && record.cell.y === cell.y && record.mode === "rail"));
  const level = transportRouteLevel(state, route);
  const revenueNumerator = shipping ? ([3, 9, 3] as const)[level - 1]!
    : fullyRail ? ([2, 3, 4] as const)[level - 1]!
      : ([1, 3, 2] as const)[level - 1]!;
  const revenueDenominator = shipping ? ([2, 4, 1] as const)[level - 1]!
    : fullyRail ? 1 : ([1, 2, 1] as const)[level - 1]!;
  const resourceMultiplier = shipping ? ([2, 3, 4] as const)[level - 1]!
    : fullyRail ? ([3, 4, 5] as const)[level - 1]!
      : level;
  const townEndpoints = [route.origin, route.destination]
    .filter((endpoint): endpoint is NonNullable<typeof endpoint> => endpoint?.kind === "town");
  const dcEndpoint = [route.origin, route.destination].find((endpoint) => endpoint?.kind === "dc");
  const facility = dcEndpoint ? state.distributionCenters.find(({ id }) => id === dcEndpoint.id) : null;
  const supportingRoute = facility ? state.routes.find(({ id }) => id === facility.supportingRouteId) : null;
  const supportingTowns = supportingRoute
    ? [supportingRoute.origin, supportingRoute.destination]
      .filter((endpoint): endpoint is NonNullable<typeof endpoint> => endpoint?.kind === "town")
    : [];
  const revenueBaseTwice = facility && supportingTowns.length === 2 && townEndpoints.length === 1
    ? 2 * connectionCount(townEndpoints[0]!.id) + connectionCount(supportingTowns[0]!.id) + connectionCount(supportingTowns[1]!.id)
    : townEndpoints.length === 2
      ? 2 * (connectionCount(townEndpoints[0]!.id) + connectionCount(townEndpoints[1]!.id))
      : (() => { throw new Error("Transport operational route endpoints are invalid"); })();
  const revenueCents = multiplyTransportCents(revenueBaseTwice * 250_000, revenueNumerator, 20 * revenueDenominator);
  const maintenancePerCell = shipping ? ([5_000, 7_500, 10_000] as const)[level - 1]!
    : fullyRail ? ([7_500, 11_250, 15_000] as const)[level - 1]!
      : ([2_500, 3_750, 5_000] as const)[level - 1]!;
  const production: Record<TransportResource, number> = { wood: 0, stone: 0, iron: 0, food: 0 };
  if (TRANSPORT_PRESET_FEATURES[state.config.preset].resources) {
    const productionEndpoints = facility && supportingTowns.length === 2 && townEndpoints.length === 1
      ? [...supportingTowns, townEndpoints[0]!]
      : townEndpoints;
    for (const endpoint of productionEndpoints) {
      const town = state.map.towns.find(({ id }) => id === endpoint.id)!;
      const base = transportTownBaseResources(state, town);
      for (const resource of ["wood", "stone", "iron", "food"] as const) {
        production[resource] += base[resource] * resourceMultiplier;
      }
    }
  }
  return { revenueCents, maintenanceCents: route.cells.length * maintenancePerCell, production };
}

export function calculateTransportTurnIncome(state: TransportSetupState, playerId: string): TransportTurnIncome {
  const player = state.players.find(({ id }) => id === playerId);
  if (!player) throw new Error("Transport income player is invalid");
  const operationalRoutes = state.routes.filter((route) => {
    if (route.ownerId !== playerId || route.status !== "operational") return false;
    const endpoints = [route.origin, route.destination];
    return endpoints.some((endpoint) => endpoint?.kind === "town")
      && endpoints.every((endpoint) => endpoint?.kind === "town" || endpoint?.kind === "dc");
  });
  let routeRevenueCents = 0;
  let facilityRevenueCents = 0;
  let sharedAccessRevenueCents = 0;
  let maintenanceCents = 0;
  const production: Record<TransportResource, number> = { wood: 0, stone: 0, iron: 0, food: 0 };
  const routeEconomy = (route: TransportRouteRecord) => calculateTransportRouteEconomy(state, route.id);
  for (const route of operationalRoutes) {
    const economy = routeEconomy(route);
    routeRevenueCents += economy.revenueCents;
    maintenanceCents += economy.maintenanceCents;
    for (const resource of ["wood", "stone", "iron", "food"] as const) production[resource] += economy.production[resource];
  }
  const sharedAccessCounters: { facilityId: string; count: number }[] = [];
  for (const facility of state.distributionCenters.filter(({ ownerId }) => ownerId === playerId)) {
    const qualifyingRoutes = state.routes.filter((route) => route.status === "operational"
      && (route.id === facility.supportingRouteId || route.origin?.id === facility.id || route.destination?.id === facility.id));
    const facilityMultiplier = facility.tier === "hub" ? 3 : facility.tier === "terminal" ? 2 : 1;
    for (const route of qualifyingRoutes) facilityRevenueCents += routeEconomy(route).revenueCents * facilityMultiplier;
    const supportingRoute = state.routes.find(({ id }) => id === facility.supportingRouteId);
    if (supportingRoute?.status === "operational" && supportingRoute.origin?.kind === "town"
      && supportingRoute.destination?.kind === "town" && supportingRoute.ownerId !== playerId) {
      const economy = routeEconomy(supportingRoute);
      sharedAccessRevenueCents += multiplyTransportCents(economy.revenueCents, 1, 2);
      if (facility.sharedResourceTurnCount % 2 === 0) {
        for (const resource of ["wood", "stone", "iron", "food"] as const) production[resource] += economy.production[resource];
      }
      sharedAccessCounters.push({ facilityId: facility.id, count: facility.sharedResourceTurnCount + 1 });
    }
  }
  const productionMultiplier = 2 ** state.productionBooms.filter((boom) => boom.playerId === playerId).length;
  const restrictionDivisor = 2 ** state.productionRestrictions.filter((restriction) => restriction.playerId === playerId).length;
  for (const resource of ["wood", "stone", "iron", "food"] as const) {
    production[resource] = multiplyTransportCents(production[resource] * productionMultiplier, 1, restrictionDivisor);
  }
  const resultingMaterials = {
    wood: player.materials.wood + production.wood,
    stone: player.materials.stone + production.stone,
    iron: player.materials.iron + production.iron,
  };
  const reservedMaterials = state.tradeOffers.filter(({ ownerId }) => ownerId === playerId)
    .reduce((total, { give }) => total + give.wood + give.stone + give.iron, 0);
  const availableMaterialStorage = Math.max(0, player.materialStorage - reservedMaterials);
  const overflowSold = { wood: 0, stone: 0, iron: 0 };
  let overflow = resultingMaterials.wood + resultingMaterials.stone + resultingMaterials.iron - availableMaterialStorage;
  const stable = ["wood", "stone", "iron"] as const;
  while (overflow > 0) {
    const material = stable.reduce((selected, candidate) => resultingMaterials[candidate] > resultingMaterials[selected] ? candidate : selected);
    if (resultingMaterials[material] <= 0) throw new Error("Transport overflow cannot be resolved");
    resultingMaterials[material] -= 1;
    overflowSold[material] += 1;
    overflow -= 1;
  }
  const overflowUnits = overflowSold.wood + overflowSold.stone + overflowSold.iron;
  return {
    routeRevenueCents,
    facilityRevenueCents,
    sharedAccessRevenueCents,
    maintenanceCents,
    foodCashCents: production.food * TRANSPORT_RULES.foodConversionCents,
    materialsProduced: { wood: production.wood, stone: production.stone, iron: production.iron },
    overflowSold,
    overflowCashCents: overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents,
    resultingMaterials,
    sharedAccessCounters,
  };
}

function collectTransportTurnIncome(state: TransportSetupState, playerId: string): TransportSetupState {
  const income = calculateTransportTurnIncome(state, playerId);
  return {
    ...state,
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      cashCents: player.cashCents + income.routeRevenueCents + income.facilityRevenueCents + income.sharedAccessRevenueCents
        + income.foodCashCents + income.overflowCashCents - income.maintenanceCents,
      materials: income.resultingMaterials,
    } : player),
    distributionCenters: state.distributionCenters.map((facility) => {
      const counter = income.sharedAccessCounters.find(({ facilityId }) => facilityId === facility.id);
      return counter ? { ...facility, sharedResourceTurnCount: counter.count } : facility;
    }),
    productionBooms: state.productionBooms.flatMap((boom) => boom.playerId !== playerId
      ? [boom]
      : boom.collectionsRemaining > 1
        ? [{ ...boom, collectionsRemaining: (boom.collectionsRemaining - 1) as 1 | 2 }]
        : []),
    productionRestrictions: state.productionRestrictions.flatMap((restriction) => restriction.playerId !== playerId
      ? [restriction]
      : restriction.collectionsRemaining > 1
        ? [{ ...restriction, collectionsRemaining: (restriction.collectionsRemaining - 1) as 1 | 2 }]
        : []),
    legalProtections: state.legalProtections.flatMap((protection) => protection.playerId !== playerId
      ? [protection]
      : protection.roundsRemaining > 1
        ? [{ ...protection, roundsRemaining: protection.roundsRemaining - 1 }]
        : []),
    events: [...state.events, {
      type: "turn-income-collected",
      playerId,
      turnNumber: state.turnNumber,
      routeRevenueCents: income.routeRevenueCents,
      facilityRevenueCents: income.facilityRevenueCents,
      sharedAccessRevenueCents: income.sharedAccessRevenueCents,
      maintenanceCents: income.maintenanceCents,
      foodCashCents: income.foodCashCents,
      materialsProduced: income.materialsProduced,
      overflowSold: income.overflowSold,
      overflowCashCents: income.overflowCashCents,
      sharedAccessCounters: income.sharedAccessCounters,
    }],
  };
}

function requireCurrentTransportPlayer(state: TransportSetupState, playerId: string): TransportSetupPlayer {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId) throw new Error("It is not this player's Transport turn");
  if (state.pendingHostileActions.some(({ defenderId }) => defenderId === playerId)) {
    throw new Error("Resolve pending hostile actions before taking regular actions");
  }
  return player;
}

export function assertTransportRouteUnlocked(state: TransportSetupState, routeId: string): void {
  if (state.pendingHostileActions.some((action) => action.category === "acquisition"
    && action.target === "route" && action.targetId === routeId)) {
    throw new Error("That route is locked by a pending acquisition");
  }
}

export function assertTransportFacilityUnlocked(state: TransportSetupState, facilityId: string): void {
  if (state.pendingHostileActions.some((action) => action.category === "acquisition"
    && action.target === "facility" && action.targetId === facilityId)) {
    throw new Error("That distribution center is locked by a pending acquisition");
  }
}

export function assertTransportConstructionAllowed(state: TransportSetupState, playerId: string): void {
  if (state.ceaseAndDesists.some((effect) => effect.playerId === playerId)) {
    throw new Error("Cease and Desist currently blocks new construction and repositioning");
  }
}

function requireTransportQuantity(quantity: number): void {
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Transport tile quantity must be a positive integer");
}

export function buyTransportRouteTiles(
  state: TransportSetupState,
  playerId: string,
  quantity: number,
): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  requireTransportQuantity(quantity);
  if (state.turnAllowances.routeTilesBought + quantity > TRANSPORT_RULES.routeTileBuyLimit) {
    throw new Error("A player may buy at most three route tiles per turn");
  }
  if (state.tileBankCount < quantity) throw new Error("The route-tile bank does not have enough tiles");
  if (player.routeTiles + quantity > TRANSPORT_RULES.routeTileHandCap) throw new Error("The route-tile hand cap is 24");
  const cost = TRANSPORT_RULES.routeTilePurchaseCents * quantity;
  if (player.cashCents < cost) throw new Error("The player does not have enough cash to buy those route tiles");
  return {
    ...state,
    tileBankCount: state.tileBankCount - quantity,
    players: state.players.map((candidate) => candidate.id === playerId
      ? { ...candidate, routeTiles: candidate.routeTiles + quantity, cashCents: candidate.cashCents - cost }
      : candidate),
    turnAllowances: { ...state.turnAllowances, routeTilesBought: state.turnAllowances.routeTilesBought + quantity },
    events: [...state.events, { type: "route-tiles-bought", playerId, turnNumber: state.turnNumber, quantity }],
  };
}

export function sellTransportRouteTiles(
  state: TransportSetupState,
  playerId: string,
  quantity: number,
): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  if (state.endgame) throw new Error("Route tiles cannot be sold after endgame is triggered");
  requireTransportQuantity(quantity);
  if (state.turnAllowances.routeTilesSold + quantity > TRANSPORT_RULES.routeTileSellLimit) {
    throw new Error("A player may sell at most three route tiles per turn");
  }
  if (player.routeTiles < quantity) throw new Error("The player does not have enough route tiles to sell");
  const proceeds = TRANSPORT_RULES.routeTileSaleCents * quantity;
  return {
    ...state,
    tileBankCount: state.tileBankCount + quantity,
    players: state.players.map((candidate) => candidate.id === playerId
      ? { ...candidate, routeTiles: candidate.routeTiles - quantity, cashCents: candidate.cashCents + proceeds }
      : candidate),
    turnAllowances: { ...state.turnAllowances, routeTilesSold: state.turnAllowances.routeTilesSold + quantity },
    events: [...state.events, { type: "route-tiles-sold", playerId, turnNumber: state.turnNumber, quantity }],
  };
}

function requireTransportMaterial(material: string): asserts material is TransportMaterial {
  if (material !== "wood" && material !== "stone" && material !== "iron") throw new Error("Transport material is invalid");
}

export function buyTransportMaterials(
  state: TransportSetupState,
  playerId: string,
  material: TransportMaterial,
  quantity: number,
): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  requireTransportMaterial(material);
  requireTransportQuantity(quantity);
  if (!TRANSPORT_PRESET_FEATURES[state.config.preset].resources) throw new Error("Pioneer play does not use materials");
  if (state.turnAllowances.materialsBought + quantity > TRANSPORT_RULES.materialBuyLimit) throw new Error("A player may buy at most 24 materials per turn");
  const reserved = state.tradeOffers.filter(({ ownerId }) => ownerId === playerId)
    .reduce((total, { give }) => total + give.wood + give.stone + give.iron, 0);
  const stored = player.materials.wood + player.materials.stone + player.materials.iron + reserved;
  if (stored + quantity > player.materialStorage) throw new Error("Those materials exceed available storage");
  const cost = quantity * TRANSPORT_RULES.materialPurchaseCents;
  if (player.cashCents < cost) throw new Error("The player does not have enough cash to buy those materials");
  return {
    ...state,
    players: state.players.map((candidate) => candidate.id === playerId ? {
      ...candidate,
      cashCents: candidate.cashCents - cost,
      materials: { ...candidate.materials, [material]: candidate.materials[material] + quantity },
    } : candidate),
    turnAllowances: { ...state.turnAllowances, materialsBought: state.turnAllowances.materialsBought + quantity },
    events: [...state.events, { type: "materials-bought", playerId, turnNumber: state.turnNumber, material, quantity }],
  };
}

export function sellTransportMaterials(
  state: TransportSetupState,
  playerId: string,
  material: TransportMaterial,
  quantity: number,
): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  requireTransportMaterial(material);
  requireTransportQuantity(quantity);
  if (!TRANSPORT_PRESET_FEATURES[state.config.preset].resources) throw new Error("Pioneer play does not use materials");
  if (player.materials[material] < quantity) throw new Error(`The player does not have enough ${material} to sell`);
  return {
    ...state,
    players: state.players.map((candidate) => candidate.id === playerId ? {
      ...candidate,
      cashCents: candidate.cashCents + quantity * TRANSPORT_RULES.materialSaleCents,
      materials: { ...candidate.materials, [material]: candidate.materials[material] - quantity },
    } : candidate),
    events: [...state.events, { type: "materials-sold", playerId, turnNumber: state.turnNumber, material, quantity }],
  };
}

function validateTransportTradeBundle(value: unknown): TransportTradeBundle {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Transport trade bundle is invalid");
  const bundle = value as TransportTradeBundle;
  if (!Number.isSafeInteger(bundle.cashCents) || bundle.cashCents < 0
    || !Number.isInteger(bundle.wood) || bundle.wood < 0
    || !Number.isInteger(bundle.stone) || bundle.stone < 0
    || !Number.isInteger(bundle.iron) || bundle.iron < 0) {
    throw new Error("Transport trade bundle is invalid");
  }
  return { cashCents: bundle.cashCents, wood: bundle.wood, stone: bundle.stone, iron: bundle.iron };
}

export function transportTradeBundleValueCents(bundle: TransportTradeBundle): number {
  return bundle.cashCents + (bundle.wood + bundle.stone + bundle.iron) * TRANSPORT_RULES.materialSaleCents;
}

export function transportReservedTradeMaterials(
  state: Pick<TransportSetupState, "tradeOffers">,
  playerId: string,
): number {
  return state.tradeOffers.filter(({ ownerId }) => ownerId === playerId)
    .reduce((total, { give }) => total + give.wood + give.stone + give.iron, 0);
}

function requireNonGiftTransportTrade(give: TransportTradeBundle, want: TransportTradeBundle): void {
  if (transportTradeBundleValueCents(give) <= 0 || transportTradeBundleValueCents(want) <= 0) {
    throw new Error("Public Transport trades must exchange assets in both directions");
  }
}

function playerCanProvideTradeBundle(player: TransportSetupPlayer, bundle: TransportTradeBundle): boolean {
  return player.cashCents >= bundle.cashCents && player.materials.wood >= bundle.wood
    && player.materials.stone >= bundle.stone && player.materials.iron >= bundle.iron;
}

function applyTradeBundleDelta(
  player: TransportSetupPlayer,
  subtract: TransportTradeBundle,
  add: TransportTradeBundle,
): TransportSetupPlayer {
  return {
    ...player,
    cashCents: player.cashCents - subtract.cashCents + add.cashCents,
    materials: {
      wood: player.materials.wood - subtract.wood + add.wood,
      stone: player.materials.stone - subtract.stone + add.stone,
      iron: player.materials.iron - subtract.iron + add.iron,
    },
  };
}

function emptyTradeBundle(): TransportTradeBundle {
  return { cashCents: 0, wood: 0, stone: 0, iron: 0 };
}

export function createTransportTradeOffer(
  state: TransportSetupState,
  playerId: string,
  input: Readonly<{ give: TransportTradeBundle; want: TransportTradeBundle }>,
): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  if (!TRANSPORT_PRESET_FEATURES[state.config.preset].trading) throw new Error("Pioneer play does not use public trading");
  if (state.tradeOffers.filter(({ ownerId }) => ownerId === playerId).length >= 3) throw new Error("A player may have at most three active trade offers");
  const give = validateTransportTradeBundle(input.give);
  const want = validateTransportTradeBundle(input.want);
  requireNonGiftTransportTrade(give, want);
  if (!playerCanProvideTradeBundle(player, give)) throw new Error("The player cannot reserve the offered assets");
  const offer: TransportTradeOffer = {
    id: `trade-${state.events.filter(({ type }) => type === "trade-offer-created").length + 1}`,
    version: 1,
    ownerId: playerId,
    give,
    want,
    createdTurn: state.turnNumber,
  };
  return validateTransportSetupState({
    ...state,
    players: state.players.map((candidate) => candidate.id === playerId
      ? applyTradeBundleDelta(candidate, give, emptyTradeBundle())
      : candidate),
    tradeOffers: [...state.tradeOffers, offer],
    events: [...state.events, { type: "trade-offer-created", playerId, turnNumber: state.turnNumber, offer }],
  });
}

export function modifyTransportTradeOffer(
  state: TransportSetupState,
  playerId: string,
  offerId: string,
  input: Readonly<{ give: TransportTradeBundle; want: TransportTradeBundle }>,
): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  const existing = state.tradeOffers.find(({ id }) => id === offerId);
  if (!existing || existing.ownerId !== playerId) throw new Error("That public trade offer is not owned by the current player");
  const give = validateTransportTradeBundle(input.give);
  const want = validateTransportTradeBundle(input.want);
  requireNonGiftTransportTrade(give, want);
  const released = applyTradeBundleDelta(player, emptyTradeBundle(), existing.give);
  if (!playerCanProvideTradeBundle(released, give)) throw new Error("The player cannot reserve the modified offer");
  const offer: TransportTradeOffer = { ...existing, version: existing.version + 1, give, want };
  return validateTransportSetupState({
    ...state,
    players: state.players.map((candidate) => candidate.id === playerId
      ? applyTradeBundleDelta(released, give, emptyTradeBundle())
      : candidate),
    tradeOffers: state.tradeOffers.map((candidate) => candidate.id === offerId ? offer : candidate),
    events: [...state.events, {
      type: "trade-offer-modified", playerId, turnNumber: state.turnNumber, offer, previousVersion: existing.version,
    }],
  });
}

export function withdrawTransportTradeOffer(
  state: TransportSetupState,
  playerId: string,
  offerId: string,
): TransportSetupState {
  requireCurrentTransportPlayer(state, playerId);
  const offer = state.tradeOffers.find(({ id }) => id === offerId);
  if (!offer || offer.ownerId !== playerId) throw new Error("That public trade offer is not owned by the current player");
  return validateTransportSetupState({
    ...state,
    players: state.players.map((candidate) => candidate.id === playerId
      ? applyTradeBundleDelta(candidate, emptyTradeBundle(), offer.give)
      : candidate),
    tradeOffers: state.tradeOffers.filter(({ id }) => id !== offerId),
    events: [...state.events, {
      type: "trade-offer-withdrawn", playerId, turnNumber: state.turnNumber, offerId, version: offer.version,
    }],
  });
}

export function acceptTransportTradeOffer(
  state: TransportSetupState,
  playerId: string,
  offerId: string,
  version: number,
): TransportSetupState {
  const acceptor = requireCurrentTransportPlayer(state, playerId);
  const offer = state.tradeOffers.find(({ id }) => id === offerId);
  if (!offer || offer.version !== version) throw new Error("That public trade offer is no longer current");
  if (offer.ownerId === playerId) throw new Error("A player cannot accept their own public trade offer");
  if (!playerCanProvideTradeBundle(acceptor, offer.want)) throw new Error("The accepting player cannot provide the requested assets");
  const owner = state.players.find(({ id }) => id === offer.ownerId)!;
  const ownerMaterials = owner.materials.wood + owner.materials.stone + owner.materials.iron
    + offer.want.wood + offer.want.stone + offer.want.iron;
  const acceptorMaterials = acceptor.materials.wood + acceptor.materials.stone + acceptor.materials.iron
    - offer.want.wood - offer.want.stone - offer.want.iron
    + offer.give.wood + offer.give.stone + offer.give.iron;
  if (ownerMaterials > owner.materialStorage || acceptorMaterials > acceptor.materialStorage) {
    throw new Error("The accepted trade would exceed material storage");
  }
  return validateTransportSetupState({
    ...state,
    players: state.players.map((candidate) => candidate.id === offer.ownerId
      ? applyTradeBundleDelta(candidate, emptyTradeBundle(), offer.want)
      : candidate.id === playerId ? applyTradeBundleDelta(candidate, offer.want, offer.give) : candidate),
    tradeOffers: state.tradeOffers.filter(({ id }) => id !== offerId),
    events: [...state.events, {
      type: "trade-offer-accepted", playerId, turnNumber: state.turnNumber, offerId,
      version, ownerId: offer.ownerId, give: offer.give, want: offer.want,
    }],
  });
}

export function drawTransportActionCard(state: TransportSetupState, playerId: string): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  if (!TRANSPORT_PRESET_FEATURES[state.config.preset].actionCards) throw new Error("Pioneer play does not use action cards");
  if (state.turnAllowances.primaryActionUsed) throw new Error("Drawing an action card requires the turn's primary action");
  if (player.actionCards.length >= 3) throw new Error("The action-card hand cap is three");
  const cardId = state.actionCardOrder[state.actionCardDrawCount];
  if (!cardId) throw new Error("The action-card deck is empty");
  return validateTransportSetupState({
    ...state,
    actionCardDrawCount: state.actionCardDrawCount + 1,
    players: state.players.map((candidate) => candidate.id === playerId
      ? { ...candidate, actionCards: [...candidate.actionCards, { cardId, drawnTurn: state.turnNumber }] }
      : candidate),
    turnAllowances: { ...state.turnAllowances, primaryActionUsed: true },
    events: [...state.events, { type: "action-card-drawn", playerId, turnNumber: state.turnNumber, cardId }],
  });
}

function requirePlayableTransportActionCard(
  state: TransportSetupState,
  playerId: string,
  cardId: TransportActionCardInstanceId,
): { player: TransportSetupPlayer; held: TransportHeldActionCard } {
  const player = requireCurrentTransportPlayer(state, playerId);
  if (state.turnAllowances.regularActionCardPlayed) throw new Error("Only one regular action card may be played per turn");
  const held = player.actionCards.find((card) => card.cardId === cardId);
  if (!held) throw new Error("That action card is not in the current player's hand");
  if (held.drawnTurn >= state.turnNumber) throw new Error("A newly drawn action card is available next turn");
  return { player, held };
}

function retireTransportActionCard(
  state: TransportSetupState,
  playerId: string,
  cardId: TransportActionCardInstanceId,
): Pick<TransportSetupState, "players" | "retiredActionCards" | "turnAllowances"> {
  return {
    players: state.players.map((player) => player.id === playerId
      ? { ...player, actionCards: player.actionCards.filter((card) => card.cardId !== cardId) }
      : player),
    retiredActionCards: [...state.retiredActionCards, cardId],
    turnAllowances: { ...state.turnAllowances, regularActionCardPlayed: true },
  };
}

export function playTransportRailwayConversionCard(
  state: TransportSetupState,
  playerId: string,
  cardId: TransportActionCardInstanceId,
  routeId: string,
): TransportSetupState {
  requirePlayableTransportActionCard(state, playerId, cardId);
  assertTransportRouteUnlocked(state, routeId);
  if (getTransportActionCard(cardId)?.id !== "railway-conversion") throw new Error("That is not a Railway Conversion card");
  const route = state.routes.find(({ id }) => id === routeId);
  if (!route || route.ownerId !== playerId || route.status !== "operational" || route.mode === "shipping") {
    throw new Error("Railway Conversion requires a completed owned land route");
  }
  const cells = route.cells.filter((cell) => !state.cellModes.some((record) => record.routeId === route.id
    && record.mode === "rail" && record.cell.x === cell.x && record.cell.y === cell.y));
  if (cells.length === 0) throw new Error("That route is already fully railway");
  const retirement = retireTransportActionCard(state, playerId, cardId);
  return validateTransportSetupState({
    ...state,
    ...retirement,
    cellModes: [
      ...state.cellModes.filter((record) => record.routeId !== route.id
        || !cells.some((cell) => cell.x === record.cell.x && cell.y === record.cell.y)),
      ...cells.map((cell) => ({ routeId: route.id, cell, mode: "rail" as const })),
    ],
    events: [...state.events, {
      type: "action-card-railway-conversion-played", playerId, turnNumber: state.turnNumber, cardId, routeId, cells,
    }],
  });
}

export function playTransportRouteSecurityCard(
  state: TransportSetupState,
  playerId: string,
  cardId: TransportActionCardInstanceId,
  routeId: string,
): TransportSetupState {
  requirePlayableTransportActionCard(state, playerId, cardId);
  assertTransportRouteUnlocked(state, routeId);
  const definitionId = getTransportActionCard(cardId)?.id;
  const limit = definitionId === "route-security-6" ? 6 : definitionId === "route-security-9" ? 9 : 0;
  if (!limit) throw new Error("That is not a Route Security card");
  const route = state.routes.find(({ id }) => id === routeId);
  if (!route || route.ownerId !== playerId || route.status !== "operational") {
    throw new Error("Route Security requires a completed owned route");
  }
  const cells = route.cells.filter((cell) => !state.protectedCells.some((record) => record.routeId === route.id
    && record.cell.x === cell.x && record.cell.y === cell.y));
  if (cells.length === 0 || cells.length > limit) throw new Error(`Route Security can protect at most ${limit} remaining cells`);
  const retirement = retireTransportActionCard(state, playerId, cardId);
  return validateTransportSetupState({
    ...state,
    ...retirement,
    protectedCells: [...state.protectedCells, ...cells.map((cell) => ({ routeId: route.id, cell }))],
    events: [...state.events, {
      type: "action-card-route-security-played", playerId, turnNumber: state.turnNumber, cardId, routeId, cells,
    }],
  });
}

export function playTransportProductionBoomCard(
  state: TransportSetupState,
  playerId: string,
  cardId: TransportActionCardInstanceId,
): TransportSetupState {
  requirePlayableTransportActionCard(state, playerId, cardId);
  const definitionId = getTransportActionCard(cardId)?.id;
  const collections = definitionId === "production-boom-1" ? 1
    : definitionId === "production-boom-2" ? 2
      : definitionId === "production-boom-3" ? 3 : 0;
  if (!collections) throw new Error("That is not a Production Boom card");
  const retirement = retireTransportActionCard(state, playerId, cardId);
  return validateTransportSetupState({
    ...state,
    ...retirement,
    productionBooms: [...state.productionBooms, { cardId, playerId, collectionsRemaining: collections }],
    events: [...state.events, {
      type: "action-card-production-boom-played", playerId, turnNumber: state.turnNumber, cardId, collections,
    }],
  });
}

export function playTransportConstructionSubsidyCard(
  state: TransportSetupState,
  playerId: string,
  cardId: TransportActionCardInstanceId,
): TransportSetupState {
  requirePlayableTransportActionCard(state, playerId, cardId);
  const definitionId = getTransportActionCard(cardId)?.id;
  const turns = definitionId === "construction-subsidy-1" ? 1
    : definitionId === "construction-subsidy-2" ? 2
      : definitionId === "construction-subsidy-3" ? 3 : 0;
  if (!turns) throw new Error("That is not a Construction Subsidy card");
  const retirement = retireTransportActionCard(state, playerId, cardId);
  return validateTransportSetupState({
    ...state,
    ...retirement,
    constructionSubsidies: [...state.constructionSubsidies, { cardId, playerId, turnsRemaining: turns }],
    events: [...state.events, {
      type: "action-card-construction-subsidy-played", playerId, turnNumber: state.turnNumber, cardId, turns,
    }],
  });
}

export function playTransportConstructionCard(
  state: TransportSetupState,
  playerId: string,
  cardId: TransportActionCardInstanceId,
): TransportSetupState {
  requirePlayableTransportActionCard(state, playerId, cardId);
  assertTransportConstructionAllowed(state, playerId);
  if (state.activeConstructionCard) throw new Error("A Transport construction card is already active");
  const draft = createTransportConstructionCardDraft(cardId, playerId, state.turnNumber);
  const retirement = retireTransportActionCard(state, playerId, cardId);
  return validateTransportSetupState({
    ...state,
    ...retirement,
    activeConstructionCard: draft,
    events: [...state.events, {
      type: "action-card-construction-played",
      playerId,
      turnNumber: state.turnNumber,
      cardId,
      placementLimit: draft.placementLimit,
    }],
  });
}

function transportLawyerCardDuration(
  cardId: TransportActionCardInstanceId,
  prefix: "legal-protection" | "cease-and-desist" | "production-restriction",
): 1 | 2 | 3 | null {
  const definition = getTransportActionCard(cardId)?.id;
  if (definition === `${prefix}-1`) return 1;
  if (definition === `${prefix}-2`) return 2;
  if (definition === `${prefix}-3`) return 3;
  return null;
}

function addTransportLegalProtection(
  protections: readonly TransportLegalProtection[],
  playerId: string,
  rounds: 1 | 2 | 3,
): readonly TransportLegalProtection[] {
  const existing = protections.find((protection) => protection.playerId === playerId);
  return existing
    ? protections.map((protection) => protection.playerId === playerId
      ? { ...protection, roundsRemaining: protection.roundsRemaining + rounds }
      : protection)
    : [...protections, { playerId, roundsRemaining: rounds }];
}

export function playTransportLegalProtectionCard(
  state: TransportSetupState,
  playerId: string,
  cardId: TransportActionCardInstanceId,
): TransportSetupState {
  requirePlayableTransportActionCard(state, playerId, cardId);
  const rounds = transportLawyerCardDuration(cardId, "legal-protection");
  if (!rounds) throw new Error("That is not a Legal Protection card");
  const retirement = retireTransportActionCard(state, playerId, cardId);
  return validateTransportSetupState({
    ...state,
    ...retirement,
    legalProtections: addTransportLegalProtection(state.legalProtections, playerId, rounds),
    events: [...state.events, {
      type: "action-card-legal-protection-played",
      playerId,
      turnNumber: state.turnNumber,
      cardId,
      rounds,
      reactive: false,
    }],
  });
}

export function playTransportHostileLawyerCard(
  state: TransportSetupState,
  attackerId: string,
  defenderId: string,
  cardId: TransportActionCardInstanceId,
): TransportSetupState {
  requirePlayableTransportActionCard(state, attackerId, cardId);
  if (attackerId === defenderId || !state.players.some(({ id }) => id === defenderId)) {
    throw new Error("Choose another active player for that hostile action");
  }
  if (state.legalProtections.some(({ playerId }) => playerId === defenderId)) {
    throw new Error("That player is currently protected from hostile actions");
  }
  const restriction = transportLawyerCardDuration(cardId, "production-restriction");
  const cease = transportLawyerCardDuration(cardId, "cease-and-desist");
  const kind = restriction ? "production-restriction" as const : cease ? "cease-and-desist" as const : null;
  const duration = restriction ?? cease;
  if (!kind || !duration) throw new Error("That is not a supported hostile lawyer card");
  const retirement = retireTransportActionCard(state, attackerId, cardId);
  const actionId = `${cardId}@${state.turnNumber}`;
  return validateTransportSetupState({
    ...state,
    ...retirement,
    pendingHostileActions: [...state.pendingHostileActions, {
      category: "lawyer",
      id: actionId,
      cardId,
      attackerId,
      defenderId,
      kind,
      duration,
      initiatedTurn: state.turnNumber,
    }],
    events: [...state.events, {
      type: "action-card-hostile-lawyer-played",
      playerId: attackerId,
      turnNumber: state.turnNumber,
      cardId,
      defenderId,
      kind,
      duration,
      actionId,
    }],
  });
}

export function resolveTransportPendingHostileActions(
  state: TransportSetupState,
  defenderId: string,
  legalProtectionCardId: TransportActionCardInstanceId | null = null,
): TransportSetupState {
  const defender = currentTransportPlayer(state);
  if (!defender || defender.id !== defenderId) throw new Error("It is not this player's defense opportunity");
  const pending = state.pendingHostileActions.filter((action) => action.defenderId === defenderId);
  if (pending.length === 0) throw new Error("There are no hostile actions to resolve");
  let players = state.players;
  let retiredActionCards = state.retiredActionCards;
  let legalProtections = state.legalProtections;
  if (legalProtectionCardId) {
    const held = defender.actionCards.find(({ cardId }) => cardId === legalProtectionCardId);
    const rounds = transportLawyerCardDuration(legalProtectionCardId, "legal-protection");
    if (!held || held.drawnTurn >= state.turnNumber || !rounds) {
      throw new Error("Choose an eligible Legal Protection card from the defender's hand");
    }
    players = players.map((player) => player.id === defenderId
      ? { ...player, actionCards: player.actionCards.filter(({ cardId }) => cardId !== legalProtectionCardId) }
      : player);
    retiredActionCards = [...retiredActionCards, legalProtectionCardId];
    legalProtections = addTransportLegalProtection(legalProtections, defenderId, rounds);
  }
  const blocked = legalProtectionCardId !== null;
  const lawyerActions = pending.filter((action): action is TransportPendingLawyerAction => action.category === "lawyer");
  const acquisitionActions = pending.filter((action): action is TransportPendingAcquisitionAction => action.category === "acquisition");
  const ceaseTurns = blocked ? 0 : lawyerActions.filter(({ kind }) => kind === "cease-and-desist")
    .reduce((total, action) => total + action.duration, 0);
  const existingCease = state.ceaseAndDesists.find(({ playerId }) => playerId === defenderId);
  const ceaseAndDesists = ceaseTurns === 0 ? state.ceaseAndDesists
    : existingCease ? state.ceaseAndDesists.map((effect) => effect.playerId === defenderId
      ? { ...effect, turnsRemaining: effect.turnsRemaining + ceaseTurns }
      : effect)
      : [...state.ceaseAndDesists, { playerId: defenderId, turnsRemaining: ceaseTurns }];
  const productionRestrictions = blocked ? state.productionRestrictions : [
    ...state.productionRestrictions,
    ...lawyerActions.filter(({ kind }) => kind === "production-restriction").map((action) => ({
      playerId: defenderId,
      collectionsRemaining: action.duration,
    })),
  ];
  let transferState: TransportSetupState = { ...state, players, retiredActionCards, legalProtections };
  let acquisitionImmunities = [...state.acquisitionImmunities];
  if (blocked) {
    const refunds = new Map<string, number>();
    for (const action of acquisitionActions) if (action.mode === "ordinary") {
      refunds.set(action.attackerId, (refunds.get(action.attackerId) ?? 0) + action.fixedPriceCents);
    }
    transferState = {
      ...transferState,
      players: transferState.players.map((player) => ({
        ...player,
        cashCents: player.cashCents + (refunds.get(player.id) ?? 0),
      })),
    };
  } else {
    for (const action of acquisitionActions) {
      const quote = action.target === "route" ? {
        target: "route" as const,
        mode: action.mode,
        attackerId: action.attackerId,
        defenderId: action.defenderId,
        routeId: action.targetId,
        cardId: action.cardId,
        foothold: action.foothold,
        priceCents: action.fixedPriceCents,
        eligible: true,
        unavailableReasons: [],
      } : {
        target: "facility" as const,
        mode: "corporate-card" as const,
        attackerId: action.attackerId,
        defenderId: action.defenderId,
        facilityId: action.targetId,
        cardId: action.cardId,
        priceCents: 0 as const,
        eligible: true,
        unavailableReasons: [],
      };
      const transfer = planTransportAcquisitionTransfer(transferState, quote, { cashAlreadyReserved: true });
      transferState = {
        ...transferState,
        players: transfer.players,
        routes: transfer.routes,
        distributionCenters: transfer.distributionCenters,
        protectedCells: transfer.protectedCells,
      };
      acquisitionImmunities = acquisitionImmunities.filter((immunity) => immunity.target !== action.target
        || immunity.targetId !== action.targetId);
      acquisitionImmunities.push({
        target: action.target,
        targetId: action.targetId,
        ownerId: action.attackerId,
        expiresAfterRound: state.roundNumber + 3,
      });
    }
  }
  return validateTransportSetupState({
    ...transferState,
    retiredActionCards,
    legalProtections,
    ceaseAndDesists,
    productionRestrictions,
    acquisitionImmunities,
    pendingHostileActions: state.pendingHostileActions.filter((action) => action.defenderId !== defenderId),
    events: [...state.events, {
      type: "pending-hostile-actions-resolved",
      playerId: defenderId,
      turnNumber: state.turnNumber,
      actionIds: pending.map(({ id }) => id),
      blocked,
      legalProtectionCardId,
    }],
  });
}

function releaseAllTransportTradeEscrow(state: TransportSetupState): TransportSetupState {
  if (state.tradeOffers.length === 0) return state;
  return {
    ...state,
    players: state.players.map((player) => state.tradeOffers.filter(({ ownerId }) => ownerId === player.id)
      .reduce((current, { give }) => applyTradeBundleDelta(current, emptyTradeBundle(), give), player)),
    tradeOffers: [],
  };
}

/**
 * Commits an otherwise complete local turn. Passing is explicitly legal; later
 * commands will consume the allowance counters before this boundary.
 */
export function endTransportTurn(state: TransportSetupState, playerId: string): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  assertTransportConstructionCardMayEndTurn(state.activeConstructionCard);
  if (player.routeTiles > TRANSPORT_RULES.routeTileHandCap) throw new Error("Route-tile overflow must be resolved before ending the turn");
  const triggered = applyTransportNaturalEndgame(state, playerId);
  const currentTurnIndex = (triggered.currentTurnIndex + 1) % triggered.turnOrder.length;
  const completesRound = triggered.currentTurnIndex === triggered.turnOrder.length - 1;
  const nextEndgame = completesRound && triggered.endgame?.reason === "countdown"
    ? {
      ...triggered.endgame,
      finalRound: transportCountdownFinalRoundAtBoundary(
        triggered.endgame.initialFinalRound,
        triggered.endgame.secondedPlayerIds.length,
        triggered.roundNumber,
      ),
    }
    : triggered.endgame;
  const boundedFinalRound = Math.min(
    triggered.config.roundCap === "unlimited" ? Number.MAX_SAFE_INTEGER : triggered.config.roundCap,
    nextEndgame?.finalRound ?? Number.MAX_SAFE_INTEGER,
  );
  const reachedConfiguredCap = completesRound && triggered.roundNumber >= boundedFinalRound;
  const facilitiesToRemove = triggered.distributionCenters.filter(({ decommissioning }) => decommissioning
    && (reachedConfiguredCap || (completesRound && triggered.roundNumber + 1 >= decommissioning.removalRound)));
  const settled = facilitiesToRemove.reduce((current, facility) => settleTransportFacilityRemoval(
    current,
    playerId,
    facility.id,
    reachedConfiguredCap ? "final-scoring" : "notice-expired",
  ), triggered);
  const settledTrades = reachedConfiguredCap ? releaseAllTransportTradeEscrow(settled) : settled;
  const next: TransportSetupState = {
    ...settledTrades,
    status: reachedConfiguredCap ? "completed" : "playing",
    endgame: nextEndgame,
    currentTurnIndex,
    roundNumber: reachedConfiguredCap ? triggered.roundNumber : triggered.roundNumber + (currentTurnIndex === 0 ? 1 : 0),
    turnNumber: triggered.turnNumber + 1,
    turnAllowances: createTransportTurnAllowances(),
    activeConstructionCard: null,
    constructionSubsidies: settledTrades.constructionSubsidies.flatMap((subsidy) => subsidy.playerId !== playerId
      ? [subsidy]
      : subsidy.turnsRemaining > 1
        ? [{ ...subsidy, turnsRemaining: (subsidy.turnsRemaining - 1) as 1 | 2 }]
        : []),
    ceaseAndDesists: settledTrades.ceaseAndDesists.flatMap((effect) => effect.playerId !== playerId
      ? [effect]
      : effect.turnsRemaining > 1
        ? [{ ...effect, turnsRemaining: effect.turnsRemaining - 1 }]
        : []),
    events: [...settledTrades.events, { type: "turn-ended", playerId, turnNumber: triggered.turnNumber }],
  };
  return reachedConfiguredCap ? validateTransportSetupState(next) : collectTransportTurnIncome(next, next.turnOrder[next.currentTurnIndex]!);
}

function validateTransportTurnAllowances(value: unknown): TransportTurnAllowances {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Transport turn allowances are invalid");
  const allowance = value as TransportTurnAllowances;
  if (typeof allowance.primaryActionUsed !== "boolean"
    || typeof allowance.regularActionCardPlayed !== "boolean"
    || !Number.isInteger(allowance.constructionPlacements) || allowance.constructionPlacements < 0 || allowance.constructionPlacements > 6
    || !Number.isInteger(allowance.developmentMoves) || allowance.developmentMoves < 0 || allowance.developmentMoves > 6
    || !Number.isInteger(allowance.routeTilesBought) || allowance.routeTilesBought < 0 || allowance.routeTilesBought > 3
    || !Number.isInteger(allowance.routeTilesSold) || allowance.routeTilesSold < 0 || allowance.routeTilesSold > 3
    || !Number.isInteger(allowance.materialsBought) || allowance.materialsBought < 0 || allowance.materialsBought > 24) {
    throw new Error("Transport turn allowances are invalid");
  }
  return allowance;
}

/** Strict boundary for future shared-session persistence and cross-engine fixtures. */
export function validateTransportSetupState(value: unknown): TransportSetupState {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Transport setup state is invalid");
  const state = value as Partial<TransportSetupState>;
  const config = validateTransportMatchConfig(state.config);
  const map = validateTransportMap(state.map);
  if (state.rulesVersion !== TRANSPORT_RULES.version
    || (state.status !== "selecting-villages" && state.status !== "playing" && state.status !== "completed")
    || map.density !== config.density
    || !Number.isInteger(state.tileBankCount) || Number(state.tileBankCount) < 0
    || !Array.isArray(state.actionCardOrder) || !Number.isInteger(state.actionCardDrawCount)
    || !Array.isArray(state.retiredActionCards)
    || !Array.isArray(state.productionBooms)
    || !Array.isArray(state.constructionSubsidies)
    || !Array.isArray(state.legalProtections)
    || !Array.isArray(state.ceaseAndDesists)
    || !Array.isArray(state.productionRestrictions)
    || !Array.isArray(state.pendingHostileActions)
    || !Array.isArray(state.ordinaryAcquisitionPlayerIds)
    || !Array.isArray(state.acquisitionImmunities)
    || !(state.activeConstructionCard === null || (typeof state.activeConstructionCard === "object"
      && !Array.isArray(state.activeConstructionCard)))
    || !Array.isArray(state.tradeOffers)
    || !Array.isArray(state.players) || state.players.length !== config.playerCount
    || !Array.isArray(state.selectionOrder) || !Array.isArray(state.turnOrder)
    || !Number.isInteger(state.selectionIndex) || !Number.isInteger(state.roundNumber)
    || !Number.isInteger(state.turnNumber) || !Number.isInteger(state.currentTurnIndex)
    || !Array.isArray(state.routes) || !Array.isArray(state.crossings) || !Array.isArray(state.cellModes)
    || !Array.isArray(state.cellLevels)
    || !Array.isArray(state.protectedCells)
    || !Array.isArray(state.distributionCenters)
    || !(state.endgame === null || (typeof state.endgame === "object" && !Array.isArray(state.endgame)))
    || !Array.isArray(state.townMilestoneAwards) || !Array.isArray(state.events)) {
    throw new Error("Transport setup state is invalid");
  }
  const townIds = new Set(map.towns.map(({ id }) => id));
  const randomStreams = validateTransportRandomStreams(state.randomStreams);
  const actionCardOrder = TRANSPORT_PRESET_FEATURES[config.preset].actionCards
    ? validateTransportActionCardOrder(state.actionCardOrder)
    : state.actionCardOrder.length === 0 ? [] : (() => { throw new Error("Pioneer play cannot contain an action-card deck"); })();
  const activeConstructionCard = state.activeConstructionCard === null
    ? null
    : validateTransportConstructionCardDraft(state.activeConstructionCard);
  if (Number(state.actionCardDrawCount) < 0 || Number(state.actionCardDrawCount) > actionCardOrder.length
    || state.retiredActionCards.some((cardId) => typeof cardId !== "string" || !getTransportActionCard(cardId))) {
    throw new Error("Transport action-card state is invalid");
  }
  if (!Array.isArray(state.resources) || state.resources.length !== map.terrain.length
    || state.resources.some((resource, index) => (resource !== "wood" && resource !== "stone" && resource !== "iron" && resource !== "food")
      || (map.terrain[index] === "water" && resource !== "food"))) {
    throw new Error("Transport resource layer is invalid");
  }
  const landResourceQuotas = transportResourceQuotas(map.terrain.filter((terrain) => terrain === "land").length);
  for (const resource of ["wood", "stone", "iron", "food"] as const) {
    const actual = state.resources.filter((candidate, index) => map.terrain[index] === "land" && candidate === resource).length;
    if (actual !== landResourceQuotas[resource]) throw new Error("Transport resource layer does not match its fixed quota");
  }
  const players = state.players.map((player) => {
    if (!player || typeof player !== "object" || Array.isArray(player)) throw new Error("Transport setup contains an invalid player");
    const candidate = player as TransportSetupPlayer;
    const materialTotal = candidate.materials && Number.isInteger(candidate.materials.wood)
      && Number.isInteger(candidate.materials.stone) && Number.isInteger(candidate.materials.iron)
      ? candidate.materials.wood + candidate.materials.stone + candidate.materials.iron
      : -1;
    const opponent = candidate.kind === "computer" && candidate.aiOpponentId ? getAiOpponent(candidate.aiOpponentId) : null;
    if (!candidate.id || !candidate.name || (candidate.kind !== "human" && candidate.kind !== "computer")
      || (candidate.kind === "human" ? candidate.aiOpponentId !== null || candidate.aiDifficulty !== null
        : !opponent || opponent.name !== candidate.name || !isAiDifficulty(candidate.aiDifficulty))
      || !(candidate.startingVillageId === null || townIds.has(candidate.startingVillageId))
      || !Number.isSafeInteger(candidate.cashCents)
      || !Number.isInteger(candidate.routeTiles) || candidate.routeTiles < 0
      || materialTotal < 0 || !Number.isInteger(candidate.materialStorage) || candidate.materialStorage < materialTotal
      || !Array.isArray(candidate.actionCards)
      || candidate.actionCards.some((card) => !card || !getTransportActionCard(card.cardId)
        || !Number.isInteger(card.drawnTurn) || card.drawnTurn < 1)
      || !Number.isInteger(candidate.distributionCentersRemaining)
      || candidate.distributionCentersRemaining < 0
      || candidate.distributionCentersRemaining > TRANSPORT_RULES.distributionCenterAllowances) {
      throw new Error("Transport setup contains an invalid player");
    }
    return candidate;
  });
  const playerIds = players.map(({ id }) => id);
  const heldCardIds = players.flatMap(({ actionCards }) => actionCards.map(({ cardId }) => cardId));
  const retiredActionCards = state.retiredActionCards as TransportActionCardInstanceId[];
  const productionBooms = state.productionBooms as TransportProductionBoom[];
  if (productionBooms.some((boom) => !boom || !playerIds.includes(boom.playerId)
    || !retiredActionCards.includes(boom.cardId)
    || !getTransportActionCard(boom.cardId)?.id.startsWith("production-boom-")
    || !Number.isInteger(boom.collectionsRemaining) || boom.collectionsRemaining < 1 || boom.collectionsRemaining > 3)
    || new Set(productionBooms.map(({ cardId }) => cardId)).size !== productionBooms.length) {
    throw new Error("Transport Production Boom state is invalid");
  }
  const constructionSubsidies = state.constructionSubsidies as TransportConstructionSubsidy[];
  if (constructionSubsidies.some((subsidy) => !subsidy || !playerIds.includes(subsidy.playerId)
    || !retiredActionCards.includes(subsidy.cardId)
    || !getTransportActionCard(subsidy.cardId)?.id.startsWith("construction-subsidy-")
    || !Number.isInteger(subsidy.turnsRemaining) || subsidy.turnsRemaining < 1 || subsidy.turnsRemaining > 3)
    || new Set(constructionSubsidies.map(({ cardId }) => cardId)).size !== constructionSubsidies.length) {
    throw new Error("Transport Construction Subsidy state is invalid");
  }
  const legalProtections = state.legalProtections as TransportLegalProtection[];
  const ceaseAndDesists = state.ceaseAndDesists as TransportCeaseAndDesist[];
  const productionRestrictions = state.productionRestrictions as TransportProductionRestriction[];
  const pendingHostileActions = state.pendingHostileActions as TransportPendingHostileAction[];
  const ordinaryAcquisitionPlayerIds = state.ordinaryAcquisitionPlayerIds as string[];
  const acquisitionImmunities = state.acquisitionImmunities as TransportAcquisitionImmunity[];
  if (legalProtections.some((effect) => !effect || !playerIds.includes(effect.playerId)
    || !Number.isInteger(effect.roundsRemaining) || effect.roundsRemaining < 1)
    || new Set(legalProtections.map(({ playerId }) => playerId)).size !== legalProtections.length
    || ceaseAndDesists.some((effect) => !effect || !playerIds.includes(effect.playerId)
      || !Number.isInteger(effect.turnsRemaining) || effect.turnsRemaining < 1)
    || new Set(ceaseAndDesists.map(({ playerId }) => playerId)).size !== ceaseAndDesists.length
    || productionRestrictions.some((effect) => !effect || !playerIds.includes(effect.playerId)
      || !Number.isInteger(effect.collectionsRemaining) || effect.collectionsRemaining < 1 || effect.collectionsRemaining > 3)
    || pendingHostileActions.some((action) => !action || !action.id
      || !playerIds.includes(action.attackerId) || !playerIds.includes(action.defenderId)
      || action.attackerId === action.defenderId || !Number.isInteger(action.initiatedTurn) || action.initiatedTurn < 1
      || (action.category === "lawyer"
        ? !retiredActionCards.includes(action.cardId)
          || (action.kind !== "production-restriction" && action.kind !== "cease-and-desist")
          || !Number.isInteger(action.duration) || action.duration < 1 || action.duration > 3
        : action.category === "acquisition"
          ? (action.mode !== "ordinary" && action.mode !== "hostile-card" && action.mode !== "corporate-card")
            || (action.target !== "route" && action.target !== "facility")
            || !action.targetId || !Number.isSafeInteger(action.fixedPriceCents) || action.fixedPriceCents < 0
            || !action.foothold || (action.foothold.kind !== "town" && action.foothold.kind !== "facility")
            || (action.mode === "ordinary" ? action.cardId !== null : !action.cardId || !retiredActionCards.includes(action.cardId))
          : true))
    || new Set(pendingHostileActions.map(({ id }) => id)).size !== pendingHostileActions.length
    || ordinaryAcquisitionPlayerIds.some((id) => !playerIds.includes(id))
    || new Set(ordinaryAcquisitionPlayerIds).size !== ordinaryAcquisitionPlayerIds.length
    || acquisitionImmunities.some((immunity) => !immunity || (immunity.target !== "route" && immunity.target !== "facility")
      || !immunity.targetId || !playerIds.includes(immunity.ownerId)
      || !Number.isInteger(immunity.expiresAfterRound) || immunity.expiresAfterRound < 1)
    || new Set(acquisitionImmunities.map(({ target, targetId }) => `${target}:${targetId}`)).size !== acquisitionImmunities.length) {
    throw new Error("Transport hostile-action state is invalid");
  }
  const tradeOffers = (state.tradeOffers as TransportTradeOffer[]).map((offer) => {
    if (!offer || typeof offer.id !== "string" || !offer.id || !playerIds.includes(offer.ownerId)
      || !Number.isInteger(offer.version) || offer.version < 1
      || !Number.isInteger(offer.createdTurn) || offer.createdTurn < 1) {
      throw new Error("Transport trade offer state is invalid");
    }
    const give = validateTransportTradeBundle(offer.give);
    const want = validateTransportTradeBundle(offer.want);
    requireNonGiftTransportTrade(give, want);
    return { ...offer, give, want };
  });
  if ((!TRANSPORT_PRESET_FEATURES[config.preset].trading && tradeOffers.length > 0)
    || new Set(tradeOffers.map(({ id }) => id)).size !== tradeOffers.length
    || playerIds.some((playerId) => tradeOffers.filter(({ ownerId }) => ownerId === playerId).length > 3)
    || (state.status === "completed" && tradeOffers.length > 0)) {
    throw new Error("Transport trade offer state is invalid");
  }
  for (const player of players) {
    const reservedMaterials = tradeOffers.filter(({ ownerId }) => ownerId === player.id)
      .reduce((total, { give }) => total + give.wood + give.stone + give.iron, 0);
    if (player.materials.wood + player.materials.stone + player.materials.iron + reservedMaterials > player.materialStorage) {
      throw new Error("Transport trade escrow exceeds material storage");
    }
  }
  const drawnCardIds = actionCardOrder.slice(0, Number(state.actionCardDrawCount));
  if (new Set([...heldCardIds, ...retiredActionCards]).size !== heldCardIds.length + retiredActionCards.length
    || [...heldCardIds, ...retiredActionCards].some((cardId) => !drawnCardIds.includes(cardId))
    || drawnCardIds.some((cardId) => !heldCardIds.includes(cardId) && !retiredActionCards.includes(cardId))) {
    throw new Error("Transport action-card conservation is invalid");
  }
  if (new Set(playerIds).size !== players.length
    || state.selectionOrder.length !== players.length
    || new Set(state.selectionOrder).size !== players.length
    || !state.selectionOrder.every((id) => playerIds.includes(id))) {
    throw new Error("Transport setup contains an invalid player order");
  }
  const selectedVillageIds = players.flatMap(({ startingVillageId }) => startingVillageId ? [startingVillageId] : []);
  if (new Set(selectedVillageIds).size !== selectedVillageIds.length
    || state.selectionIndex !== selectedVillageIds.length
    || state.selectionIndex < 0 || state.selectionIndex > players.length) {
    throw new Error("Transport setup contains invalid starting villages");
  }
  const selectionEvents = state.events.slice(0, state.selectionIndex);
  if (selectionEvents.length !== state.selectionIndex) throw new Error("Transport setup contains invalid events");
  const events: TransportEvent[] = selectionEvents.map((event, index) => {
    if (!event || event.type !== "starting-village-selected"
      || event.playerId !== state.selectionOrder![index]
      || !townIds.has(event.townId)
      || players.find(({ id }) => id === event.playerId)?.startingVillageId !== event.townId) {
      throw new Error("Transport setup contains invalid events");
    }
    return event;
  });
  const gameplayEvents = state.events.slice(state.selectionIndex);
  let expectedTurn = 1;
  let currentBought = 0;
  let currentSold = 0;
  let currentMaterialsBought = 0;
  let currentPlacements = 0;
  let currentDevelopmentMoves = 0;
  let currentPrimaryActionUsed = false;
  let currentRegularActionCardPlayed = false;
  let incomeCollectedForTurn = false;
  let endedTurns = 0;
  let expectedTileBank = TRANSPORT_DENSITY_CONFIG[config.density].tileBankCount;
  const expectedRouteTiles = new Map<string, number>(players.map((player) => [player.id, TRANSPORT_RULES.startingRouteTiles]));
  const expectedCash = new Map<string, number>(players.map((player) => [player.id, TRANSPORT_RULES.startingCashCents]));
  const expectedStone = new Map<string, number>(players.map((player) => [player.id, 0]));
  const expectedIron = new Map<string, number>(players.map((player) => [player.id, 0]));
  const expectedWood = new Map<string, number>(players.map((player) => [player.id, 0]));
  const expectedRoutes = new Map<string, TransportRouteRecord>();
  const expectedCrossings = new Map<string, TransportCompetitorCrossingRecord>();
  const expectedCellModes = new Map<string, TransportCellModeRecord>();
  const expectedCellLevels = new Map<string, TransportCellLevelRecord>();
  const expectedProtectedCells = new Map<string, TransportProtectionRecord>();
  const expectedDistributionCenters = new Map<string, TransportDistributionCenter>();
  const expectedDistributionCentersRemaining = new Map<string, number>(players.map((player) => [
    player.id,
    TRANSPORT_RULES.distributionCenterAllowances,
  ]));
  const expectedActionCards = new Map<string, TransportHeldActionCard[]>(players.map((player) => [player.id, []]));
  let expectedActionCardDrawCount = 0;
  const expectedRetiredActionCards: TransportActionCardInstanceId[] = [];
  let expectedProductionBooms: TransportProductionBoom[] = [];
  let expectedConstructionSubsidies: TransportConstructionSubsidy[] = [];
  let expectedLegalProtections: TransportLegalProtection[] = [];
  let expectedCeaseAndDesists: TransportCeaseAndDesist[] = [];
  let expectedProductionRestrictions: TransportProductionRestriction[] = [];
  let expectedPendingHostileActions: TransportPendingHostileAction[] = [];
  const expectedOrdinaryAcquisitionPlayerIds: string[] = [];
  let expectedAcquisitionImmunities: TransportAcquisitionImmunity[] = [];
  let expectedActiveConstructionCard: TransportConstructionCardDraft | null = null;
  const expectedTradeOffers = new Map<string, TransportTradeOffer>();
  let expectedTradeOfferCreateCount = 0;
  const subsidizedCashCost = (playerId: string, ordinaryCashCostCents: number) => transportSubsidizedCashCost(
    { constructionSubsidies: expectedConstructionSubsidies },
    playerId,
    ordinaryCashCostCents,
  );
  const settleExpectedMaterialOverflowFor = (playerId: string) => {
    const storage = transportMaterialStorageFor(
      playerId,
      [...expectedRoutes.values()],
      [...expectedDistributionCenters.values()],
    );
    const overflow = resolveTransportMaterialOverflow({
      wood: expectedWood.get(playerId)!,
      stone: expectedStone.get(playerId)!,
      iron: expectedIron.get(playerId)!,
    }, storage);
    expectedWood.set(playerId, overflow.materials.wood);
    expectedStone.set(playerId, overflow.materials.stone);
    expectedIron.set(playerId, overflow.materials.iron);
    const overflowUnits = overflow.overflowSold.wood + overflow.overflowSold.stone + overflow.overflowSold.iron;
    expectedCash.set(playerId, expectedCash.get(playerId)! + overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents);
  };
  const expectedTownMilestoneAwards: TransportTownMilestoneAward[] = [];
  let expectedEndgame: TransportEndgameState | null = null;
  const replayStateSnapshot = (): TransportSetupState => ({
    rulesVersion: TRANSPORT_RULES.version,
    status: "playing",
    config,
    map,
    resources: state.resources!,
    randomStreams,
    tileBankCount: expectedTileBank,
    actionCardOrder,
    actionCardDrawCount: expectedActionCardDrawCount,
    retiredActionCards: expectedRetiredActionCards,
    productionBooms: expectedProductionBooms,
    constructionSubsidies: expectedConstructionSubsidies,
    legalProtections: expectedLegalProtections,
    ceaseAndDesists: expectedCeaseAndDesists,
    productionRestrictions: expectedProductionRestrictions,
    pendingHostileActions: expectedPendingHostileActions,
    ordinaryAcquisitionPlayerIds: expectedOrdinaryAcquisitionPlayerIds,
    acquisitionImmunities: expectedAcquisitionImmunities,
    activeConstructionCard: expectedActiveConstructionCard,
    tradeOffers: [...expectedTradeOffers.values()],
    players: players.map((player) => ({
      ...player,
      cashCents: expectedCash.get(player.id)!,
      routeTiles: expectedRouteTiles.get(player.id)!,
      materials: {
        wood: expectedWood.get(player.id)!,
        stone: expectedStone.get(player.id)!,
        iron: expectedIron.get(player.id)!,
      },
      materialStorage: transportMaterialStorageFor(
        player.id,
        [...expectedRoutes.values()],
        [...expectedDistributionCenters.values()],
      ),
      actionCards: expectedActionCards.get(player.id)!,
    })),
    selectionOrder: state.selectionOrder!,
    selectionIndex: state.selectionIndex!,
    turnOrder: state.turnOrder!,
    roundNumber: 1 + Math.floor(endedTurns / players.length),
    turnNumber: expectedTurn,
    currentTurnIndex: (expectedTurn - 1) % players.length,
    turnAllowances: {
      ...createTransportTurnAllowances(),
      primaryActionUsed: currentPrimaryActionUsed,
      constructionPlacements: currentPlacements,
      developmentMoves: currentDevelopmentMoves,
      routeTilesBought: currentBought,
      routeTilesSold: currentSold,
      materialsBought: currentMaterialsBought,
      regularActionCardPlayed: currentRegularActionCardPlayed,
    },
    routes: [...expectedRoutes.values()],
    crossings: [...expectedCrossings.values()],
    cellModes: [...expectedCellModes.values()],
    cellLevels: [...expectedCellLevels.values()],
    protectedCells: [...expectedProtectedCells.values()],
    distributionCenters: [...expectedDistributionCenters.values()],
    endgame: expectedEndgame,
    townMilestoneAwards: expectedTownMilestoneAwards,
    events,
  });
  for (const event of gameplayEvents) {
    const expectedPlayerId = state.turnOrder[(expectedTurn - 1) % players.length];
    if (!event || event.playerId !== expectedPlayerId || event.turnNumber !== expectedTurn) {
      throw new Error("Transport setup contains invalid turn events");
    }
    if (event.type === "turn-income-collected") {
      if (incomeCollectedForTurn) throw new Error("Transport turn income may be collected only once");
      const replayPlayers = players.map((player) => ({
        ...player,
        cashCents: expectedCash.get(player.id)!,
        routeTiles: expectedRouteTiles.get(player.id)!,
        materials: { wood: expectedWood.get(player.id)!, stone: expectedStone.get(player.id)!, iron: expectedIron.get(player.id)! },
        materialStorage: transportMaterialStorageFor(
          player.id,
          [...expectedRoutes.values()],
          [...expectedDistributionCenters.values()],
        ),
      }));
      const expectedIncome = calculateTransportTurnIncome({
        rulesVersion: TRANSPORT_RULES.version,
        status: "playing",
        config,
        map,
        resources: state.resources,
        randomStreams,
        tileBankCount: expectedTileBank,
        actionCardOrder,
        actionCardDrawCount: expectedActionCardDrawCount,
        retiredActionCards: expectedRetiredActionCards,
        productionBooms: expectedProductionBooms,
        constructionSubsidies: expectedConstructionSubsidies,
        legalProtections: expectedLegalProtections,
        ceaseAndDesists: expectedCeaseAndDesists,
        productionRestrictions: expectedProductionRestrictions,
        pendingHostileActions: expectedPendingHostileActions,
        ordinaryAcquisitionPlayerIds: expectedOrdinaryAcquisitionPlayerIds,
        acquisitionImmunities: expectedAcquisitionImmunities,
        activeConstructionCard: expectedActiveConstructionCard,
        tradeOffers: [...expectedTradeOffers.values()],
        players: replayPlayers,
        selectionOrder: state.selectionOrder,
        selectionIndex: state.selectionIndex,
        turnOrder: state.turnOrder,
        roundNumber: 1,
        turnNumber: expectedTurn,
        currentTurnIndex: (expectedTurn - 1) % players.length,
        turnAllowances: createTransportTurnAllowances(),
        routes: [...expectedRoutes.values()],
        crossings: [...expectedCrossings.values()],
        cellModes: [...expectedCellModes.values()],
        cellLevels: [...expectedCellLevels.values()],
        protectedCells: [...expectedProtectedCells.values()],
        distributionCenters: [...expectedDistributionCenters.values()],
        endgame: expectedEndgame,
        townMilestoneAwards: expectedTownMilestoneAwards,
        events: [],
      }, event.playerId);
      if (event.routeRevenueCents !== expectedIncome.routeRevenueCents
        || event.facilityRevenueCents !== expectedIncome.facilityRevenueCents
        || event.sharedAccessRevenueCents !== expectedIncome.sharedAccessRevenueCents
        || event.maintenanceCents !== expectedIncome.maintenanceCents
        || event.foodCashCents !== expectedIncome.foodCashCents
        || event.overflowCashCents !== expectedIncome.overflowCashCents
        || JSON.stringify(event.materialsProduced) !== JSON.stringify(expectedIncome.materialsProduced)
        || JSON.stringify(event.overflowSold) !== JSON.stringify(expectedIncome.overflowSold)
        || JSON.stringify(event.sharedAccessCounters) !== JSON.stringify(expectedIncome.sharedAccessCounters)) {
        throw new Error("Transport turn income does not match the current operational network");
      }
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! + event.routeRevenueCents
        + event.facilityRevenueCents + event.sharedAccessRevenueCents
        + event.foodCashCents + event.overflowCashCents - event.maintenanceCents);
      expectedWood.set(event.playerId, expectedIncome.resultingMaterials.wood);
      expectedStone.set(event.playerId, expectedIncome.resultingMaterials.stone);
      expectedIron.set(event.playerId, expectedIncome.resultingMaterials.iron);
      for (const counter of expectedIncome.sharedAccessCounters) {
        const facility = expectedDistributionCenters.get(counter.facilityId)!;
        expectedDistributionCenters.set(counter.facilityId, { ...facility, sharedResourceTurnCount: counter.count });
      }
      expectedProductionBooms = expectedProductionBooms.flatMap((boom) => boom.playerId !== event.playerId
        ? [boom]
        : boom.collectionsRemaining > 1
          ? [{ ...boom, collectionsRemaining: (boom.collectionsRemaining - 1) as 1 | 2 }]
          : []);
      expectedProductionRestrictions = expectedProductionRestrictions.flatMap((restriction) => restriction.playerId !== event.playerId
        ? [restriction]
        : restriction.collectionsRemaining > 1
          ? [{ ...restriction, collectionsRemaining: (restriction.collectionsRemaining - 1) as 1 | 2 }]
          : []);
      expectedLegalProtections = expectedLegalProtections.flatMap((protection) => protection.playerId !== event.playerId
        ? [protection]
        : protection.roundsRemaining > 1
          ? [{ ...protection, roundsRemaining: protection.roundsRemaining - 1 }]
          : []);
      incomeCollectedForTurn = true;
    } else if (!incomeCollectedForTurn) {
      throw new Error("Transport turn actions require availability income first");
    } else if (expectedPendingHostileActions.some(({ defenderId }) => defenderId === event.playerId)
      && event.type !== "pending-hostile-actions-resolved") {
      throw new Error("Transport pending hostile actions must resolve before regular actions");
    } else if (event.type === "route-tiles-bought" || event.type === "route-tiles-sold") {
      if (!Number.isInteger(event.quantity) || event.quantity <= 0) throw new Error("Transport setup contains invalid inventory events");
      if (event.type === "route-tiles-bought") {
        currentBought += event.quantity;
        expectedTileBank -= event.quantity;
        expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! + event.quantity);
        expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.quantity * TRANSPORT_RULES.routeTilePurchaseCents);
      } else {
        if (expectedEndgame) throw new Error("Transport route tiles cannot be sold after endgame is triggered");
        currentSold += event.quantity;
        expectedTileBank += event.quantity;
        expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! - event.quantity);
        expectedCash.set(event.playerId, expectedCash.get(event.playerId)! + event.quantity * TRANSPORT_RULES.routeTileSaleCents);
      }
      if (currentBought > TRANSPORT_RULES.routeTileBuyLimit || currentSold > TRANSPORT_RULES.routeTileSellLimit) {
        throw new Error("Transport setup exceeds per-turn inventory allowances");
      }
    } else if (event.type === "materials-bought" || event.type === "materials-sold") {
      if (!TRANSPORT_PRESET_FEATURES[config.preset].resources || !Number.isInteger(event.quantity) || event.quantity <= 0
        || (event.material !== "wood" && event.material !== "stone" && event.material !== "iron")) {
        throw new Error("Transport setup contains invalid material events");
      }
      const expectedMaterials = event.material === "wood" ? expectedWood : event.material === "stone" ? expectedStone : expectedIron;
      if (event.type === "materials-bought") {
        currentMaterialsBought += event.quantity;
        expectedMaterials.set(event.playerId, expectedMaterials.get(event.playerId)! + event.quantity);
        expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.quantity * TRANSPORT_RULES.materialPurchaseCents);
      } else {
        expectedMaterials.set(event.playerId, expectedMaterials.get(event.playerId)! - event.quantity);
        expectedCash.set(event.playerId, expectedCash.get(event.playerId)! + event.quantity * TRANSPORT_RULES.materialSaleCents);
      }
      const reserved = [...expectedTradeOffers.values()].filter(({ ownerId }) => ownerId === event.playerId)
        .reduce((total, { give }) => total + give.wood + give.stone + give.iron, 0);
      const stored = expectedWood.get(event.playerId)! + expectedStone.get(event.playerId)! + expectedIron.get(event.playerId)! + reserved;
      const expectedStorage = transportMaterialStorageFor(
        event.playerId,
        [...expectedRoutes.values()],
        [...expectedDistributionCenters.values()],
      );
      if (currentMaterialsBought > TRANSPORT_RULES.materialBuyLimit || stored < 0 || stored > expectedStorage) {
        throw new Error("Transport setup exceeds material bank or storage allowances");
      }
    } else if (event.type === "trade-offer-created") {
      const offer = event.offer;
      const give = validateTransportTradeBundle(offer?.give);
      const want = validateTransportTradeBundle(offer?.want);
      requireNonGiftTransportTrade(give, want);
      const activeOffers = [...expectedTradeOffers.values()].filter(({ ownerId }) => ownerId === event.playerId);
      expectedTradeOfferCreateCount += 1;
      if (!TRANSPORT_PRESET_FEATURES[config.preset].trading || activeOffers.length >= 3
        || offer.id !== `trade-${expectedTradeOfferCreateCount}` || offer.version !== 1
        || offer.ownerId !== event.playerId || offer.createdTurn !== expectedTurn
        || expectedCash.get(event.playerId)! < give.cashCents
        || expectedWood.get(event.playerId)! < give.wood
        || expectedStone.get(event.playerId)! < give.stone
        || expectedIron.get(event.playerId)! < give.iron) {
        throw new Error("Transport setup contains an invalid trade-offer creation");
      }
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - give.cashCents);
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! - give.wood);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - give.stone);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - give.iron);
      expectedTradeOffers.set(offer.id, { ...offer, give, want });
    } else if (event.type === "trade-offer-modified") {
      const existing = expectedTradeOffers.get(event.offer?.id);
      const give = validateTransportTradeBundle(event.offer?.give);
      const want = validateTransportTradeBundle(event.offer?.want);
      requireNonGiftTransportTrade(give, want);
      if (!existing || existing.ownerId !== event.playerId || event.previousVersion !== existing.version
        || event.offer.version !== existing.version + 1 || event.offer.ownerId !== existing.ownerId
        || event.offer.createdTurn !== existing.createdTurn
        || expectedCash.get(event.playerId)! + existing.give.cashCents < give.cashCents
        || expectedWood.get(event.playerId)! + existing.give.wood < give.wood
        || expectedStone.get(event.playerId)! + existing.give.stone < give.stone
        || expectedIron.get(event.playerId)! + existing.give.iron < give.iron) {
        throw new Error("Transport setup contains an invalid trade-offer modification");
      }
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! + existing.give.cashCents - give.cashCents);
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! + existing.give.wood - give.wood);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! + existing.give.stone - give.stone);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! + existing.give.iron - give.iron);
      expectedTradeOffers.set(existing.id, { ...event.offer, give, want });
    } else if (event.type === "trade-offer-withdrawn") {
      const offer = expectedTradeOffers.get(event.offerId);
      if (!offer || offer.ownerId !== event.playerId || offer.version !== event.version) {
        throw new Error("Transport setup contains an invalid trade-offer withdrawal");
      }
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! + offer.give.cashCents);
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! + offer.give.wood);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! + offer.give.stone);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! + offer.give.iron);
      expectedTradeOffers.delete(event.offerId);
    } else if (event.type === "trade-offer-accepted") {
      const offer = expectedTradeOffers.get(event.offerId);
      const give = validateTransportTradeBundle(event.give);
      const want = validateTransportTradeBundle(event.want);
      const reservedMaterials = (playerId: string, excludingOfferId: string | null = null) => [...expectedTradeOffers.values()]
        .filter((candidate) => candidate.ownerId === playerId && candidate.id !== excludingOfferId)
        .reduce((total, candidate) => total + candidate.give.wood + candidate.give.stone + candidate.give.iron, 0);
      const ownerStorage = transportMaterialStorageFor(event.ownerId, [...expectedRoutes.values()], [...expectedDistributionCenters.values()]);
      const acceptorStorage = transportMaterialStorageFor(event.playerId, [...expectedRoutes.values()], [...expectedDistributionCenters.values()]);
      const ownerMaterials = expectedWood.get(event.ownerId)! + expectedStone.get(event.ownerId)! + expectedIron.get(event.ownerId)!
        + want.wood + want.stone + want.iron + reservedMaterials(event.ownerId, event.offerId);
      const acceptorMaterials = expectedWood.get(event.playerId)! + expectedStone.get(event.playerId)! + expectedIron.get(event.playerId)!
        - want.wood - want.stone - want.iron + give.wood + give.stone + give.iron + reservedMaterials(event.playerId);
      if (!offer || offer.ownerId !== event.ownerId || event.playerId === event.ownerId || offer.version !== event.version
        || JSON.stringify(give) !== JSON.stringify(offer.give) || JSON.stringify(want) !== JSON.stringify(offer.want)
        || expectedCash.get(event.playerId)! < want.cashCents
        || expectedWood.get(event.playerId)! < want.wood || expectedStone.get(event.playerId)! < want.stone
        || expectedIron.get(event.playerId)! < want.iron
        || ownerMaterials > ownerStorage || acceptorMaterials > acceptorStorage) {
        throw new Error("Transport setup contains an invalid trade-offer acceptance");
      }
      expectedCash.set(event.ownerId, expectedCash.get(event.ownerId)! + want.cashCents);
      expectedWood.set(event.ownerId, expectedWood.get(event.ownerId)! + want.wood);
      expectedStone.set(event.ownerId, expectedStone.get(event.ownerId)! + want.stone);
      expectedIron.set(event.ownerId, expectedIron.get(event.ownerId)! + want.iron);
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - want.cashCents + give.cashCents);
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! - want.wood + give.wood);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - want.stone + give.stone);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - want.iron + give.iron);
      expectedTradeOffers.delete(event.offerId);
    } else if (event.type === "action-card-drawn") {
      const expectedCardId = actionCardOrder[expectedActionCardDrawCount];
      const hand = expectedActionCards.get(event.playerId)!;
      if (!TRANSPORT_PRESET_FEATURES[config.preset].actionCards || currentPrimaryActionUsed
        || hand.length >= 3 || !expectedCardId || event.cardId !== expectedCardId) {
        throw new Error("Transport action-card draw does not match the private deck");
      }
      expectedActionCards.set(event.playerId, [...hand, { cardId: event.cardId, drawnTurn: expectedTurn }]);
      expectedActionCardDrawCount += 1;
      currentPrimaryActionUsed = true;
    } else if (event.type === "action-card-railway-conversion-played"
      || event.type === "action-card-route-security-played") {
      const hand = expectedActionCards.get(event.playerId)!;
      const held = hand.find(({ cardId }) => cardId === event.cardId);
      const definition = getTransportActionCard(event.cardId);
      const route = expectedRoutes.get(event.routeId);
      if (currentRegularActionCardPlayed || !held || held.drawnTurn >= expectedTurn
        || !route || route.ownerId !== event.playerId || route.status !== "operational") {
        throw new Error("Transport action-card play is invalid");
      }
      if (event.type === "action-card-railway-conversion-played") {
        const expectedCells = route.mode === "shipping" ? [] : route.cells.filter((cell) => {
          const record = expectedCellModes.get(`${route.id}@${cell.x},${cell.y}`);
          return record?.mode !== "rail";
        });
        if (definition?.id !== "railway-conversion" || expectedCells.length === 0
          || JSON.stringify(event.cells) !== JSON.stringify(expectedCells)) {
          throw new Error("Transport Railway Conversion card does not match its route");
        }
        for (const cell of expectedCells) expectedCellModes.set(`${route.id}@${cell.x},${cell.y}`, {
          routeId: route.id, cell, mode: "rail",
        });
      } else {
        const limit = definition?.id === "route-security-6" ? 6 : definition?.id === "route-security-9" ? 9 : 0;
        const expectedCells = route.cells.filter((cell) => !expectedProtectedCells.has(`${route.id}@${cell.x},${cell.y}`));
        if (!limit || expectedCells.length === 0 || expectedCells.length > limit
          || JSON.stringify(event.cells) !== JSON.stringify(expectedCells)) {
          throw new Error("Transport Route Security card does not match its route");
        }
        for (const cell of expectedCells) expectedProtectedCells.set(`${route.id}@${cell.x},${cell.y}`, { routeId: route.id, cell });
      }
      expectedActionCards.set(event.playerId, hand.filter(({ cardId }) => cardId !== event.cardId));
      expectedRetiredActionCards.push(event.cardId);
      currentRegularActionCardPlayed = true;
    } else if (event.type === "action-card-production-boom-played") {
      const hand = expectedActionCards.get(event.playerId)!;
      const held = hand.find(({ cardId }) => cardId === event.cardId);
      const definitionId = getTransportActionCard(event.cardId)?.id;
      const collections = definitionId === "production-boom-1" ? 1
        : definitionId === "production-boom-2" ? 2
          : definitionId === "production-boom-3" ? 3 : 0;
      if (currentRegularActionCardPlayed || !held || held.drawnTurn >= expectedTurn
        || !collections || event.collections !== collections) {
        throw new Error("Transport Production Boom card play is invalid");
      }
      expectedActionCards.set(event.playerId, hand.filter(({ cardId }) => cardId !== event.cardId));
      expectedRetiredActionCards.push(event.cardId);
      expectedProductionBooms.push({ cardId: event.cardId, playerId: event.playerId, collectionsRemaining: collections });
      currentRegularActionCardPlayed = true;
    } else if (event.type === "action-card-construction-subsidy-played") {
      const hand = expectedActionCards.get(event.playerId)!;
      const held = hand.find(({ cardId }) => cardId === event.cardId);
      const definitionId = getTransportActionCard(event.cardId)?.id;
      const turns = definitionId === "construction-subsidy-1" ? 1
        : definitionId === "construction-subsidy-2" ? 2
          : definitionId === "construction-subsidy-3" ? 3 : 0;
      if (currentRegularActionCardPlayed || !held || held.drawnTurn >= expectedTurn
        || !turns || event.turns !== turns) {
        throw new Error("Transport Construction Subsidy card play is invalid");
      }
      expectedActionCards.set(event.playerId, hand.filter(({ cardId }) => cardId !== event.cardId));
      expectedRetiredActionCards.push(event.cardId);
      expectedConstructionSubsidies.push({ cardId: event.cardId, playerId: event.playerId, turnsRemaining: turns });
      currentRegularActionCardPlayed = true;
    } else if (event.type === "action-card-construction-played") {
      const hand = expectedActionCards.get(event.playerId)!;
      const held = hand.find(({ cardId }) => cardId === event.cardId);
      if (currentRegularActionCardPlayed || expectedActiveConstructionCard || !held || held.drawnTurn >= expectedTurn) {
        throw new Error("Transport construction-card play is invalid");
      }
      const draft = createTransportConstructionCardDraft(event.cardId, event.playerId, expectedTurn);
      if (event.placementLimit !== draft.placementLimit) throw new Error("Transport construction-card limit is invalid");
      expectedActionCards.set(event.playerId, hand.filter(({ cardId }) => cardId !== event.cardId));
      expectedRetiredActionCards.push(event.cardId);
      expectedActiveConstructionCard = draft;
      currentRegularActionCardPlayed = true;
    } else if (event.type === "action-card-legal-protection-played") {
      const hand = expectedActionCards.get(event.playerId)!;
      const held = hand.find(({ cardId }) => cardId === event.cardId);
      const rounds = transportLawyerCardDuration(event.cardId, "legal-protection");
      if (event.reactive || currentRegularActionCardPlayed || !held || held.drawnTurn >= expectedTurn
        || !rounds || event.rounds !== rounds) {
        throw new Error("Transport proactive Legal Protection play is invalid");
      }
      expectedActionCards.set(event.playerId, hand.filter(({ cardId }) => cardId !== event.cardId));
      expectedRetiredActionCards.push(event.cardId);
      expectedLegalProtections = [...addTransportLegalProtection(expectedLegalProtections, event.playerId, rounds)];
      currentRegularActionCardPlayed = true;
    } else if (event.type === "action-card-hostile-lawyer-played") {
      const hand = expectedActionCards.get(event.playerId)!;
      const held = hand.find(({ cardId }) => cardId === event.cardId);
      const restriction = transportLawyerCardDuration(event.cardId, "production-restriction");
      const cease = transportLawyerCardDuration(event.cardId, "cease-and-desist");
      const kind = restriction ? "production-restriction" as const : cease ? "cease-and-desist" as const : null;
      const duration = restriction ?? cease;
      if (currentRegularActionCardPlayed || !held || held.drawnTurn >= expectedTurn || !kind || !duration
        || event.defenderId === event.playerId || !playerIds.includes(event.defenderId)
        || expectedLegalProtections.some(({ playerId }) => playerId === event.defenderId)
        || event.kind !== kind || event.duration !== duration || event.actionId !== `${event.cardId}@${expectedTurn}`) {
        throw new Error("Transport hostile lawyer-card play is invalid");
      }
      expectedActionCards.set(event.playerId, hand.filter(({ cardId }) => cardId !== event.cardId));
      expectedRetiredActionCards.push(event.cardId);
      expectedPendingHostileActions.push({
        category: "lawyer",
        id: event.actionId,
        cardId: event.cardId,
        attackerId: event.playerId,
        defenderId: event.defenderId,
        kind,
        duration,
        initiatedTurn: expectedTurn,
      });
      currentRegularActionCardPlayed = true;
    } else if (event.type === "acquisition-initiated") {
      const snapshot = replayStateSnapshot();
      const context = transportAcquisitionContextFromState(snapshot);
      const quote = event.target === "route"
        ? quoteTransportRouteAcquisitions(snapshot, event.playerId, event.mode, context)
          .find(({ routeId }) => routeId === event.targetId)
        : event.mode === "corporate-card"
          ? quoteTransportFacilityAcquisitions(snapshot, event.playerId, context)
            .find(({ facilityId }) => facilityId === event.targetId)
          : null;
      const expectedActionId = `${event.mode}:${event.target}:${event.targetId}@${expectedTurn}`;
      if (!quote || !quote.eligible || event.actionId !== expectedActionId
        || event.defenderId !== quote.defenderId || event.cardId !== quote.cardId
        || event.fixedPriceCents !== quote.priceCents
        || JSON.stringify(event.foothold) !== JSON.stringify(quote.target === "route"
          ? quote.foothold
          : { kind: "facility", id: quote.facilityId })) {
        throw new Error("Transport acquisition initiation is invalid");
      }
      if (event.mode === "ordinary") {
        expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.fixedPriceCents);
        expectedOrdinaryAcquisitionPlayerIds.push(event.playerId);
        currentPrimaryActionUsed = true;
      } else {
        const hand = expectedActionCards.get(event.playerId)!;
        expectedActionCards.set(event.playerId, hand.filter(({ cardId }) => cardId !== event.cardId));
        expectedRetiredActionCards.push(event.cardId!);
        currentRegularActionCardPlayed = true;
      }
      expectedPendingHostileActions.push({
        category: "acquisition",
        id: event.actionId,
        cardId: event.cardId,
        attackerId: event.playerId,
        defenderId: event.defenderId,
        mode: event.mode,
        target: event.target,
        targetId: event.targetId,
        fixedPriceCents: event.fixedPriceCents,
        foothold: event.foothold,
        initiatedTurn: expectedTurn,
      });
    } else if (event.type === "pending-hostile-actions-resolved") {
      const pending = expectedPendingHostileActions.filter(({ defenderId }) => defenderId === event.playerId);
      if (pending.length === 0 || JSON.stringify(event.actionIds) !== JSON.stringify(pending.map(({ id }) => id))
        || event.blocked !== (event.legalProtectionCardId !== null)) {
        throw new Error("Transport hostile-action resolution is invalid");
      }
      if (event.legalProtectionCardId) {
        const hand = expectedActionCards.get(event.playerId)!;
        const held = hand.find(({ cardId }) => cardId === event.legalProtectionCardId);
        const rounds = transportLawyerCardDuration(event.legalProtectionCardId, "legal-protection");
        if (!held || held.drawnTurn >= expectedTurn || !rounds) {
          throw new Error("Transport reactive Legal Protection play is invalid");
        }
        expectedActionCards.set(event.playerId, hand.filter(({ cardId }) => cardId !== event.legalProtectionCardId));
        expectedRetiredActionCards.push(event.legalProtectionCardId);
        expectedLegalProtections = [...addTransportLegalProtection(expectedLegalProtections, event.playerId, rounds)];
      }
      const lawyerActions = pending.filter((action): action is TransportPendingLawyerAction => action.category === "lawyer");
      const acquisitionActions = pending.filter((action): action is TransportPendingAcquisitionAction => action.category === "acquisition");
      if (event.blocked) {
        for (const action of acquisitionActions) if (action.mode === "ordinary") {
          expectedCash.set(action.attackerId, expectedCash.get(action.attackerId)! + action.fixedPriceCents);
        }
      } else {
        const ceaseTurns = lawyerActions.filter(({ kind }) => kind === "cease-and-desist").reduce((total, action) => total + action.duration, 0);
        if (ceaseTurns > 0) {
          const existing = expectedCeaseAndDesists.find(({ playerId }) => playerId === event.playerId);
          expectedCeaseAndDesists = existing
            ? expectedCeaseAndDesists.map((effect) => effect.playerId === event.playerId
              ? { ...effect, turnsRemaining: effect.turnsRemaining + ceaseTurns }
              : effect)
            : [...expectedCeaseAndDesists, { playerId: event.playerId, turnsRemaining: ceaseTurns }];
        }
        expectedProductionRestrictions.push(...lawyerActions.filter(({ kind }) => kind === "production-restriction").map((action) => ({
          playerId: event.playerId,
          collectionsRemaining: action.duration,
        })));
        for (const action of acquisitionActions) {
          if (action.target === "route") {
            const route = expectedRoutes.get(action.targetId);
            if (!route || route.ownerId !== action.defenderId) throw new Error("Transport pending route acquisition is invalid");
            expectedRoutes.set(route.id, { ...route, ownerId: action.attackerId });
            for (const [key, record] of expectedProtectedCells) if (record.routeId === route.id) expectedProtectedCells.delete(key);
            if (action.mode === "ordinary") {
              expectedCash.set(action.defenderId, expectedCash.get(action.defenderId)! + action.fixedPriceCents);
            }
            settleExpectedMaterialOverflowFor(action.attackerId);
            settleExpectedMaterialOverflowFor(action.defenderId);
          } else {
            const facility = expectedDistributionCenters.get(action.targetId);
            if (!facility || facility.ownerId !== action.defenderId || action.mode !== "corporate-card") {
              throw new Error("Transport pending facility acquisition is invalid");
            }
            expectedDistributionCenters.set(facility.id, { ...facility, ownerId: action.attackerId, decommissioning: null });
            settleExpectedMaterialOverflowFor(action.attackerId);
            settleExpectedMaterialOverflowFor(action.defenderId);
          }
          expectedAcquisitionImmunities = expectedAcquisitionImmunities.filter((immunity) => immunity.target !== action.target
            || immunity.targetId !== action.targetId);
          expectedAcquisitionImmunities.push({
            target: action.target,
            targetId: action.targetId,
            ownerId: action.attackerId,
            expiresAfterRound: 1 + Math.floor((expectedTurn - 1) / players.length) + 3,
          });
        }
      }
      expectedPendingHostileActions = expectedPendingHostileActions.filter(({ defenderId }) => defenderId !== event.playerId);
    } else if (event.type === "shipping-cell-placed") {
      const route = validateTransportRouteRecord(event.route);
      const routesBeforeEvent = [...expectedRoutes.values()];
      const resourcesEnabled = TRANSPORT_PRESET_FEATURES[config.preset].resources;
      const expectedWoodCost = resourcesEnabled ? TRANSPORT_RULES.shippingPlacementWood : 0;
      const expectedIronCost = resourcesEnabled ? TRANSPORT_RULES.shippingPlacementIron : 0;
      const cardPlacement = event.allowanceSource === "card";
      if (route.ownerId !== event.playerId || route.mode !== "shipping"
        || (event.allowanceSource !== "normal" && !cardPlacement)
        || (cardPlacement
          ? !expectedActiveConstructionCard || expectedActiveConstructionCard.playerId !== event.playerId
            || expectedActiveConstructionCard.placementsUsed >= expectedActiveConstructionCard.placementLimit
          : currentPlacements >= TRANSPORT_RULES.maximumConstructionPlacements)) {
        throw new Error("Transport setup contains invalid shipping events");
      }
      if (!cardPlacement) currentPlacements += 1;
      if (!cardPlacement) currentPrimaryActionUsed = true;
      const expectedPlacementFee = !cardPlacement && currentPlacements > TRANSPORT_RULES.freeConstructionPlacements
        ? TRANSPORT_RULES.additionalPlacementCents : 0;
      const expectedShippingCash = subsidizedCashCost(event.playerId, TRANSPORT_RULES.shippingPlacementCashCents);
      if (event.placementFeeCents !== expectedPlacementFee
        || event.shippingCashCostCents !== expectedShippingCash
        || event.woodCost !== expectedWoodCost || event.ironCost !== expectedIronCost
        || expectedRouteTiles.get(event.playerId)! < 1
        || expectedCash.get(event.playerId)! < event.placementFeeCents + event.shippingCashCostCents
        || expectedWood.get(event.playerId)! < event.woodCost || expectedIron.get(event.playerId)! < event.ironCost) {
        throw new Error("Transport shipping cost does not match its placement allowance");
      }
      const previous = expectedRoutes.get(route.id);
      if (!Array.isArray(event.absorbedRouteIds)
        || event.absorbedRouteIds.some((id: unknown) => typeof id !== "string")) {
        throw new Error("Transport shipping event contains invalid route lineage");
      }
      const absorbedRouteIds: readonly string[] = event.absorbedRouteIds;
      if (new Set(absorbedRouteIds).size !== absorbedRouteIds.length
        || absorbedRouteIds.includes(route.id) || absorbedRouteIds.length > 1) {
        throw new Error("Transport shipping event contains invalid route lineage");
      }
      const absorbedRoutes = absorbedRouteIds.map((id) => expectedRoutes.get(id));
      const sourceRoutes = [previous, ...absorbedRoutes].filter((candidate): candidate is TransportRouteRecord => Boolean(candidate));
      const sourceCells = sourceRoutes.flatMap(({ cells }) => cells);
      if ((previous && (previous.ownerId !== route.ownerId || previous.mode !== "shipping" || previous.status !== "unfinished"))
        || absorbedRouteIds.some((_, index) => !absorbedRoutes[index] || absorbedRoutes[index]!.ownerId !== route.ownerId
          || absorbedRoutes[index]!.mode !== "shipping" || absorbedRoutes[index]!.status !== "unfinished")
        || route.cells.length !== sourceCells.length + 1
        || sourceCells.some((cell) => !route.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y))
        || (!previous && (absorbedRouteIds.length > 0 || route.cells.length !== 1))) {
        throw new Error("Transport shipping event does not extend exactly one water cell");
      }
      if (absorbedRoutes.length === 1 && (route.destination?.id !== absorbedRoutes[0]!.origin?.id
        || route.status !== "operational" || !route.absorbedRouteIds.includes(absorbedRoutes[0]!.id))) {
        throw new Error("Transport merged shipping route does not preserve its endpoint and lineage");
      }
      const addedCells = route.cells.filter((cell) => !sourceCells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y));
      const added = addedCells[0];
      const townForEndpoint = (endpoint: TransportRouteRecord["origin"] | TransportRouteRecord["destination"]) => endpoint?.kind === "town"
        ? map.towns.find((town) => town.id === endpoint.id && town.x === endpoint.x && town.y === endpoint.y && town.portEligible) : undefined;
      const occupiedByOtherRoute = added ? transportCellOccupiedByOtherRoute(
        [...expectedRoutes.values()], added, [route.id, ...absorbedRouteIds], [...expectedCrossings.values()],
      ) : false;
      if (addedCells.length !== 1 || !added
        || added.x < 0 || added.x >= map.width || added.y < 0 || added.y >= map.height
        || map.terrain[added.y * map.width + added.x] !== "water" || occupiedByOtherRoute
        || !townForEndpoint(route.origin) || (route.destination !== null && !townForEndpoint(route.destination))) {
        throw new Error("Transport shipping event contains invalid port-to-port topology");
      }
      if (previous) {
        if (sourceRoutes.some((source) => !source.cells.some((cell) => Math.abs(cell.x - added.x) + Math.abs(cell.y - added.y) === 1))) {
          throw new Error("Transport shipping event must extend orthogonally");
        }
      } else {
        const player = players.find(({ id }) => id === event.playerId)!;
        const priorPlayerRoutes = [...expectedRoutes.values()].filter((candidate) => candidate.ownerId === event.playerId);
        const eligibleOriginIds = new Set<string>([player.startingVillageId!, ...priorPlayerRoutes.flatMap((candidate) => candidate.status === "operational"
          ? [candidate.origin?.id, candidate.destination?.id].filter((id): id is string => Boolean(id)) : [])]);
        if ((priorPlayerRoutes.length === 0 && route.origin?.id !== player.startingVillageId)
          || !route.origin || !eligibleOriginIds.has(route.origin.id)
          || Math.abs(route.origin.x - added.x) + Math.abs(route.origin.y - added.y) !== 1) {
          throw new Error("Transport shipping origin is not an accessible port");
        }
      }
      const endpointCoordinates = [route.origin, route.destination].filter((endpoint): endpoint is NonNullable<typeof endpoint> => endpoint !== null);
      if (route.cells.some((cell) => route.cells.filter((other) => other !== cell
        && Math.abs(other.x - cell.x) + Math.abs(other.y - cell.y) === 1).length
        + endpointCoordinates.filter((endpoint) => Math.abs(endpoint.x - cell.x) + Math.abs(endpoint.y - cell.y) === 1).length > 2)) {
        throw new Error("Transport shipping route branches outside a port");
      }
      if (absorbedRoutes.length === 0) {
        const reachedPorts = map.towns.filter((town) => town.portEligible && town.id !== route.origin?.id
          && Math.abs(town.x - added.x) + Math.abs(town.y - added.y) === 1);
        if ((reachedPorts.length === 0 && route.destination !== null)
          || (reachedPorts.length > 0 && !reachedPorts.some(({ id }) => id === route.destination?.id))) {
          throw new Error("Transport shipping completion does not match the reached port");
        }
      }
      const nextRoutes = [...expectedRoutes.values()].filter(({ id }) => id !== route.id && !absorbedRouteIds.includes(id));
      nextRoutes.push(route);
      projectTransportInfrastructure(nextRoutes, [...expectedCrossings.values()], [...expectedCellModes.values()]);
      absorbedRouteIds.forEach((id) => expectedRoutes.delete(id));
      expectedRoutes.set(route.id, route);
      const expectedReward = transportTownRewardForCompletedRoute(
        routesBeforeEvent, [...expectedRoutes.values()], expectedTownMilestoneAwards, expectedTileBank, route.id,
      );
      if (JSON.stringify(event.townReward) !== JSON.stringify(expectedReward)) {
        throw new Error("Transport shipping reward does not match the completed destination milestone");
      }
      if (expectedReward) {
        expectedTownMilestoneAwards.push({ townId: expectedReward.townId, milestone: expectedReward.milestone });
        expectedTileBank -= expectedReward.routeTiles;
      }
      expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! - 1 + (expectedReward?.routeTiles ?? 0));
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.placementFeeCents
        - event.shippingCashCostCents + (expectedReward?.cashCents ?? 0));
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! - event.woodCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - event.ironCost);
      if (cardPlacement) expectedActiveConstructionCard = consumeTransportConstructionCardPlacements(
        expectedActiveConstructionCard!,
        1,
        route.status === "operational" && previous?.status !== "operational",
      );
    } else if (event.type === "route-cell-placed" || event.type === "rail-cell-placed") {
      const route = validateTransportRouteRecord(event.route);
      const routesBeforeEvent = [...expectedRoutes.values()];
      const directRail = event.type === "rail-cell-placed";
      const placementFeeCents = directRail ? event.placementFeeCents : event.placementCostCents;
      const resourcesEnabled = TRANSPORT_PRESET_FEATURES[config.preset].resources;
      const expectedRailCash = directRail
        ? subsidizedCashCost(event.playerId, TRANSPORT_RULES.railConversionCashCentsPerCell)
        : 0;
      const expectedRailStone = directRail && resourcesEnabled ? TRANSPORT_RULES.railConversionStonePerCell : 0;
      const expectedRailIron = directRail && resourcesEnabled ? TRANSPORT_RULES.railConversionIronPerCell : 0;
      const cardPlacement = event.allowanceSource === "card";
      if (route.ownerId !== event.playerId || !Number.isInteger(placementFeeCents)
        || placementFeeCents < 0
        || (event.allowanceSource !== "normal" && !cardPlacement)
        || (cardPlacement
          ? !expectedActiveConstructionCard || expectedActiveConstructionCard.playerId !== event.playerId
          : currentPlacements >= TRANSPORT_RULES.maximumConstructionPlacements)
        || route.mode !== (directRail ? "rail" : "road")
        || expectedRouteTiles.get(event.playerId)! < 1
        || expectedCash.get(event.playerId)! < placementFeeCents + expectedRailCash
        || (directRail && (event.railCashCostCents !== expectedRailCash || event.stoneCost !== expectedRailStone
          || event.ironCost !== expectedRailIron || expectedStone.get(event.playerId)! < event.stoneCost
          || expectedIron.get(event.playerId)! < event.ironCost))) {
        throw new Error("Transport setup contains invalid construction events");
      }
      if (!cardPlacement) currentPlacements += 1;
      if (!cardPlacement) currentPrimaryActionUsed = true;
      const expectedCost = !cardPlacement && currentPlacements > TRANSPORT_RULES.freeConstructionPlacements
        ? TRANSPORT_RULES.additionalPlacementCents : 0;
      if (placementFeeCents !== expectedCost) throw new Error("Transport construction fee does not match its placement allowance");
      const previous = expectedRoutes.get(route.id);
      if (!Array.isArray(event.absorbedRouteIds)
        || event.absorbedRouteIds.some((id: unknown) => typeof id !== "string")) {
        throw new Error("Transport construction event contains invalid route lineage");
      }
      const absorbedRouteIds: readonly string[] = event.absorbedRouteIds;
      if (new Set(absorbedRouteIds).size !== absorbedRouteIds.length
        || absorbedRouteIds.includes(route.id) || absorbedRouteIds.length > 1) {
        throw new Error("Transport construction event contains invalid route lineage");
      }
      const absorbedRoutes = absorbedRouteIds.map((id) => expectedRoutes.get(id));
      const sourceRoutes = [previous, ...absorbedRoutes].filter((candidate): candidate is TransportRouteRecord => Boolean(candidate));
      const sourceCells = sourceRoutes.flatMap(({ cells }) => cells);
      if ((previous && (previous.ownerId !== route.ownerId || previous.mode !== route.mode || previous.status !== "unfinished"))
        || absorbedRouteIds.some((_, index) => !absorbedRoutes[index]
          || absorbedRoutes[index]!.ownerId !== route.ownerId || absorbedRoutes[index]!.mode !== route.mode
          || absorbedRoutes[index]!.status !== "unfinished")
        || route.cells.length !== sourceCells.length + 1
        || sourceCells.some((cell) => !route.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y))
        || (!previous && (absorbedRouteIds.length > 0 || route.cells.length !== 1))) {
        throw new Error("Transport construction event does not extend exactly one route cell");
      }
      if (absorbedRoutes.length === 1 && (route.destination?.id !== absorbedRoutes[0]!.origin?.id
        || route.status !== "operational" || !route.absorbedRouteIds.includes(absorbedRoutes[0]!.id))) {
        throw new Error("Transport merged route does not preserve its endpoint and lineage");
      }
      const addedCells = route.cells.filter((cell) => !sourceCells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y));
      const added = addedCells[0];
      const validEndpoint = (endpoint: TransportRouteRecord["origin"] | TransportRouteRecord["destination"]) => {
        if (endpoint?.kind === "town") return Boolean(map.towns.find((town) => town.id === endpoint.id && town.x === endpoint.x && town.y === endpoint.y));
        if (endpoint?.kind === "dc") {
          const facility = expectedDistributionCenters.get(endpoint.id);
          return Boolean(facility && facility.cell.x === endpoint.x && facility.cell.y === endpoint.y);
        }
        return false;
      };
      const occupiedByOtherRoute = added ? transportCellOccupiedByOtherRoute(
        [...expectedRoutes.values()], added, [route.id, ...absorbedRouteIds], [...expectedCrossings.values()],
      ) : false;
      if (addedCells.length !== 1 || !added
        || added.x < 0 || added.x >= map.width || added.y < 0 || added.y >= map.height
        || map.terrain[added.y * map.width + added.x] !== "land"
        || map.towns.some((town) => town.x === added.x && town.y === added.y)
        || occupiedByOtherRoute || !validEndpoint(route.origin)
        || (route.destination !== null && !validEndpoint(route.destination))) {
        throw new Error("Transport construction event contains invalid board topology");
      }
      if (previous) {
        if (sourceRoutes.some((source) => !source.cells.some((cell) => Math.abs(cell.x - added.x) + Math.abs(cell.y - added.y) === 1))) {
          throw new Error("Transport construction event must extend orthogonally");
        }
      } else {
        const player = players.find(({ id }) => id === event.playerId)!;
        const priorPlayerRoutes = [...expectedRoutes.values()].filter((candidate) => candidate.ownerId === event.playerId);
        const eligibleOriginIds = new Set<string>([player.startingVillageId!, ...priorPlayerRoutes.flatMap((candidate) => candidate.status === "operational"
          ? [candidate.origin?.id, candidate.destination?.id].filter((id): id is string => Boolean(id)) : [])]);
        const originFacility = route.origin?.kind === "dc" ? expectedDistributionCenters.get(route.origin.id) : null;
        const facilityConnections = originFacility ? [...expectedRoutes.values()].filter((candidate) => (
          candidate.origin?.id === originFacility.id || candidate.destination?.id === originFacility.id
        )).length : 0;
        const validTownOrigin = route.origin?.kind === "town" && eligibleOriginIds.has(route.origin.id)
          && route.parentRouteId === null;
        const validFacilityOrigin = Boolean(route.origin?.kind === "dc" && originFacility
          && originFacility.ownerId === event.playerId
          && route.parentRouteId === originFacility.supportingRouteId && facilityConnections < 2);
        if ((priorPlayerRoutes.length === 0 && route.origin?.id !== player.startingVillageId)
          || !route.origin || (!validTownOrigin && !validFacilityOrigin)
          || Math.abs(route.origin.x - added.x) + Math.abs(route.origin.y - added.y) !== 1) {
          throw new Error("Transport route origin is not connected to an eligible town or distribution center");
        }
      }
      const endpointCoordinates = [route.origin, route.destination].filter((endpoint): endpoint is NonNullable<typeof endpoint> => endpoint !== null);
      if (route.cells.some((cell) => route.cells.filter((other) => other !== cell
        && Math.abs(other.x - cell.x) + Math.abs(other.y - cell.y) === 1).length
        + endpointCoordinates.filter((endpoint) => Math.abs(endpoint.x - cell.x) + Math.abs(endpoint.y - cell.y) === 1).length > 2)) {
        throw new Error("Transport construction event branches through an ordinary cell");
      }
      if (absorbedRoutes.length === 0) {
        const reachedTowns = map.towns.filter((town) => town.id !== route.origin?.id
          && Math.abs(town.x - added.x) + Math.abs(town.y - added.y) === 1);
        if ((reachedTowns.length === 0 && route.destination !== null)
          || (reachedTowns.length > 0 && !reachedTowns.some(({ id }) => id === route.destination?.id))) {
          throw new Error("Transport route completion does not match the reached town");
        }
      }
      absorbedRouteIds.forEach((id) => expectedRoutes.delete(id));
      expectedRoutes.set(route.id, route);
      const expectedReward = transportTownRewardForCompletedRoute(
        routesBeforeEvent,
        [...expectedRoutes.values()],
        expectedTownMilestoneAwards,
        expectedTileBank,
        route.id,
      );
      if (JSON.stringify(event.townReward) !== JSON.stringify(expectedReward)) {
        throw new Error("Transport town reward does not match the completed destination milestone");
      }
      if (expectedReward) {
        expectedTownMilestoneAwards.push({ townId: expectedReward.townId, milestone: expectedReward.milestone });
        expectedTileBank -= expectedReward.routeTiles;
      }
      expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! - 1 + (expectedReward?.routeTiles ?? 0));
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - placementFeeCents - expectedRailCash + (expectedReward?.cashCents ?? 0));
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - expectedRailStone);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - expectedRailIron);
      if (cardPlacement) expectedActiveConstructionCard = consumeTransportConstructionCardPlacements(
        expectedActiveConstructionCard!,
        1,
        route.status === "operational" && previous?.status !== "operational",
      );
    } else if (event.type === "competitor-crossing-built") {
      const route = validateTransportRouteRecord(event.route);
      const routesBeforeEvent = [...expectedRoutes.values()];
      const previous = expectedRoutes.get(route.id);
      const absorbed = expectedRoutes.get(event.absorbedRouteId);
      const underRoute = expectedRoutes.get(event.crossing?.underRouteId);
      const resourcesEnabled = TRANSPORT_PRESET_FEATURES[config.preset].resources;
      const expectedStoneCost = resourcesEnabled ? TRANSPORT_RULES.competitorCrossingStone : 0;
      const expectedIronCost = resourcesEnabled ? TRANSPORT_RULES.competitorCrossingIron : 0;
      const cardPlacement = event.allowanceSource === "card";
      const sourceCells = [...(previous?.cells ?? []), ...(absorbed?.cells ?? [])];
      const added = route.cells.filter((cell) => !sourceCells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y));
      const oldest = previous && absorbed
        ? [previous, absorbed].sort((left, right) => left.createdSequence - right.createdSequence || left.id.localeCompare(right.id))[0]
        : null;
      if (!previous || !absorbed || !underRoute || !event.crossing?.id || expectedCrossings.has(event.crossing.id)
        || previous.ownerId !== event.playerId || absorbed.ownerId !== event.playerId
        || underRoute.ownerId === event.playerId || previous.mode !== absorbed.mode || previous.mode === "shipping"
        || previous.status !== "unfinished" || absorbed.status !== "unfinished" || oldest?.id !== route.id
        || route.status !== "operational" || route.destination?.id !== absorbed.origin?.id
        || !route.absorbedRouteIds.includes(absorbed.id) || route.cells.length !== sourceCells.length + 1
        || sourceCells.some((cell) => !route.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y))
        || added.length !== 1 || added[0]!.x !== event.crossing.cell.x || added[0]!.y !== event.crossing.cell.y
        || event.crossing.overRouteId !== route.id || event.crossing.underRouteId !== underRoute.id
        || event.routeTileCost !== TRANSPORT_RULES.competitorCrossingRouteTiles
        || event.placementAllowanceCost !== TRANSPORT_RULES.competitorCrossingPlacements
        || (event.allowanceSource !== "normal" && !cardPlacement)
        || event.cashCostCents !== TRANSPORT_RULES.competitorCrossingCashCents
        || event.stoneCost !== expectedStoneCost || event.ironCost !== expectedIronCost
        || (cardPlacement
          ? !expectedActiveConstructionCard || expectedActiveConstructionCard.playerId !== event.playerId
            || expectedActiveConstructionCard.placementsUsed + event.placementAllowanceCost > expectedActiveConstructionCard.placementLimit
          : currentPlacements + event.placementAllowanceCost > TRANSPORT_RULES.maximumConstructionPlacements)) {
        throw new Error("Transport setup contains an invalid competitor crossing event");
      }
      const nextRoutes = [...expectedRoutes.values()].filter(({ id }) => id !== route.id && id !== absorbed.id);
      nextRoutes.push(route);
      const nextCrossings = [...expectedCrossings.values(), event.crossing];
      projectTransportInfrastructure(nextRoutes, nextCrossings);
      expectedRoutes.delete(absorbed.id);
      expectedRoutes.set(route.id, route);
      expectedCrossings.set(event.crossing.id, event.crossing);
      const expectedReward = transportTownRewardForCompletedRoute(
        routesBeforeEvent,
        [...expectedRoutes.values()],
        expectedTownMilestoneAwards,
        expectedTileBank,
        route.id,
      );
      if (JSON.stringify(event.townReward) !== JSON.stringify(expectedReward)) {
        throw new Error("Transport town reward does not match the completed destination milestone");
      }
      if (expectedReward) {
        expectedTownMilestoneAwards.push({ townId: expectedReward.townId, milestone: expectedReward.milestone });
        expectedTileBank -= expectedReward.routeTiles;
      }
      if (cardPlacement) expectedActiveConstructionCard = consumeTransportConstructionCardPlacements(
        expectedActiveConstructionCard!, event.placementAllowanceCost, true,
      );
      else currentPlacements += event.placementAllowanceCost;
      if (!cardPlacement) currentPrimaryActionUsed = true;
      expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! - event.routeTileCost + (expectedReward?.routeTiles ?? 0));
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.cashCostCents + (expectedReward?.cashCents ?? 0));
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - event.stoneCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - event.ironCost);
    } else if (event.type === "bridge-infrastructure-repositioned") {
      const route = validateTransportRouteRecord(event.route);
      const previous = expectedRoutes.get(route.id);
      const sourceSpan = map.bridgeSpans.find(({ id }) => id === event.sourceSpanId);
      const destinationSpan = map.bridgeSpans.find(({ id }) => id === event.destinationSpanId);
      const sourceKeys = new Set(sourceSpan?.cells.map(({ x, y }) => `${x},${y}`) ?? []);
      const destinationKeys = new Set(destinationSpan?.cells.map(({ x, y }) => `${x},${y}`) ?? []);
      const baseCells = previous?.cells.filter(({ x, y }) => !sourceKeys.has(`${x},${y}`)) ?? [];
      const expectedKeys = new Set([...baseCells.map(({ x, y }) => `${x},${y}`), ...destinationKeys]);
      const resourcesEnabled = TRANSPORT_PRESET_FEATURES[config.preset].resources;
      const expectedPlacementFee = [1, 2].reduce((total, offset) => total + (
        currentPlacements + offset > TRANSPORT_RULES.freeConstructionPlacements
          ? TRANSPORT_RULES.additionalPlacementCents : 0
      ), 0);
      const bridgeCellCount = destinationSpan?.cells.length ?? 0;
      const directRail = route.mode === "rail";
      const expectedBridgeCash = subsidizedCashCost(event.playerId, bridgeCellCount * (
        TRANSPORT_RULES.bridgeCashCentsPerWaterCell
        + (directRail ? TRANSPORT_RULES.railConversionCashCentsPerCell : 0)
      ));
      const expectedStoneCost = resourcesEnabled ? bridgeCellCount * (TRANSPORT_RULES.bridgeStonePerWaterCell
        + (directRail ? TRANSPORT_RULES.railConversionStonePerCell : 0)) : 0;
      const expectedIronCost = resourcesEnabled ? bridgeCellCount * (TRANSPORT_RULES.bridgeIronPerWaterCell
        + (directRail ? TRANSPORT_RULES.railConversionIronPerCell : 0)) : 0;
      const expectedRemovedCrossingIds = sourceSpan && previous ? [...expectedCrossings.values()]
        .filter((crossing) => crossing.overRouteId === previous.id
          && sourceSpan.cells.some((cell) => cell.x === crossing.cell.x && cell.y === crossing.cell.y))
        .map(({ id }) => id).sort() : [];
      const removedCrossingIds = Array.isArray(event.removedCrossingIds) ? [...event.removedCrossingIds].sort() : [];
      const shippingCrossings = Array.isArray(event.shippingCrossings)
        ? event.shippingCrossings as readonly TransportCompetitorCrossingRecord[] : [];
      const connectedBase = (() => {
        if (!previous?.origin || baseCells.length < 1) return false;
        const visited = new Set<string>();
        const queue = baseCells.filter((cell) => Math.abs(cell.x - previous.origin!.x) + Math.abs(cell.y - previous.origin!.y) === 1);
        while (queue.length > 0) {
          const cell = queue.shift()!;
          const cellKey = `${cell.x},${cell.y}`;
          if (visited.has(cellKey)) continue;
          visited.add(cellKey);
          queue.push(...baseCells.filter((candidate) => !visited.has(`${candidate.x},${candidate.y}`)
            && Math.abs(candidate.x - cell.x) + Math.abs(candidate.y - cell.y) === 1));
        }
        return visited.size === baseCells.length;
      })();
      const routeEndpoints = [route.origin, route.destination].filter((endpoint): endpoint is NonNullable<typeof endpoint> => endpoint !== null);
      const branches = route.cells.some((cell, index) => route.cells.filter((other, otherIndex) => index !== otherIndex
        && Math.abs(other.x - cell.x) + Math.abs(other.y - cell.y) === 1).length
        + routeEndpoints.filter((endpoint) => Math.abs(endpoint.x - cell.x) + Math.abs(endpoint.y - cell.y) === 1).length > 2);
      if (!previous || !sourceSpan || !destinationSpan || sourceSpan.id === destinationSpan.id
        || previous.ownerId !== event.playerId || previous.status !== "unfinished"
        || (previous.mode !== "road" && previous.mode !== "rail") || route.ownerId !== previous.ownerId
        || route.mode !== previous.mode || route.status !== "unfinished" || route.origin?.id !== previous.origin?.id
        || route.destination !== null || route.parentRouteId !== previous.parentRouteId
        || JSON.stringify(route.absorbedRouteIds) !== JSON.stringify(previous.absorbedRouteIds)
        || sourceSpan.cells.length !== destinationSpan.cells.length || sourceSpan.cells.length < 1
        || !sourceSpan.cells.every(({ x, y }) => previous.cells.some((cell) => cell.x === x && cell.y === y))
        || !destinationSpan.cells.every(({ x, y }) => map.terrain[y * map.width + x] === "water")
        || !connectedBase || route.cells.length !== previous.cells.length
        || route.cells.some(({ x, y }) => !expectedKeys.has(`${x},${y}`))
        || new Set(route.cells.map(({ x, y }) => `${x},${y}`)).size !== route.cells.length || branches
        || JSON.stringify(removedCrossingIds) !== JSON.stringify(expectedRemovedCrossingIds)
        || shippingCrossings.some((crossing) => !crossing.id || crossing.overRouteId !== route.id
          || !destinationKeys.has(`${crossing.cell.x},${crossing.cell.y}`))
        || event.placementAllowanceCost !== 2 || currentPlacements + 2 > TRANSPORT_RULES.maximumConstructionPlacements
        || (currentPrimaryActionUsed && currentPlacements === 0)
        || event.placementFeeCents !== expectedPlacementFee || event.bridgeCashCostCents !== expectedBridgeCash
        || event.stoneCost !== expectedStoneCost || event.ironCost !== expectedIronCost
        || expectedCash.get(event.playerId)! < event.placementFeeCents + event.bridgeCashCostCents
        || expectedStone.get(event.playerId)! < event.stoneCost || expectedIron.get(event.playerId)! < event.ironCost) {
        throw new Error("Transport setup contains an invalid bridge-reposition event");
      }
      const nextRoutes = [...expectedRoutes.values()].map((candidate) => candidate.id === route.id ? route : candidate);
      const nextCrossings = [
        ...[...expectedCrossings.values()].filter(({ id }) => !removedCrossingIds.includes(id)),
        ...shippingCrossings,
      ];
      projectTransportInfrastructure(nextRoutes, nextCrossings, [...expectedCellModes.values()]);
      expectedRoutes.set(route.id, route);
      removedCrossingIds.forEach((id) => expectedCrossings.delete(id));
      shippingCrossings.forEach((crossing) => expectedCrossings.set(crossing.id, crossing));
      currentPlacements += 2;
      currentPrimaryActionUsed = true;
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.placementFeeCents - event.bridgeCashCostCents);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - event.stoneCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - event.ironCost);
    } else if (event.type === "route-infrastructure-repositioned") {
      const route = validateTransportRouteRecord(event.route);
      const previous = expectedRoutes.get(route.id);
      const sourceCells = Array.isArray(event.sourceCells) ? event.sourceCells : [];
      const destinationCells = Array.isArray(event.destinationCells) ? event.destinationCells : [];
      const source = sourceCells[0];
      const destination = destinationCells[0];
      const resourcesEnabled = TRANSPORT_PRESET_FEATURES[config.preset].resources;
      const expectedPlacementFee = [1, 2].reduce((total, offset) => total + (
        currentPlacements + offset > TRANSPORT_RULES.freeConstructionPlacements
          ? TRANSPORT_RULES.additionalPlacementCents : 0
      ), 0);
      const expectedModeCash = route.mode === "shipping"
        ? subsidizedCashCost(event.playerId, TRANSPORT_RULES.shippingPlacementCashCents)
        : route.mode === "rail" ? subsidizedCashCost(event.playerId, TRANSPORT_RULES.railConversionCashCentsPerCell) : 0;
      const expectedWoodCost = resourcesEnabled && route.mode === "shipping" ? TRANSPORT_RULES.shippingPlacementWood : 0;
      const expectedStoneCost = resourcesEnabled && route.mode === "rail" ? TRANSPORT_RULES.railConversionStonePerCell : 0;
      const expectedIronCost = resourcesEnabled && route.mode === "shipping" ? TRANSPORT_RULES.shippingPlacementIron
        : resourcesEnabled && route.mode === "rail" ? TRANSPORT_RULES.railConversionIronPerCell : 0;
      const sourceKey = source ? `${source.x},${source.y}` : "";
      const destinationKey = destination ? `${destination.x},${destination.y}` : "";
      const previousWithoutSource = previous?.cells.filter(({ x, y }) => `${x},${y}` !== sourceKey) ?? [];
      const expectedCellKeys = new Set([...previousWithoutSource.map(({ x, y }) => `${x},${y}`), destinationKey]);
      const sourceIsTerminal = previous && source
        ? transportRouteCellDirections(previous, source).length === 1 : false;
      const reachableDestinationTowns = destination ? map.towns.filter((town) => Math.abs(town.x - destination.x)
        + Math.abs(town.y - destination.y) === 1 && town.id !== previous?.origin?.id
        && (route.mode !== "shipping" || town.portEligible)) : [];
      const destinationTown = route.destination
        ? reachableDestinationTowns.find(({ id }) => id === route.destination?.id) : undefined;
      const destinationTerrain = destination ? map.terrain[destination.y * map.width + destination.x] : undefined;
      const sourceInBridge = source ? map.bridgeSpans.some((span) => span.cells.some((cell) => cell.x === source.x && cell.y === source.y)) : false;
      const sourceInCrossing = source ? [...expectedCrossings.values()].some((crossing) => crossing.cell.x === source.x && crossing.cell.y === source.y) : false;
      const sourceSupportsFacility = source ? [...expectedDistributionCenters.values()].some((facility) => facility.cell.x === source.x && facility.cell.y === source.y) : false;
      const routeEndpoints = [route.origin, route.destination].filter((endpoint): endpoint is NonNullable<typeof endpoint> => endpoint !== null);
      const branches = route.cells.some((cell, index) => route.cells.filter((other, otherIndex) => index !== otherIndex
        && Math.abs(other.x - cell.x) + Math.abs(other.y - cell.y) === 1).length
        + routeEndpoints.filter((endpoint) => Math.abs(endpoint.x - cell.x) + Math.abs(endpoint.y - cell.y) === 1).length > 2);
      if (!previous || previous.ownerId !== event.playerId || previous.status !== "unfinished" || previous.cells.length < 2
        || route.ownerId !== previous.ownerId || route.mode !== previous.mode || route.id !== previous.id
        || route.origin?.id !== previous.origin?.id || route.parentRouteId !== previous.parentRouteId
        || JSON.stringify(route.absorbedRouteIds) !== JSON.stringify(previous.absorbedRouteIds)
        || sourceCells.length !== 1 || destinationCells.length !== 1 || !source || !destination
        || !previous.cells.some((cell) => cell.x === source.x && cell.y === source.y) || !sourceIsTerminal
        || sourceInBridge || sourceInCrossing || sourceSupportsFacility
        || destination.x < 0 || destination.x >= map.width || destination.y < 0 || destination.y >= map.height
        || (route.mode === "shipping" ? destinationTerrain !== "water" : destinationTerrain !== "land")
        || map.towns.some((town) => town.x === destination.x && town.y === destination.y)
        || previousWithoutSource.some((cell) => cell.x === destination.x && cell.y === destination.y)
        || transportCellOccupiedByOtherRoute([...expectedRoutes.values()], destination, [route.id], [...expectedCrossings.values()])
        || route.cells.length !== previous.cells.length || new Set(route.cells.map(({ x, y }) => `${x},${y}`)).size !== route.cells.length
        || route.cells.some(({ x, y }) => !expectedCellKeys.has(`${x},${y}`)) || branches
        || (route.status === "operational"
          ? !route.destination || !destinationTown || route.destination.id !== destinationTown.id
          : route.destination !== null || reachableDestinationTowns.length > 0)
        || event.placementAllowanceCost !== 2 || currentPlacements + 2 > TRANSPORT_RULES.maximumConstructionPlacements
        || (currentPrimaryActionUsed && currentPlacements === 0)
        || event.placementFeeCents !== expectedPlacementFee || event.modeCashCostCents !== expectedModeCash
        || event.woodCost !== expectedWoodCost || event.stoneCost !== expectedStoneCost || event.ironCost !== expectedIronCost
        || expectedCash.get(event.playerId)! < event.placementFeeCents + event.modeCashCostCents
        || expectedWoodCost > expectedWood.get(event.playerId)! || expectedStoneCost > expectedStone.get(event.playerId)!
        || expectedIronCost > expectedIron.get(event.playerId)!) {
        throw new Error("Transport setup contains an invalid direct-reposition event");
      }
      const routesBeforeEvent = [...expectedRoutes.values()];
      const nextRoutes = routesBeforeEvent.map((candidate) => candidate.id === route.id ? route : candidate);
      projectTransportInfrastructure(nextRoutes, [...expectedCrossings.values()], [...expectedCellModes.values()]);
      expectedRoutes.set(route.id, route);
      const expectedReward = transportTownRewardForCompletedRoute(
        routesBeforeEvent, nextRoutes, expectedTownMilestoneAwards, expectedTileBank, route.id,
      );
      if (JSON.stringify(event.townReward) !== JSON.stringify(expectedReward)) {
        throw new Error("Transport direct-reposition reward is invalid");
      }
      if (expectedReward) {
        expectedTownMilestoneAwards.push({ townId: expectedReward.townId, milestone: expectedReward.milestone });
        expectedTileBank -= expectedReward.routeTiles;
      }
      currentPlacements += 2;
      currentPrimaryActionUsed = true;
      expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! + (expectedReward?.routeTiles ?? 0));
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.placementFeeCents
        - event.modeCashCostCents + (expectedReward?.cashCents ?? 0));
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! - event.woodCost);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - event.stoneCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - event.ironCost);
    } else if (event.type === "route-structure-dismantled") {
      const replayPlayers = players.map((player) => ({
        ...player,
        cashCents: expectedCash.get(player.id)!,
        routeTiles: expectedRouteTiles.get(player.id)!,
        materials: {
          wood: expectedWood.get(player.id)!,
          stone: expectedStone.get(player.id)!,
          iron: expectedIron.get(player.id)!,
        },
        materialStorage: transportMaterialStorageFor(
          player.id,
          [...expectedRoutes.values()],
          [...expectedDistributionCenters.values()],
        ),
        actionCards: expectedActionCards.get(player.id)!,
      }));
      const replayState: TransportSetupState = {
        rulesVersion: TRANSPORT_RULES.version,
        status: "playing",
        config,
        map,
        resources: state.resources,
        randomStreams,
        tileBankCount: expectedTileBank,
        actionCardOrder,
        actionCardDrawCount: expectedActionCardDrawCount,
        retiredActionCards: expectedRetiredActionCards,
        productionBooms: expectedProductionBooms,
        constructionSubsidies: expectedConstructionSubsidies,
        legalProtections: expectedLegalProtections,
        ceaseAndDesists: expectedCeaseAndDesists,
        productionRestrictions: expectedProductionRestrictions,
        pendingHostileActions: expectedPendingHostileActions,
        ordinaryAcquisitionPlayerIds: expectedOrdinaryAcquisitionPlayerIds,
        acquisitionImmunities: expectedAcquisitionImmunities,
        activeConstructionCard: expectedActiveConstructionCard,
        tradeOffers: [...expectedTradeOffers.values()],
        players: replayPlayers,
        selectionOrder: state.selectionOrder,
        selectionIndex: state.selectionIndex,
        turnOrder: state.turnOrder,
        roundNumber: 1 + Math.floor(endedTurns / players.length),
        turnNumber: expectedTurn,
        currentTurnIndex: (expectedTurn - 1) % players.length,
        turnAllowances: {
          ...createTransportTurnAllowances(),
          primaryActionUsed: currentPrimaryActionUsed,
          constructionPlacements: currentPlacements,
          developmentMoves: currentDevelopmentMoves,
          routeTilesBought: currentBought,
          routeTilesSold: currentSold,
          materialsBought: currentMaterialsBought,
          regularActionCardPlayed: currentRegularActionCardPlayed,
        },
        routes: [...expectedRoutes.values()],
        crossings: [...expectedCrossings.values()],
        cellModes: [...expectedCellModes.values()],
        cellLevels: [...expectedCellLevels.values()],
        protectedCells: [...expectedProtectedCells.values()],
        distributionCenters: [...expectedDistributionCenters.values()],
        endgame: expectedEndgame,
        townMilestoneAwards: expectedTownMilestoneAwards,
        events,
      };
      const plan = planTransportDismantling(replayState, event.playerId, event.routeId, event.cells, events.length + 1);
      const storage = transportMaterialStorageFor(event.playerId, plan.routes, [...expectedDistributionCenters.values()]);
      const overflow = resolveTransportMaterialOverflow({
        wood: expectedWood.get(event.playerId)! + plan.quote.materials.wood,
        stone: expectedStone.get(event.playerId)! + plan.quote.materials.stone,
        iron: expectedIron.get(event.playerId)! + plan.quote.materials.iron,
      }, Math.max(0, storage - transportReservedTradeMaterials(replayState, event.playerId)));
      const overflowUnits = overflow.overflowSold.wood + overflow.overflowSold.stone + overflow.overflowSold.iron;
      const overflowCashCents = overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents;
      if (event.recoveredRouteTiles !== plan.quote.routeTiles
        || event.placementAllowanceCost !== plan.quote.placementAllowances
        || event.recoveredCashCents !== plan.quote.cashCents
        || JSON.stringify(event.recoveredMaterials) !== JSON.stringify(plan.quote.materials)
        || JSON.stringify(event.overflowSold) !== JSON.stringify(overflow.overflowSold)
        || event.overflowCashCents !== overflowCashCents) {
        throw new Error("Transport setup contains an invalid infrastructure-recovery event");
      }
      expectedRoutes.clear();
      plan.routes.forEach((route) => expectedRoutes.set(route.id, route));
      expectedCrossings.clear();
      plan.crossings.forEach((crossing) => expectedCrossings.set(crossing.id, crossing));
      expectedCellModes.clear();
      plan.cellModes.forEach((record) => expectedCellModes.set(`${record.routeId}@${record.cell.x},${record.cell.y}`, record));
      expectedCellLevels.clear();
      plan.cellLevels.forEach((record) => expectedCellLevels.set(`${record.routeId}@${record.cell.x},${record.cell.y}`, record));
      expectedProtectedCells.clear();
      plan.protectedCells.forEach((record) => expectedProtectedCells.set(`${record.routeId}@${record.cell.x},${record.cell.y}`, record));
      currentPlacements += plan.quote.placementAllowances;
      currentPrimaryActionUsed = true;
      expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! + plan.quote.routeTiles);
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! + plan.quote.cashCents + overflowCashCents);
      expectedWood.set(event.playerId, overflow.materials.wood);
      expectedStone.set(event.playerId, overflow.materials.stone);
      expectedIron.set(event.playerId, overflow.materials.iron);
    } else if (event.type === "route-cells-converted-to-rail") {
      const route = expectedRoutes.get(event.routeId);
      const resourcesEnabled = TRANSPORT_PRESET_FEATURES[config.preset].resources;
      const cells = Array.isArray(event.cells)
        ? event.cells as readonly Readonly<{ x: number; y: number }>[]
        : [];
      const keys = new Set(cells.map(({ x, y }) => `${x},${y}`));
      const waterCells = cells.filter(({ x, y }) => map.terrain[y * map.width + x] === "water");
      const matchingSpan = waterCells.length > 0 ? map.bridgeSpans.find((span) => span.cells.length === cells.length
        && span.cells.every(({ x, y }) => keys.has(`${x},${y}`))) : null;
      const expectedCashCost = subsidizedCashCost(
        event.playerId,
        cells.length * TRANSPORT_RULES.railConversionCashCentsPerCell,
      );
      const expectedStoneCost = resourcesEnabled ? cells.length * TRANSPORT_RULES.railConversionStonePerCell : 0;
      const expectedIronCost = resourcesEnabled ? cells.length * TRANSPORT_RULES.railConversionIronPerCell : 0;
      if (!route || route.ownerId !== event.playerId || route.mode !== "road" || route.status !== "operational" || cells.length < 1
        || cells.some(({ x, y }) => !Number.isInteger(x) || !Number.isInteger(y)
          || x < 0 || x >= map.width || y < 0 || y >= map.height)
        || keys.size !== cells.length || cells.some((cell) => !route.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y))
        || cells.some((cell) => expectedCellModes.has(`${route.id}@${cell.x},${cell.y}`))
        || (waterCells.length > 0 && !matchingSpan) || (waterCells.length === 0 && cells.length !== 1)
        || event.developmentMoveCost !== cells.length || currentDevelopmentMoves + cells.length > 6
        || expectedCash.get(event.playerId)! < expectedCashCost
        || expectedStone.get(event.playerId)! < expectedStoneCost || expectedIron.get(event.playerId)! < expectedIronCost
        || event.cashCostCents !== expectedCashCost || event.stoneCost !== expectedStoneCost || event.ironCost !== expectedIronCost) {
        throw new Error("Transport setup contains an invalid rail conversion event");
      }
      for (const cell of cells) expectedCellModes.set(`${route.id}@${cell.x},${cell.y}`, { routeId: route.id, cell, mode: "rail" });
      projectTransportInfrastructure([...expectedRoutes.values()], [...expectedCrossings.values()], [...expectedCellModes.values()]);
      currentDevelopmentMoves += cells.length;
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.cashCostCents);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - event.stoneCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - event.ironCost);
    } else if (event.type === "route-cells-upgraded") {
      const route = expectedRoutes.get(event.routeId);
      const cells = Array.isArray(event.cells)
        ? event.cells as readonly Readonly<{ x: number; y: number }>[]
        : [];
      const keys = new Set(cells.map(({ x, y }) => `${x},${y}`));
      const waterCells = cells.filter(({ x, y }) => map.terrain[y * map.width + x] === "water");
      const matchingSpan = waterCells.length > 0 ? map.bridgeSpans.find((span) => span.cells.length === cells.length
        && span.cells.every(({ x, y }) => keys.has(`${x},${y}`))) : null;
      const actualMode = route && cells.length > 0
        ? expectedCellModes.get(`${route.id}@${cells[0]!.x},${cells[0]!.y}`)?.mode ?? route.mode
        : null;
      const currentLevels = route ? cells.map((cell) => expectedCellLevels.get(`${route.id}@${cell.x},${cell.y}`)?.level ?? 1) : [];
      const expectedFromLevel = currentLevels[0];
      const expectedToLevel = expectedFromLevel === 1 ? 2 : expectedFromLevel === 2 ? 3 : null;
      const expectedCashCost = subsidizedCashCost(
        event.playerId,
        cells.length * TRANSPORT_RULES.infrastructureUpgradeCashCentsPerCell,
      );
      const expectedWoodCost = actualMode === "shipping" ? cells.length * TRANSPORT_RULES.shippingUpgradeWoodPerCell : 0;
      const expectedStoneCost = actualMode === "road" ? cells.length * TRANSPORT_RULES.roadUpgradeStonePerCell
        : actualMode === "rail" ? cells.length * TRANSPORT_RULES.railUpgradeStonePerCell : 0;
      const expectedIronCost = actualMode === "rail" ? cells.length * TRANSPORT_RULES.railUpgradeIronPerCell
        : actualMode === "shipping" ? cells.length * TRANSPORT_RULES.shippingUpgradeIronPerCell : 0;
      if (!route || route.ownerId !== event.playerId || route.status !== "operational"
        || !TRANSPORT_PRESET_FEATURES[config.preset].advancedInfrastructure || cells.length < 1
        || cells.some(({ x, y }) => !Number.isInteger(x) || !Number.isInteger(y)
          || x < 0 || x >= map.width || y < 0 || y >= map.height)
        || keys.size !== cells.length || cells.some((cell) => !route.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y))
        || currentLevels.some((level) => level !== expectedFromLevel)
        || cells.some((cell) => (expectedCellModes.get(`${route.id}@${cell.x},${cell.y}`)?.mode ?? route.mode) !== actualMode)
        || (actualMode !== "shipping" && waterCells.length > 0 && !matchingSpan)
        || ((actualMode === "shipping" || waterCells.length === 0) && cells.length !== 1)
        || event.mode !== actualMode || event.fromLevel !== expectedFromLevel || event.toLevel !== expectedToLevel
        || event.developmentMoveCost !== cells.length || currentDevelopmentMoves + cells.length > 6
        || event.cashCostCents !== expectedCashCost || event.woodCost !== expectedWoodCost
        || event.stoneCost !== expectedStoneCost || event.ironCost !== expectedIronCost
        || expectedCash.get(event.playerId)! < expectedCashCost || expectedWood.get(event.playerId)! < expectedWoodCost
        || expectedStone.get(event.playerId)! < expectedStoneCost || expectedIron.get(event.playerId)! < expectedIronCost) {
        throw new Error("Transport setup contains an invalid infrastructure-upgrade event");
      }
      for (const cell of cells) expectedCellLevels.set(`${route.id}@${cell.x},${cell.y}`, {
        routeId: route.id,
        cell,
        level: event.toLevel,
      });
      currentDevelopmentMoves += cells.length;
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - expectedCashCost);
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! - expectedWoodCost);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - expectedStoneCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - expectedIronCost);
    } else if (event.type === "route-cells-protected") {
      const route = expectedRoutes.get(event.routeId);
      const cells = Array.isArray(event.cells)
        ? event.cells as readonly Readonly<{ x: number; y: number }>[]
        : [];
      const keys = new Set(cells.map(({ x, y }) => `${x},${y}`));
      const waterCells = cells.filter(({ x, y }) => map.terrain[y * map.width + x] === "water");
      const matchingSpan = waterCells.length > 0 ? map.bridgeSpans.find((span) => span.cells.length === cells.length
        && span.cells.every(({ x, y }) => keys.has(`${x},${y}`))) : null;
      const expectedCashCost = cells.length * TRANSPORT_RULES.protectionCashCentsPerCell;
      if (!route || route.ownerId !== event.playerId || route.status !== "operational"
        || !TRANSPORT_PRESET_FEATURES[config.preset].protection || cells.length < 1
        || cells.some(({ x, y }) => !Number.isInteger(x) || !Number.isInteger(y)
          || x < 0 || x >= map.width || y < 0 || y >= map.height)
        || keys.size !== cells.length || cells.some((cell) => !route.cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y))
        || cells.some((cell) => expectedProtectedCells.has(`${route.id}@${cell.x},${cell.y}`))
        || (waterCells.length > 0 && !matchingSpan) || (waterCells.length === 0 && cells.length !== 1)
        || event.developmentMoveCost !== cells.length || currentDevelopmentMoves + cells.length > 6
        || expectedCash.get(event.playerId)! < expectedCashCost || event.cashCostCents !== expectedCashCost) {
        throw new Error("Transport setup contains an invalid route-protection event");
      }
      for (const cell of cells) expectedProtectedCells.set(`${route.id}@${cell.x},${cell.y}`, { routeId: route.id, cell });
      currentDevelopmentMoves += cells.length;
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.cashCostCents);
    } else if (event.type === "bridge-built") {
      const route = validateTransportRouteRecord(event.route);
      const previous = expectedRoutes.get(route.id);
      const span = map.bridgeSpans.find(({ id }) => id === event.spanId);
      const shippingCrossings = Array.isArray(event.shippingCrossings)
        ? event.shippingCrossings as readonly TransportCompetitorCrossingRecord[] : [];
      if (!previous || !span || previous.ownerId !== event.playerId || (previous.mode !== "road" && previous.mode !== "rail") || previous.status !== "unfinished"
        || route.ownerId !== event.playerId || route.mode !== previous.mode || route.status !== "unfinished") {
        throw new Error("Transport setup contains an invalid bridge event");
      }
      const resourcesEnabled = TRANSPORT_PRESET_FEATURES[config.preset].resources;
      const expectedRouteTileCost = span.cells.length;
      const expectedPlacementCost = expectedRouteTileCost * TRANSPORT_RULES.bridgePlacementAllowancesPerWaterCell;
      const directRail = previous.mode === "rail";
      const expectedBridgeCash = subsidizedCashCost(event.playerId, expectedRouteTileCost * (
        TRANSPORT_RULES.bridgeCashCentsPerWaterCell
        + (directRail ? TRANSPORT_RULES.railConversionCashCentsPerCell : 0)
      ));
      const expectedBridgeStone = resourcesEnabled ? expectedRouteTileCost * (TRANSPORT_RULES.bridgeStonePerWaterCell
        + (directRail ? TRANSPORT_RULES.railConversionStonePerCell : 0)) : 0;
      const expectedBridgeIron = resourcesEnabled ? expectedRouteTileCost * (TRANSPORT_RULES.bridgeIronPerWaterCell
        + (directRail ? TRANSPORT_RULES.railConversionIronPerCell : 0)) : 0;
      const cardPlacement = event.allowanceSource === "card";
      if (event.routeTileCost !== expectedRouteTileCost || event.placementAllowanceCost !== expectedPlacementCost
        || (event.allowanceSource !== "normal" && !cardPlacement)
        || event.cashCostCents !== expectedBridgeCash || event.stoneCost !== expectedBridgeStone || event.ironCost !== expectedBridgeIron
        || (cardPlacement
          ? !expectedActiveConstructionCard || expectedActiveConstructionCard.playerId !== event.playerId
            || expectedActiveConstructionCard.placementsUsed + event.placementAllowanceCost > expectedActiveConstructionCard.placementLimit
          : currentPlacements + event.placementAllowanceCost > TRANSPORT_RULES.maximumConstructionPlacements)) {
        throw new Error("Transport bridge cost does not match the declared span");
      }
      const previousKeys = new Set(previous.cells.map(({ x, y }) => `${x},${y}`));
      const added = route.cells.filter(({ x, y }) => !previousKeys.has(`${x},${y}`));
      const addedKeys = new Set(added.map(({ x, y }) => `${x},${y}`));
      const spanKeys = new Set(span.cells.map(({ x, y }) => `${x},${y}`));
      const orderedSpan = [...span.cells].sort((left, right) => left.y === right.y ? left.x - right.x : left.y - right.y);
      const horizontal = orderedSpan[0]!.y === orderedSpan.at(-1)!.y;
      const approaches = horizontal
        ? [{ x: orderedSpan[0]!.x - 1, y: orderedSpan[0]!.y }, { x: orderedSpan.at(-1)!.x + 1, y: orderedSpan[0]!.y }]
        : [{ x: orderedSpan[0]!.x, y: orderedSpan[0]!.y - 1 }, { x: orderedSpan[0]!.x, y: orderedSpan.at(-1)!.y + 1 }];
      const connectedApproaches = approaches.filter((approach) => previous.cells.some((cell) => cell.x === approach.x && cell.y === approach.y));
      const farApproach = approaches.find((approach) => !connectedApproaches.some((connected) => connected.x === approach.x && connected.y === approach.y));
      const terminal = connectedApproaches.length === 1
        ? previous.cells.find((cell) => cell.x === connectedApproaches[0]!.x && cell.y === connectedApproaches[0]!.y) : undefined;
      const terminalConnections = terminal ? previous.cells.filter((cell) => cell !== terminal
        && Math.abs(cell.x - terminal.x) + Math.abs(cell.y - terminal.y) === 1).length
        + [previous.origin, previous.destination].filter((endpoint) => endpoint
          && Math.abs(endpoint.x - terminal.x) + Math.abs(endpoint.y - terminal.y) === 1).length : 0;
      const spanCellKeys = new Set(span.cells.map(({ x, y }) => `${x},${y}`));
      const infrastructureBeforeBridge = projectTransportInfrastructure(
        [...expectedRoutes.values()], [...expectedCrossings.values()], [...expectedCellModes.values()],
      );
      const expectedShippingLayers = span.cells.flatMap((cell) => (infrastructureBeforeBridge.get(`${cell.x},${cell.y}`) ?? [])
        .filter(({ routeId: occupiedRouteId }) => occupiedRouteId !== route.id)
        .map((layer) => ({ cell, layer })));
      const shippingCrossingIds = new Set(shippingCrossings.map(({ id }) => id));
      const validShippingCrossings = shippingCrossings.length === expectedShippingLayers.length
        && shippingCrossingIds.size === shippingCrossings.length
        && shippingCrossings.every((crossing) => crossing.id
          && !expectedCrossings.has(crossing.id)
          && spanCellKeys.has(`${crossing.cell.x},${crossing.cell.y}`)
          && crossing.overRouteId === route.id
          && expectedShippingLayers.some(({ cell, layer }) => cell.x === crossing.cell.x && cell.y === crossing.cell.y
            && layer.routeId === crossing.underRouteId && layer.mode === "shipping"));
      const occupiedByUnsupportedRoute = expectedShippingLayers.some(({ layer }) => layer.mode !== "shipping")
        || expectedShippingLayers.some(({ cell, layer }) => !shippingCrossings.some((crossing) => crossing.cell.x === cell.x
          && crossing.cell.y === cell.y && crossing.underRouteId === layer.routeId));
      const farApproachOccupied = farApproach && ([...expectedRoutes.values()].some((candidate) => candidate.cells.some((cell) => cell.x === farApproach.x && cell.y === farApproach.y))
        || map.towns.some((town) => town.x === farApproach.x && town.y === farApproach.y));
      if (route.cells.length !== previous.cells.length + span.cells.length
        || previous.cells.some(({ x, y }) => !route.cells.some((cell) => cell.x === x && cell.y === y))
        || addedKeys.size !== spanKeys.size || [...spanKeys].some((cell) => !addedKeys.has(cell))
        || !validShippingCrossings || occupiedByUnsupportedRoute
        || connectedApproaches.length !== 1 || terminalConnections !== 1 || !farApproach || farApproachOccupied
        || route.origin?.id !== previous.origin?.id || route.destination?.id !== previous.destination?.id
        || route.parentRouteId !== previous.parentRouteId || JSON.stringify(route.absorbedRouteIds) !== JSON.stringify(previous.absorbedRouteIds)) {
        throw new Error("Transport bridge does not atomically extend its declared route and span");
      }
      const nextRoutes = [...expectedRoutes.values()].filter(({ id }) => id !== route.id).concat(route);
      const nextCrossings = [...expectedCrossings.values(), ...shippingCrossings];
      projectTransportInfrastructure(nextRoutes, nextCrossings, [...expectedCellModes.values()]);
      if (cardPlacement) expectedActiveConstructionCard = consumeTransportConstructionCardPlacements(
        expectedActiveConstructionCard!, event.placementAllowanceCost, false,
      );
      else currentPlacements += event.placementAllowanceCost;
      if (!cardPlacement) currentPrimaryActionUsed = true;
      expectedRoutes.set(route.id, route);
      shippingCrossings.forEach((crossing) => expectedCrossings.set(crossing.id, crossing));
      expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! - event.routeTileCost);
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.cashCostCents);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - event.stoneCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - event.ironCost);
    } else if (event.type === "distribution-center-built") {
      const facility: TransportDistributionCenter = event.facility;
      const route: TransportRouteRecord | undefined = expectedRoutes.get(facility.supportingRouteId);
      const resourcesEnabled = TRANSPORT_PRESET_FEATURES[config.preset].resources;
      const expectedMaterialCost = resourcesEnabled ? TRANSPORT_RULES.distributionCenterMaterialCost : 0;
      const expectedCashCost = subsidizedCashCost(event.playerId, TRANSPORT_RULES.distributionCenterCashCents);
      const routeTownIds = route
        ? [route.origin, route.destination].flatMap((endpoint) => endpoint?.kind === "town" ? [endpoint.id] : [])
        : [];
      const directApproach = route?.ownerId === event.playerId || [...expectedRoutes.values()].some((candidate) => (
        candidate.ownerId === event.playerId && candidate.mode !== "shipping" && candidate.status === "operational"
        && [candidate.origin, candidate.destination].some((endpoint) => endpoint?.kind === "town" && routeTownIds.includes(endpoint.id))
      ));
      if (!facility?.id || expectedDistributionCenters.has(facility.id) || !route
        || facility.ownerId !== event.playerId || facility.tier !== "basic" || facility.decommissioning !== null
        || facility.createdSequence !== events.length + 1 || facility.sharedResourceTurnCount !== 0
        || route.mode === "shipping" || route.status !== "operational"
        || !route.cells.some(({ x, y }) => x === facility.cell.x && y === facility.cell.y)
        || [...expectedDistributionCenters.values()].some(({ supportingRouteId }) => supportingRouteId === route.id)
        || !directApproach || currentPrimaryActionUsed
        || expectedDistributionCentersRemaining.get(event.playerId)! < 1
        || event.cashCostCents !== expectedCashCost
        || event.woodCost !== expectedMaterialCost || event.stoneCost !== expectedMaterialCost || event.ironCost !== expectedMaterialCost
        || expectedCash.get(event.playerId)! < event.cashCostCents
        || expectedWood.get(event.playerId)! < event.woodCost
        || expectedStone.get(event.playerId)! < event.stoneCost
        || expectedIron.get(event.playerId)! < event.ironCost) {
        throw new Error("Transport setup contains an invalid distribution-center event");
      }
      expectedDistributionCenters.set(facility.id, facility);
      expectedDistributionCentersRemaining.set(
        event.playerId,
        expectedDistributionCentersRemaining.get(event.playerId)! - 1,
      );
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.cashCostCents);
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! - event.woodCost);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - event.stoneCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - event.ironCost);
      currentPrimaryActionUsed = true;
    } else if (event.type === "distribution-center-upgraded") {
      const facility = expectedDistributionCenters.get(event.facilityId);
      const terminal = facility?.tier === "basic";
      const expectedFromTier = terminal ? "basic" : "terminal";
      const expectedToTier = terminal ? "terminal" : "hub";
      const expectedCashCost = subsidizedCashCost(
        event.playerId,
        terminal ? TRANSPORT_RULES.terminalUpgradeCashCents : TRANSPORT_RULES.hubUpgradeCashCents,
      );
      const expectedMaterialCost = terminal ? TRANSPORT_RULES.terminalUpgradeMaterialCost : TRANSPORT_RULES.hubUpgradeMaterialCost;
      const expectedMoveCost = terminal ? TRANSPORT_RULES.terminalUpgradeDevelopmentMoves : TRANSPORT_RULES.hubUpgradeDevelopmentMoves;
      if (!facility || facility.ownerId !== event.playerId || facility.tier === "hub" || facility.decommissioning
        || !TRANSPORT_PRESET_FEATURES[config.preset].advancedInfrastructure
        || event.fromTier !== expectedFromTier || event.toTier !== expectedToTier
        || event.cashCostCents !== expectedCashCost
        || event.woodCost !== expectedMaterialCost || event.stoneCost !== expectedMaterialCost || event.ironCost !== expectedMaterialCost
        || event.developmentMoveCost !== expectedMoveCost || currentDevelopmentMoves + expectedMoveCost > 6
        || expectedCash.get(event.playerId)! < expectedCashCost
        || expectedWood.get(event.playerId)! < expectedMaterialCost
        || expectedStone.get(event.playerId)! < expectedMaterialCost
        || expectedIron.get(event.playerId)! < expectedMaterialCost) {
        throw new Error("Transport setup contains an invalid facility-upgrade event");
      }
      expectedDistributionCenters.set(facility.id, { ...facility, tier: expectedToTier });
      expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - expectedCashCost);
      expectedWood.set(event.playerId, expectedWood.get(event.playerId)! - expectedMaterialCost);
      expectedStone.set(event.playerId, expectedStone.get(event.playerId)! - expectedMaterialCost);
      expectedIron.set(event.playerId, expectedIron.get(event.playerId)! - expectedMaterialCost);
      currentDevelopmentMoves += expectedMoveCost;
    } else if (event.type === "distribution-center-decommissioning-started") {
      const quote = transportFacilityDecommissionOptions(replayStateSnapshot(), event.playerId)
        .find((candidate) => candidate.facilityId === event.facilityId);
      if (!quote || !quote.available || quote.immediate
        || event.noticeRound !== quote.noticeRound || event.removalRound !== quote.removalRound) {
        throw new Error("Transport setup contains an invalid facility-decommissioning notice");
      }
      const facility = expectedDistributionCenters.get(event.facilityId)!;
      expectedDistributionCenters.set(event.facilityId, {
        ...facility,
        decommissioning: { noticeRound: event.noticeRound, removalRound: event.removalRound },
      });
      currentPrimaryActionUsed = true;
    } else if (event.type === "distribution-center-removed") {
      const snapshot = replayStateSnapshot();
      const facility = expectedDistributionCenters.get(event.facilityId);
      const immediateQuote = transportFacilityDecommissionOptions(snapshot, event.facilityOwnerId)
        .find((candidate) => candidate.facilityId === event.facilityId);
      const currentRound = 1 + Math.floor(endedTurns / players.length);
      const completesRound = endedTurns % players.length === players.length - 1;
      const boundedFinalRound = Math.min(
        config.roundCap === "unlimited" ? Number.MAX_SAFE_INTEGER : config.roundCap,
        expectedEndgame?.finalRound ?? Number.MAX_SAFE_INTEGER,
      );
      const reachesFinalScoring = completesRound && currentRound >= boundedFinalRound;
      const noticeExpired = Boolean(facility?.decommissioning && completesRound
        && currentRound + 1 >= facility.decommissioning.removalRound);
      const validImmediate = event.reason === "immediate" && event.playerId === event.facilityOwnerId
        && immediateQuote?.available && immediateQuote.immediate;
      const validAutomatic = event.reason === "final-scoring" ? reachesFinalScoring && Boolean(facility?.decommissioning)
        : event.reason === "notice-expired" ? noticeExpired && !reachesFinalScoring : false;
      if (!facility || facility.ownerId !== event.facilityOwnerId || (!validImmediate && !validAutomatic)) {
        throw new Error("Transport setup contains an invalid facility removal");
      }
      const plan = planTransportFacilityRemoval(snapshot, event.facilityId);
      const recovery = transportFacilityRecovery(snapshot, event.facilityId);
      const storage = transportMaterialStorageFor(event.facilityOwnerId, plan.routes, plan.distributionCenters);
      const overflow = resolveTransportMaterialOverflow({
        wood: expectedWood.get(event.facilityOwnerId)! + recovery.materials.wood,
        stone: expectedStone.get(event.facilityOwnerId)! + recovery.materials.stone,
        iron: expectedIron.get(event.facilityOwnerId)! + recovery.materials.iron,
      }, Math.max(0, storage - transportReservedTradeMaterials(snapshot, event.facilityOwnerId)));
      const overflowUnits = overflow.overflowSold.wood + overflow.overflowSold.stone + overflow.overflowSold.iron;
      const overflowCashCents = overflowUnits * TRANSPORT_RULES.materialOverflowSaleCents;
      if (event.recoveredCashCents !== recovery.cashCents
        || JSON.stringify(event.recoveredMaterials) !== JSON.stringify(recovery.materials)
        || JSON.stringify(event.overflowSold) !== JSON.stringify(overflow.overflowSold)
        || event.overflowCashCents !== overflowCashCents) {
        throw new Error("Transport setup contains invalid facility recovery proceeds");
      }
      expectedRoutes.clear();
      plan.routes.forEach((route) => expectedRoutes.set(route.id, route));
      expectedDistributionCenters.delete(event.facilityId);
      expectedCash.set(event.facilityOwnerId, expectedCash.get(event.facilityOwnerId)!
        + recovery.cashCents + overflowCashCents);
      expectedWood.set(event.facilityOwnerId, overflow.materials.wood);
      expectedStone.set(event.facilityOwnerId, overflow.materials.stone);
      expectedIron.set(event.facilityOwnerId, overflow.materials.iron);
      if (validImmediate) currentPrimaryActionUsed = true;
    } else if (event.type === "endgame-triggered") {
      const natural = expectedTileBank === 0 && map.towns.every((town) => [...expectedRoutes.values()].some((route) => route.status === "operational"
        && (route.origin?.id === town.id || route.destination?.id === town.id)));
      const expectedInitialFinalRound = event.reason === "natural"
        ? 1 + Math.floor(endedTurns / players.length)
        : 1 + Math.floor(endedTurns / players.length) + 10;
      if (expectedEndgame || event.triggeredRound !== 1 + Math.floor(endedTurns / players.length)
        || event.initialFinalRound !== expectedInitialFinalRound
        || (event.reason === "natural" ? !natural : expectedTileBank !== 0 || natural)) {
        throw new Error("Transport setup contains an invalid endgame trigger");
      }
      expectedEndgame = {
        reason: event.reason,
        initiatorId: event.playerId,
        triggeredRound: event.triggeredRound,
        initialFinalRound: event.initialFinalRound,
        finalRound: event.initialFinalRound,
        secondedPlayerIds: [],
      };
    } else if (event.type === "endgame-countdown-seconded") {
      if (!expectedEndgame || expectedEndgame.reason !== "countdown"
        || expectedEndgame.initiatorId === event.playerId || expectedEndgame.secondedPlayerIds.includes(event.playerId)) {
        throw new Error("Transport setup contains an invalid countdown second");
      }
      const countdown = expectedEndgame as TransportEndgameState;
      expectedEndgame = { ...countdown, secondedPlayerIds: [...countdown.secondedPlayerIds, event.playerId] };
    } else if (event.type === "endgame-naturalized") {
      const natural = expectedTileBank === 0 && map.towns.every((town) => [...expectedRoutes.values()].some((route) => route.status === "operational"
        && (route.origin?.id === town.id || route.destination?.id === town.id)));
      const currentRound = 1 + Math.floor(endedTurns / players.length);
      if (!expectedEndgame || expectedEndgame.reason !== "countdown" || !natural || event.finalRound !== currentRound) {
        throw new Error("Transport setup contains an invalid natural endgame transition");
      }
      const countdown = expectedEndgame as TransportEndgameState;
      expectedEndgame = { ...countdown, reason: "natural", finalRound: currentRound };
    } else if (event.type === "turn-ended") {
      assertTransportConstructionCardMayEndTurn(expectedActiveConstructionCard);
      const completesRound = endedTurns % players.length === players.length - 1;
      const currentRound = 1 + Math.floor(endedTurns / players.length);
      if (completesRound && expectedEndgame?.reason === "countdown") {
        const countdown = expectedEndgame as TransportEndgameState;
        expectedEndgame = {
          ...countdown,
          finalRound: transportCountdownFinalRoundAtBoundary(
            countdown.initialFinalRound,
            countdown.secondedPlayerIds.length,
            currentRound,
          ),
        };
      }
      const boundedFinalRound = Math.min(
        config.roundCap === "unlimited" ? Number.MAX_SAFE_INTEGER : config.roundCap,
        expectedEndgame?.finalRound ?? Number.MAX_SAFE_INTEGER,
      );
      if (completesRound && currentRound >= boundedFinalRound) {
        for (const offer of expectedTradeOffers.values()) {
          expectedCash.set(offer.ownerId, expectedCash.get(offer.ownerId)! + offer.give.cashCents);
          expectedWood.set(offer.ownerId, expectedWood.get(offer.ownerId)! + offer.give.wood);
          expectedStone.set(offer.ownerId, expectedStone.get(offer.ownerId)! + offer.give.stone);
          expectedIron.set(offer.ownerId, expectedIron.get(offer.ownerId)! + offer.give.iron);
        }
        expectedTradeOffers.clear();
      }
      endedTurns += 1;
      expectedConstructionSubsidies = expectedConstructionSubsidies.flatMap((subsidy) => subsidy.playerId !== event.playerId
        ? [subsidy]
        : subsidy.turnsRemaining > 1
          ? [{ ...subsidy, turnsRemaining: (subsidy.turnsRemaining - 1) as 1 | 2 }]
          : []);
      expectedCeaseAndDesists = expectedCeaseAndDesists.flatMap((effect) => effect.playerId !== event.playerId
        ? [effect]
        : effect.turnsRemaining > 1
          ? [{ ...effect, turnsRemaining: effect.turnsRemaining - 1 }]
          : []);
      expectedActiveConstructionCard = null;
      expectedTurn += 1;
      currentBought = 0;
      currentSold = 0;
      currentMaterialsBought = 0;
      currentPlacements = 0;
      currentDevelopmentMoves = 0;
      currentPrimaryActionUsed = false;
      currentRegularActionCardPlayed = false;
      incomeCollectedForTurn = false;
    } else {
      throw new Error("Transport setup contains invalid turn events");
    }
    events.push(event);
  }
  const turnAllowances = validateTransportTurnAllowances(state.turnAllowances);
  if (state.status === "playing" && !incomeCollectedForTurn) throw new Error("Transport current turn is missing its availability income");
  if (state.status === "completed" && incomeCollectedForTurn) throw new Error("Transport completed games cannot collect another turn's income");
  if (turnAllowances.routeTilesBought !== currentBought || turnAllowances.routeTilesSold !== currentSold
    || turnAllowances.materialsBought !== currentMaterialsBought || turnAllowances.constructionPlacements !== currentPlacements
    || turnAllowances.developmentMoves !== currentDevelopmentMoves
    || turnAllowances.primaryActionUsed !== currentPrimaryActionUsed
    || turnAllowances.regularActionCardPlayed !== currentRegularActionCardPlayed) {
    throw new Error("Transport inventory events do not match current turn allowances");
  }
  if (state.tileBankCount !== expectedTileBank
    || players.some((player) => player.routeTiles !== expectedRouteTiles.get(player.id))) {
    throw new Error("Transport route-tile inventory does not match committed events");
  }
  if (players.some((player) => player.cashCents !== expectedCash.get(player.id))) {
    throw new Error("Transport player cash does not match committed events");
  }
  if (players.some((player) => player.materials.stone !== expectedStone.get(player.id)
    || player.materials.iron !== expectedIron.get(player.id) || player.materials.wood !== expectedWood.get(player.id))) {
    throw new Error("Transport player materials do not match committed events");
  }
  if (players.some((player) => player.distributionCentersRemaining !== expectedDistributionCentersRemaining.get(player.id))) {
    throw new Error("Transport distribution-center allowances do not match committed events");
  }
  if (Number(state.actionCardDrawCount) !== expectedActionCardDrawCount
    || JSON.stringify(retiredActionCards) !== JSON.stringify(expectedRetiredActionCards)
    || players.some((player) => JSON.stringify(player.actionCards) !== JSON.stringify(expectedActionCards.get(player.id)))) {
    throw new Error("Transport action cards do not match committed draw events");
  }
  if (JSON.stringify(productionBooms) !== JSON.stringify(expectedProductionBooms)) {
    throw new Error("Transport Production Boom effects do not match committed events");
  }
  if (JSON.stringify(constructionSubsidies) !== JSON.stringify(expectedConstructionSubsidies)) {
    throw new Error("Transport Construction Subsidy effects do not match committed events");
  }
  if (JSON.stringify(legalProtections) !== JSON.stringify(expectedLegalProtections)
    || JSON.stringify(ceaseAndDesists) !== JSON.stringify(expectedCeaseAndDesists)
    || JSON.stringify(productionRestrictions) !== JSON.stringify(expectedProductionRestrictions)
    || JSON.stringify(pendingHostileActions) !== JSON.stringify(expectedPendingHostileActions)) {
    throw new Error("Transport hostile-action effects do not match committed events");
  }
  if (JSON.stringify(ordinaryAcquisitionPlayerIds) !== JSON.stringify(expectedOrdinaryAcquisitionPlayerIds)
    || JSON.stringify(acquisitionImmunities) !== JSON.stringify(expectedAcquisitionImmunities)) {
    throw new Error("Transport acquisition state does not match committed events");
  }
  if (JSON.stringify(activeConstructionCard) !== JSON.stringify(expectedActiveConstructionCard)) {
    throw new Error("Transport construction-card draft does not match committed events");
  }
  if (JSON.stringify(tradeOffers) !== JSON.stringify([...expectedTradeOffers.values()])) {
    throw new Error("Transport trade offers do not match committed events");
  }
  if (JSON.stringify(state.endgame) !== JSON.stringify(expectedEndgame)) {
    throw new Error("Transport endgame state does not match committed events");
  }
  if (players.some((player) => player.materialStorage !== transportMaterialStorageFor(
    player.id,
    [...expectedRoutes.values()],
    [...expectedDistributionCenters.values()],
  ))) {
    throw new Error("Transport material storage does not match operational routes");
  }
  const routes = state.routes.map(validateTransportRouteRecord);
  if (routes.length !== expectedRoutes.size || routes.some((route) => JSON.stringify(route) !== JSON.stringify(expectedRoutes.get(route.id)))) {
    throw new Error("Transport routes do not match committed construction events");
  }
  const crossings = state.crossings as TransportCompetitorCrossingRecord[];
  if (crossings.length !== expectedCrossings.size
    || crossings.some((crossing) => JSON.stringify(crossing) !== JSON.stringify(expectedCrossings.get(crossing.id)))) {
    throw new Error("Transport crossings do not match committed construction events");
  }
  const townMilestoneAwards = state.townMilestoneAwards as TransportTownMilestoneAward[];
  if (townMilestoneAwards.length !== expectedTownMilestoneAwards.length
    || townMilestoneAwards.some((award, index) => JSON.stringify(award) !== JSON.stringify(expectedTownMilestoneAwards[index]))) {
    throw new Error("Transport town milestone ledger does not match committed route completions");
  }
  const cellModes = state.cellModes as TransportCellModeRecord[];
  if (cellModes.length !== expectedCellModes.size
    || cellModes.some((record) => JSON.stringify(record) !== JSON.stringify(expectedCellModes.get(`${record.routeId}@${record.cell.x},${record.cell.y}`)))) {
    throw new Error("Transport cell modes do not match committed development events");
  }
  const cellLevels = state.cellLevels as TransportCellLevelRecord[];
  if (cellLevels.length !== expectedCellLevels.size
    || cellLevels.some((record) => JSON.stringify(record) !== JSON.stringify(expectedCellLevels.get(`${record.routeId}@${record.cell.x},${record.cell.y}`)))) {
    throw new Error("Transport cell levels do not match committed development events");
  }
  const protectedCells = state.protectedCells as TransportProtectionRecord[];
  if (protectedCells.length !== expectedProtectedCells.size
    || protectedCells.some((record) => JSON.stringify(record) !== JSON.stringify(expectedProtectedCells.get(`${record.routeId}@${record.cell.x},${record.cell.y}`)))) {
    throw new Error("Transport protected cells do not match committed development events");
  }
  const distributionCenters = state.distributionCenters as TransportDistributionCenter[];
  if (distributionCenters.length !== expectedDistributionCenters.size
    || distributionCenters.some((facility) => JSON.stringify(facility) !== JSON.stringify(expectedDistributionCenters.get(facility.id)))) {
    throw new Error("Transport distribution centers do not match committed facility events");
  }
  projectTransportInfrastructure(routes, crossings, cellModes);
  if (state.status === "selecting-villages") {
    if (state.selectionIndex >= players.length || state.turnOrder.length !== 0
      || gameplayEvents.length !== 0 || state.roundNumber !== 0 || state.turnNumber !== 0 || state.currentTurnIndex !== 0) {
      throw new Error("Transport setup selection phase is inconsistent");
    }
  } else if (state.selectionIndex !== players.length
    || state.roundNumber !== (state.status === "completed" ? Math.floor(endedTurns / players.length) : 1 + Math.floor(endedTurns / players.length))
    || state.turnNumber !== endedTurns + 1
    || state.currentTurnIndex !== endedTurns % players.length
    || JSON.stringify(state.turnOrder) !== JSON.stringify([...state.selectionOrder].reverse())
    || (state.status === "completed" && (() => {
      const configured = config.roundCap === "unlimited" ? Number.MAX_SAFE_INTEGER : config.roundCap;
      const finalRound = Math.min(configured, expectedEndgame?.finalRound ?? Number.MAX_SAFE_INTEGER);
      return !Number.isFinite(finalRound) || endedTurns !== finalRound * players.length;
    })())) {
    const configured = config.roundCap === "unlimited" ? Number.MAX_SAFE_INTEGER : config.roundCap;
    const finalRound = Math.min(configured, expectedEndgame?.finalRound ?? Number.MAX_SAFE_INTEGER);
    throw new Error(`Transport setup playing phase is inconsistent: status=${state.status}; selection=${state.selectionIndex}/${players.length}; round=${state.roundNumber}/${state.status === "completed" ? Math.floor(endedTurns / players.length) : 1 + Math.floor(endedTurns / players.length)}; turn=${state.turnNumber}/${endedTurns + 1}; index=${state.currentTurnIndex}/${endedTurns % players.length}; ended=${endedTurns}; final=${finalRound}`);
  }
  return {
    ...state,
    config,
    map,
    resources: state.resources as TransportResource[],
    randomStreams,
    actionCardOrder,
    retiredActionCards,
    legalProtections,
    ceaseAndDesists,
    productionRestrictions,
    pendingHostileActions,
    ordinaryAcquisitionPlayerIds,
    acquisitionImmunities,
    players,
    turnAllowances,
    routes,
    crossings,
    cellLevels,
    protectedCells,
    distributionCenters,
    events,
  } as TransportSetupState;
}
