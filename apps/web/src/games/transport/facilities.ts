import {
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  currentTransportPlayer,
  assertTransportFacilityUnlocked,
  assertTransportRouteUnlocked,
  transportMaterialStorageFor,
  validateTransportSetupState,
  type TransportDistributionCenter,
  type TransportSetupState,
} from "./domain.ts";
import type { TransportCoordinate, TransportRouteRecord } from "./routes.ts";
import { transportSubsidizedCashCost } from "./discounts.ts";

const key = ({ x, y }: TransportCoordinate): string => `${x},${y}`;

function routeTownIds(route: TransportRouteRecord): readonly string[] {
  return [route.origin, route.destination].flatMap((endpoint) => endpoint?.kind === "town" ? [endpoint.id] : []);
}

function hasDirectNetworkApproach(state: TransportSetupState, playerId: string, target: TransportRouteRecord): boolean {
  const targetTowns = new Set(routeTownIds(target));
  return state.routes.some((route) => route.ownerId === playerId && route.mode !== "shipping" && route.status === "operational"
    && routeTownIds(route).some((townId) => targetTowns.has(townId)));
}

export type TransportDistributionCenterOption = Readonly<{
  routeId: string;
  cell: TransportCoordinate;
  routeOwnerId: string;
  sharedAccess: boolean;
  cashCostCents: number;
  woodCost: number;
  stoneCost: number;
  ironCost: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

export function transportDistributionCenterOptions(
  state: TransportSetupState,
  playerId: string,
): readonly TransportDistributionCenterOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing") return [];
  const resourcesEnabled = TRANSPORT_PRESET_FEATURES[state.config.preset].resources;
  const materialCost = resourcesEnabled ? TRANSPORT_RULES.distributionCenterMaterialCost : 0;
  const cashCostCents = transportSubsidizedCashCost(state, playerId, TRANSPORT_RULES.distributionCenterCashCents);
  const occupiedRouteIds = new Set(state.distributionCenters.map(({ supportingRouteId }) => supportingRouteId));
  const options: TransportDistributionCenterOption[] = [];
  for (const route of state.routes) {
    // A facility's supporting route permanently records two original towns for
    // its revenue and shared-access economy. A DC-to-town branch is still a
    // valid operational route, but it cannot recursively support another DC.
    if (route.mode === "shipping" || route.status !== "operational" || routeTownIds(route).length !== 2
      || occupiedRouteIds.has(route.id)) continue;
    const sharedAccess = route.ownerId !== playerId;
    if (sharedAccess && !hasDirectNetworkApproach(state, playerId, route)) continue;
    for (const cell of route.cells) {
      let unavailableReason: string | null = null;
      if (state.turnAllowances.primaryActionUsed) unavailableReason = "The turn's primary action has already been used";
      else if (player.distributionCentersRemaining < 1) unavailableReason = "No lifetime distribution-center allowances remain";
      else if (player.cashCents < cashCostCents) unavailableReason = "Not enough fictional cash";
      else if (player.materials.wood < materialCost || player.materials.stone < materialCost || player.materials.iron < materialCost) {
        unavailableReason = "Not enough wood, stone, and iron";
      }
      options.push({
        routeId: route.id,
        cell,
        routeOwnerId: route.ownerId,
        sharedAccess,
        cashCostCents,
        woodCost: materialCost,
        stoneCost: materialCost,
        ironCost: materialCost,
        affordable: unavailableReason === null,
        unavailableReason,
      });
    }
  }
  return options;
}

export function buildTransportDistributionCenter(
  state: TransportSetupState,
  playerId: string,
  routeId: string,
  cell: TransportCoordinate,
): TransportSetupState {
  assertTransportRouteUnlocked(state, routeId);
  const option = transportDistributionCenterOptions(state, playerId)
    .find((candidate) => candidate.routeId === routeId && key(candidate.cell) === key(cell));
  if (!option) throw new Error("That cell is not eligible for a distribution center");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "That distribution center cannot be built");
  const facility: TransportDistributionCenter = {
    id: `dc-${state.events.filter(({ type }) => type === "distribution-center-built").length + 1}`,
    ownerId: playerId,
    supportingRouteId: routeId,
    cell,
    tier: "basic",
    createdSequence: state.events.length + 1,
    sharedResourceTurnCount: 0,
    decommissioning: null,
  };
  const facilities = [...state.distributionCenters, facility];
  return validateTransportSetupState({
    ...state,
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      cashCents: player.cashCents - option.cashCostCents,
      materials: {
        wood: player.materials.wood - option.woodCost,
        stone: player.materials.stone - option.stoneCost,
        iron: player.materials.iron - option.ironCost,
      },
      materialStorage: transportMaterialStorageFor(playerId, state.routes, facilities),
      distributionCentersRemaining: player.distributionCentersRemaining - 1,
    } : player),
    distributionCenters: facilities,
    turnAllowances: { ...state.turnAllowances, primaryActionUsed: true },
    events: [...state.events, {
      type: "distribution-center-built",
      playerId,
      turnNumber: state.turnNumber,
      facility,
      cashCostCents: option.cashCostCents,
      woodCost: option.woodCost,
      stoneCost: option.stoneCost,
      ironCost: option.ironCost,
    }],
  });
}

export type TransportFacilityUpgradeOption = Readonly<{
  facilityId: string;
  fromTier: "basic" | "terminal";
  toTier: "terminal" | "hub";
  cashCostCents: number;
  woodCost: number;
  stoneCost: number;
  ironCost: number;
  developmentMoveCost: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

export function transportFacilityUpgradeOptions(
  state: TransportSetupState,
  playerId: string,
): readonly TransportFacilityUpgradeOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing"
    || !TRANSPORT_PRESET_FEATURES[state.config.preset].advancedInfrastructure) return [];
  return state.distributionCenters.flatMap((facility): TransportFacilityUpgradeOption[] => {
    if (facility.ownerId !== playerId || facility.tier === "hub" || facility.decommissioning) return [];
    const terminal = facility.tier === "basic";
    const cashCostCents = transportSubsidizedCashCost(
      state,
      playerId,
      terminal ? TRANSPORT_RULES.terminalUpgradeCashCents : TRANSPORT_RULES.hubUpgradeCashCents,
    );
    const materialCost = terminal ? TRANSPORT_RULES.terminalUpgradeMaterialCost : TRANSPORT_RULES.hubUpgradeMaterialCost;
    const developmentMoveCost = terminal
      ? TRANSPORT_RULES.terminalUpgradeDevelopmentMoves
      : TRANSPORT_RULES.hubUpgradeDevelopmentMoves;
    let unavailableReason: string | null = null;
    if (state.turnAllowances.developmentMoves + developmentMoveCost > 6) unavailableReason = "Not enough development moves remain";
    else if (player.cashCents < cashCostCents) unavailableReason = "Not enough fictional cash";
    else if (player.materials.wood < materialCost || player.materials.stone < materialCost || player.materials.iron < materialCost) {
      unavailableReason = "Not enough wood, stone, and iron";
    }
    return [{
      facilityId: facility.id,
      fromTier: terminal ? "basic" : "terminal",
      toTier: terminal ? "terminal" : "hub",
      cashCostCents,
      woodCost: materialCost,
      stoneCost: materialCost,
      ironCost: materialCost,
      developmentMoveCost,
      affordable: unavailableReason === null,
      unavailableReason,
    }];
  });
}

export function upgradeTransportFacility(
  state: TransportSetupState,
  playerId: string,
  facilityId: string,
): TransportSetupState {
  assertTransportFacilityUnlocked(state, facilityId);
  const option = transportFacilityUpgradeOptions(state, playerId).find((candidate) => candidate.facilityId === facilityId);
  if (!option) throw new Error("That facility is not eligible for an upgrade");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "That facility cannot be upgraded");
  const facilities = state.distributionCenters.map((facility) => facility.id === facilityId
    ? { ...facility, tier: option.toTier }
    : facility);
  return validateTransportSetupState({
    ...state,
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      cashCents: player.cashCents - option.cashCostCents,
      materials: {
        wood: player.materials.wood - option.woodCost,
        stone: player.materials.stone - option.stoneCost,
        iron: player.materials.iron - option.ironCost,
      },
      materialStorage: transportMaterialStorageFor(playerId, state.routes, facilities),
    } : player),
    distributionCenters: facilities,
    turnAllowances: {
      ...state.turnAllowances,
      developmentMoves: state.turnAllowances.developmentMoves + option.developmentMoveCost,
    },
    events: [...state.events, {
      type: "distribution-center-upgraded",
      playerId,
      turnNumber: state.turnNumber,
      facilityId,
      fromTier: option.fromTier,
      toTier: option.toTier,
      cashCostCents: option.cashCostCents,
      woodCost: option.woodCost,
      stoneCost: option.stoneCost,
      ironCost: option.ironCost,
      developmentMoveCost: option.developmentMoveCost,
    }],
  });
}
