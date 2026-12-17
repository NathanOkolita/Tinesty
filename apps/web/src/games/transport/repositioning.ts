import {
  assertTransportConstructionAllowed,
  assertTransportRouteUnlocked,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  currentTransportPlayer,
  transportMaterialStorageFor,
  transportTownRewardForCompletedRoute,
  validateTransportSetupState,
  type TransportSetupState,
} from "./domain.ts";
import { transportConstructionOptions, transportRailConstructionOptions } from "./construction.ts";
import { transportShippingOptions } from "./shipping.ts";
import { transportRouteCellDirections } from "./infrastructure.ts";
import { validateTransportRouteRecord, type TransportCoordinate, type TransportRouteEndpoint, type TransportRouteRecord } from "./routes.ts";
import { transportSubsidizedCashCost } from "./discounts.ts";
import { transportBridgeOptions } from "./bridges.ts";
import type { TransportCompetitorCrossingRecord } from "./infrastructure.ts";

const key = ({ x, y }: TransportCoordinate): string => `${x},${y}`;
const same = (left: TransportCoordinate, right: TransportCoordinate): boolean => left.x === right.x && left.y === right.y;

export type TransportRepositionOption = Readonly<{
  routeId: string;
  source: TransportCoordinate;
  destination: TransportCoordinate;
  destinationTownId: string | null;
  route: TransportRouteRecord;
  placementAllowanceCost: 2;
  placementFeeCents: number;
  modeCashCostCents: number;
  woodCost: number;
  stoneCost: number;
  ironCost: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

export type TransportBridgeRepositionOption = Readonly<{
  routeId: string;
  sourceSpanId: string;
  destinationSpanId: string;
  sourceCells: readonly TransportCoordinate[];
  destinationCells: readonly TransportCoordinate[];
  route: TransportRouteRecord;
  removedCrossingIds: readonly string[];
  shippingCrossings: readonly TransportCompetitorCrossingRecord[];
  placementAllowanceCost: 2;
  placementFeeCents: number;
  bridgeCashCostCents: number;
  stoneCost: number;
  ironCost: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

function movableTerminal(state: TransportSetupState, route: TransportRouteRecord, cell: TransportCoordinate): boolean {
  if (route.status !== "unfinished" || route.cells.length < 2 || transportRouteCellDirections(route, cell).length !== 1) return false;
  if (state.distributionCenters.some((facility) => same(facility.cell, cell))) return false;
  if (state.crossings.some((crossing) => same(crossing.cell, cell))) return false;
  if (state.map.bridgeSpans.some((span) => span.cells.some((candidate) => same(candidate, cell)))) return false;
  return true;
}

function placementFees(state: TransportSetupState): number {
  return [1, 2].reduce((total, offset) => total + (
    state.turnAllowances.constructionPlacements + offset > TRANSPORT_RULES.freeConstructionPlacements
      ? TRANSPORT_RULES.additionalPlacementCents : 0
  ), 0);
}

function endpointForTown(state: TransportSetupState, townId: string | null): TransportRouteEndpoint | null {
  const town = townId ? state.map.towns.find(({ id }) => id === townId) : null;
  return town ? { kind: "town", id: town.id, x: town.x, y: town.y } : null;
}

export function transportRepositionOptions(
  state: TransportSetupState,
  playerId: string,
  routeId?: string,
): readonly TransportRepositionOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing" || state.activeConstructionCard
    || state.turnAllowances.constructionPlacements + 2 > TRANSPORT_RULES.maximumConstructionPlacements
    || (state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0)) return [];
  const resourcesEnabled = TRANSPORT_PRESET_FEATURES[state.config.preset].resources;
  const fees = placementFees(state);
  const options: TransportRepositionOption[] = [];
  for (const existing of state.routes) {
    if (existing.ownerId !== playerId || (routeId && existing.id !== routeId)) continue;
    for (const source of existing.cells) {
      if (!movableTerminal(state, existing, source)) continue;
      const baseRoute = validateTransportRouteRecord({
        ...existing,
        cells: existing.cells.filter((cell) => !same(cell, source)),
        destination: null,
        status: "unfinished",
      });
      const temporary: TransportSetupState = {
        ...state,
        routes: state.routes.map((route) => route.id === existing.id ? baseRoute : route),
        players: state.players.map((candidate) => candidate.id === playerId
          ? { ...candidate, routeTiles: candidate.routeTiles + 1 } : candidate),
      };
      const candidates = existing.mode === "shipping"
        ? transportShippingOptions(temporary, playerId)
        : existing.mode === "rail" ? transportRailConstructionOptions(temporary, playerId)
          : transportConstructionOptions(temporary, playerId);
      for (const candidate of candidates) {
        if (candidate.x === source.x && candidate.y === source.y) continue;
        if (candidate.routeIds.length !== 1 || candidate.routeIds[0] !== existing.id || candidate.mergeAllowed) continue;
        const destinationTownIds = candidate.destinationTownIds.length > 0 ? candidate.destinationTownIds : [null];
        for (const destinationTownId of destinationTownIds) {
          const destination = { x: candidate.x, y: candidate.y };
          const route = validateTransportRouteRecord({
            ...baseRoute,
            cells: [...baseRoute.cells, destination],
            destination: endpointForTown(state, destinationTownId),
            status: destinationTownId ? "operational" : "unfinished",
          });
          const modeCashCostCents = existing.mode === "shipping"
            ? transportSubsidizedCashCost(state, playerId, TRANSPORT_RULES.shippingPlacementCashCents)
            : existing.mode === "rail"
              ? transportSubsidizedCashCost(state, playerId, TRANSPORT_RULES.railConversionCashCentsPerCell) : 0;
          const woodCost = resourcesEnabled && existing.mode === "shipping" ? TRANSPORT_RULES.shippingPlacementWood : 0;
          const stoneCost = resourcesEnabled && existing.mode === "rail" ? TRANSPORT_RULES.railConversionStonePerCell : 0;
          const ironCost = resourcesEnabled && existing.mode === "shipping" ? TRANSPORT_RULES.shippingPlacementIron
            : resourcesEnabled && existing.mode === "rail" ? TRANSPORT_RULES.railConversionIronPerCell : 0;
          let unavailableReason: string | null = null;
          if (player.cashCents < fees + modeCashCostCents) unavailableReason = "Not enough fictional cash";
          else if (player.materials.wood < woodCost || player.materials.stone < stoneCost || player.materials.iron < ironCost) {
            unavailableReason = "Not enough materials";
          }
          options.push({
            routeId: existing.id, source, destination, destinationTownId,
            route, placementAllowanceCost: 2, placementFeeCents: fees,
            modeCashCostCents, woodCost, stoneCost, ironCost,
            affordable: unavailableReason === null, unavailableReason,
          });
        }
      }
    }
  }
  return options;
}

export function repositionTransportInfrastructure(
  state: TransportSetupState,
  playerId: string,
  routeId: string,
  source: TransportCoordinate,
  destination: TransportCoordinate,
  destinationTownId: string | null = null,
): TransportSetupState {
  assertTransportRouteUnlocked(state, routeId);
  assertTransportConstructionAllowed(state, playerId);
  const option = transportRepositionOptions(state, playerId, routeId).find((candidate) => same(candidate.source, source)
    && same(candidate.destination, destination) && candidate.destinationTownId === destinationTownId);
  if (!option) throw new Error("That unfinished route tile cannot be repositioned there");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "That reposition is unavailable");
  const routes = state.routes.map((route) => route.id === routeId ? option.route : route);
  const townReward = transportTownRewardForCompletedRoute(
    state.routes, routes, state.townMilestoneAwards, state.tileBankCount, routeId,
  );
  return validateTransportSetupState({
    ...state,
    tileBankCount: state.tileBankCount - (townReward?.routeTiles ?? 0),
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      routeTiles: player.routeTiles + (townReward?.routeTiles ?? 0),
      cashCents: player.cashCents - option.placementFeeCents - option.modeCashCostCents + (townReward?.cashCents ?? 0),
      materials: {
        wood: player.materials.wood - option.woodCost,
        stone: player.materials.stone - option.stoneCost,
        iron: player.materials.iron - option.ironCost,
      },
      materialStorage: transportMaterialStorageFor(playerId, routes, state.distributionCenters),
    } : player),
    routes,
    townMilestoneAwards: townReward
      ? [...state.townMilestoneAwards, { townId: townReward.townId, milestone: townReward.milestone }]
      : state.townMilestoneAwards,
    turnAllowances: {
      ...state.turnAllowances,
      primaryActionUsed: true,
      constructionPlacements: state.turnAllowances.constructionPlacements + 2,
    },
    events: [...state.events, {
      type: "route-infrastructure-repositioned",
      playerId,
      turnNumber: state.turnNumber,
      route: option.route,
      sourceCells: [source],
      destinationCells: [destination],
      placementAllowanceCost: 2,
      placementFeeCents: option.placementFeeCents,
      modeCashCostCents: option.modeCashCostCents,
      woodCost: option.woodCost,
      stoneCost: option.stoneCost,
      ironCost: option.ironCost,
      townReward,
    }],
  });
}

export function transportBridgeRepositionOptions(
  state: TransportSetupState,
  playerId: string,
  routeId?: string,
): readonly TransportBridgeRepositionOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing" || state.activeConstructionCard
    || state.turnAllowances.constructionPlacements + 2 > TRANSPORT_RULES.maximumConstructionPlacements
    || (state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0)) return [];
  const fees = placementFees(state);
  const options: TransportBridgeRepositionOption[] = [];
  for (const existing of state.routes) {
    if (existing.ownerId !== playerId || existing.status !== "unfinished" || (routeId && existing.id !== routeId)) continue;
    for (const sourceSpan of state.map.bridgeSpans) {
      if (!sourceSpan.cells.every((source) => existing.cells.some((cell) => same(cell, source)))) continue;
      const remainingCells = existing.cells.filter((cell) => !sourceSpan.cells.some((source) => same(cell, source)));
      if (remainingCells.length < 1) continue;
      let baseRoute: TransportRouteRecord;
      try {
        baseRoute = validateTransportRouteRecord({ ...existing, cells: remainingCells, destination: null, status: "unfinished" });
      } catch {
        continue;
      }
      const removedCrossingIds = state.crossings.filter((crossing) => crossing.overRouteId === existing.id
        && sourceSpan.cells.some((cell) => same(cell, crossing.cell))).map(({ id }) => id);
      const temporary: TransportSetupState = {
        ...state,
        routes: state.routes.map((route) => route.id === existing.id ? baseRoute : route),
        crossings: state.crossings.filter(({ id }) => !removedCrossingIds.includes(id)),
        players: state.players.map((candidate) => candidate.id === playerId
          ? { ...candidate, routeTiles: candidate.routeTiles + sourceSpan.cells.length } : candidate),
        turnAllowances: { ...state.turnAllowances, primaryActionUsed: false, constructionPlacements: 0 },
      };
      for (const destination of transportBridgeOptions(temporary, playerId)) {
        if (destination.spanId === sourceSpan.id || destination.routeId !== existing.id
          || destination.cells.length !== sourceSpan.cells.length) continue;
        const destinationCells = Math.abs(destination.fromApproach.x - destination.cells[0]!.x)
          + Math.abs(destination.fromApproach.y - destination.cells[0]!.y) === 1
          ? destination.cells : [...destination.cells].reverse();
        const route = validateTransportRouteRecord({ ...baseRoute, cells: [...baseRoute.cells, ...destinationCells] });
        let unavailableReason: string | null = null;
        if (player.cashCents < fees + destination.cashCostCents) unavailableReason = "Not enough fictional cash";
        else if (player.materials.stone < destination.stoneCost || player.materials.iron < destination.ironCost) {
          unavailableReason = "Not enough stone and iron";
        }
        options.push({
          routeId: existing.id,
          sourceSpanId: sourceSpan.id,
          destinationSpanId: destination.spanId,
          sourceCells: sourceSpan.cells,
          destinationCells,
          route,
          removedCrossingIds,
          shippingCrossings: destination.shippingCrossings,
          placementAllowanceCost: 2,
          placementFeeCents: fees,
          bridgeCashCostCents: destination.cashCostCents,
          stoneCost: destination.stoneCost,
          ironCost: destination.ironCost,
          affordable: unavailableReason === null,
          unavailableReason,
        });
      }
    }
  }
  return options;
}

export function repositionTransportBridge(
  state: TransportSetupState,
  playerId: string,
  routeId: string,
  sourceSpanId: string,
  destinationSpanId: string,
): TransportSetupState {
  assertTransportRouteUnlocked(state, routeId);
  assertTransportConstructionAllowed(state, playerId);
  const option = transportBridgeRepositionOptions(state, playerId, routeId).find((candidate) => (
    candidate.sourceSpanId === sourceSpanId && candidate.destinationSpanId === destinationSpanId
  ));
  if (!option) throw new Error("That unfinished bridge cannot be repositioned to the selected span");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "That bridge reposition is unavailable");
  const routes = state.routes.map((route) => route.id === routeId ? option.route : route);
  const crossings = [
    ...state.crossings.filter(({ id }) => !option.removedCrossingIds.includes(id)),
    ...option.shippingCrossings,
  ];
  return validateTransportSetupState({
    ...state,
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      cashCents: player.cashCents - option.placementFeeCents - option.bridgeCashCostCents,
      materials: {
        ...player.materials,
        stone: player.materials.stone - option.stoneCost,
        iron: player.materials.iron - option.ironCost,
      },
    } : player),
    routes,
    crossings,
    turnAllowances: {
      ...state.turnAllowances,
      primaryActionUsed: true,
      constructionPlacements: state.turnAllowances.constructionPlacements + 2,
    },
    events: [...state.events, {
      type: "bridge-infrastructure-repositioned",
      playerId,
      turnNumber: state.turnNumber,
      route: option.route,
      sourceSpanId,
      destinationSpanId,
      removedCrossingIds: option.removedCrossingIds,
      shippingCrossings: option.shippingCrossings,
      placementAllowanceCost: 2,
      placementFeeCents: option.placementFeeCents,
      bridgeCashCostCents: option.bridgeCashCostCents,
      stoneCost: option.stoneCost,
      ironCost: option.ironCost,
    }],
  });
}
