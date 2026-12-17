import type {
  TransportCellLevelRecord, TransportEvent, TransportProtectionRecord, TransportSetupState,
} from "./domain.ts";
import {
  validateTransportRouteRecord, type TransportCoordinate, type TransportRouteRecord,
} from "./routes.ts";
import type { TransportCellModeRecord, TransportCompetitorCrossingRecord } from "./infrastructure.ts";

const key = ({ x, y }: TransportCoordinate): string => `${x},${y}`;

type ConstructionEvent = Extract<TransportEvent, {
  type: "route-cell-placed" | "rail-cell-placed" | "shipping-cell-placed" | "bridge-built" | "competitor-crossing-built"
    | "route-infrastructure-repositioned" | "bridge-infrastructure-repositioned";
}>;

export type TransportRecoveryQuote = Readonly<{
  routeId: string;
  cells: readonly TransportCoordinate[];
  routeTiles: number;
  placementAllowances: number;
  cashCents: number;
  materials: Readonly<{ wood: number; stone: number; iron: number }>;
  available: boolean;
  unavailableReason: string | null;
}>;

export type TransportDismantlingPlan = Readonly<{
  quote: TransportRecoveryQuote;
  routes: readonly TransportRouteRecord[];
  crossings: readonly TransportCompetitorCrossingRecord[];
  cellModes: readonly TransportCellModeRecord[];
  cellLevels: readonly TransportCellLevelRecord[];
  protectedCells: readonly TransportProtectionRecord[];
}>;

function routeLineage(route: TransportRouteRecord): ReadonlySet<string> {
  return new Set([route.id, route.parentRouteId, ...route.absorbedRouteIds].filter((value): value is string => Boolean(value)));
}

function constructionEvents(state: TransportSetupState): readonly ConstructionEvent[] {
  return state.events.filter((event): event is ConstructionEvent => event.type === "route-cell-placed"
    || event.type === "rail-cell-placed" || event.type === "shipping-cell-placed"
    || event.type === "bridge-built" || event.type === "competitor-crossing-built"
    || event.type === "route-infrastructure-repositioned" || event.type === "bridge-infrastructure-repositioned");
}

function baseConstructionEvent(
  state: TransportSetupState,
  route: TransportRouteRecord,
  cell: TransportCoordinate,
): ConstructionEvent | null {
  const lineage = routeLineage(route);
  return constructionEvents(state).find((event) => lineage.has(event.route.id)
    && event.route.cells.some((candidate) => key(candidate) === key(cell))) ?? null;
}

function recoveryForStructure(
  state: TransportSetupState,
  route: TransportRouteRecord,
  cells: readonly TransportCoordinate[],
): Pick<TransportRecoveryQuote, "cashCents" | "materials"> {
  // The later owner clarification explicitly makes bridge cash/material spend
  // non-refundable. Generic physical tiles are still returned by the caller.
  const isRiverBridge = cells.some((cell) => state.map.terrain[cell.y * state.map.width + cell.x] === "water")
    && route.mode !== "shipping";
  if (isRiverBridge) return { cashCents: 0, materials: { wood: 0, stone: 0, iron: 0 } };

  const cellKeys = new Set(cells.map(key));
  let eligibleCashCents = 0;
  const eligibleMaterials = { wood: 0, stone: 0, iron: 0 };
  for (const cell of cells) {
    const event = baseConstructionEvent(state, route, cell);
    if (!event) continue;
    if (event.type === "rail-cell-placed") {
      eligibleCashCents += event.railCashCostCents;
      eligibleMaterials.stone += event.stoneCost;
      eligibleMaterials.iron += event.ironCost;
    } else if (event.type === "shipping-cell-placed") {
      eligibleCashCents += event.shippingCashCostCents;
      eligibleMaterials.wood += event.woodCost;
      eligibleMaterials.iron += event.ironCost;
    } else if (event.type === "competitor-crossing-built") {
      eligibleCashCents += event.cashCostCents;
      eligibleMaterials.stone += event.stoneCost;
      eligibleMaterials.iron += event.ironCost;
    } else if (event.type === "route-infrastructure-repositioned") {
      eligibleCashCents += event.modeCashCostCents;
      eligibleMaterials.wood += event.woodCost;
      eligibleMaterials.stone += event.stoneCost;
      eligibleMaterials.iron += event.ironCost;
    }
  }
  for (const event of state.events) {
    if (event.type === "route-cells-converted-to-rail" && routeLineage(route).has(event.routeId)
      && event.cells.every((cell) => cellKeys.has(key(cell)))) {
      eligibleCashCents += event.cashCostCents;
      eligibleMaterials.stone += event.stoneCost;
      eligibleMaterials.iron += event.ironCost;
    } else if (event.type === "route-cells-upgraded" && routeLineage(route).has(event.routeId)
      && event.cells.every((cell) => cellKeys.has(key(cell)))) {
      eligibleCashCents += event.cashCostCents;
      eligibleMaterials.wood += event.woodCost;
      eligibleMaterials.stone += event.stoneCost;
      eligibleMaterials.iron += event.ironCost;
    }
  }
  return {
    cashCents: Math.floor(eligibleCashCents / 2),
    materials: {
      wood: Math.floor(eligibleMaterials.wood / 2),
      stone: Math.floor(eligibleMaterials.stone / 2),
      iron: Math.floor(eligibleMaterials.iron / 2),
    },
  };
}

export function transportRecoveryOptions(state: TransportSetupState, playerId: string): readonly TransportRecoveryQuote[] {
  const player = state.players.find(({ id }) => id === state.turnOrder[state.currentTurnIndex]);
  if (!player || player.id !== playerId || state.status !== "playing") return [];
  const crossingKeys = new Set(state.crossings.flatMap((crossing) => crossing.underRouteId === crossing.overRouteId ? [] : [
    `${crossing.underRouteId}@${key(crossing.cell)}`,
    `${crossing.overRouteId}@${key(crossing.cell)}`,
  ]));
  const options: TransportRecoveryQuote[] = [];
  const seen = new Set<string>();
  for (const route of state.routes.filter((candidate) => candidate.ownerId === playerId)) {
    for (const cell of route.cells) {
      const overCrossing = state.crossings.find((crossing) => crossing.overRouteId === route.id && key(crossing.cell) === key(cell));
      const underCrossing = state.crossings.find((crossing) => crossing.underRouteId === route.id && key(crossing.cell) === key(cell));
      const waterBridge = route.mode !== "shipping" && state.map.terrain[cell.y * state.map.width + cell.x] === "water";
      const span = waterBridge ? state.map.bridgeSpans.find((candidate) => candidate.cells.some((value) => key(value) === key(cell))) : null;
      const cells = span?.cells ?? [cell];
      const structureKey = `${route.id}:${cells.map(key).sort().join("|")}`;
      if (seen.has(structureKey) || cells.some((value) => !route.cells.some((routeCell) => key(routeCell) === key(value)))) continue;
      seen.add(structureKey);
      let unavailableReason: string | null = null;
      const originConnectionCell = route.originConnectionCell;
      if (state.turnAllowances.primaryActionUsed && state.turnAllowances.constructionPlacements === 0) unavailableReason = "Recovery requires the turn's primary action";
      else if (underCrossing) unavailableReason = "Recover the competitor's overpass before removing its underlying route cell";
      else if (!overCrossing && cells.some((value) => crossingKeys.has(`${route.id}@${key(value)}`))) unavailableReason = "Crossing structures must be dismantled through their own atomic action";
      else if (state.distributionCenters.some((facility) => facility.supportingRouteId === route.id
        && cells.some((value) => key(value) === key(facility.cell)))) unavailableReason = "A distribution center still occupies this supporting cell";
      else if (route.cells.length > cells.length && originConnectionCell
        && cells.some((value) => key(value) === key(originConnectionCell))) unavailableReason = "The original route connection cannot be removed while other route cells remain";
      const crossingEvent = overCrossing ? state.events.find((event): event is Extract<TransportEvent, { type: "competitor-crossing-built" }> => (
        event.type === "competitor-crossing-built" && event.crossing.id === overCrossing.id
      )) : null;
      const routeTiles = crossingEvent?.routeTileCost ?? cells.length;
      const placementAllowances = crossingEvent?.placementAllowanceCost ?? cells.length;
      if (overCrossing && !crossingEvent) unavailableReason = "Crossing construction history is unavailable";
      else if (state.turnAllowances.constructionPlacements + placementAllowances > 6) unavailableReason = "Not enough construction placements remain";
      const recovery = recoveryForStructure(state, route, cells);
      options.push({ routeId: route.id, cells, routeTiles, placementAllowances,
        ...recovery, available: unavailableReason === null, unavailableReason });
    }
  }
  return options;
}

function connectedComponents(cells: readonly TransportCoordinate[]): readonly (readonly TransportCoordinate[])[] {
  const byKey = new Map(cells.map((cell) => [key(cell), cell]));
  const unseen = new Set(byKey.keys());
  const components: TransportCoordinate[][] = [];
  while (unseen.size > 0) {
    const firstKey = [...unseen].sort()[0]!;
    const queue = [byKey.get(firstKey)!];
    const component: TransportCoordinate[] = [];
    unseen.delete(firstKey);
    for (let index = 0; index < queue.length; index += 1) {
      const cell = queue[index]!;
      component.push(cell);
      for (const neighbor of [
        { x: cell.x - 1, y: cell.y }, { x: cell.x + 1, y: cell.y },
        { x: cell.x, y: cell.y - 1 }, { x: cell.x, y: cell.y + 1 },
      ]) {
        const neighborKey = key(neighbor);
        if (unseen.delete(neighborKey)) queue.push(byKey.get(neighborKey)!);
      }
    }
    components.push(component.sort((left, right) => left.y - right.y || left.x - right.x));
  }
  return components.sort((left, right) => left[0]!.y - right[0]!.y || left[0]!.x - right[0]!.x);
}

function touchesEndpoint(cells: readonly TransportCoordinate[], endpoint: TransportRouteRecord["destination"]): boolean {
  return Boolean(endpoint && cells.some((cell) => Math.abs(cell.x - endpoint.x) + Math.abs(cell.y - endpoint.y) === 1));
}

/**
 * Pure topology projection shared by the command and strict event replay. The
 * sequence is part of child-fragment identity, so the same event log always
 * produces the same route graph.
 */
export function planTransportDismantling(
  state: TransportSetupState,
  playerId: string,
  routeId: string,
  cells: readonly TransportCoordinate[],
  eventSequence: number,
): TransportDismantlingPlan {
  const requested = [...cells].sort((left, right) => left.y - right.y || left.x - right.x);
  const requestedKeys = new Set(requested.map(key));
  const quote = transportRecoveryOptions(state, playerId).find((candidate) => candidate.routeId === routeId
    && candidate.cells.length === requested.length
    && candidate.cells.every((cell) => requestedKeys.has(key(cell))));
  if (!quote) throw new Error("That Transport structure is not eligible for recovery");
  if (!quote.available) throw new Error(quote.unavailableReason ?? "That Transport structure cannot be recovered");
  if (!Number.isSafeInteger(eventSequence) || eventSequence < 1) throw new Error("Transport recovery sequence is invalid");
  const route = state.routes.find(({ id }) => id === routeId)!;
  const remainingCells = route.cells.filter((cell) => !requestedKeys.has(key(cell)));
  let replacements: TransportRouteRecord[] = [];
  if (remainingCells.length > 0) {
    const components = connectedComponents(remainingCells);
    if (route.status === "fragment") {
      replacements = components.map((component, index) => validateTransportRouteRecord({
        ...route,
        id: index === 0 ? route.id : `${route.id}:fragment:${eventSequence}:${index}`,
        parentRouteId: route.parentRouteId ?? route.id,
        cells: component,
      }));
    } else {
    const originKey = key(route.originConnectionCell!);
    const originalIndex = components.findIndex((component) => component.some((cell) => key(cell) === originKey));
    if (originalIndex < 0) throw new Error("Transport recovery must preserve the original route connection");
    const originalCells = components[originalIndex]!;
    const retainsDestination = touchesEndpoint(originalCells, route.destination);
    replacements = [validateTransportRouteRecord({
      ...route,
      cells: originalCells,
      destination: retainsDestination ? route.destination : null,
      status: retainsDestination ? "operational" : "unfinished",
      assetValuePercent: 100,
    })];
    let fragmentIndex = 0;
    for (let index = 0; index < components.length; index += 1) {
      if (index === originalIndex) continue;
      fragmentIndex += 1;
      replacements.push(validateTransportRouteRecord({
        id: `${route.id}:fragment:${eventSequence}:${fragmentIndex}`,
        ownerId: route.ownerId,
        mode: route.mode,
        createdSequence: route.createdSequence,
        parentRouteId: route.id,
        absorbedRouteIds: [],
        origin: null,
        destination: null,
        originConnectionCell: null,
        cells: components[index]!,
        status: "fragment",
        assetValuePercent: 50,
      }));
    }
    }
  }
  const replacementForCell = (cell: TransportCoordinate): TransportRouteRecord | undefined => replacements.find((candidate) => (
    candidate.cells.some((value) => key(value) === key(cell))
  ));
  const routes = state.routes.flatMap((candidate) => candidate.id === route.id ? replacements : [candidate]);
  const crossings = state.crossings.flatMap((crossing) => {
    if (crossing.overRouteId === route.id && requestedKeys.has(key(crossing.cell))) return [];
    const under = crossing.underRouteId === route.id ? replacementForCell(crossing.cell)?.id : crossing.underRouteId;
    const over = crossing.overRouteId === route.id ? replacementForCell(crossing.cell)?.id : crossing.overRouteId;
    if (!under || !over) throw new Error("A crossing must be removed atomically with its infrastructure");
    return [{ ...crossing, underRouteId: under, overRouteId: over }];
  });
  const remap = <T extends { routeId: string; cell: TransportCoordinate }>(records: readonly T[]): readonly T[] => records.flatMap((record) => {
    if (record.routeId !== route.id) return [record];
    const replacement = replacementForCell(record.cell);
    return replacement ? [{ ...record, routeId: replacement.id }] : [];
  });
  return {
    quote,
    routes,
    crossings,
    cellModes: remap(state.cellModes),
    cellLevels: remap(state.cellLevels),
    protectedCells: remap(state.protectedCells),
  };
}

export function resolveTransportMaterialOverflow(
  materials: Readonly<{ wood: number; stone: number; iron: number }>,
  storage: number,
): Readonly<{
  materials: Readonly<{ wood: number; stone: number; iron: number }>;
  overflowSold: Readonly<{ wood: number; stone: number; iron: number }>;
}> {
  const resulting = { ...materials };
  const overflowSold = { wood: 0, stone: 0, iron: 0 };
  const stable = ["wood", "stone", "iron"] as const;
  let overflow = resulting.wood + resulting.stone + resulting.iron - storage;
  while (overflow > 0) {
    const material = stable.reduce((selected, candidate) => resulting[candidate] > resulting[selected] ? candidate : selected);
    if (resulting[material] <= 0) throw new Error("Transport recovery overflow cannot be resolved");
    resulting[material] -= 1;
    overflowSold[material] += 1;
    overflow -= 1;
  }
  return { materials: resulting, overflowSold };
}
