export const TRANSPORT_DIRECTIONS = ["north", "east", "south", "west"] as const;
export const TRANSPORT_MODES = ["road", "rail", "shipping"] as const;

export type TransportDirection = (typeof TRANSPORT_DIRECTIONS)[number];
export type TransportMode = (typeof TRANSPORT_MODES)[number];
export type TransportCoordinate = Readonly<{ x: number; y: number }>;
export type TransportRouteEndpoint = Readonly<{
  kind: "town" | "dc";
  id: string;
  x: number;
  y: number;
}>;

export type TransportRouteRecord = Readonly<{
  id: string;
  ownerId: string;
  mode: TransportMode;
  createdSequence: number;
  parentRouteId: string | null;
  absorbedRouteIds: readonly string[];
  origin: TransportRouteEndpoint | null;
  destination: TransportRouteEndpoint | null;
  originConnectionCell: TransportCoordinate | null;
  cells: readonly TransportCoordinate[];
  status: "unfinished" | "operational" | "fragment";
  assetValuePercent: 50 | 100;
}>;

function coordinateKey({ x, y }: TransportCoordinate): string {
  return `${x},${y}`;
}

function uniqueCoordinates(cells: readonly TransportCoordinate[]): boolean {
  return new Set(cells.map(coordinateKey)).size === cells.length;
}

function connectedCoordinates(cells: readonly TransportCoordinate[]): boolean {
  if (cells.length === 0) return false;
  const remaining = new Set(cells.map(coordinateKey));
  const queue = [cells[0]!];
  remaining.delete(coordinateKey(cells[0]!));
  for (let index = 0; index < queue.length; index += 1) {
    const cell = queue[index]!;
    for (const neighbor of [
      { x: cell.x - 1, y: cell.y }, { x: cell.x + 1, y: cell.y },
      { x: cell.x, y: cell.y - 1 }, { x: cell.x, y: cell.y + 1 },
    ]) {
      const key = coordinateKey(neighbor);
      if (remaining.delete(key)) queue.push(neighbor);
    }
  }
  return remaining.size === 0;
}

export function isLegalTransportEndpointPair(
  origin: TransportRouteEndpoint,
  destination: TransportRouteEndpoint,
): boolean {
  return origin.id !== destination.id && (origin.kind === "town" || destination.kind === "town");
}

export function validateTransportInfrastructureConnections(input: {
  kind: "ordinary" | "town" | "dc";
  directions: readonly TransportDirection[];
  modes: readonly TransportMode[];
}): void {
  if (input.directions.length === 0
    || new Set(input.directions).size !== input.directions.length
    || input.directions.some((direction) => !TRANSPORT_DIRECTIONS.includes(direction))) {
    throw new Error("Transport infrastructure needs unique orthogonal connections");
  }
  const maximum = input.kind === "ordinary" ? 2 : 4;
  if (input.directions.length > maximum) throw new Error(`Transport ${input.kind} infrastructure exceeds its connection limit`);
  if (input.modes.length !== input.directions.length
    || input.modes.some((mode) => !TRANSPORT_MODES.includes(mode))) {
    throw new Error("Every Transport connection needs a valid transportation mode");
  }
  if (input.kind === "ordinary" && new Set(input.modes).size > 1) {
    throw new Error("Road and rail may meet or branch only at a town or distribution center");
  }
}

export function chooseTransportConnection(
  candidateRouteIds: readonly string[],
  selectedRouteId?: string,
): string {
  const candidates = [...new Set(candidateRouteIds)];
  if (candidates.length === 0) throw new Error("This placement has no eligible Transport connection");
  if (candidates.length === 1) {
    if (selectedRouteId && selectedRouteId !== candidates[0]) throw new Error("The selected Transport connection is not eligible");
    return candidates[0]!;
  }
  if (!selectedRouteId) throw new Error("Choose the intended Transport connection before placing this tile");
  if (!candidates.includes(selectedRouteId)) throw new Error("The selected Transport connection is not eligible");
  return selectedRouteId;
}

export function validateTransportRouteRecord(route: TransportRouteRecord): TransportRouteRecord {
  if (!route.id || !route.ownerId || !TRANSPORT_MODES.includes(route.mode)
    || !Number.isSafeInteger(route.createdSequence) || route.createdSequence < 0
    || !Array.isArray(route.absorbedRouteIds) || new Set(route.absorbedRouteIds).size !== route.absorbedRouteIds.length
    || !Array.isArray(route.cells) || !uniqueCoordinates(route.cells) || !connectedCoordinates(route.cells)
    || (route.status === "fragment") !== (route.assetValuePercent === 50)
    || (route.status !== "fragment" && (!route.origin || !route.originConnectionCell))
    || (route.status === "fragment" && (route.origin !== null || route.destination !== null || route.originConnectionCell !== null))
    || (route.status === "operational" && (!route.origin || !route.destination
      || !isLegalTransportEndpointPair(route.origin, route.destination)))
    || (route.status === "unfinished" && route.destination !== null)) {
    throw new Error("Transport route record is invalid");
  }
  const originConnectionCell = route.originConnectionCell;
  if (originConnectionCell && !route.cells.some((cell) => coordinateKey(cell) === coordinateKey(originConnectionCell))) {
    throw new Error("Transport route origin connection must belong to the route");
  }
  return route;
}

export function mergeTransportUnfinishedRoutes(routes: readonly TransportRouteRecord[]): {
  survivor: TransportRouteRecord;
  absorbedRouteIds: readonly string[];
} {
  if (routes.length < 2) throw new Error("Merging Transport paths requires at least two routes");
  routes.forEach(validateTransportRouteRecord);
  const ownerId = routes[0]!.ownerId;
  const mode = routes[0]!.mode;
  if (routes.some((route) => route.ownerId !== ownerId || route.mode !== mode || route.status !== "unfinished")) {
    throw new Error("Only same-owner unfinished paths of one mode may merge directly");
  }
  const ordered = [...routes].sort((left, right) => left.createdSequence - right.createdSequence || left.id.localeCompare(right.id));
  const survivor = ordered[0]!;
  const absorbed = ordered.slice(1);
  const cells = [...survivor.cells];
  const seenCells = new Set(cells.map(coordinateKey));
  for (const route of absorbed) {
    for (const cell of route.cells) {
      if (!seenCells.has(coordinateKey(cell))) cells.push(cell);
      seenCells.add(coordinateKey(cell));
    }
  }
  const merged: TransportRouteRecord = {
    ...survivor,
    cells,
    absorbedRouteIds: [...new Set([
      ...survivor.absorbedRouteIds,
      ...absorbed.flatMap((route) => [route.id, ...route.absorbedRouteIds]),
    ])],
  };
  validateTransportRouteRecord(merged);
  return { survivor: merged, absorbedRouteIds: absorbed.map(({ id }) => id) };
}

export function severTransportRoute(
  route: TransportRouteRecord,
  components: readonly (readonly TransportCoordinate[])[],
): { original: TransportRouteRecord; fragments: readonly TransportRouteRecord[] } {
  validateTransportRouteRecord(route);
  if (route.status === "fragment" || !route.originConnectionCell || components.length < 2
    || components.some((component) => !uniqueCoordinates(component) || !connectedCoordinates(component))) {
    throw new Error("Transport severing requires valid disconnected route components");
  }
  const originalKeys = new Set(route.cells.map(coordinateKey));
  const componentKeys = components.flatMap((component) => component.map(coordinateKey));
  if (componentKeys.length !== originalKeys.size || new Set(componentKeys).size !== componentKeys.length
    || componentKeys.some((key) => !originalKeys.has(key))) {
    throw new Error("Transport severing components must partition the original route");
  }
  const originKey = coordinateKey(route.originConnectionCell);
  const originIndex = components.findIndex((component) => component.some((cell) => coordinateKey(cell) === originKey));
  if (originIndex < 0) throw new Error("Transport severing must retain the original origin component");
  const original: TransportRouteRecord = {
    ...route,
    cells: [...components[originIndex]!],
    destination: null,
    status: "unfinished",
    assetValuePercent: 100,
  };
  const fragments = components.flatMap((component, index): TransportRouteRecord[] => index === originIndex ? [] : [{
    id: `${route.id}:fragment:${index + 1}`,
    ownerId: route.ownerId,
    mode: route.mode,
    createdSequence: route.createdSequence,
    parentRouteId: route.id,
    absorbedRouteIds: [],
    origin: null,
    destination: null,
    originConnectionCell: null,
    cells: [...component],
    status: "fragment",
    assetValuePercent: 50,
  }]);
  validateTransportRouteRecord(original);
  fragments.forEach(validateTransportRouteRecord);
  return { original, fragments };
}

export function reconnectTransportFragments(
  original: TransportRouteRecord,
  fragments: readonly TransportRouteRecord[],
  destination: TransportRouteEndpoint | null,
): TransportRouteRecord {
  validateTransportRouteRecord(original);
  fragments.forEach(validateTransportRouteRecord);
  if (original.status === "fragment" || fragments.length === 0
    || fragments.some((fragment) => fragment.status !== "fragment"
      || fragment.ownerId !== original.ownerId || fragment.mode !== original.mode || fragment.parentRouteId !== original.id)) {
    throw new Error("Only child fragments may reconnect to their original Transport route");
  }
  if (destination && (!original.origin || !isLegalTransportEndpointPair(original.origin, destination))) {
    throw new Error("The reconnected Transport route has invalid endpoints");
  }
  const cells = [...original.cells];
  const seen = new Set(cells.map(coordinateKey));
  for (const fragment of fragments) {
    for (const cell of fragment.cells) {
      if (!seen.has(coordinateKey(cell))) cells.push(cell);
      seen.add(coordinateKey(cell));
    }
  }
  const reconnected: TransportRouteRecord = {
    ...original,
    destination,
    cells,
    status: destination ? "operational" : "unfinished",
    absorbedRouteIds: [...new Set([...original.absorbedRouteIds, ...fragments.map(({ id }) => id)])],
    assetValuePercent: 100,
  };
  return validateTransportRouteRecord(reconnected);
}

export function createTransportDcBranch(input: {
  id: string;
  ownerId: string;
  mode: Exclude<TransportMode, "shipping">;
  createdSequence: number;
  parentRouteId: string;
  distributionCenter: TransportRouteEndpoint;
  firstCell: TransportCoordinate;
}): TransportRouteRecord {
  if (input.distributionCenter.kind !== "dc" || !input.parentRouteId) {
    throw new Error("A Transport branch must originate from a distribution center on an existing route");
  }
  return validateTransportRouteRecord({
    id: input.id,
    ownerId: input.ownerId,
    mode: input.mode,
    createdSequence: input.createdSequence,
    parentRouteId: input.parentRouteId,
    absorbedRouteIds: [],
    origin: input.distributionCenter,
    destination: null,
    originConnectionCell: input.firstCell,
    cells: [input.firstCell],
    status: "unfinished",
    assetValuePercent: 100,
  });
}
