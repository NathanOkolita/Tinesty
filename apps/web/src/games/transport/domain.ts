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
} as const;

export const TRANSPORT_PRESETS = ["pioneer", "merchant", "dynasty"] as const;
export const TRANSPORT_VICTORIES = ["network", "wealth"] as const;
export const TRANSPORT_DENSITIES = ["sparse", "moderate", "dense"] as const;
export const TRANSPORT_ROUND_CAPS = [15, 25, 40, 60, "unlimited"] as const;

export type TransportPreset = (typeof TRANSPORT_PRESETS)[number];
export type TransportVictory = (typeof TRANSPORT_VICTORIES)[number];
export type TransportDensity = (typeof TRANSPORT_DENSITIES)[number];
export type TransportRoundCap = (typeof TRANSPORT_ROUND_CAPS)[number];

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

export type TransportSetupState = Readonly<{
  rulesVersion: typeof TRANSPORT_RULES.version;
  status: "selecting-villages" | "playing";
  config: TransportMatchConfig;
  map: TransportMap;
  randomState: number;
  tileBankCount: number;
  players: readonly TransportSetupPlayer[];
  selectionOrder: readonly string[];
  selectionIndex: number;
  turnOrder: readonly string[];
  roundNumber: number;
  currentTurnIndex: number;
  events: readonly Readonly<{ type: "starting-village-selected"; playerId: string; townId: string }>[];
}>;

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

function shuffleIds(ids: readonly string[], seed: number): { values: string[]; state: number } {
  const values = [...ids];
  let state = seed >>> 0 || 0x6d2b79f5;
  for (let index = values.length - 1; index > 0; index -= 1) {
    state = nextRandom(state);
    const swap = state % (index + 1);
    [values[index], values[swap]] = [values[swap]!, values[index]!];
  }
  return { values, state };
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
  const shuffled = shuffleIds(players.map(({ id }) => id), seed);
  return {
    rulesVersion: TRANSPORT_RULES.version,
    status: "selecting-villages",
    config,
    map,
    randomState: shuffled.state,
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
    currentTurnIndex: 0,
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
    currentTurnIndex: 0,
    events: [...state.events, { type: "starting-village-selected", playerId, townId }],
  };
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
    || !Number.isInteger(state.randomState) || Number(state.randomState) < 0 || Number(state.randomState) > 0xffff_ffff
    || !Number.isInteger(state.tileBankCount) || Number(state.tileBankCount) < 0
    || !Array.isArray(state.players) || state.players.length !== config.playerCount
    || !Array.isArray(state.selectionOrder) || !Array.isArray(state.turnOrder)
    || !Number.isInteger(state.selectionIndex) || !Number.isInteger(state.roundNumber)
    || !Number.isInteger(state.currentTurnIndex) || !Array.isArray(state.events)) {
    throw new Error("Transport setup state is invalid");
  }
  const townIds = new Set(map.towns.map(({ id }) => id));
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
  const events = state.events.map((event, index) => {
    if (!event || event.type !== "starting-village-selected"
      || event.playerId !== state.selectionOrder![index]
      || !townIds.has(event.townId)
      || players.find(({ id }) => id === event.playerId)?.startingVillageId !== event.townId) {
      throw new Error("Transport setup contains invalid events");
    }
    return event;
  });
  if (events.length !== state.selectionIndex) throw new Error("Transport setup contains invalid events");
  if (state.status === "selecting-villages") {
    if (state.selectionIndex >= players.length || state.turnOrder.length !== 0
      || state.roundNumber !== 0 || state.currentTurnIndex !== 0) {
      throw new Error("Transport setup selection phase is inconsistent");
    }
  } else if (state.selectionIndex !== players.length
    || state.roundNumber! < 1
    || state.currentTurnIndex! < 0 || state.currentTurnIndex! >= players.length
    || JSON.stringify(state.turnOrder) !== JSON.stringify([...state.selectionOrder].reverse())) {
    throw new Error("Transport setup playing phase is inconsistent");
  }
  return {
    ...state,
    config,
    map,
    players,
    events,
  } as TransportSetupState;
}
