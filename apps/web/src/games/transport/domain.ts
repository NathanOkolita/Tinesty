export const TRANSPORT_RULES = {
  version: "transport-local-1",
  boardWidth: 20,
  boardHeight: 20,
  minimumPlayers: 2,
  maximumPlayers: 4,
  startingCashCents: 1_000_000,
  startingRouteTiles: 5,
  startingMaterialStorage: 24,
  distributionCenterAllowances: 2,
  routeTilePurchaseCents: 50_000,
  routeTileSaleCents: 25_000,
  routeTileHandCap: 24,
  routeTileBuyLimit: 3,
  routeTileSellLimit: 3,
} as const;

export const TRANSPORT_PRESETS = ["pioneer", "merchant", "dynasty"] as const;
export const TRANSPORT_VICTORIES = ["network", "wealth"] as const;
export const TRANSPORT_DENSITIES = ["sparse", "moderate", "dense"] as const;
export const TRANSPORT_ROUND_CAPS = [15, 25, 40, 60, "unlimited"] as const;
export const TRANSPORT_RANDOM_STREAM_NAMES = ["setup", "resources", "cards", "map", "ai"] as const;

export type TransportPreset = (typeof TRANSPORT_PRESETS)[number];
export type TransportVictory = (typeof TRANSPORT_VICTORIES)[number];
export type TransportDensity = (typeof TRANSPORT_DENSITIES)[number];
export type TransportRoundCap = (typeof TRANSPORT_ROUND_CAPS)[number];
export type TransportRandomStreamName = (typeof TRANSPORT_RANDOM_STREAM_NAMES)[number];
export type TransportRandomStreams = Readonly<Record<TransportRandomStreamName, number>>;
export type TransportResource = "wood" | "stone" | "iron" | "food";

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

export type TransportMap = Readonly<{
  id: string;
  version: string;
  name: string;
  density: TransportDensity;
  width: 20;
  height: 20;
  terrain: readonly ("land" | "water")[];
  towns: readonly TransportTown[];
}>;

export type TransportSetupPlayer = Readonly<{
  id: string;
  name: string;
  kind: "human" | "computer";
  startingVillageId: string | null;
  cashCents: number;
  routeTiles: number;
  materials: Readonly<{ wood: number; stone: number; iron: number }>;
  materialStorage: number;
  distributionCentersRemaining: number;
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

export type TransportEvent = Readonly<
  | { type: "starting-village-selected"; playerId: string; townId: string }
  | { type: "route-tiles-bought"; playerId: string; turnNumber: number; quantity: number }
  | { type: "route-tiles-sold"; playerId: string; turnNumber: number; quantity: number }
  | { type: "turn-ended"; playerId: string; turnNumber: number }
>;

export type TransportSetupState = Readonly<{
  rulesVersion: typeof TRANSPORT_RULES.version;
  status: "selecting-villages" | "playing";
  config: TransportMatchConfig;
  map: TransportMap;
  resources: readonly TransportResource[];
  randomStreams: TransportRandomStreams;
  tileBankCount: number;
  players: readonly TransportSetupPlayer[];
  selectionOrder: readonly string[];
  selectionIndex: number;
  turnOrder: readonly string[];
  roundNumber: number;
  turnNumber: number;
  currentTurnIndex: number;
  turnAllowances: TransportTurnAllowances;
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
    || !Array.isArray(candidate.terrain) || !Array.isArray(candidate.towns)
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

export function generateTransportResources(
  mapValue: unknown,
  initialStreams: TransportRandomStreams,
): { resources: TransportResource[]; streams: TransportRandomStreams } {
  const map = validateTransportMap(mapValue);
  let streams = initialStreams;
  const resources = map.terrain.map((terrain): TransportResource => {
    if (terrain === "water") return "food";
    const draw = drawTransportRandom(streams, "resources", 100);
    streams = draw.streams;
    return transportResourceForRoll(draw.value);
  });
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

export function createTransportSetup(
  config: TransportMatchConfig,
  map: TransportMap,
  players: readonly Readonly<{ id: string; name: string; kind: "human" | "computer" }>[],
  seed: number,
): TransportSetupState {
  validateTransportMatchConfig(config);
  validateTransportMap(map);
  if (map.density !== config.density || players.length !== config.playerCount
    || new Set(players.map(({ id }) => id)).size !== players.length
    || players.some(({ id, name }) => !id || !name)) {
    throw new Error("Transport setup does not match its configuration");
  }
  const shuffled = shuffleIds(players.map(({ id }) => id), createTransportRandomStreams(seed));
  const generatedResources = generateTransportResources(map, shuffled.streams);
  return {
    rulesVersion: TRANSPORT_RULES.version,
    status: "selecting-villages",
    config,
    map,
    resources: generatedResources.resources,
    randomStreams: generatedResources.streams,
    tileBankCount: TRANSPORT_DENSITY_CONFIG[config.density].tileBankCount,
    players: players.map((player) => ({
      ...player,
      startingVillageId: null,
      cashCents: TRANSPORT_RULES.startingCashCents,
      routeTiles: TRANSPORT_RULES.startingRouteTiles,
      materials: { wood: 0, stone: 0, iron: 0 },
      materialStorage: TRANSPORT_RULES.startingMaterialStorage,
      distributionCentersRemaining: TRANSPORT_RULES.distributionCenterAllowances,
    })),
    selectionOrder: shuffled.values,
    selectionIndex: 0,
    turnOrder: [],
    roundNumber: 0,
    turnNumber: 0,
    currentTurnIndex: 0,
    turnAllowances: createTransportTurnAllowances(),
    events: [],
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
  return {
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
}

export function currentTransportPlayer(state: TransportSetupState): TransportSetupPlayer | null {
  if (state.status !== "playing") return null;
  const id = state.turnOrder[state.currentTurnIndex];
  return state.players.find((player) => player.id === id) ?? null;
}

function requireCurrentTransportPlayer(state: TransportSetupState, playerId: string): TransportSetupPlayer {
  const player = currentTransportPlayer(state);
  if (!player || player.id !== playerId) throw new Error("It is not this player's Transport turn");
  return player;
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

/**
 * Commits an otherwise complete local turn. Passing is explicitly legal; later
 * commands will consume the allowance counters before this boundary.
 */
export function endTransportTurn(state: TransportSetupState, playerId: string): TransportSetupState {
  const player = requireCurrentTransportPlayer(state, playerId);
  if (player.routeTiles > TRANSPORT_RULES.routeTileHandCap) throw new Error("Route-tile overflow must be resolved before ending the turn");
  const currentTurnIndex = (state.currentTurnIndex + 1) % state.turnOrder.length;
  return {
    ...state,
    currentTurnIndex,
    roundNumber: state.roundNumber + (currentTurnIndex === 0 ? 1 : 0),
    turnNumber: state.turnNumber + 1,
    turnAllowances: createTransportTurnAllowances(),
    events: [...state.events, { type: "turn-ended", playerId, turnNumber: state.turnNumber }],
  };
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
    || (state.status !== "selecting-villages" && state.status !== "playing")
    || map.density !== config.density
    || !Number.isInteger(state.tileBankCount) || Number(state.tileBankCount) < 0
    || !Array.isArray(state.players) || state.players.length !== config.playerCount
    || !Array.isArray(state.selectionOrder) || !Array.isArray(state.turnOrder)
    || !Number.isInteger(state.selectionIndex) || !Number.isInteger(state.roundNumber)
    || !Number.isInteger(state.turnNumber) || !Number.isInteger(state.currentTurnIndex) || !Array.isArray(state.events)) {
    throw new Error("Transport setup state is invalid");
  }
  const townIds = new Set(map.towns.map(({ id }) => id));
  const randomStreams = validateTransportRandomStreams(state.randomStreams);
  if (!Array.isArray(state.resources) || state.resources.length !== map.terrain.length
    || state.resources.some((resource, index) => (resource !== "wood" && resource !== "stone" && resource !== "iron" && resource !== "food")
      || (map.terrain[index] === "water" && resource !== "food"))) {
    throw new Error("Transport resource layer is invalid");
  }
  const players = state.players.map((player) => {
    if (!player || typeof player !== "object" || Array.isArray(player)) throw new Error("Transport setup contains an invalid player");
    const candidate = player as TransportSetupPlayer;
    const materialTotal = candidate.materials && Number.isInteger(candidate.materials.wood)
      && Number.isInteger(candidate.materials.stone) && Number.isInteger(candidate.materials.iron)
      ? candidate.materials.wood + candidate.materials.stone + candidate.materials.iron
      : -1;
    if (!candidate.id || !candidate.name || (candidate.kind !== "human" && candidate.kind !== "computer")
      || !(candidate.startingVillageId === null || townIds.has(candidate.startingVillageId))
      || !Number.isSafeInteger(candidate.cashCents)
      || !Number.isInteger(candidate.routeTiles) || candidate.routeTiles < 0
      || materialTotal < 0 || !Number.isInteger(candidate.materialStorage) || candidate.materialStorage < materialTotal
      || !Number.isInteger(candidate.distributionCentersRemaining)
      || candidate.distributionCentersRemaining < 0
      || candidate.distributionCentersRemaining > TRANSPORT_RULES.distributionCenterAllowances) {
      throw new Error("Transport setup contains an invalid player");
    }
    return candidate;
  });
  const playerIds = players.map(({ id }) => id);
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
  let endedTurns = 0;
  let expectedTileBank = TRANSPORT_DENSITY_CONFIG[config.density].tileBankCount;
  const expectedRouteTiles = new Map<string, number>(players.map((player) => [player.id, TRANSPORT_RULES.startingRouteTiles]));
  const expectedCash = new Map<string, number>(players.map((player) => [player.id, TRANSPORT_RULES.startingCashCents]));
  for (const event of gameplayEvents) {
    const expectedPlayerId = state.turnOrder[(expectedTurn - 1) % players.length];
    if (!event || event.playerId !== expectedPlayerId || event.turnNumber !== expectedTurn) {
      throw new Error("Transport setup contains invalid turn events");
    }
    if (event.type === "route-tiles-bought" || event.type === "route-tiles-sold") {
      if (!Number.isInteger(event.quantity) || event.quantity <= 0) throw new Error("Transport setup contains invalid inventory events");
      if (event.type === "route-tiles-bought") {
        currentBought += event.quantity;
        expectedTileBank -= event.quantity;
        expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! + event.quantity);
        expectedCash.set(event.playerId, expectedCash.get(event.playerId)! - event.quantity * TRANSPORT_RULES.routeTilePurchaseCents);
      } else {
        currentSold += event.quantity;
        expectedTileBank += event.quantity;
        expectedRouteTiles.set(event.playerId, expectedRouteTiles.get(event.playerId)! - event.quantity);
        expectedCash.set(event.playerId, expectedCash.get(event.playerId)! + event.quantity * TRANSPORT_RULES.routeTileSaleCents);
      }
      if (currentBought > TRANSPORT_RULES.routeTileBuyLimit || currentSold > TRANSPORT_RULES.routeTileSellLimit) {
        throw new Error("Transport setup exceeds per-turn inventory allowances");
      }
    } else if (event.type === "turn-ended") {
      endedTurns += 1;
      expectedTurn += 1;
      currentBought = 0;
      currentSold = 0;
    } else {
      throw new Error("Transport setup contains invalid turn events");
    }
    events.push(event);
  }
  const turnAllowances = validateTransportTurnAllowances(state.turnAllowances);
  if (turnAllowances.routeTilesBought !== currentBought || turnAllowances.routeTilesSold !== currentSold) {
    throw new Error("Transport inventory events do not match current turn allowances");
  }
  if (state.tileBankCount !== expectedTileBank
    || players.some((player) => player.routeTiles !== expectedRouteTiles.get(player.id))) {
    throw new Error("Transport route-tile inventory does not match committed events");
  }
  if (players.some((player) => player.cashCents !== expectedCash.get(player.id))) {
    throw new Error("Transport player cash does not match committed events");
  }
  if (state.status === "selecting-villages") {
    if (state.selectionIndex >= players.length || state.turnOrder.length !== 0
      || gameplayEvents.length !== 0 || state.roundNumber !== 0 || state.turnNumber !== 0 || state.currentTurnIndex !== 0) {
      throw new Error("Transport setup selection phase is inconsistent");
    }
  } else if (state.selectionIndex !== players.length
    || state.roundNumber !== 1 + Math.floor(endedTurns / players.length)
    || state.turnNumber !== endedTurns + 1
    || state.currentTurnIndex !== endedTurns % players.length
    || JSON.stringify(state.turnOrder) !== JSON.stringify([...state.selectionOrder].reverse())) {
    throw new Error("Transport setup playing phase is inconsistent");
  }
  return {
    ...state,
    config,
    map,
    resources: state.resources as TransportResource[],
    randomStreams,
    players,
    turnAllowances,
    events,
  } as TransportSetupState;
}
