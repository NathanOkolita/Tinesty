import {
  TRANSPORT_DIRECTIONS,
  validateTransportRouteRecord,
  type TransportCoordinate,
  type TransportDirection,
  type TransportMode,
  type TransportRouteRecord,
} from "./routes.ts";

export type TransportInfrastructureAxis = "horizontal" | "vertical";

export type TransportInfrastructureCrossingRecord = Readonly<{
  id: string;
  cell: TransportCoordinate;
  underRouteId: string;
  overRouteId: string;
  overAxis?: TransportInfrastructureAxis;
}>;

// Retained as a source-compatible name for the first land/land crossing slice.
export type TransportCompetitorCrossingRecord = TransportInfrastructureCrossingRecord;

export type TransportCellModeRecord = Readonly<{
  routeId: string;
  cell: TransportCoordinate;
  mode: Extract<TransportMode, "road" | "rail">;
}>;

export type TransportPhysicalInfrastructureLayer = Readonly<{
  routeId: string;
  ownerId: string;
  mode: TransportMode;
  directions: readonly TransportDirection[];
  crossingRole: "none" | "under" | "over";
}>;

export type TransportInfrastructureIndex = ReadonlyMap<string, readonly TransportPhysicalInfrastructureLayer[]>;

export function transportCoordinateKey({ x, y }: TransportCoordinate): string {
  return `${x},${y}`;
}

function directionFrom(cell: TransportCoordinate, neighbor: TransportCoordinate): TransportDirection | null {
  if (neighbor.x === cell.x && neighbor.y === cell.y - 1) return "north";
  if (neighbor.x === cell.x + 1 && neighbor.y === cell.y) return "east";
  if (neighbor.x === cell.x && neighbor.y === cell.y + 1) return "south";
  if (neighbor.x === cell.x - 1 && neighbor.y === cell.y) return "west";
  return null;
}

export function transportRouteCellDirections(
  route: TransportRouteRecord,
  cell: TransportCoordinate,
): readonly TransportDirection[] {
  validateTransportRouteRecord(route);
  return transportRouteCellDirectionsUnchecked(route, cell);
}

function transportRouteCellDirectionsUnchecked(
  route: TransportRouteRecord,
  cell: TransportCoordinate,
): readonly TransportDirection[] {
  if (!route.cells.some((candidate) => transportCoordinateKey(candidate) === transportCoordinateKey(cell))) {
    throw new Error("Transport route does not occupy that infrastructure cell");
  }
  const directions = [
    ...route.cells.filter((candidate) => transportCoordinateKey(candidate) !== transportCoordinateKey(cell)),
    ...(route.origin ? [route.origin] : []),
    ...(route.destination ? [route.destination] : []),
  ].flatMap((neighbor) => {
    const direction = directionFrom(cell, neighbor);
    return direction ? [direction] : [];
  });
  return TRANSPORT_DIRECTIONS.filter((direction) => directions.includes(direction));
}

function straightAxis(directions: readonly TransportDirection[]): TransportInfrastructureAxis | null {
  const values = new Set(directions);
  if (values.size !== 2) return null;
  if (values.has("east") && values.has("west")) return "horizontal";
  if (values.has("north") && values.has("south")) return "vertical";
  return null;
}

function landMode(mode: TransportMode): boolean {
  return mode === "road" || mode === "rail";
}

/**
 * Projects logical routes into physical board occupancy. Ordinary play permits
 * one layer per cell. A future competitor crossing is legal only when an
 * explicit record accounts for exactly two perpendicular, different-owner
 * land layers. The layers remain independent and never imply connectivity.
 */
export function projectTransportInfrastructure(
  routes: readonly TransportRouteRecord[],
  crossings: readonly TransportInfrastructureCrossingRecord[] = [],
  cellModes: readonly TransportCellModeRecord[] = [],
): TransportInfrastructureIndex {
  const routeById = new Map<string, TransportRouteRecord>();
  const mutable = new Map<string, TransportPhysicalInfrastructureLayer[]>();
  for (const route of routes) {
    validateTransportRouteRecord(route);
    if (routeById.has(route.id)) throw new Error("Transport route identities must be unique");
    routeById.set(route.id, route);
  }
  const modeByRouteCell = new Map<string, TransportCellModeRecord>();
  for (const cellMode of cellModes) {
    const route = routeById.get(cellMode.routeId);
    const key = `${cellMode.routeId}@${transportCoordinateKey(cellMode.cell)}`;
    if (!route || modeByRouteCell.has(key) || route.mode === "shipping"
      || (cellMode.mode !== "road" && cellMode.mode !== "rail")
      || !route.cells.some((cell) => transportCoordinateKey(cell) === transportCoordinateKey(cellMode.cell))) {
      throw new Error("Transport cell mode record is invalid");
    }
    modeByRouteCell.set(key, cellMode);
  }
  for (const route of routes) {
    for (const cell of route.cells) {
      const key = transportCoordinateKey(cell);
      const layers = mutable.get(key) ?? [];
      layers.push({
        routeId: route.id,
        ownerId: route.ownerId,
        mode: modeByRouteCell.get(`${route.id}@${key}`)?.mode ?? route.mode,
        // Every route was validated in the first pass above. Repeating the
        // complete graph validation for every occupied cell makes projection
        // quadratic without adding another trust boundary.
        directions: transportRouteCellDirectionsUnchecked(route, cell),
        crossingRole: "none",
      });
      mutable.set(key, layers);
    }
  }

  const crossingByCell = new Map<string, TransportCompetitorCrossingRecord>();
  const crossingIds = new Set<string>();
  for (const crossing of crossings) {
    const key = transportCoordinateKey(crossing.cell);
    if (!crossing.id || crossingIds.has(crossing.id) || crossingByCell.has(key)
      || !crossing.underRouteId || !crossing.overRouteId || crossing.underRouteId === crossing.overRouteId) {
      throw new Error("Transport competitor crossing identity is invalid");
    }
    const layers = mutable.get(key);
    const under = layers?.find(({ routeId }) => routeId === crossing.underRouteId);
    const over = layers?.find(({ routeId }) => routeId === crossing.overRouteId);
    if (!layers || layers.length !== 2 || !under || !over) {
      throw new Error("Transport crossing must account for exactly two infrastructure layers");
    }
    const competitorLandCrossing = landMode(under.mode) && landMode(over.mode) && under.ownerId !== over.ownerId;
    const bridgeOverShipping = under.mode === "shipping" && landMode(over.mode);
    if (!competitorLandCrossing && !bridgeOverShipping) {
      throw new Error("Transport crossing must layer competing land routes or a land bridge over shipping");
    }
    const underAxis = straightAxis(under.directions);
    const derivedOverAxis = straightAxis(over.directions);
    const overAxis = bridgeOverShipping ? crossing.overAxis ?? derivedOverAxis : derivedOverAxis;
    if ((competitorLandCrossing && crossing.overAxis !== undefined)
      || (bridgeOverShipping && (!crossing.overAxis || (derivedOverAxis && derivedOverAxis !== crossing.overAxis)))) {
      throw new Error("Transport crossing axis declaration is invalid");
    }
    if (!underAxis || !overAxis || underAxis === overAxis) {
      throw new Error("Transport crossing layers must be straight and perpendicular");
    }
    mutable.set(key, layers.map((layer) => ({
      ...layer,
      crossingRole: layer.routeId === crossing.underRouteId ? "under" as const : "over" as const,
    })));
    crossingIds.add(crossing.id);
    crossingByCell.set(key, crossing);
  }

  for (const [key, layers] of mutable) {
    if (layers.length > 1 && !crossingByCell.has(key)) {
      throw new Error("Transport routes may share a board cell only through an explicit competitor crossing");
    }
    if (layers.length > 2) throw new Error("A Transport board cell supports at most two infrastructure layers");
  }
  return mutable;
}

export function occupiedTransportCellKeys(
  routes: readonly TransportRouteRecord[],
  crossings: readonly TransportInfrastructureCrossingRecord[] = [],
  cellModes: readonly TransportCellModeRecord[] = [],
): ReadonlySet<string> {
  return new Set(projectTransportInfrastructure(routes, crossings, cellModes).keys());
}

export function transportCellOccupiedByOtherRoute(
  routes: readonly TransportRouteRecord[],
  cell: TransportCoordinate,
  excludedRouteIds: readonly string[] = [],
  crossings: readonly TransportInfrastructureCrossingRecord[] = [],
): boolean {
  const excluded = new Set(excludedRouteIds);
  return (projectTransportInfrastructure(routes, crossings).get(transportCoordinateKey(cell)) ?? [])
    .some(({ routeId }) => !excluded.has(routeId));
}
