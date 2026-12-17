import {
  assertTransportConstructionAllowed,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  currentTransportPlayer,
  transportTownRewardForCompletedRoute,
  transportMaterialStorageFor,
  validateTransportSetupState,
  type TransportSetupState,
  type TransportTown,
} from "./domain.ts";
import { occupiedTransportCellKeys } from "./infrastructure.ts";
import {
  chooseTransportConnection,
  validateTransportRouteRecord,
  type TransportCoordinate,
  type TransportRouteEndpoint,
  type TransportRouteRecord,
} from "./routes.ts";
import { transportSubsidizedCashCost } from "./discounts.ts";
import {
  consumeTransportConstructionCardPlacements,
  type TransportConstructionAllowanceSource,
} from "./constructionCards.ts";

const key = ({ x, y }: TransportCoordinate): string => `${x},${y}`;
const distance = (left: TransportCoordinate, right: TransportCoordinate): number => Math.abs(left.x - right.x) + Math.abs(left.y - right.y);
const townEndpoint = (town: TransportTown): TransportRouteEndpoint => ({ kind: "town", id: town.id, x: town.x, y: town.y });

function accessiblePortTowns(state: TransportSetupState, playerId: string): TransportTown[] {
  const player = state.players.find(({ id }) => id === playerId)!;
  const ids = new Set<string>(player.startingVillageId ? [player.startingVillageId] : []);
  for (const route of state.routes) {
    if (route.ownerId !== playerId || route.status !== "operational") continue;
    if (route.origin?.kind === "town") ids.add(route.origin.id);
    if (route.destination?.kind === "town") ids.add(route.destination.id);
  }
  return state.map.towns.filter(({ id, portEligible }) => portEligible && ids.has(id));
}

function shippingRoutesTouchingCell(state: TransportSetupState, playerId: string, cell: TransportCoordinate): TransportRouteRecord[] {
  return state.routes.filter((route) => route.ownerId === playerId && route.mode === "shipping" && route.status === "unfinished"
    && route.cells.some((candidate) => distance(candidate, cell) === 1));
}

function wouldBranch(route: TransportRouteRecord, cell: TransportCoordinate): boolean {
  const cells = [...route.cells, cell];
  return cells.some((candidate) => cells.filter((other) => key(other) !== key(candidate) && distance(candidate, other) === 1).length
    + [route.origin, route.destination].filter((endpoint) => endpoint && distance(candidate, endpoint) === 1).length > 2);
}

function destinationPorts(state: TransportSetupState, route: TransportRouteRecord, cell: TransportCoordinate): TransportTown[] {
  return state.map.towns.filter((town) => town.portEligible && town.id !== route.origin?.id && distance(town, cell) === 1);
}

export type TransportShippingOption = Readonly<{
  x: number;
  y: number;
  routeIds: readonly string[];
  originTownIds: readonly string[];
  destinationTownIds: readonly string[];
  placementChoices: readonly Readonly<{ routeId?: string; originTownId?: string; destinationTownId?: string }>[];
  mergeAllowed: boolean;
  placementFeeCents: number;
  shippingCashCostCents: number;
  woodCost: number;
  ironCost: number;
  affordable: boolean;
  unavailableReason: string | null;
}>;

export function transportShippingOptions(
  state: TransportSetupState,
  playerId: string,
  allowanceSource: TransportConstructionAllowanceSource = "normal",
): readonly TransportShippingOption[] {
  const player = currentTransportPlayer(state);
  const cardAvailable = allowanceSource === "card" && state.activeConstructionCard?.playerId === playerId
    && state.activeConstructionCard.turnNumber === state.turnNumber
    && state.activeConstructionCard.placementsUsed < state.activeConstructionCard.placementLimit;
  const normalAvailable = allowanceSource === "normal"
    && !(state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0)
    && state.turnAllowances.constructionPlacements < TRANSPORT_RULES.maximumConstructionPlacements;
  if (!player || player.id !== playerId || player.routeTiles < 1 || (!cardAvailable && !normalAvailable)) return [];
  const placementNumber = state.turnAllowances.constructionPlacements + 1;
  const placementFeeCents = allowanceSource === "card" ? 0
    : placementNumber > TRANSPORT_RULES.freeConstructionPlacements ? TRANSPORT_RULES.additionalPlacementCents : 0;
  const resourcesEnabled = TRANSPORT_PRESET_FEATURES[state.config.preset].resources;
  const woodCost = resourcesEnabled ? TRANSPORT_RULES.shippingPlacementWood : 0;
  const ironCost = resourcesEnabled ? TRANSPORT_RULES.shippingPlacementIron : 0;
  const occupied = occupiedTransportCellKeys(state.routes, state.crossings, state.cellModes);
  const origins = accessiblePortTowns(state, playerId);
  const hasPlayerRoutes = state.routes.some((route) => route.ownerId === playerId);
  const options: TransportShippingOption[] = [];
  for (let y = 0; y < state.map.height; y += 1) for (let x = 0; x < state.map.width; x += 1) {
    const cell = { x, y };
    if (state.map.terrain[y * state.map.width + x] !== "water" || occupied.has(key(cell))) continue;
    const touching = shippingRoutesTouchingCell(state, playerId, cell).filter((route) => !wouldBranch(route, cell));
    const adjacentOrigins = origins.filter((town) => distance(town, cell) === 1);
    if (touching.length === 0 && (adjacentOrigins.length !== 1 || (!hasPlayerRoutes && adjacentOrigins[0]?.id !== player.startingVillageId))) continue;
    const destinationTownIds = [...new Set([
      ...touching.flatMap((route) => destinationPorts(state, route, cell).map(({ id }) => id)),
      ...(touching.length === 0 ? state.map.towns.filter((town) => town.portEligible
        && distance(town, cell) === 1).map(({ id }) => id) : []),
    ])];
    const placementChoices = touching.length > 0
      ? touching.flatMap((route) => {
        const destinations = destinationPorts(state, route, cell);
        return destinations.length > 0
          ? destinations.map(({ id }) => ({ routeId: route.id, destinationTownId: id }))
          : [{ routeId: route.id }];
      })
      : adjacentOrigins.flatMap((origin) => {
        const destinations = state.map.towns.filter((town) => town.portEligible && town.id !== origin.id && distance(town, cell) === 1);
        return destinations.length > 0
          ? destinations.map(({ id }) => ({ originTownId: origin.id, destinationTownId: id }))
          : [{ originTownId: origin.id }];
      });
    const mergeAllowed = touching.length === 2 && touching[0]!.origin?.id !== touching[1]!.origin?.id && destinationTownIds.length === 0;
    let unavailableReason: string | null = null;
    const shippingCashCostCents = transportSubsidizedCashCost(
      state,
      playerId,
      TRANSPORT_RULES.shippingPlacementCashCents,
    );
    if (player.cashCents < placementFeeCents + shippingCashCostCents) unavailableReason = "Not enough fictional cash";
    else if (player.materials.wood < woodCost || player.materials.iron < ironCost) unavailableReason = "Not enough wood and iron";
    options.push({
      x, y, routeIds: touching.map(({ id }) => id), originTownIds: adjacentOrigins.map(({ id }) => id), destinationTownIds,
      placementChoices,
      mergeAllowed, placementFeeCents, shippingCashCostCents,
      woodCost, ironCost, affordable: unavailableReason === null, unavailableReason,
    });
  }
  return options;
}

export function placeTransportShippingCell(
  state: TransportSetupState,
  playerId: string,
  cell: TransportCoordinate,
  choices: Readonly<{ routeId?: string; originTownId?: string; destinationTownId?: string; mergeRouteIds?: readonly string[] }> = {},
  allowanceSource: TransportConstructionAllowanceSource = "normal",
): TransportSetupState {
  assertTransportConstructionAllowed(state, playerId);
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId) throw new Error("It is not this player's Transport turn");
  if (allowanceSource === "normal" && state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0) {
    throw new Error("Construction requires the turn's primary action");
  }
  const option = transportShippingOptions(state, playerId, allowanceSource).find(({ x, y }) => x === cell.x && y === cell.y);
  if (!option) throw new Error("That board cell is not a legal shipping placement");
  if (!option.affordable) throw new Error(option.unavailableReason ?? "Shipping construction is unavailable");

  let route: TransportRouteRecord;
  let absorbedRouteIds: readonly string[] = [];
  if (choices.mergeRouteIds) {
    const mergeIds = [...new Set(choices.mergeRouteIds)];
    if (!option.mergeAllowed || mergeIds.length !== 2 || mergeIds.some((id) => !option.routeIds.includes(id))) {
      throw new Error("Those unfinished shipping routes cannot be merged through this cell");
    }
    const ordered = mergeIds.map((id) => state.routes.find((candidate) => candidate.id === id)!)
      .sort((left, right) => left.createdSequence - right.createdSequence || left.id.localeCompare(right.id));
    const survivor = ordered[0]!;
    const absorbed = ordered[1]!;
    absorbedRouteIds = [absorbed.id];
    route = validateTransportRouteRecord({
      ...survivor,
      destination: absorbed.origin,
      cells: [...survivor.cells, cell, ...absorbed.cells],
      status: "operational",
      absorbedRouteIds: [...new Set([...survivor.absorbedRouteIds, absorbed.id, ...absorbed.absorbedRouteIds])],
    });
  } else if (option.routeIds.length > 0) {
    const routeId = chooseTransportConnection(option.routeIds, choices.routeId);
    const existing = state.routes.find((candidate) => candidate.id === routeId)!;
    const destinations = destinationPorts(state, existing, cell);
    let destination: TransportRouteEndpoint | null = null;
    if (destinations.length === 1) destination = townEndpoint(destinations[0]!);
    else if (destinations.length > 1) {
      const selected = destinations.find(({ id }) => id === choices.destinationTownId);
      if (!selected) throw new Error("Choose which port this shipping route reaches");
      destination = townEndpoint(selected);
    }
    route = validateTransportRouteRecord({
      ...existing,
      cells: [...existing.cells, cell],
      destination,
      status: destination ? "operational" : "unfinished",
    });
  } else {
    const originId = choices.originTownId ?? (option.originTownIds.length === 1 ? option.originTownIds[0] : undefined);
    const origin = state.map.towns.find(({ id }) => id === originId);
    if (!origin || !origin.portEligible || !option.originTownIds.includes(origin.id)) throw new Error("Choose the port where this shipping route begins");
    const destinations = state.map.towns.filter((town) => town.portEligible && town.id !== origin.id && distance(town, cell) === 1);
    let destination: TransportRouteEndpoint | null = null;
    if (destinations.length === 1) destination = townEndpoint(destinations[0]!);
    else if (destinations.length > 1) {
      const selected = destinations.find(({ id }) => id === choices.destinationTownId);
      if (!selected) throw new Error("Choose which port this shipping route reaches");
      destination = townEndpoint(selected);
    }
    route = validateTransportRouteRecord({
      id: `route-${state.events.filter(({ type }) => type === "route-cell-placed" || type === "rail-cell-placed" || type === "shipping-cell-placed").length + 1}`,
      ownerId: playerId,
      mode: "shipping",
      createdSequence: state.events.length + 1,
      parentRouteId: null,
      absorbedRouteIds: [],
      origin: townEndpoint(origin),
      destination,
      originConnectionCell: cell,
      cells: [cell],
      status: destination ? "operational" : "unfinished",
      assetValuePercent: 100,
    });
  }

  const routes = [...state.routes.filter(({ id }) => id !== route.id && !absorbedRouteIds.includes(id)), route];
  const townReward = transportTownRewardForCompletedRoute(state.routes, routes, state.townMilestoneAwards, state.tileBankCount, route.id);
  const totalCashCost = option.placementFeeCents + option.shippingCashCostCents;
  const completedOperationalRoute = route.status === "operational"
    && state.routes.find(({ id }) => id === route.id)?.status !== "operational";
  const activeConstructionCard = allowanceSource === "card"
    ? consumeTransportConstructionCardPlacements(state.activeConstructionCard!, 1, completedOperationalRoute)
    : state.activeConstructionCard;
  return validateTransportSetupState({
    ...state,
    activeConstructionCard,
    tileBankCount: state.tileBankCount - (townReward?.routeTiles ?? 0),
    players: state.players.map((candidate) => candidate.id === playerId ? {
      ...candidate,
      routeTiles: candidate.routeTiles - 1 + (townReward?.routeTiles ?? 0),
      cashCents: candidate.cashCents - totalCashCost + (townReward?.cashCents ?? 0),
      materials: { ...candidate.materials, wood: candidate.materials.wood - option.woodCost, iron: candidate.materials.iron - option.ironCost },
      materialStorage: transportMaterialStorageFor(playerId, routes, state.distributionCenters),
    } : candidate),
    routes,
    townMilestoneAwards: townReward
      ? [...state.townMilestoneAwards, { townId: townReward.townId, milestone: townReward.milestone }]
      : state.townMilestoneAwards,
    turnAllowances: allowanceSource === "card" ? state.turnAllowances : {
      ...state.turnAllowances,
      primaryActionUsed: true,
      constructionPlacements: state.turnAllowances.constructionPlacements + 1,
    },
    events: [...state.events, {
      type: "shipping-cell-placed",
      playerId,
      turnNumber: state.turnNumber,
      route,
      absorbedRouteIds,
      allowanceSource,
      placementFeeCents: option.placementFeeCents,
      shippingCashCostCents: option.shippingCashCostCents,
      woodCost: option.woodCost,
      ironCost: option.ironCost,
      townReward,
    }],
  });
}
