import {
  assertTransportConstructionAllowed,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  currentTransportPlayer,
  transportTownRewardForCompletedRoute,
  transportMaterialStorageFor,
  validateTransportSetupState,
  type TransportSetupState,
} from "./domain.ts";
import {
  projectTransportInfrastructure,
  transportRouteCellDirections,
  type TransportCompetitorCrossingRecord,
  type TransportInfrastructureAxis,
} from "./infrastructure.ts";
import { validateTransportRouteRecord, type TransportCoordinate, type TransportRouteRecord } from "./routes.ts";
import {
  consumeTransportConstructionCardPlacements,
  type TransportConstructionAllowanceSource,
} from "./constructionCards.ts";

const key = ({ x, y }: TransportCoordinate): string => `${x},${y}`;
const distance = (left: TransportCoordinate, right: TransportCoordinate): number => Math.abs(left.x - right.x) + Math.abs(left.y - right.y);

function routeAxisAt(route: TransportRouteRecord, cell: TransportCoordinate): TransportInfrastructureAxis | null {
  const directions = new Set(transportRouteCellDirections(route, cell));
  if (directions.size !== 2) return null;
  if (directions.has("east") && directions.has("west")) return "horizontal";
  if (directions.has("north") && directions.has("south")) return "vertical";
  return null;
}

function openTerminalAt(route: TransportRouteRecord, cell: TransportCoordinate): boolean {
  return route.status === "unfinished"
    && route.cells.some((candidate) => key(candidate) === key(cell))
    && transportRouteCellDirections(route, cell).length === 1;
}

function approaches(cell: TransportCoordinate, crossingAxis: TransportInfrastructureAxis): readonly [TransportCoordinate, TransportCoordinate] {
  return crossingAxis === "vertical"
    ? [{ x: cell.x - 1, y: cell.y }, { x: cell.x + 1, y: cell.y }]
    : [{ x: cell.x, y: cell.y - 1 }, { x: cell.x, y: cell.y + 1 }];
}

export type TransportCompetitorCrossingOption = Readonly<{
  cell: TransportCoordinate;
  underRouteId: string;
  approachRouteIds: readonly [string, string];
  routeTileCost: number;
  placementAllowanceCost: number;
  cashCostCents: number;
  stoneCost: number;
  ironCost: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

/**
 * A crossing is built between two open unfinished route ends on opposite
 * approaches to a straight competitor route. The bridge occupies one board
 * cell, consumes two physical route tiles, and keeps both networks independent.
 */
export function transportCompetitorCrossingOptions(
  state: TransportSetupState,
  playerId: string,
  allowanceSource: TransportConstructionAllowanceSource = "normal",
): readonly TransportCompetitorCrossingOption[] {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId || state.status !== "playing") return [];
  const infrastructure = projectTransportInfrastructure(state.routes, state.crossings);
  const resourcesEnabled = TRANSPORT_PRESET_FEATURES[state.config.preset].resources;
  const stoneCost = resourcesEnabled ? TRANSPORT_RULES.competitorCrossingStone : 0;
  const ironCost = resourcesEnabled ? TRANSPORT_RULES.competitorCrossingIron : 0;
  const options: TransportCompetitorCrossingOption[] = [];

  for (const [cellKey, layers] of infrastructure) {
    if (layers.length !== 1) continue;
    const underRoute = state.routes.find(({ id }) => id === layers[0]!.routeId);
    if (!underRoute || underRoute.ownerId === playerId || underRoute.mode === "shipping") continue;
    const cell = underRoute.cells.find((candidate) => key(candidate) === cellKey)!;
    const axis = routeAxisAt(underRoute, cell);
    if (!axis || state.map.towns.some((town) => town.x === cell.x && town.y === cell.y)) continue;
    const [firstApproach, secondApproach] = approaches(cell, axis);
    const firstRoutes = state.routes.filter((route) => route.ownerId === playerId && route.mode !== "shipping"
      && openTerminalAt(route, firstApproach));
    const secondRoutes = state.routes.filter((route) => route.ownerId === playerId && route.mode !== "shipping"
      && openTerminalAt(route, secondApproach));
    for (const first of firstRoutes) for (const second of secondRoutes) {
      if (first.id === second.id || first.mode !== second.mode || first.origin?.id === second.origin?.id) continue;
      let unavailableReason: string | null = null;
      if (allowanceSource === "card" && (!state.activeConstructionCard
        || state.activeConstructionCard.playerId !== playerId || state.activeConstructionCard.turnNumber !== state.turnNumber
        || state.activeConstructionCard.placementsUsed + TRANSPORT_RULES.competitorCrossingPlacements > state.activeConstructionCard.placementLimit)) {
        unavailableReason = "The construction card does not have enough placements remaining";
      } else if (allowanceSource === "normal" && state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0) unavailableReason = "Construction requires the turn's primary action";
      else if (allowanceSource === "normal" && state.turnAllowances.constructionPlacements + TRANSPORT_RULES.competitorCrossingPlacements > TRANSPORT_RULES.maximumConstructionPlacements) unavailableReason = "Not enough construction placements remain";
      else if (player.routeTiles < TRANSPORT_RULES.competitorCrossingRouteTiles) unavailableReason = "Not enough route tiles";
      else if (player.cashCents < TRANSPORT_RULES.competitorCrossingCashCents) unavailableReason = "Not enough fictional cash";
      else if (player.materials.stone < stoneCost || player.materials.iron < ironCost) unavailableReason = "Not enough stone and iron";
      options.push({
        cell,
        underRouteId: underRoute.id,
        approachRouteIds: [first.id, second.id],
        routeTileCost: TRANSPORT_RULES.competitorCrossingRouteTiles,
        placementAllowanceCost: TRANSPORT_RULES.competitorCrossingPlacements,
        cashCostCents: TRANSPORT_RULES.competitorCrossingCashCents,
        stoneCost,
        ironCost,
        affordable: unavailableReason === null,
        unavailableReason,
      });
    }
  }
  return options;
}

export function buildTransportCompetitorCrossing(
  state: TransportSetupState,
  playerId: string,
  cell: TransportCoordinate,
  approachRouteIds: readonly [string, string],
  allowanceSource: TransportConstructionAllowanceSource = "normal",
): TransportSetupState {
  assertTransportConstructionAllowed(state, playerId);
  const option = transportCompetitorCrossingOptions(state, playerId, allowanceSource).find((candidate) => key(candidate.cell) === key(cell)
    && approachRouteIds.every((routeId) => candidate.approachRouteIds.includes(routeId)));
  if (!option) throw new Error("That competitor crossing is not connected to two eligible route ends");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "That competitor crossing cannot be built");
  const routes = option.approachRouteIds.map((routeId) => state.routes.find(({ id }) => id === routeId)!);
  const ordered = [...routes].sort((left, right) => left.createdSequence - right.createdSequence || left.id.localeCompare(right.id));
  const survivor = ordered[0]!;
  const absorbed = ordered[1]!;
  const route = validateTransportRouteRecord({
    ...survivor,
    destination: absorbed.origin,
    cells: [...survivor.cells, option.cell, ...absorbed.cells],
    status: "operational",
    absorbedRouteIds: [...new Set([...survivor.absorbedRouteIds, absorbed.id, ...absorbed.absorbedRouteIds])],
  });
  const crossing: TransportCompetitorCrossingRecord = {
    id: `crossing-${state.crossings.length + 1}`,
    cell: option.cell,
    underRouteId: option.underRouteId,
    overRouteId: route.id,
  };
  const nextRoutes = [...state.routes.filter(({ id }) => id !== survivor.id && id !== absorbed.id), route];
  const townReward = transportTownRewardForCompletedRoute(
    state.routes,
    nextRoutes,
    state.townMilestoneAwards,
    state.tileBankCount,
    route.id,
  );
  const activeConstructionCard = allowanceSource === "card"
    ? consumeTransportConstructionCardPlacements(state.activeConstructionCard!, option.placementAllowanceCost, true)
    : state.activeConstructionCard;
  const next: TransportSetupState = {
    ...state,
    activeConstructionCard,
    tileBankCount: state.tileBankCount - (townReward?.routeTiles ?? 0),
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      cashCents: player.cashCents - option.cashCostCents + (townReward?.cashCents ?? 0),
      routeTiles: player.routeTiles - option.routeTileCost + (townReward?.routeTiles ?? 0),
      materials: {
        ...player.materials,
        stone: player.materials.stone - option.stoneCost,
        iron: player.materials.iron - option.ironCost,
      },
      materialStorage: transportMaterialStorageFor(playerId, nextRoutes, state.distributionCenters),
    } : player),
    routes: nextRoutes,
    crossings: [...state.crossings, crossing],
    townMilestoneAwards: townReward
      ? [...state.townMilestoneAwards, { townId: townReward.townId, milestone: townReward.milestone }]
      : state.townMilestoneAwards,
    turnAllowances: allowanceSource === "card" ? state.turnAllowances : {
      ...state.turnAllowances,
      primaryActionUsed: true,
      constructionPlacements: state.turnAllowances.constructionPlacements + option.placementAllowanceCost,
    },
    events: [...state.events, {
      type: "competitor-crossing-built",
      playerId,
      turnNumber: state.turnNumber,
      route,
      absorbedRouteId: absorbed.id,
      crossing,
      allowanceSource,
      routeTileCost: option.routeTileCost,
      placementAllowanceCost: option.placementAllowanceCost,
      cashCostCents: option.cashCostCents,
      stoneCost: option.stoneCost,
      ironCost: option.ironCost,
      townReward,
    }],
  };
  return validateTransportSetupState(next);
}
