import {
  TRANSPORT_RULES,
  TRANSPORT_PRESET_FEATURES,
  assertTransportConstructionAllowed,
  currentTransportPlayer,
  transportMaterialStorageFor,
  transportTownRewardForCompletedRoute,
  validateTransportSetupState,
  type TransportSetupState,
  type TransportTown,
} from "./domain.ts";
import {
  chooseTransportConnection,
  createTransportDcBranch,
  isLegalTransportEndpointPair,
  validateTransportRouteRecord,
  type TransportCoordinate,
  type TransportRouteEndpoint,
  type TransportRouteRecord,
} from "./routes.ts";
import { occupiedTransportCellKeys } from "./infrastructure.ts";
import { transportSubsidizedCashCost } from "./discounts.ts";
import {
  consumeTransportConstructionCardPlacements,
  validateTransportConstructionCardDraft,
  type TransportConstructionAllowanceSource,
} from "./constructionCards.ts";

const key = ({ x, y }: TransportCoordinate) => `${x},${y}`;
const distance = (left: TransportCoordinate, right: TransportCoordinate) => Math.abs(left.x - right.x) + Math.abs(left.y - right.y);
const townEndpoint = (town: TransportTown): TransportRouteEndpoint => ({ kind: "town", id: town.id, x: town.x, y: town.y });

function accessibleOriginTowns(state: TransportSetupState, playerId: string): TransportTown[] {
  const player = state.players.find(({ id }) => id === playerId)!;
  const ids = new Set<string>(player.startingVillageId ? [player.startingVillageId] : []);
  for (const route of state.routes) {
    if (route.ownerId !== playerId || route.status !== "operational") continue;
    if (route.origin?.kind === "town") ids.add(route.origin.id);
    if (route.destination?.kind === "town") ids.add(route.destination.id);
  }
  return state.map.towns.filter(({ id }) => ids.has(id));
}

function accessibleOriginDistributionCenters(state: TransportSetupState, playerId: string) {
  return state.distributionCenters.filter(({ ownerId, decommissioning }) => ownerId === playerId && !decommissioning);
}

function distributionCenterConnectionCount(state: TransportSetupState, facilityId: string): number {
  const facility = state.distributionCenters.find(({ id }) => id === facilityId);
  if (!facility) return 4;
  const directions = new Set<string>();
  const addDirection = (cell: TransportCoordinate) => {
    const dx = cell.x - facility.cell.x;
    const dy = cell.y - facility.cell.y;
    if (Math.abs(dx) + Math.abs(dy) === 1) directions.add(`${dx},${dy}`);
  };
  const supportingRoute = state.routes.find(({ id }) => id === facility.supportingRouteId);
  supportingRoute?.cells.forEach(addDirection);
  state.routes.filter((route) => route.origin?.id === facility.id || route.destination?.id === facility.id)
    .forEach((route) => route.cells.forEach(addDirection));
  return directions.size;
}

type TransportLandMode = "road" | "rail";

function routesTouchingCell(state: TransportSetupState, cell: TransportCoordinate, playerId: string, mode: TransportLandMode): TransportRouteRecord[] {
  return state.routes.filter((route) => route.ownerId === playerId && route.mode === mode && route.status === "unfinished"
    && route.cells.some((existing) => distance(existing, cell) === 1));
}

function routeWouldBranch(
  route: TransportRouteRecord,
  cell: TransportCoordinate,
  completionEndpoint: TransportRouteEndpoint | null = null,
): boolean {
  const cells = [...route.cells, cell];
  return cells.some((candidate) => {
    const ordinaryNeighbors = cells.filter((other) => key(other) !== key(candidate) && distance(candidate, other) === 1).length;
    const endpointNeighbors = [route.origin, route.destination, completionEndpoint]
      .filter((endpoint) => endpoint && distance(candidate, endpoint) === 1).length;
    return ordinaryNeighbors + endpointNeighbors > 2;
  });
}

function destinationTowns(state: TransportSetupState, route: TransportRouteRecord, cell: TransportCoordinate): TransportTown[] {
  return state.map.towns.filter((town) => town.id !== route.origin?.id && distance(town, cell) === 1);
}

export type TransportConstructionOption = Readonly<{
  x: number;
  y: number;
  routeIds: readonly string[];
  originTownIds: readonly string[];
  originDistributionCenterIds: readonly string[];
  destinationTownIds: readonly string[];
  mergeAllowed: boolean;
}>;

function mergedRouteWouldBranch(
  first: TransportRouteRecord,
  second: TransportRouteRecord,
  joiningCell: TransportCoordinate,
): boolean {
  const cells = [...first.cells, joiningCell, ...second.cells];
  const endpoints = [first.origin, second.origin].filter((endpoint): endpoint is NonNullable<typeof endpoint> => endpoint !== null);
  return cells.some((cell, index) => cells.filter((other, otherIndex) => index !== otherIndex && distance(cell, other) === 1).length
    + endpoints.filter((endpoint) => distance(cell, endpoint) === 1).length > 2);
}

function transportLandConstructionOptions(
  state: TransportSetupState,
  playerId: string,
  mode: TransportLandMode,
  allowanceSource: TransportConstructionAllowanceSource = "normal",
): TransportConstructionOption[] {
  const player = currentTransportPlayer(state);
  const cardAvailable = allowanceSource === "card" && state.activeConstructionCard?.playerId === playerId
    && state.activeConstructionCard.turnNumber === state.turnNumber
    && state.activeConstructionCard.placementsUsed < state.activeConstructionCard.placementLimit;
  const normalAvailable = allowanceSource === "normal"
    && !(state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0)
    && state.turnAllowances.constructionPlacements < TRANSPORT_RULES.maximumConstructionPlacements;
  if (!player || player.id !== playerId || player.routeTiles < 1 || (!cardAvailable && !normalAvailable)) return [];
  const occupied = occupiedTransportCellKeys(state.routes, state.crossings);
  const townCells = new Set(state.map.towns.map(key));
  const origins = accessibleOriginTowns(state, playerId);
  const originFacilities = accessibleOriginDistributionCenters(state, playerId);
  const hasPlayerRoutes = state.routes.some((route) => route.ownerId === playerId);
  const options: TransportConstructionOption[] = [];
  for (let y = 0; y < state.map.height; y += 1) for (let x = 0; x < state.map.width; x += 1) {
    const cell = { x, y };
    if (state.map.terrain[y * state.map.width + x] !== "land" || occupied.has(key(cell)) || townCells.has(key(cell))) continue;
    const touching = routesTouchingCell(state, cell, playerId, mode).filter((route) => {
      const completion = destinationTowns(state, route, cell)[0];
      return !routeWouldBranch(route, cell, completion ? townEndpoint(completion) : null);
    });
    const adjacentOrigins = origins.filter((town) => distance(town, cell) === 1);
    const adjacentFacilities = originFacilities.filter((facility) => distance(facility.cell, cell) === 1
      && distributionCenterConnectionCount(state, facility.id) < 4);
    if (touching.length === 0 && (adjacentOrigins.length + adjacentFacilities.length !== 1
      || (!hasPlayerRoutes && adjacentOrigins[0]?.id !== player.startingVillageId))) continue;
    const destinationIds = [...new Set(touching.flatMap((route) => destinationTowns(state, route, cell).map(({ id }) => id)))];
    const mergeAllowed = touching.length === 2
      && touching[0]!.origin !== null
      && touching[1]!.origin !== null
      && isLegalTransportEndpointPair(touching[0]!.origin, touching[1]!.origin)
      && destinationIds.length === 0
      && !mergedRouteWouldBranch(touching[0]!, touching[1]!, cell);
    options.push({
      x, y, routeIds: touching.map(({ id }) => id), originTownIds: adjacentOrigins.map(({ id }) => id),
      originDistributionCenterIds: adjacentFacilities.map(({ id }) => id), destinationTownIds: destinationIds, mergeAllowed,
    });
  }
  return options;
}

export function transportConstructionOptions(state: TransportSetupState, playerId: string, allowanceSource: TransportConstructionAllowanceSource = "normal"): TransportConstructionOption[] {
  return transportLandConstructionOptions(state, playerId, "road", allowanceSource);
}

export function transportRailConstructionOptions(state: TransportSetupState, playerId: string, allowanceSource: TransportConstructionAllowanceSource = "normal"): TransportConstructionOption[] {
  return transportLandConstructionOptions(state, playerId, "rail", allowanceSource);
}

function placeTransportLandCell(
  state: TransportSetupState,
  playerId: string,
  cell: TransportCoordinate,
  mode: TransportLandMode,
  choices: Readonly<{ routeId?: string; originTownId?: string; originDistributionCenterId?: string; destinationTownId?: string; mergeRouteIds?: readonly string[]; allowanceSource?: TransportConstructionAllowanceSource }> = {},
): TransportSetupState {
  const placementCell: TransportCoordinate = { x: cell.x, y: cell.y };
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId) throw new Error("It is not this player's Transport turn");
  const allowanceSource = choices.allowanceSource ?? "normal";
  if (allowanceSource === "normal" && state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0) {
    throw new Error("Construction requires the turn's primary action");
  }
  const option = transportLandConstructionOptions(state, playerId, mode, allowanceSource).find(({ x, y }) => x === cell.x && y === cell.y);
  if (!option) throw new Error(`That board cell is not a legal ${mode} placement`);
  const placementNumber = state.turnAllowances.constructionPlacements + (allowanceSource === "normal" ? 1 : 0);
  const placementCostCents = allowanceSource === "normal" && placementNumber > TRANSPORT_RULES.freeConstructionPlacements
    ? TRANSPORT_RULES.additionalPlacementCents : 0;
  const railCashCostCents = mode === "rail"
    ? transportSubsidizedCashCost(state, playerId, TRANSPORT_RULES.railConversionCashCentsPerCell)
    : 0;
  const resourcesEnabled = TRANSPORT_PRESET_FEATURES[state.config.preset].resources;
  const stoneCost = mode === "rail" && resourcesEnabled ? TRANSPORT_RULES.railConversionStonePerCell : 0;
  const ironCost = mode === "rail" && resourcesEnabled ? TRANSPORT_RULES.railConversionIronPerCell : 0;
  if (player.cashCents < placementCostCents + railCashCostCents) throw new Error(`The player cannot afford this ${mode} placement`);
  if (player.materials.stone < stoneCost || player.materials.iron < ironCost) throw new Error("The player does not have enough stone and iron");

  let route: TransportRouteRecord;
  let absorbedRouteIds: readonly string[] = [];
  if (choices.mergeRouteIds) {
    const mergeIds = [...new Set(choices.mergeRouteIds)];
    if (!option.mergeAllowed || mergeIds.length !== 2 || mergeIds.some((id) => !option.routeIds.includes(id))) {
      throw new Error("Those unfinished routes cannot be merged through this cell");
    }
    const mergeRoutes = mergeIds.map((id) => state.routes.find((candidate) => candidate.id === id)!);
    const ordered = [...mergeRoutes].sort((left, right) => left.createdSequence - right.createdSequence || left.id.localeCompare(right.id));
    const survivor = ordered[0]!;
    const absorbed = ordered[1]!;
    absorbedRouteIds = [absorbed.id];
    route = validateTransportRouteRecord({
      ...survivor,
      destination: absorbed.origin,
      cells: [...survivor.cells, placementCell, ...absorbed.cells],
      status: "operational",
      absorbedRouteIds: [...new Set([...survivor.absorbedRouteIds, absorbed.id, ...absorbed.absorbedRouteIds])],
    });
  } else if (option.routeIds.length) {
    const routeId = chooseTransportConnection(option.routeIds, choices.routeId);
    const existing = state.routes.find((candidate) => candidate.id === routeId)!;
    const destinations = destinationTowns(state, existing, placementCell);
    let destination: TransportRouteEndpoint | null = null;
    if (destinations.length === 1) destination = townEndpoint(destinations[0]!);
    else if (destinations.length > 1) {
      const selected = destinations.find(({ id }) => id === choices.destinationTownId);
      if (!selected) throw new Error("Choose which town this route reaches");
      destination = townEndpoint(selected);
    }
    route = validateTransportRouteRecord({
      ...existing,
      cells: [...existing.cells, placementCell],
      destination,
      status: destination ? "operational" : "unfinished",
    });
  } else {
    const originId = choices.originTownId ?? (option.originTownIds.length === 1 && option.originDistributionCenterIds.length === 0
      ? option.originTownIds[0] : undefined);
    const facilityId = choices.originDistributionCenterId
      ?? (option.originDistributionCenterIds.length === 1 && option.originTownIds.length === 0
        ? option.originDistributionCenterIds[0] : undefined);
    const origin = state.map.towns.find(({ id }) => id === originId);
    const facility = state.distributionCenters.find(({ id }) => id === facilityId);
    if ((!origin || !option.originTownIds.includes(origin.id))
      && (!facility || !option.originDistributionCenterIds.includes(facility.id))) {
      throw new Error("Choose the town or distribution center where this route begins");
    }
    const destinations = state.map.towns.filter((town) => town.id !== origin?.id && distance(town, placementCell) === 1);
    let destination: TransportRouteEndpoint | null = null;
    if (destinations.length === 1) destination = townEndpoint(destinations[0]!);
    else if (destinations.length > 1) {
      const selected = destinations.find(({ id }) => id === choices.destinationTownId);
      if (!selected) throw new Error("Choose which town this route reaches");
      destination = townEndpoint(selected);
    }
    const id = `route-${state.events.filter(({ type }) => type === "route-cell-placed" || type === "rail-cell-placed" || type === "shipping-cell-placed").length + 1}`;
    if (facility) {
      const branch = createTransportDcBranch({
        id, ownerId: playerId, mode, createdSequence: state.events.length + 1,
        parentRouteId: facility.supportingRouteId,
        distributionCenter: { kind: "dc", id: facility.id, x: facility.cell.x, y: facility.cell.y },
        firstCell: placementCell,
      });
      route = validateTransportRouteRecord({ ...branch, destination, status: destination ? "operational" : "unfinished" });
    } else {
      route = validateTransportRouteRecord({
        id, ownerId: playerId, mode, createdSequence: state.events.length + 1, parentRouteId: null, absorbedRouteIds: [],
        origin: townEndpoint(origin!), destination, originConnectionCell: placementCell, cells: [placementCell],
        status: destination ? "operational" : "unfinished", assetValuePercent: 100,
      });
    }
  }

  const routes = [...state.routes.filter(({ id }) => id !== route.id && !absorbedRouteIds.includes(id)), route];
  const townReward = transportTownRewardForCompletedRoute(
    state.routes,
    routes,
    state.townMilestoneAwards,
    state.tileBankCount,
    route.id,
  );
  const completedOperationalRoute = route.status === "operational"
    && state.routes.find(({ id }) => id === route.id)?.status !== "operational";
  const activeConstructionCard = allowanceSource === "card"
    ? consumeTransportConstructionCardPlacements(state.activeConstructionCard!, 1, completedOperationalRoute)
    : state.activeConstructionCard;
  return {
    ...state,
    activeConstructionCard,
    tileBankCount: state.tileBankCount - (townReward?.routeTiles ?? 0),
    players: state.players.map((candidate) => candidate.id === playerId ? {
      ...candidate,
      routeTiles: candidate.routeTiles - 1 + (townReward?.routeTiles ?? 0),
      cashCents: candidate.cashCents - placementCostCents - railCashCostCents + (townReward?.cashCents ?? 0),
      materials: { ...candidate.materials, stone: candidate.materials.stone - stoneCost, iron: candidate.materials.iron - ironCost },
      materialStorage: transportMaterialStorageFor(playerId, routes, state.distributionCenters),
    } : candidate),
    routes,
    townMilestoneAwards: townReward
      ? [...state.townMilestoneAwards, { townId: townReward.townId, milestone: townReward.milestone }]
      : state.townMilestoneAwards,
    turnAllowances: {
      ...state.turnAllowances,
      primaryActionUsed: allowanceSource === "normal" ? true : state.turnAllowances.primaryActionUsed,
      constructionPlacements: placementNumber,
    },
    events: [...state.events, mode === "road" ? {
      type: "route-cell-placed" as const,
      playerId,
      turnNumber: state.turnNumber,
      route,
      absorbedRouteIds,
      allowanceSource,
      placementCostCents,
      townReward,
    } : {
      type: "rail-cell-placed" as const,
      playerId,
      turnNumber: state.turnNumber,
      route,
      absorbedRouteIds,
      allowanceSource,
      placementFeeCents: placementCostCents,
      railCashCostCents,
      stoneCost,
      ironCost,
      townReward,
    }],
  };
}

export function placeTransportRoadCell(
  state: TransportSetupState,
  playerId: string,
  cell: TransportCoordinate,
  choices: Readonly<{ routeId?: string; originTownId?: string; originDistributionCenterId?: string; destinationTownId?: string; mergeRouteIds?: readonly string[]; allowanceSource?: TransportConstructionAllowanceSource }> = {},
): TransportSetupState {
  assertTransportConstructionAllowed(state, playerId);
  return placeTransportLandCell(state, playerId, cell, "road", choices);
}

export function placeTransportRailCell(
  state: TransportSetupState,
  playerId: string,
  cell: TransportCoordinate,
  choices: Readonly<{ routeId?: string; originTownId?: string; originDistributionCenterId?: string; destinationTownId?: string; mergeRouteIds?: readonly string[]; allowanceSource?: TransportConstructionAllowanceSource }> = {},
): TransportSetupState {
  assertTransportConstructionAllowed(state, playerId);
  return placeTransportLandCell(state, playerId, cell, "rail", choices);
}

export function canUndoLastTransportConstruction(state: TransportSetupState, playerId: string): boolean {
  const event = state.events.at(-1);
  return state.status === "playing" && currentTransportPlayer(state)?.id === playerId
    && (event?.type === "route-cell-placed" || event?.type === "rail-cell-placed" || event?.type === "shipping-cell-placed" || event?.type === "bridge-built" || event?.type === "competitor-crossing-built" || event?.type === "route-cells-converted-to-rail" || event?.type === "route-cells-protected" || event?.type === "route-cells-upgraded")
    && event.playerId === playerId && event.turnNumber === state.turnNumber;
}

/**
 * Rolls back only the latest reversible construction draft. Inventory actions,
 * turn submission, and every later committed action form an explicit boundary.
 */
export function undoLastTransportConstruction(state: TransportSetupState, playerId: string): TransportSetupState {
  if (!canUndoLastTransportConstruction(state, playerId)) throw new Error("Only the latest construction or development action may be undone");
  const event = state.events.at(-1)!;
  if (event.type === "route-cells-converted-to-rail") {
    const removed = new Set(event.cells.map(({ x, y }) => `${event.routeId}@${x},${y}`));
    return validateTransportSetupState({
      ...state,
      players: state.players.map((player) => player.id === playerId ? {
        ...player,
        cashCents: player.cashCents + event.cashCostCents,
        materials: { ...player.materials, stone: player.materials.stone + event.stoneCost, iron: player.materials.iron + event.ironCost },
      } : player),
      cellModes: state.cellModes.filter(({ routeId, cell }) => !removed.has(`${routeId}@${cell.x},${cell.y}`)),
      turnAllowances: { ...state.turnAllowances, developmentMoves: state.turnAllowances.developmentMoves - event.developmentMoveCost },
      events: state.events.slice(0, -1),
    });
  }
  if (event.type === "route-cells-protected") {
    const removed = new Set(event.cells.map(({ x, y }) => `${event.routeId}@${x},${y}`));
    return validateTransportSetupState({
      ...state,
      players: state.players.map((player) => player.id === playerId
        ? { ...player, cashCents: player.cashCents + event.cashCostCents }
        : player),
      protectedCells: state.protectedCells.filter(({ routeId, cell }) => !removed.has(`${routeId}@${cell.x},${cell.y}`)),
      turnAllowances: { ...state.turnAllowances, developmentMoves: state.turnAllowances.developmentMoves - event.developmentMoveCost },
      events: state.events.slice(0, -1),
    });
  }
  if (event.type === "route-cells-upgraded") {
    const changed = new Set(event.cells.map(({ x, y }) => `${event.routeId}@${x},${y}`));
    return validateTransportSetupState({
      ...state,
      players: state.players.map((player) => player.id === playerId ? {
        ...player,
        cashCents: player.cashCents + event.cashCostCents,
        materials: {
          wood: player.materials.wood + event.woodCost,
          stone: player.materials.stone + event.stoneCost,
          iron: player.materials.iron + event.ironCost,
        },
      } : player),
      cellLevels: [
        ...state.cellLevels.filter(({ routeId, cell }) => !changed.has(`${routeId}@${cell.x},${cell.y}`)),
        ...(event.fromLevel === 2 ? event.cells.map((cell) => ({ routeId: event.routeId, cell, level: 2 as const })) : []),
      ],
      turnAllowances: { ...state.turnAllowances, developmentMoves: state.turnAllowances.developmentMoves - event.developmentMoveCost },
      events: state.events.slice(0, -1),
    });
  }
  if (event.type !== "route-cell-placed" && event.type !== "rail-cell-placed" && event.type !== "shipping-cell-placed" && event.type !== "bridge-built" && event.type !== "competitor-crossing-built") throw new Error("Only the latest construction may be undone");
  const earlierEvents = state.events.slice(0, -1);
  const previousRoute = [...earlierEvents].reverse().find((candidate) => (candidate.type === "route-cell-placed" || candidate.type === "rail-cell-placed" || candidate.type === "shipping-cell-placed" || candidate.type === "bridge-built" || candidate.type === "competitor-crossing-built")
    && candidate.route.id === event.route.id);
  const absorbedRouteIds = event.type === "route-cell-placed" || event.type === "rail-cell-placed" || event.type === "shipping-cell-placed" ? event.absorbedRouteIds
    : event.type === "competitor-crossing-built" ? [event.absorbedRouteId] : [];
  const restoredAbsorbedRoutes = absorbedRouteIds.map((routeId) => {
    const prior = [...earlierEvents].reverse().find((candidate) => (candidate.type === "route-cell-placed" || candidate.type === "rail-cell-placed" || candidate.type === "shipping-cell-placed" || candidate.type === "bridge-built" || candidate.type === "competitor-crossing-built")
      && candidate.route.id === routeId);
    if (!prior || (prior.type !== "route-cell-placed" && prior.type !== "rail-cell-placed" && prior.type !== "shipping-cell-placed" && prior.type !== "bridge-built" && prior.type !== "competitor-crossing-built")) throw new Error("The merged route history cannot be restored");
    return prior.route;
  });
  const placementCost = event.type === "route-cell-placed" ? event.placementCostCents
    : event.type === "rail-cell-placed" ? event.placementFeeCents + event.railCashCostCents
    : event.type === "shipping-cell-placed" ? event.placementFeeCents + event.shippingCashCostCents : event.cashCostCents;
  const routeTileCost = event.type === "route-cell-placed" || event.type === "rail-cell-placed" || event.type === "shipping-cell-placed" ? 1 : event.routeTileCost;
  const placementAllowances = event.type === "route-cell-placed" || event.type === "rail-cell-placed" || event.type === "shipping-cell-placed" ? 1 : event.placementAllowanceCost;
  const stoneCost = event.type === "route-cell-placed" || event.type === "shipping-cell-placed" ? 0 : event.stoneCost;
  const woodCost = event.type === "shipping-cell-placed" ? event.woodCost : 0;
  const ironCost = event.type === "route-cell-placed" ? 0 : event.ironCost;
  const townReward = event.type === "route-cell-placed" || event.type === "rail-cell-placed" || event.type === "shipping-cell-placed" || event.type === "competitor-crossing-built"
    ? event.townReward : null;
  const cardPlacement = event.allowanceSource === "card";
  const placements = state.turnAllowances.constructionPlacements - (cardPlacement ? 0 : placementAllowances);
  const activeConstructionCard = cardPlacement && state.activeConstructionCard
    ? validateTransportConstructionCardDraft({
      ...state.activeConstructionCard,
      placementsUsed: state.activeConstructionCard.placementsUsed - placementAllowances,
      completedOperationalRoute: earlierEvents.some((candidate) => (
        (candidate.type === "route-cell-placed" || candidate.type === "rail-cell-placed"
          || candidate.type === "shipping-cell-placed" || candidate.type === "bridge-built"
          || candidate.type === "competitor-crossing-built")
        && candidate.allowanceSource === "card" && candidate.playerId === playerId
        && candidate.turnNumber === state.turnNumber && candidate.route.status === "operational"
      )),
    })
    : state.activeConstructionCard;
  const next: TransportSetupState = {
    ...state,
    activeConstructionCard,
    tileBankCount: state.tileBankCount + (townReward?.routeTiles ?? 0),
    players: state.players.map((player) => player.id === playerId ? {
      ...player,
      routeTiles: player.routeTiles + routeTileCost - (townReward?.routeTiles ?? 0),
      cashCents: player.cashCents + placementCost - (townReward?.cashCents ?? 0),
      materials: { ...player.materials, wood: player.materials.wood + woodCost, stone: player.materials.stone + stoneCost, iron: player.materials.iron + ironCost },
      materialStorage: transportMaterialStorageFor(playerId, [
          ...state.routes.filter(({ id }) => id !== event.route.id && !absorbedRouteIds.includes(id)),
          ...(previousRoute && (previousRoute.type === "route-cell-placed" || previousRoute.type === "rail-cell-placed" || previousRoute.type === "shipping-cell-placed" || previousRoute.type === "bridge-built" || previousRoute.type === "competitor-crossing-built") ? [previousRoute.route] : []),
          ...restoredAbsorbedRoutes,
        ], state.distributionCenters),
    } : player),
    routes: [
      ...state.routes.filter(({ id }) => id !== event.route.id && !absorbedRouteIds.includes(id)),
      ...(previousRoute && (previousRoute.type === "route-cell-placed" || previousRoute.type === "rail-cell-placed" || previousRoute.type === "shipping-cell-placed" || previousRoute.type === "bridge-built" || previousRoute.type === "competitor-crossing-built") ? [previousRoute.route] : []),
      ...restoredAbsorbedRoutes,
    ],
    crossings: event.type === "competitor-crossing-built"
      ? state.crossings.filter(({ id }) => id !== event.crossing.id)
      : event.type === "bridge-built"
        ? state.crossings.filter(({ id }) => !event.shippingCrossings.some((crossing) => crossing.id === id))
        : state.crossings,
    townMilestoneAwards: townReward
      ? state.townMilestoneAwards.filter((award) => award.townId !== townReward.townId || award.milestone !== townReward.milestone)
      : state.townMilestoneAwards,
    turnAllowances: {
      ...state.turnAllowances,
      primaryActionUsed: cardPlacement ? state.turnAllowances.primaryActionUsed : placements > 0,
      constructionPlacements: placements,
    },
    events: earlierEvents,
  };
  return validateTransportSetupState(next);
}
