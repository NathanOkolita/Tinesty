import { INVESTMENT_DYNASTY_CITY_NAMES } from "./investmentDynastyCities.ts";
import {
  aiPreferenceKey,
  configuredAiSeats,
  defaultAiSeatConfigurations,
  getAiBehaviorProfile,
  getAiOpponent,
  isAiDifficulty,
  validateAiSeatConfigurations,
  type AiDifficulty,
  type AiOpponentId,
  type AiSeatConfiguration,
} from "./aiRoster.ts";
import { generatePlayerIdentities, PLAYER_AVATAR_IDS, validateHumanPlayerIdentity, type HumanPlayerIdentity, type PlayerAvatarBackgroundId, type PlayerAvatarId } from "./playerIdentities.ts";

export const INVESTMENT_DYNASTY_RULES = {
  version: "investment-dynasty-draft-20",
  columns: ["A", "B", "C", "D", "E", "F", "G", "H"],
  rowCount: 12,
  startingHandSize: 5,
  duplicateCoordinateDrawChance: 0.25,
  defaultStartingCapital: 10_000,
  maximumDynasties: 6,
  sharesPerDynasty: 25,
  maximumSharesPurchasedPerTurn: 3,
  sharePriceStep: 100,
  safeDynastySize: 12,
  endDynastySize: 40,
} as const;

export type InvestmentDynastyMode = "offline" | "online";
export type InvestmentDynastyPlayerKind = "human" | "computer" | "invited";
export type BoardColumn = (typeof INVESTMENT_DYNASTY_RULES.columns)[number];
export type Coordinate = `${BoardColumn}${number}`;

export type InvestmentDynastyPlayer = {
  id: string;
  name: string;
  kind: InvestmentDynastyPlayerKind;
  aiOpponentId: AiOpponentId | null;
  aiDifficulty: AiDifficulty | null;
  avatarId: PlayerAvatarId | null;
  avatarBackground: PlayerAvatarBackgroundId | null;
  bank: number;
  hand: Coordinate[];
  shares: Record<string, number>;
};

export const INVESTMENT_DYNASTY_ANIMAL_NAMES = PLAYER_AVATAR_IDS;

export const INVESTMENT_DYNASTY_COLORS = [
  "violet",
  "blue",
  "emerald",
  "rose",
  "orange",
  "cyan",
] as const;

export type InvestmentDynastyColor = (typeof INVESTMENT_DYNASTY_COLORS)[number];

export type InvestmentDynasty = {
  id: string;
  name: string;
  color: InvestmentDynastyColor;
  baseSharePrice: 200 | 300 | 400;
  tiles: Coordinate[];
  availableShares: number;
  active: boolean;
};

export type InvestmentDynastySetup = {
  rulesVersion: string;
  mode: InvestmentDynastyMode;
  startingCapital: number;
  board: Record<string, string | null>;
  players: InvestmentDynastyPlayer[];
  turnOrder: string[];
};

export type InvestmentDynastyTileAction = "added" | "removed";

export type InvestmentDynastyTurn = {
  turnNumber: number;
  playerId: string;
  coordinate: Coordinate;
  action: InvestmentDynastyTileAction;
  purchases?: Record<string, number>;
};

export type InvestmentDynastyMergerAward = {
  playerId: string;
  role: "majority" | "tied-majority" | "minority" | "tied-minority";
  shareCount: number;
  amount: number;
};

export type InvestmentDynastyMergerAllocation = {
  playerId: string;
  keptShares: number;
  soldShares: number;
  saleProceeds: number;
  exchangedShares: number;
  receivedSurvivorShares: number;
};

export type InvestmentDynastyMergerResult = {
  survivorId: string;
  absorbed: Array<{
    dynastyId: string;
    sharePrice: number;
    awards: InvestmentDynastyMergerAward[];
    allocations: InvestmentDynastyMergerAllocation[];
  }>;
};

export type InvestmentDynastyGameResult = {
  endedByPlayerId: string;
  settlements: Array<{
    dynastyId: string;
    sharePrice: number;
    awards: InvestmentDynastyMergerAward[];
  }>;
  players: Array<{
    playerId: string;
    bonusPayout: number;
    sharePayout: number;
    finalBank: number;
    eligibleToWin: boolean;
  }>;
  winnerIds: string[];
  outcome: "winner" | "draw" | "no-winner";
  isDraw: boolean;
};

export type InvestmentDynastyGameState = InvestmentDynastySetup & {
  currentTurnIndex: number;
  turnNumber: number;
  turnHistory: InvestmentDynastyTurn[];
  dynasties: InvestmentDynasty[];
  exchangedThisTurn: boolean;
  pendingFounding: {
    founderId: string;
    coordinates: Coordinate[];
    suggestedName: string;
  } | null;
  pendingMerger: {
    initiatorId: string;
    coordinate: Coordinate;
    connectingCoordinates?: Coordinate[];
    dynastyIds: string[];
    survivorCandidates: string[];
    survivorId: string | null;
    remainingAbsorbedIds: string[];
    currentAbsorbedId: string | null;
    shareholderIds: string[];
    currentShareholderIndex: number;
    handIndex: number;
  } | null;
  mergerResult: InvestmentDynastyMergerResult | null;
  pendingSplit: {
    initiatorId: string;
    coordinate: Coordinate;
    originalDynastyId: string;
    handIndex: number;
    originalCandidates: Coordinate[][];
    retainedCoordinates: Coordinate[] | null;
    remainingComponents: Coordinate[][];
    suggestedNames: string[];
  } | null;
  pendingPurchase: {
    playerId: string;
    handIndex: number | null;
    remainingShares: number;
  } | null;
  pendingEndGame: {
    playerId: string;
    handIndex: number | null;
  } | null;
  gameResult: InvestmentDynastyGameResult | null;
};

export type DynastySnapshot = {
  id: string;
  baseSharePrice: number;
  tiles: Coordinate[];
};

export type RemovalAnalysis = {
  legal: boolean;
  components: Coordinate[][];
  originalDynastyCandidates: Coordinate[][];
  requiredNewDynasties: number;
  reason?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isWholeNumber(value: unknown, minimum = 0): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= minimum;
}

function isCoordinate(value: unknown): value is Coordinate {
  return typeof value === "string" && coordinatePattern.test(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function isCoordinateArray(value: unknown): value is Coordinate[] {
  return Array.isArray(value) && value.every(isCoordinate);
}

function isCoordinateGroups(value: unknown): value is Coordinate[][] {
  return Array.isArray(value) && value.every(isCoordinateArray);
}

function hasUniqueValues(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function validPendingFounding(value: unknown, playerIds: Set<string>): boolean {
  if (value === null) return true;
  return isRecord(value)
    && typeof value.founderId === "string" && playerIds.has(value.founderId)
    && isCoordinateArray(value.coordinates) && value.coordinates.length >= 2
    && hasUniqueValues(value.coordinates)
    && typeof value.suggestedName === "string" && value.suggestedName.length > 0;
}

function validPendingMerger(value: unknown, playerIds: Set<string>, dynastyIds: Set<string>): boolean {
  if (value === null) return true;
  if (!isRecord(value)
    || typeof value.initiatorId !== "string" || !playerIds.has(value.initiatorId)
    || !isCoordinate(value.coordinate)
    || !isStringArray(value.dynastyIds) || !value.dynastyIds.every((id) => dynastyIds.has(id))
    || !isStringArray(value.survivorCandidates) || !value.survivorCandidates.every((id) => dynastyIds.has(id))
    || !(value.survivorId === null || (typeof value.survivorId === "string" && dynastyIds.has(value.survivorId)))
    || !isStringArray(value.remainingAbsorbedIds) || !value.remainingAbsorbedIds.every((id) => dynastyIds.has(id))
    || !(value.currentAbsorbedId === null || (typeof value.currentAbsorbedId === "string" && dynastyIds.has(value.currentAbsorbedId)))
    || !isStringArray(value.shareholderIds) || !value.shareholderIds.every((id) => playerIds.has(id))
    || !isWholeNumber(value.currentShareholderIndex)
    || !isWholeNumber(value.handIndex)) return false;
  return value.connectingCoordinates === undefined || isCoordinateArray(value.connectingCoordinates);
}

function validPendingSplit(value: unknown, playerIds: Set<string>, dynastyIds: Set<string>): boolean {
  if (value === null) return true;
  return isRecord(value)
    && typeof value.initiatorId === "string" && playerIds.has(value.initiatorId)
    && isCoordinate(value.coordinate)
    && typeof value.originalDynastyId === "string" && dynastyIds.has(value.originalDynastyId)
    && isWholeNumber(value.handIndex)
    && isCoordinateGroups(value.originalCandidates)
    && (value.retainedCoordinates === null || isCoordinateArray(value.retainedCoordinates))
    && isCoordinateGroups(value.remainingComponents)
    && isStringArray(value.suggestedNames);
}

function validPendingPlayerPhase(
  value: unknown,
  playerIds: Set<string>,
  includeShares: boolean,
): boolean {
  if (value === null) return true;
  return isRecord(value)
    && typeof value.playerId === "string" && playerIds.has(value.playerId)
    && (value.handIndex === null || isWholeNumber(value.handIndex))
    && (!includeShares || isWholeNumber(value.remainingShares));
}

function validMergerResult(value: unknown, playerIds: Set<string>, dynastyIds: Set<string>): boolean {
  if (value === null) return true;
  if (!isRecord(value)
    || typeof value.survivorId !== "string" || !dynastyIds.has(value.survivorId)
    || !Array.isArray(value.absorbed)) return false;
  return value.absorbed.every((entry) => {
    if (!isRecord(entry)
      || typeof entry.dynastyId !== "string" || !dynastyIds.has(entry.dynastyId)
      || !isWholeNumber(entry.sharePrice)
      || !Array.isArray(entry.awards)
      || !Array.isArray(entry.allocations)) return false;
    return entry.awards.every((award) => isRecord(award)
      && typeof award.playerId === "string" && playerIds.has(award.playerId)
      && ["majority", "tied-majority", "minority", "tied-minority"].includes(String(award.role))
      && isWholeNumber(award.shareCount)
      && isWholeNumber(award.amount))
      && entry.allocations.every((allocation) => isRecord(allocation)
        && typeof allocation.playerId === "string" && playerIds.has(allocation.playerId)
        && ["keptShares", "soldShares", "saleProceeds", "exchangedShares", "receivedSurvivorShares"]
          .every((field) => isWholeNumber(allocation[field])));
  });
}

function validGameResult(value: unknown, playerIds: Set<string>, dynastyIds: Set<string>): boolean {
  if (value === null) return true;
  if (!isRecord(value)
    || typeof value.endedByPlayerId !== "string" || !playerIds.has(value.endedByPlayerId)
    || !Array.isArray(value.settlements)
    || !Array.isArray(value.players)
    || !isStringArray(value.winnerIds) || !value.winnerIds.every((id) => playerIds.has(id))
    || !["winner", "draw", "no-winner"].includes(String(value.outcome))
    || typeof value.isDraw !== "boolean") return false;
  const settlementsValid = value.settlements.every((settlement) => isRecord(settlement)
    && typeof settlement.dynastyId === "string" && dynastyIds.has(settlement.dynastyId)
    && isWholeNumber(settlement.sharePrice)
    && Array.isArray(settlement.awards));
  const playersValid = value.players.length === playerIds.size && value.players.every((player) => isRecord(player)
    && typeof player.playerId === "string" && playerIds.has(player.playerId)
    && isWholeNumber(player.bonusPayout)
    && isWholeNumber(player.sharePayout)
    && typeof player.finalBank === "number" && Number.isInteger(player.finalBank)
    && typeof player.eligibleToWin === "boolean");
  const expectedOutcome = value.winnerIds.length === 1
    ? "winner"
    : value.winnerIds.length > 1 ? "draw" : "no-winner";
  return settlementsValid
    && playersValid
    && value.outcome === expectedOutcome
    && value.isDraw === (expectedOutcome === "draw");
}

const coordinatePattern = /^([A-H])(1[0-2]|[1-9])$/;

export const ALL_INVESTMENT_DYNASTY_COORDINATES: readonly Coordinate[] =
  INVESTMENT_DYNASTY_RULES.columns.flatMap((column) =>
    Array.from(
      { length: INVESTMENT_DYNASTY_RULES.rowCount },
      (_, index) => `${column}${index + 1}` as Coordinate,
    ),
  );

export function validateInvestmentDynastyGameState(value: unknown): InvestmentDynastyGameState {
  const invalid = () => { throw new Error("Investment Tinesty saved game is incompatible or invalid"); };
  if (!isRecord(value)
    || value.rulesVersion !== INVESTMENT_DYNASTY_RULES.version
    || value.mode !== "offline"
    || !isWholeNumber(value.startingCapital, INVESTMENT_DYNASTY_RULES.defaultStartingCapital)
    || !Array.isArray(value.players) || value.players.length < 2 || value.players.length > 4
    || !isStringArray(value.turnOrder)
    || !isRecord(value.board)
    || !Array.isArray(value.dynasties) || value.dynasties.length > INVESTMENT_DYNASTY_RULES.maximumDynasties
    || !isWholeNumber(value.currentTurnIndex)
    || !isWholeNumber(value.turnNumber, 1)
    || !Array.isArray(value.turnHistory)
    || typeof value.exchangedThisTurn !== "boolean") return invalid();

  const players = value.players;
  const playerIds = new Set<string>();
  const handCoordinates: string[] = [];
  for (const player of players) {
    if (!isRecord(player)
      || typeof player.id !== "string" || !player.id || playerIds.has(player.id)
      || typeof player.name !== "string" || !player.name
      || !["human", "computer", "invited"].includes(String(player.kind))
      || !(player.aiOpponentId === null || typeof player.aiOpponentId === "string")
      || !(player.aiDifficulty === null || typeof player.aiDifficulty === "string")
      || typeof player.bank !== "number" || !Number.isInteger(player.bank)
      || !isCoordinateArray(player.hand) || player.hand.length > INVESTMENT_DYNASTY_RULES.startingHandSize
      || !hasUniqueValues(player.hand)
      || !isRecord(player.shares)
      || !Object.values(player.shares).every((count) => isWholeNumber(count))) return invalid();
    const opponent = player.kind === "computer" && typeof player.aiOpponentId === "string"
      ? getAiOpponent(player.aiOpponentId as AiOpponentId)
      : undefined;
    if (player.kind === "computer"
      ? !opponent || player.name !== opponent.name || !isAiDifficulty(player.aiDifficulty)
      : player.aiOpponentId !== null || player.aiDifficulty !== null) return invalid();
    playerIds.add(player.id);
    handCoordinates.push(...player.hand);
  }
  const computerOpponentIds = players
    .filter((player) => player.kind === "computer")
    .map((player) => player.aiOpponentId);
  if (!hasUniqueValues(handCoordinates)
    || !hasUniqueValues(computerOpponentIds)
    || value.turnOrder.length !== players.length
    || !hasUniqueValues(value.turnOrder)
    || !value.turnOrder.every((id) => playerIds.has(id))
    || value.currentTurnIndex >= value.turnOrder.length) return invalid();

  const dynasties = value.dynasties;
  const dynastyIds = new Set<string>();
  const dynastyNames = new Set<string>();
  const dynastyColors = new Set<string>();
  const dynastyCoordinates: string[] = [];
  for (const dynasty of dynasties) {
    if (!isRecord(dynasty)
      || typeof dynasty.id !== "string" || !dynasty.id || dynastyIds.has(dynasty.id)
      || typeof dynasty.name !== "string" || !dynasty.name || dynastyNames.has(dynasty.name)
      || !INVESTMENT_DYNASTY_COLORS.includes(dynasty.color as InvestmentDynastyColor) || dynastyColors.has(String(dynasty.color))
      || ![200, 300, 400].includes(Number(dynasty.baseSharePrice))
      || !isCoordinateArray(dynasty.tiles) || !hasUniqueValues(dynasty.tiles)
      || !isWholeNumber(dynasty.availableShares) || dynasty.availableShares > INVESTMENT_DYNASTY_RULES.sharesPerDynasty
      || typeof dynasty.active !== "boolean"
      || (dynasty.active && dynasty.tiles.length < 2)
      || (!dynasty.active && dynasty.tiles.length !== 0)) return invalid();
    dynastyIds.add(dynasty.id);
    dynastyNames.add(dynasty.name);
    dynastyColors.add(String(dynasty.color));
    dynastyCoordinates.push(...dynasty.tiles);
  }
  if (!hasUniqueValues(dynastyCoordinates)) return invalid();

  for (const player of players) {
    for (const dynastyId of Object.keys(player.shares)) {
      if (!dynastyIds.has(dynastyId)) return invalid();
    }
  }
  for (const dynasty of dynasties) {
    const heldShares = players.reduce((sum, player) => sum + Number(player.shares[dynasty.id] ?? 0), 0);
    if (heldShares + Number(dynasty.availableShares) !== INVESTMENT_DYNASTY_RULES.sharesPerDynasty) return invalid();
  }

  const board = value.board as Record<string, unknown>;
  for (const [coordinate, occupant] of Object.entries(board)) {
    if (!isCoordinate(coordinate)
      || !(occupant === null || occupant === "unaffiliated" || (typeof occupant === "string" && dynastyIds.has(occupant)))) return invalid();
  }
  for (const dynasty of dynasties) {
    const tiles = dynasty.tiles as Coordinate[];
    if (tiles.some((coordinate) => board[coordinate] !== dynasty.id)) return invalid();
  }

  for (const turn of value.turnHistory) {
    if (!isRecord(turn)
      || !isWholeNumber(turn.turnNumber, 1) || turn.turnNumber > value.turnNumber
      || typeof turn.playerId !== "string" || !playerIds.has(turn.playerId)
      || !isCoordinate(turn.coordinate)
      || !["added", "removed"].includes(String(turn.action))
      || !(turn.purchases === undefined || (isRecord(turn.purchases)
        && Object.entries(turn.purchases).every(([id, count]) => dynastyIds.has(id) && isWholeNumber(count))))) return invalid();
  }

  if (!validPendingFounding(value.pendingFounding, playerIds)
    || !validPendingMerger(value.pendingMerger, playerIds, dynastyIds)
    || !validMergerResult(value.mergerResult, playerIds, dynastyIds)
    || !validPendingSplit(value.pendingSplit, playerIds, dynastyIds)
    || !validPendingPlayerPhase(value.pendingPurchase, playerIds, true)
    || !validPendingPlayerPhase(value.pendingEndGame, playerIds, false)
    || !validGameResult(value.gameResult, playerIds, dynastyIds)) return invalid();

  return value as InvestmentDynastyGameState;
}

export function isInvestmentDynastyCoordinate(value: string): value is Coordinate {
  return coordinatePattern.test(value);
}

function coordinateParts(coordinate: Coordinate) {
  const match = coordinatePattern.exec(coordinate);
  if (!match) throw new Error(`Invalid Investment Tinesty coordinate: ${coordinate}`);
  return {
    column: match[1] as BoardColumn,
    row: Number(match[2]),
  };
}

export function orthogonalNeighbors(coordinate: Coordinate): Coordinate[] {
  const { column, row } = coordinateParts(coordinate);
  const columnIndex = INVESTMENT_DYNASTY_RULES.columns.indexOf(column);
  const neighbors: Coordinate[] = [];

  if (columnIndex > 0) {
    neighbors.push(`${INVESTMENT_DYNASTY_RULES.columns[columnIndex - 1]}${row}` as Coordinate);
  }
  if (columnIndex < INVESTMENT_DYNASTY_RULES.columns.length - 1) {
    neighbors.push(`${INVESTMENT_DYNASTY_RULES.columns[columnIndex + 1]}${row}` as Coordinate);
  }
  if (row > 1) neighbors.push(`${column}${row - 1}` as Coordinate);
  if (row < INVESTMENT_DYNASTY_RULES.rowCount) {
    neighbors.push(`${column}${row + 1}` as Coordinate);
  }

  return neighbors;
}

export function dynastySharePrice(baseSharePrice: number, tileCount: number): number {
  if (!Number.isInteger(baseSharePrice) || baseSharePrice < 0) {
    throw new Error("Base share price must be a non-negative whole number");
  }
  if (!Number.isInteger(tileCount) || tileCount < 2) {
    throw new Error("An active dynasty must contain at least two tiles");
  }
  return baseSharePrice + (tileCount - 2) * INVESTMENT_DYNASTY_RULES.sharePriceStep;
}

export function isSafeDynasty(tileCount: number): boolean {
  return tileCount >= INVESTMENT_DYNASTY_RULES.safeDynastySize;
}

function randomIndex(length: number, random: () => number): number {
  const sample = random();
  if (!Number.isFinite(sample)) throw new Error("Random source must return a finite number");
  return Math.min(length - 1, Math.max(0, Math.floor(sample * length)));
}

export function drawInvestmentDynastyCoordinate(
  usedCoordinates: ReadonlySet<Coordinate>,
  random: () => number = Math.random,
  blockedCoordinates: ReadonlySet<Coordinate> = new Set(),
): Coordinate {
  const used = ALL_INVESTMENT_DYNASTY_COORDINATES.filter((coordinate) =>
    usedCoordinates.has(coordinate) && !blockedCoordinates.has(coordinate),
  );
  const unused = ALL_INVESTMENT_DYNASTY_COORDINATES.filter((coordinate) =>
    !usedCoordinates.has(coordinate) && !blockedCoordinates.has(coordinate),
  );
  const duplicateSample = random();
  if (!Number.isFinite(duplicateSample)) {
    throw new Error("Random source must return a finite number");
  }
  const preferredPool = duplicateSample < INVESTMENT_DYNASTY_RULES.duplicateCoordinateDrawChance
    ? used
    : unused;
  const pool = preferredPool.length > 0
    ? preferredPool
    : preferredPool === used ? unused : used;
  if (pool.length === 0) throw new Error("No Investment Tinesty coordinates are available");
  return pool[randomIndex(pool.length, random)]!;
}

function usedCoordinatesForDraw(
  state: Pick<InvestmentDynastyGameState, "board" | "players">,
  excludedHand?: { playerIndex: number; handIndex: number },
): Set<Coordinate> {
  const used = new Set<Coordinate>();
  for (const [coordinate, occupant] of Object.entries(state.board)) {
    if (occupant != null && isInvestmentDynastyCoordinate(coordinate)) used.add(coordinate);
  }
  state.players.forEach((player, playerIndex) => {
    player.hand.forEach((coordinate, handIndex) => {
      if (
        excludedHand
        && excludedHand.playerIndex === playerIndex
        && excludedHand.handIndex === handIndex
      ) return;
      used.add(coordinate);
    });
  });
  return used;
}

function handCoordinatesForDraw(
  state: Pick<InvestmentDynastyGameState, "players">,
  excludedHand?: { playerIndex: number; handIndex: number },
): Set<Coordinate> {
  const blocked = new Set<Coordinate>();
  state.players.forEach((player, playerIndex) => {
    player.hand.forEach((coordinate, handIndex) => {
      if (
        excludedHand
        && excludedHand.playerIndex === playerIndex
        && excludedHand.handIndex === handIndex
      ) return;
      blocked.add(coordinate);
    });
  });
  return blocked;
}

export function ensureUniqueInvestmentDynastyHands(
  state: InvestmentDynastyGameState,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  const players = state.players.map((player) => ({ ...player, hand: [...player.hand] }));
  const seen = new Set<Coordinate>();
  players.forEach((player, playerIndex) => {
    player.hand.forEach((coordinate, handIndex) => {
      if (!seen.has(coordinate)) {
        seen.add(coordinate);
        return;
      }
      const currentState = { ...state, players };
      const excludedHand = { playerIndex, handIndex };
      const replacement = drawInvestmentDynastyCoordinate(
        usedCoordinatesForDraw(currentState, excludedHand),
        random,
        handCoordinatesForDraw(currentState, excludedHand),
      );
      player.hand[handIndex] = replacement;
      seen.add(replacement);
    });
  });
  return { ...state, players };
}

function dynastyCityFromName(name: string): string {
  return name.replace(/-[A-Z0-9]{4}$/, "");
}

function generatedDynastyName(
  random: () => number,
  existingNames: readonly string[] = [],
): string {
  const usedCities = new Set(existingNames.map(dynastyCityFromName));
  const availableCities = INVESTMENT_DYNASTY_CITY_NAMES.filter((city) => !usedCities.has(city));
  if (availableCities.length === 0) {
    throw new Error("No unused dynasty city names remain");
  }
  const city = availableCities[randomIndex(availableCities.length, random)]!;
  const suffix = Math.floor(random() * 36 ** 4)
    .toString(36)
    .toUpperCase()
    .padStart(4, "0");
  return `${city}-${suffix}`;
}

function generatedDynastyNames(
  count: number,
  random: () => number,
  existingNames: readonly string[],
): string[] {
  const names: string[] = [];
  for (let index = 0; index < count; index++) {
    names.push(generatedDynastyName(random, [...existingNames, ...names]));
  }
  return names;
}

export function startInvestmentDynastyGame(
  setup: InvestmentDynastySetup,
): InvestmentDynastyGameState {
  return ensureUniqueInvestmentDynastyHands({
    ...setup,
    board: { ...setup.board },
    players: setup.players.map((player) => ({ ...player, hand: [...player.hand] })),
    turnOrder: [...setup.turnOrder],
    currentTurnIndex: 0,
    turnNumber: 1,
    turnHistory: [],
    dynasties: [],
    exchangedThisTurn: false,
    pendingFounding: null,
    pendingMerger: null,
    mergerResult: null,
    pendingSplit: null,
    pendingPurchase: null,
    pendingEndGame: null,
    gameResult: null,
  });
}

function hasAvailableDynastySlot(state: InvestmentDynastyGameState): boolean {
  return state.dynasties.length < INVESTMENT_DYNASTY_RULES.maximumDynasties
    || state.dynasties.some((dynasty) => !dynasty.active);
}

export function canFormAdditionalInvestmentDynasty(
  state: InvestmentDynastyGameState,
): boolean {
  if (!hasAvailableDynastySlot(state)) return false;

  const activeDynastyTiles = new Set(
    state.dynasties.filter((dynasty) => dynasty.active).flatMap((dynasty) => dynasty.tiles),
  );
  const candidates = new Set(ALL_INVESTMENT_DYNASTY_COORDINATES.filter((coordinate) => {
    const occupant = state.board[coordinate];
    if (occupant != null && occupant !== "unaffiliated") return false;
    return !orthogonalNeighbors(coordinate).some((neighbor) => activeDynastyTiles.has(neighbor));
  }));

  for (const coordinate of candidates) {
    if (orthogonalNeighbors(coordinate).some((neighbor) => candidates.has(neighbor))) {
      return true;
    }
  }
  return false;
}

export function canEndInvestmentDynastyGame(state: InvestmentDynastyGameState): boolean {
  if (state.gameResult) return false;
  const activeDynasties = state.dynasties.filter((dynasty) => dynasty.active);
  if (activeDynasties.some((dynasty) => dynasty.tiles.length >= INVESTMENT_DYNASTY_RULES.endDynastySize)) {
    return true;
  }
  return activeDynasties.length > 0
    && activeDynasties.every((dynasty) => isSafeDynasty(dynasty.tiles.length))
    && !canFormAdditionalInvestmentDynasty(state);
}

function finishInvestmentDynastyTurn(
  state: InvestmentDynastyGameState,
  playerIndex: number,
  handIndex: number | null,
  random: () => number,
): InvestmentDynastyGameState {
  const player = state.players[playerIndex]!;
  const hand = [...player.hand];
  const usedCoordinates = usedCoordinatesForDraw(
    state,
    handIndex == null ? undefined : { playerIndex, handIndex },
  );
  const blockedCoordinates = handCoordinatesForDraw(
    state,
    handIndex == null ? undefined : { playerIndex, handIndex },
  );
  const replacement = drawInvestmentDynastyCoordinate(usedCoordinates, random, blockedCoordinates);
  if (handIndex == null) hand.push(replacement);
  else hand.splice(handIndex, 1, replacement);
  return ensureUniqueInvestmentDynastyHands({
    ...state,
    players: state.players.map((candidate, index) =>
      index === playerIndex ? { ...candidate, hand } : candidate,
    ),
    currentTurnIndex: (state.currentTurnIndex + 1) % state.turnOrder.length,
    turnNumber: state.turnNumber + 1,
    exchangedThisTurn: false,
    pendingPurchase: null,
    pendingEndGame: null,
  }, random);
}

function beginPurchaseOrFinishTurn(
  state: InvestmentDynastyGameState,
  playerIndex: number,
  handIndex: number,
  random: () => number,
): InvestmentDynastyGameState {
  if (!state.dynasties.some((dynasty) => dynasty.active)) {
    return finishInvestmentDynastyTurn(state, playerIndex, handIndex, random);
  }
  const player = state.players[playerIndex]!;
  const hand = [...player.hand];
  hand.splice(handIndex, 1);
  return {
    ...state,
    players: state.players.map((candidate, index) =>
      index === playerIndex ? { ...candidate, hand } : candidate,
    ),
    pendingPurchase: {
      playerId: player.id,
      handIndex: null,
      remainingShares: INVESTMENT_DYNASTY_RULES.maximumSharesPurchasedPerTurn,
    },
  };
}

function unaffiliatedComponent(
  board: Record<string, string | null>,
  coordinate: Coordinate,
): Coordinate[] {
  if (board[coordinate] !== "unaffiliated") return [];
  const remaining = new Set<Coordinate>([coordinate]);
  const component: Coordinate[] = [];
  for (const current of remaining) {
    component.push(current);
    for (const neighbor of orthogonalNeighbors(current)) {
      if (board[neighbor] === "unaffiliated" && !component.includes(neighbor)) {
        remaining.add(neighbor);
      }
    }
  }
  return component.sort();
}

function dynastiesAdjacentToCoordinates(
  board: Record<string, string | null>,
  coordinates: readonly Coordinate[],
): string[] {
  return [...new Set(
    coordinates.flatMap((coordinate) => orthogonalNeighbors(coordinate))
      .map((neighbor) => board[neighbor])
      .filter((value): value is string => value != null && value !== "unaffiliated"),
  )].sort();
}

/**
 * Repairs a persisted board that contains an unaffiliated group touching exactly
 * one active dynasty. Such a group is unambiguous and belongs to that dynasty.
 */
export function reconcileInvestmentDynastyBoard(
  state: InvestmentDynastyGameState,
): InvestmentDynastyGameState {
  const board = { ...state.board };
  let dynasties = state.dynasties;
  const visited = new Set<Coordinate>();
  let changed = false;

  for (const coordinate of ALL_INVESTMENT_DYNASTY_COORDINATES) {
    if (board[coordinate] !== "unaffiliated" || visited.has(coordinate)) continue;
    const component = unaffiliatedComponent(board, coordinate);
    for (const tile of component) visited.add(tile);
    const adjacentIds = dynastiesAdjacentToCoordinates(board, component);
    if (adjacentIds.length !== 1) continue;
    const dynastyId = adjacentIds[0]!;
    const dynasty = dynasties.find((candidate) => candidate.id === dynastyId && candidate.active);
    if (!dynasty) continue;

    for (const tile of component) board[tile] = dynastyId;
    dynasties = dynasties.map((candidate) => candidate.id === dynastyId
      ? { ...candidate, tiles: [...new Set([...candidate.tiles, ...component])].sort() }
      : candidate);
    changed = true;
  }

  return changed ? { ...state, board, dynasties } : state;
}

export function playInvestmentDynastyTile(
  state: InvestmentDynastyGameState,
  playerId: string,
  handIndex: number,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  if (state.pendingFounding || state.pendingMerger || state.pendingSplit || state.pendingPurchase) {
    throw new Error("Resolve the current turn decision before playing another tile");
  }
  const currentPlayerId = state.turnOrder[state.currentTurnIndex];
  if (currentPlayerId !== playerId) {
    throw new Error("It is not this player's turn");
  }

  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  if (playerIndex < 0) throw new Error("Player is not part of this game");

  const player = state.players[playerIndex]!;
  if (!Number.isInteger(handIndex) || handIndex < 0 || handIndex >= player.hand.length) {
    throw new Error("Select a tile from the current player's hand");
  }

  const coordinate = player.hand[handIndex]!;
  const occupiedBy = state.board[coordinate];
  const occupied = occupiedBy != null;
  const board = { ...state.board };
  let dynasties = state.dynasties;
  if (occupied) {
    if (occupiedBy !== "unaffiliated") {
      const dynasty = state.dynasties.find((candidate) => candidate.id === occupiedBy);
      if (!dynasty) throw new Error("The board references an unknown dynasty");
      const removal = analyzeDynastyRemoval(
        dynasty.tiles,
        coordinate,
        state.dynasties.filter((candidate) => candidate.active).length,
      );
      if (!removal.legal) throw new Error(removal.reason);
      if (removal.requiredNewDynasties > 0) {
        const dynastySizedComponents = removal.components.filter((component) => component.length >= 2);
        const pendingState: InvestmentDynastyGameState = {
          ...state,
          pendingSplit: {
            initiatorId: playerId,
            coordinate,
            originalDynastyId: dynasty.id,
            handIndex,
            originalCandidates: removal.originalDynastyCandidates,
            retainedCoordinates: null,
            remainingComponents: dynastySizedComponents,
            suggestedNames: generatedDynastyNames(
              removal.requiredNewDynasties,
              random,
              state.dynasties.map((candidate) => candidate.name),
            ),
          },
        };
        return removal.originalDynastyCandidates.length === 1
          ? chooseInvestmentDynastySplitRetained(
              pendingState,
              removal.originalDynastyCandidates[0]![0]!,
            )
          : pendingState;
      }
      const remainingDynastyTiles = removal.components.find((component) => component.length >= 2) ?? [];
      const remainingSet = new Set(remainingDynastyTiles);
      dynasties = state.dynasties.map((candidate) => candidate.id === dynasty.id
        ? {
            ...candidate,
            tiles: remainingDynastyTiles,
            active: remainingDynastyTiles.length >= 2,
          }
        : candidate);
      for (const previousTile of dynasty.tiles) {
        if (previousTile !== coordinate && !remainingSet.has(previousTile)) {
          board[previousTile] = "unaffiliated";
        }
      }
    }
    delete board[coordinate];
  } else {
    board[coordinate] = "unaffiliated";
    const component = unaffiliatedComponent(board, coordinate);
    const adjacentDynastyIds = dynastiesAdjacentToCoordinates(board, component);
    if (adjacentDynastyIds.length > 1) {
      const adjacentDynasties = state.dynasties.filter((dynasty) =>
        adjacentDynastyIds.includes(dynasty.id),
      );
      if (adjacentDynasties.filter((dynasty) => isSafeDynasty(dynasty.tiles.length)).length >= 2) {
        throw new Error("A tile cannot connect two or more safe dynasties.");
      }
      const safeDynasty = adjacentDynasties.find((dynasty) => isSafeDynasty(dynasty.tiles.length));
      const largestSize = Math.max(...adjacentDynasties.map((dynasty) => dynasty.tiles.length));
      const survivorCandidates = safeDynasty
        ? [safeDynasty.id]
        : adjacentDynasties
          .filter((dynasty) => dynasty.tiles.length === largestSize)
          .map((dynasty) => dynasty.id);
      const pendingState: InvestmentDynastyGameState = {
        ...state,
        board,
        mergerResult: null,
        pendingMerger: {
          initiatorId: playerId,
          coordinate,
          connectingCoordinates: component,
          dynastyIds: adjacentDynastyIds,
          survivorCandidates,
          survivorId: null,
          remainingAbsorbedIds: [],
          currentAbsorbedId: null,
          shareholderIds: [],
          currentShareholderIndex: 0,
          handIndex,
        },
      };
      return survivorCandidates.length === 1
        ? resolveInvestmentDynastyMerger(pendingState, survivorCandidates[0]!, random)
        : pendingState;
    }

    if (adjacentDynastyIds.length === 1) {
      const dynastyId = adjacentDynastyIds[0]!;
      for (const tile of component) board[tile] = dynastyId;
      dynasties = state.dynasties.map((dynasty) =>
        dynasty.id === dynastyId
          ? { ...dynasty, active: true, tiles: [...new Set([...dynasty.tiles, ...component])].sort() }
          : dynasty,
      );
    } else if (component.length >= 2) {
      if (
        state.dynasties.length >= INVESTMENT_DYNASTY_RULES.maximumDynasties
        && !state.dynasties.some((dynasty) => !dynasty.active)
      ) {
        throw new Error("No dynasty slot is available for this connected group");
      }

      const hand = [...player.hand];
      hand.splice(handIndex, 1);
      return {
        ...state,
        board,
        dynasties,
        players: state.players.map((candidate, index) =>
          index === playerIndex ? { ...candidate, hand } : candidate,
        ),
        turnHistory: [
          ...state.turnHistory,
          { turnNumber: state.turnNumber, playerId, coordinate, action: "added" },
        ],
        pendingFounding: {
          founderId: playerId,
          coordinates: component,
          suggestedName: generatedDynastyName(
            random,
            state.dynasties.map((candidate) => candidate.name),
          ),
        },
      };
    }
  }

  return beginPurchaseOrFinishTurn({
    ...state,
    board,
    dynasties,
    turnHistory: [
      ...state.turnHistory,
      {
        turnNumber: state.turnNumber,
        playerId,
        coordinate,
        action: occupied ? "removed" : "added",
      },
    ],
  }, playerIndex, handIndex, random);
}

export function isInvestmentDynastyTilePlayable(
  state: InvestmentDynastyGameState,
  playerId: string,
  handIndex: number,
): boolean {
  try {
    playInvestmentDynastyTile(state, playerId, handIndex, () => 0.5);
    return true;
  } catch {
    return false;
  }
}

export function exchangeUnplayableInvestmentDynastyTile(
  state: InvestmentDynastyGameState,
  playerId: string,
  handIndex: number,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  if (state.pendingFounding || state.pendingMerger || state.pendingSplit || state.pendingPurchase) {
    throw new Error("Resolve the current turn decision before exchanging a tile");
  }
  if (state.turnOrder[state.currentTurnIndex] !== playerId) {
    throw new Error("It is not this player's turn");
  }
  if (state.exchangedThisTurn) {
    throw new Error("Only one tile may be exchanged per turn");
  }
  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  if (playerIndex < 0) throw new Error("Player is not part of this game");
  const player = state.players[playerIndex]!;
  if (!Number.isInteger(handIndex) || handIndex < 0 || handIndex >= player.hand.length) {
    throw new Error("Select a tile from the current player's hand");
  }
  if (isInvestmentDynastyTilePlayable(state, playerId, handIndex)) {
    throw new Error("Only an unplayable tile may be exchanged");
  }

  const candidateState = (coordinate: Coordinate): InvestmentDynastyGameState => ({
    ...state,
    players: state.players.map((candidate, index) => index === playerIndex
      ? {
          ...candidate,
          hand: candidate.hand.map((tile, indexInHand) => indexInHand === handIndex ? coordinate : tile),
        }
      : candidate),
  });
  let replacementState: InvestmentDynastyGameState | null = null;
  const usedCoordinates = usedCoordinatesForDraw(state, { playerIndex, handIndex });
  const blockedCoordinates = handCoordinatesForDraw(state, { playerIndex, handIndex });
  blockedCoordinates.add(player.hand[handIndex]!);
  for (let attempt = 0; attempt < ALL_INVESTMENT_DYNASTY_COORDINATES.length * 2; attempt++) {
    const candidate = candidateState(drawInvestmentDynastyCoordinate(
      usedCoordinates,
      random,
      blockedCoordinates,
    ));
    if (isInvestmentDynastyTilePlayable(candidate, playerId, handIndex)) {
      replacementState = candidate;
      break;
    }
  }
  if (!replacementState) {
    for (const coordinate of ALL_INVESTMENT_DYNASTY_COORDINATES) {
      if (blockedCoordinates.has(coordinate)) continue;
      const candidate = candidateState(coordinate);
      if (isInvestmentDynastyTilePlayable(candidate, playerId, handIndex)) {
        replacementState = candidate;
        break;
      }
    }
  }
  if (!replacementState) throw new Error("No playable replacement tile is available");
  return { ...replacementState, exchangedThisTurn: true };
}

export function chooseInvestmentDynastySplitRetained(
  state: InvestmentDynastyGameState,
  retainedCoordinate: Coordinate,
): InvestmentDynastyGameState {
  const pending = state.pendingSplit;
  if (!pending || pending.retainedCoordinates) {
    throw new Error("There is no dynasty split awaiting an original section choice");
  }
  const retained = pending.originalCandidates.find((component) =>
    component.includes(retainedCoordinate),
  );
  if (!retained) throw new Error("Choose one of the tied largest dynasty sections");

  const board = { ...state.board };
  delete board[pending.coordinate];
  for (const component of pending.remainingComponents) {
    for (const coordinate of component) {
      board[coordinate] = component === retained ? pending.originalDynastyId : "unaffiliated";
    }
  }
  const originalDynasty = state.dynasties.find(
    (dynasty) => dynasty.id === pending.originalDynastyId,
  );
  if (!originalDynasty) throw new Error("The split dynasty no longer exists");
  for (const coordinate of originalDynasty.tiles) {
    if (coordinate !== pending.coordinate && !retained.includes(coordinate)) {
      board[coordinate] = "unaffiliated";
    }
  }
  const remainingComponents = pending.remainingComponents.filter((component) => component !== retained);
  return {
    ...state,
    board,
    dynasties: state.dynasties.map((dynasty) => dynasty.id === pending.originalDynastyId
      ? { ...dynasty, active: true, tiles: [...retained] }
      : dynasty),
    pendingSplit: {
      ...pending,
      retainedCoordinates: [...retained],
      remainingComponents,
    },
  };
}

function finishInvestmentDynastySplitAssignment(
  state: InvestmentDynastyGameState,
  random: () => number,
): InvestmentDynastyGameState {
  const pending = state.pendingSplit;
  if (!pending || !pending.retainedCoordinates) {
    throw new Error("The dynasty split has not selected its original section");
  }
  if (pending.remainingComponents.length > 1) {
    return {
      ...state,
      pendingSplit: {
        ...pending,
        remainingComponents: pending.remainingComponents.slice(1),
        suggestedNames: pending.suggestedNames.slice(1),
      },
    };
  }
  const playerIndex = state.players.findIndex((player) => player.id === pending.initiatorId);
  if (playerIndex < 0) throw new Error("The player who split the dynasty is not in this game");
  return beginPurchaseOrFinishTurn({
    ...state,
    pendingSplit: null,
    turnHistory: [
      ...state.turnHistory,
      {
        turnNumber: state.turnNumber,
        playerId: pending.initiatorId,
        coordinate: pending.coordinate,
        action: "removed",
      },
    ],
  }, playerIndex, pending.handIndex, random);
}

export function createInvestmentDynastyFromSplit(
  state: InvestmentDynastyGameState,
  playerId: string,
  color: InvestmentDynastyColor,
  baseSharePrice: 200 | 300 | 400,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  const pending = state.pendingSplit;
  if (!pending || pending.initiatorId !== playerId || !pending.retainedCoordinates) {
    throw new Error("This player does not have a split dynasty section to assign");
  }
  if (state.dynasties.length >= INVESTMENT_DYNASTY_RULES.maximumDynasties) {
    throw new Error("All dynasty slots have already been assigned");
  }
  if (state.dynasties.some((dynasty) => dynasty.color === color)) {
    throw new Error("That dynasty color is already in use");
  }
  if (![200, 300, 400].includes(baseSharePrice)) {
    throw new Error("Base share price must be $200, $300, or $400");
  }
  const component = pending.remainingComponents[0];
  const suggestedName = pending.suggestedNames[0];
  if (!component || !suggestedName) throw new Error("The split has no section awaiting a dynasty");
  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  if (playerIndex < 0) throw new Error("Founder is not part of this game");
  const dynastyId = `dynasty-${state.turnNumber}-${suggestedName.toLowerCase()}`;
  const board = { ...state.board };
  for (const coordinate of component) board[coordinate] = dynastyId;
  return finishInvestmentDynastySplitAssignment({
    ...state,
    board,
    players: state.players.map((player, index) => index === playerIndex
      ? { ...player, shares: { ...player.shares, [dynastyId]: 1 } }
      : player),
    dynasties: [
      ...state.dynasties,
      {
        id: dynastyId,
        name: suggestedName,
        color,
        baseSharePrice,
        tiles: [...component],
        availableShares: INVESTMENT_DYNASTY_RULES.sharesPerDynasty - 1,
        active: true,
      },
    ],
  }, random);
}

export function restartInvestmentDynastyFromSplit(
  state: InvestmentDynastyGameState,
  playerId: string,
  dynastyId: string,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  const pending = state.pendingSplit;
  if (!pending || pending.initiatorId !== playerId || !pending.retainedCoordinates) {
    throw new Error("This player does not have a split dynasty section to assign");
  }
  const component = pending.remainingComponents[0];
  if (!component) throw new Error("The split has no section awaiting a dynasty");
  const dynastyIndex = state.dynasties.findIndex((dynasty) => dynasty.id === dynastyId);
  if (dynastyIndex < 0 || state.dynasties[dynastyIndex]!.active) {
    throw new Error("Choose a dissolved dynasty to restart");
  }
  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  if (playerIndex < 0) throw new Error("Founder is not part of this game");
  const dynasty = state.dynasties[dynastyIndex]!;
  const awardFounderShare = dynasty.availableShares > 0;
  const board = { ...state.board };
  for (const coordinate of component) board[coordinate] = dynastyId;
  return finishInvestmentDynastySplitAssignment({
    ...state,
    board,
    players: state.players.map((player, index) => index === playerIndex && awardFounderShare
      ? {
          ...player,
          shares: { ...player.shares, [dynastyId]: (player.shares[dynastyId] ?? 0) + 1 },
        }
      : player),
    dynasties: state.dynasties.map((candidate, index) => index === dynastyIndex
      ? {
          ...candidate,
          active: true,
          tiles: [...component],
          availableShares: candidate.availableShares - (awardFounderShare ? 1 : 0),
        }
      : candidate),
  }, random);
}

export function foundInvestmentDynasty(
  state: InvestmentDynastyGameState,
  playerId: string,
  color: InvestmentDynastyColor,
  baseSharePrice: 200 | 300 | 400,
  _random: () => number = Math.random,
): InvestmentDynastyGameState {
  const pending = state.pendingFounding;
  if (!pending || pending.founderId !== playerId) {
    throw new Error("This player does not have a dynasty to found");
  }
  if (state.dynasties.some((dynasty) => dynasty.color === color)) {
    throw new Error("That dynasty color is already in use");
  }
  if (![200, 300, 400].includes(baseSharePrice)) {
    throw new Error("Base share price must be $200, $300, or $400");
  }
  if (state.dynasties.length >= INVESTMENT_DYNASTY_RULES.maximumDynasties) {
    throw new Error("All dynasty slots have already been assigned");
  }

  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  if (playerIndex < 0) throw new Error("Founder is not part of this game");
  const dynastyId = `dynasty-${state.turnNumber}-${pending.suggestedName.toLowerCase()}`;
  const board = { ...state.board };
  for (const coordinate of pending.coordinates) board[coordinate] = dynastyId;
  const players = state.players.map((player, index) => index === playerIndex
    ? {
        ...player,
        shares: { ...player.shares, [dynastyId]: 1 },
      }
    : player);

  return {
    ...state,
    board,
    players,
    dynasties: [
      ...state.dynasties,
      {
        id: dynastyId,
        name: pending.suggestedName,
        color,
        baseSharePrice,
        tiles: pending.coordinates,
        availableShares: INVESTMENT_DYNASTY_RULES.sharesPerDynasty - 1,
        active: true,
      },
    ],
    pendingFounding: null,
    pendingPurchase: {
      playerId,
      handIndex: null,
      remainingShares: INVESTMENT_DYNASTY_RULES.maximumSharesPurchasedPerTurn,
    },
  };
}

export function restartInvestmentDynasty(
  state: InvestmentDynastyGameState,
  playerId: string,
  dynastyId: string,
): InvestmentDynastyGameState {
  const pending = state.pendingFounding;
  if (!pending || pending.founderId !== playerId) {
    throw new Error("This player does not have a dynasty to restart");
  }
  const dynastyIndex = state.dynasties.findIndex((dynasty) => dynasty.id === dynastyId);
  if (dynastyIndex < 0) throw new Error("That dynasty does not occupy a slot in this game");
  const dynasty = state.dynasties[dynastyIndex]!;
  if (dynasty.active) throw new Error("Only a dissolved dynasty can be restarted");

  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  if (playerIndex < 0) throw new Error("Founder is not part of this game");
  const awardFounderShare = dynasty.availableShares > 0;
  const board = { ...state.board };
  for (const coordinate of pending.coordinates) board[coordinate] = dynasty.id;

  return {
    ...state,
    board,
    players: state.players.map((player, index) => index === playerIndex && awardFounderShare
      ? {
          ...player,
          shares: { ...player.shares, [dynasty.id]: (player.shares[dynasty.id] ?? 0) + 1 },
        }
      : player),
    dynasties: state.dynasties.map((candidate, index) => index === dynastyIndex
      ? {
          ...candidate,
          active: true,
          tiles: [...pending.coordinates],
          availableShares: candidate.availableShares - (awardFounderShare ? 1 : 0),
        }
      : candidate),
    pendingFounding: null,
    pendingPurchase: {
      playerId,
      handIndex: null,
      remainingShares: INVESTMENT_DYNASTY_RULES.maximumSharesPurchasedPerTurn,
    },
  };
}

export function resolveInvestmentDynastyMerger(
  state: InvestmentDynastyGameState,
  survivorId: string,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  const pending = state.pendingMerger;
  if (!pending || pending.survivorId || !pending.survivorCandidates.includes(survivorId)) {
    throw new Error("Select an eligible surviving dynasty");
  }
  const remainingAbsorbedIds = pending.dynastyIds.filter((dynastyId) => dynastyId !== survivorId);
  const nextState: InvestmentDynastyGameState = {
    ...state,
    pendingMerger: {
      ...pending,
      survivorId,
      remainingAbsorbedIds,
    },
  };
  return remainingAbsorbedIds.length === 1
    ? chooseInvestmentDynastyMergerNext(nextState, remainingAbsorbedIds[0]!, random)
    : nextState;
}

function mergerBonuses(
  state: InvestmentDynastyGameState,
  absorbedId: string,
): { bonuses: Map<number, number>; awards: InvestmentDynastyMergerAward[] } {
  const absorbed = state.dynasties.find((dynasty) => dynasty.id === absorbedId);
  if (!absorbed) throw new Error("The absorbed dynasty does not exist");
  const sharePrice = dynastySharePrice(absorbed.baseSharePrice, absorbed.tiles.length);
  const holders = state.players
    .map((player, index) => ({ index, shares: player.shares[absorbed.id] ?? 0 }))
    .filter((holder) => holder.shares > 0)
    .sort((left, right) => right.shares - left.shares);
  const bonuses = new Map<number, number>();
  const awards: InvestmentDynastyMergerAward[] = [];
  const award = (
    holder: { index: number; shares: number },
    role: InvestmentDynastyMergerAward["role"],
    multiplier: number,
  ) => {
    const amount = sharePrice * multiplier;
    bonuses.set(holder.index, (bonuses.get(holder.index) ?? 0) + amount);
    awards.push({
      playerId: state.players[holder.index]!.id,
      role,
      shareCount: holder.shares,
      amount,
    });
  };
  if (holders.length > 0) {
    const majority = holders.filter((holder) => holder.shares === holders[0]!.shares);
    if (majority.length > 1) {
      for (const holder of majority) award(holder, "tied-majority", 2);
    } else {
      award(majority[0]!, "majority", 5);
      const minorityShareCount = holders.find((holder) => holder.shares < majority[0]!.shares)?.shares;
      if (minorityShareCount != null) {
        const minority = holders.filter((holder) => holder.shares === minorityShareCount);
        for (const holder of minority) {
          award(holder, minority.length > 1 ? "tied-minority" : "minority", minority.length > 1 ? 1 : 2);
        }
      } else {
        award(majority[0]!, "minority", 2);
      }
    }
  }
  return { bonuses, awards };
}

function completeInvestmentDynastyAbsorption(
  state: InvestmentDynastyGameState,
  random: () => number,
): InvestmentDynastyGameState {
  const pending = state.pendingMerger;
  if (!pending?.survivorId || !pending.currentAbsorbedId) {
    throw new Error("No dynasty absorption is ready to complete");
  }
  const survivor = state.dynasties.find((dynasty) => dynasty.id === pending.survivorId);
  const absorbed = state.dynasties.find((dynasty) => dynasty.id === pending.currentAbsorbedId);
  if (!survivor || !absorbed) throw new Error("Merger dynasty state is incomplete");

  const mergedTiles = [...new Set([
    ...survivor.tiles,
    ...absorbed.tiles,
    ...(pending.connectingCoordinates ?? [pending.coordinate]),
  ])].sort() as Coordinate[];
  const board = { ...state.board };
  for (const coordinate of mergedTiles) board[coordinate] = survivor.id;
  const dynasties = state.dynasties.map((dynasty) => {
    if (dynasty.id === survivor.id) return { ...dynasty, active: true, tiles: mergedTiles };
    if (dynasty.id === absorbed.id) return { ...dynasty, active: false, tiles: [] };
    return dynasty;
  });
  const remainingAbsorbedIds = pending.remainingAbsorbedIds.filter(
    (dynastyId) => dynastyId !== absorbed.id,
  );
  const nextState: InvestmentDynastyGameState = {
    ...state,
    board,
    dynasties,
    pendingMerger: {
      ...pending,
      remainingAbsorbedIds,
      currentAbsorbedId: null,
      shareholderIds: [],
      currentShareholderIndex: 0,
    },
  };
  if (remainingAbsorbedIds.length > 0) return nextState;

  const initiatorIndex = state.players.findIndex((player) => player.id === pending.initiatorId);
  if (initiatorIndex < 0) throw new Error("Merger initiator is not part of this game");
  return beginPurchaseOrFinishTurn({
    ...nextState,
    pendingMerger: null,
    turnHistory: [
      ...state.turnHistory,
      {
        turnNumber: state.turnNumber,
        playerId: pending.initiatorId,
        coordinate: pending.coordinate,
        action: "added",
      },
    ],
  }, initiatorIndex, pending.handIndex, random);
}

export function chooseInvestmentDynastyMergerNext(
  state: InvestmentDynastyGameState,
  absorbedId: string,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  const pending = state.pendingMerger;
  if (
    !pending?.survivorId
    || pending.currentAbsorbedId
    || !pending.remainingAbsorbedIds.includes(absorbedId)
  ) {
    throw new Error("Choose an eligible dynasty to absorb next");
  }
  const { bonuses, awards } = mergerBonuses(state, absorbedId);
  const absorbed = state.dynasties.find((dynasty) => dynasty.id === absorbedId);
  if (!absorbed) throw new Error("The absorbed dynasty does not exist");
  const initiatorTurnIndex = state.turnOrder.indexOf(pending.initiatorId);
  const decisionOrder = Array.from(
    { length: state.turnOrder.length },
    (_, offset) => state.turnOrder[(initiatorTurnIndex + offset) % state.turnOrder.length]!,
  );
  const shareholderIds = decisionOrder.filter((playerId) => {
    const player = state.players.find((candidate) => candidate.id === playerId);
    return (player?.shares[absorbedId] ?? 0) > 0;
  });
  const nextState: InvestmentDynastyGameState = {
    ...state,
    players: state.players.map((player, index) => ({
      ...player,
      bank: player.bank + (bonuses.get(index) ?? 0),
    })),
    mergerResult: {
      survivorId: pending.survivorId,
      absorbed: [
        ...(state.mergerResult?.absorbed ?? []),
        {
          dynastyId: absorbedId,
          sharePrice: dynastySharePrice(absorbed.baseSharePrice, absorbed.tiles.length),
          awards,
          allocations: [],
        },
      ],
    },
    pendingMerger: {
      ...pending,
      currentAbsorbedId: absorbedId,
      shareholderIds,
      currentShareholderIndex: 0,
    },
  };
  return shareholderIds.length === 0
    ? completeInvestmentDynastyAbsorption(nextState, random)
    : nextState;
}

export function resolveInvestmentDynastyMergerShares(
  state: InvestmentDynastyGameState,
  playerId: string,
  keepShares: number,
  sellShares: number,
  exchangeShares: number,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  const pending = state.pendingMerger;
  if (!pending?.survivorId || !pending.currentAbsorbedId) {
    throw new Error("No merger shares are awaiting a decision");
  }
  if (pending.shareholderIds[pending.currentShareholderIndex] !== playerId) {
    throw new Error("It is not this shareholder's merger decision");
  }
  if (![keepShares, sellShares, exchangeShares].every(Number.isInteger)) {
    throw new Error("Share decisions must use whole numbers");
  }
  if (keepShares < 0 || sellShares < 0 || exchangeShares < 0) {
    throw new Error("Share decisions cannot be negative");
  }
  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  const survivorIndex = state.dynasties.findIndex((dynasty) => dynasty.id === pending.survivorId);
  const absorbedIndex = state.dynasties.findIndex((dynasty) => dynasty.id === pending.currentAbsorbedId);
  if (playerIndex < 0 || survivorIndex < 0 || absorbedIndex < 0) {
    throw new Error("Merger participant state is incomplete");
  }
  const player = state.players[playerIndex]!;
  const survivor = state.dynasties[survivorIndex]!;
  const absorbed = state.dynasties[absorbedIndex]!;
  const ownedShares = player.shares[absorbed.id] ?? 0;
  if (keepShares + sellShares + exchangeShares * 2 !== ownedShares) {
    throw new Error(`Allocate all ${ownedShares} absorbed-dynasty shares`);
  }
  if (exchangeShares > survivor.availableShares) {
    throw new Error("The surviving dynasty does not have enough shares for that exchange");
  }
  const sharePrice = dynastySharePrice(absorbed.baseSharePrice, absorbed.tiles.length);
  const mergerResult = state.mergerResult;
  if (!mergerResult) throw new Error("Merger result tracking is unavailable");
  const nextState: InvestmentDynastyGameState = {
    ...state,
    players: state.players.map((candidate, index) => index === playerIndex
      ? {
          ...candidate,
          bank: candidate.bank + sellShares * sharePrice,
          shares: {
            ...candidate.shares,
            [absorbed.id]: keepShares,
            [survivor.id]: (candidate.shares[survivor.id] ?? 0) + exchangeShares,
          },
        }
      : candidate),
    dynasties: state.dynasties.map((candidate, index) => {
      if (index === survivorIndex) {
        return { ...candidate, availableShares: candidate.availableShares - exchangeShares };
      }
      if (index === absorbedIndex) {
        return { ...candidate, availableShares: candidate.availableShares + sellShares + exchangeShares * 2 };
      }
      return candidate;
    }),
    mergerResult: {
      ...mergerResult,
      absorbed: mergerResult.absorbed.map((result) => result.dynastyId === absorbed.id
        ? {
            ...result,
            allocations: [
              ...result.allocations,
              {
                playerId,
                keptShares: keepShares,
                soldShares: sellShares,
                saleProceeds: sellShares * sharePrice,
                exchangedShares: exchangeShares * 2,
                receivedSurvivorShares: exchangeShares,
              },
            ],
          }
        : result),
    },
    pendingMerger: {
      ...pending,
      currentShareholderIndex: pending.currentShareholderIndex + 1,
    },
  };
  return pending.currentShareholderIndex + 1 >= pending.shareholderIds.length
    ? completeInvestmentDynastyAbsorption(nextState, random)
    : nextState;
}

export function acknowledgeInvestmentDynastyMergerResult(
  state: InvestmentDynastyGameState,
): InvestmentDynastyGameState {
  if (!state.mergerResult || state.pendingMerger) {
    throw new Error("There is no completed merger result to acknowledge");
  }
  return { ...state, mergerResult: null };
}

export function buyInvestmentDynastyShare(
  state: InvestmentDynastyGameState,
  playerId: string,
  dynastyId: string,
): InvestmentDynastyGameState {
  const pending = state.pendingPurchase;
  if (!pending || pending.playerId !== playerId || pending.remainingShares < 1) {
    throw new Error("No share purchase is available for this player");
  }
  const dynastyIndex = state.dynasties.findIndex((dynasty) => dynasty.id === dynastyId);
  if (dynastyIndex < 0) throw new Error("Dynasty is not active");
  const dynasty = state.dynasties[dynastyIndex]!;
  if (!dynasty.active) throw new Error("Shares can only be purchased from an active dynasty");
  if (dynasty.availableShares < 1) throw new Error("No shares remain in this dynasty");
  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  if (playerIndex < 0) throw new Error("Player is not part of this game");
  const player = state.players[playerIndex]!;
  const price = dynastySharePrice(dynasty.baseSharePrice, dynasty.tiles.length);
  if (player.bank - price < -state.startingCapital * 0.5) {
    throw new Error("This purchase would exceed the debt limit");
  }

  const turnHistory = [...state.turnHistory];
  for (let index = turnHistory.length - 1; index >= 0; index--) {
    const turn = turnHistory[index]!;
    if (turn.turnNumber !== state.turnNumber || turn.playerId !== playerId) continue;
    turnHistory[index] = {
      ...turn,
      purchases: {
        ...turn.purchases,
        [dynastyId]: (turn.purchases?.[dynastyId] ?? 0) + 1,
      },
    };
    break;
  }

  return {
    ...state,
    players: state.players.map((candidate, index) => index === playerIndex
      ? {
          ...candidate,
          bank: candidate.bank - price,
          shares: { ...candidate.shares, [dynastyId]: (candidate.shares[dynastyId] ?? 0) + 1 },
        }
      : candidate),
    dynasties: state.dynasties.map((candidate, index) => index === dynastyIndex
      ? { ...candidate, availableShares: candidate.availableShares - 1 }
      : candidate),
    turnHistory,
    pendingPurchase: { ...pending, remainingShares: pending.remainingShares - 1 },
  };
}

export function selectComputerSharePurchase(
  state: InvestmentDynastyGameState,
  playerId: string,
): string | null {
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player) throw new Error("Player is not part of this game");
  const debtFloor = -state.startingCapital * 0.5;
  const eligible = state.dynasties.filter((dynasty) => {
    if (!dynasty.active || dynasty.availableShares < 1) return false;
    const price = dynastySharePrice(dynasty.baseSharePrice, dynasty.tiles.length);
    return player.bank - price >= debtFloor;
  });
  const behavior = getAiBehaviorProfile(player.aiOpponentId!);
  const controlMargin = (dynasty: InvestmentDynasty) => {
    const owned = player.shares[dynasty.id] ?? 0;
    const strongestOpponent = Math.max(0, ...state.players
      .filter((candidate) => candidate.id !== player.id)
      .map((candidate) => candidate.shares[dynasty.id] ?? 0));
    return owned - strongestOpponent;
  };
  const score = (dynasty: InvestmentDynasty) => {
    const price = dynastySharePrice(dynasty.baseSharePrice, dynasty.tiles.length);
    const owned = player.shares[dynasty.id] ?? 0;
    const difficultyScore = player.aiDifficulty === "beginner"
      ? -price + dynasty.tiles.length
      : player.aiDifficulty === "intermediate"
        ? owned * 20 + dynasty.tiles.length * 5 - price / 500
        : controlMargin(dynasty) * 50 + dynasty.tiles.length * 10 + price / 200;
    return difficultyScore
      + behavior.risk * (dynasty.tiles.length * 2 + price / 500)
      + behavior.planning * controlMargin(dynasty) * (player.aiDifficulty === "beginner" ? 0 : player.aiDifficulty === "intermediate" ? 4 : 8)
      + behavior.opportunism * (dynasty.availableShares <= 3 ? 8 : 0)
      - behavior.conservation * price / 400;
  };
  eligible.sort((left, right) => score(right) - score(left)
    || aiPreferenceKey(left.id, behavior.preference) - aiPreferenceKey(right.id, behavior.preference));
  return eligible[0]?.id ?? null;
}

export type InvestmentDynastyComputerAction =
  | "ignored" | "end-game" | "choose-merger-survivor" | "choose-merger-next"
  | "resolve-merger-shares" | "choose-split" | "restart-split" | "create-split"
  | "restart-dynasty" | "found-dynasty" | "buy-share" | "finish-purchases"
  | "play-tile" | "exchange-tile";

/** Stable key for one visible computer decision, including multi-step mergers and purchases. */
export function investmentDynastyComputerActionKey(state: InvestmentDynastyGameState): string {
  if (state.gameResult || (state.mergerResult && !state.pendingMerger)) return "";
  const merger = state.pendingMerger;
  const playerId = merger
    ? merger.survivorId && merger.currentAbsorbedId
      ? merger.shareholderIds[merger.currentShareholderIndex]
      : merger.initiatorId
    : state.turnOrder[state.currentTurnIndex];
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (player?.kind !== "computer") return "";
  return JSON.stringify({
    turn: state.turnNumber,
    player: player.id,
    founding: state.pendingFounding,
    split: state.pendingSplit,
    merger: state.pendingMerger,
    purchase: state.pendingPurchase,
    history: state.turnHistory.length,
    hand: player.hand,
    bank: player.bank,
    shares: player.shares,
    dynasties: state.dynasties.map(({ id, active, availableShares, tiles }) => [id, active, availableShares, tiles]),
  });
}

/** Advances exactly one UI-independent computer decision. */
export function advanceInvestmentDynastyComputer(
  state: InvestmentDynastyGameState,
  random: () => number = Math.random,
): { state: InvestmentDynastyGameState; action: InvestmentDynastyComputerAction } {
  if (state.gameResult || (state.mergerResult && !state.pendingMerger)) return { state, action: "ignored" };
  const playerId = state.turnOrder[state.currentTurnIndex]!;
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player) return { state, action: "ignored" };
  const merger = state.pendingMerger;
  if (merger) {
    if (!merger.survivorId) {
      const initiator = state.players.find((candidate) => candidate.id === merger.initiatorId);
      return initiator?.kind === "computer"
        ? { state: resolveInvestmentDynastyMerger(state, merger.survivorCandidates[0]!), action: "choose-merger-survivor" }
        : { state, action: "ignored" };
    }
    if (!merger.currentAbsorbedId) {
      const initiator = state.players.find((candidate) => candidate.id === merger.initiatorId);
      return initiator?.kind === "computer"
        ? { state: chooseInvestmentDynastyMergerNext(state, merger.remainingAbsorbedIds[0]!), action: "choose-merger-next" }
        : { state, action: "ignored" };
    }
    const shareholderId = merger.shareholderIds[merger.currentShareholderIndex];
    const shareholder = state.players.find((candidate) => candidate.id === shareholderId);
    if (!shareholder || shareholder.kind !== "computer") return { state, action: "ignored" };
    const owned = shareholder.shares[merger.currentAbsorbedId] ?? 0;
    const survivor = state.dynasties.find((dynasty) => dynasty.id === merger.survivorId)!;
    const exchangeShares = Math.min(Math.floor(owned / 2), survivor.availableShares);
    const behavior = getAiBehaviorProfile(shareholder.aiOpponentId!);
    const exchanged = behavior.opportunism > 0 ? exchangeShares : 0;
    const unexchanged = owned - exchanged * 2;
    const kept = behavior.conservation >= 2 && behavior.pace < 0 ? unexchanged : 0;
    return {
      state: resolveInvestmentDynastyMergerShares(state, shareholder.id, kept, unexchanged - kept, exchanged),
      action: "resolve-merger-shares",
    };
  }
  if (player.kind !== "computer") return { state, action: "ignored" };
  if (!state.pendingFounding && !state.pendingSplit && !state.pendingPurchase && canEndInvestmentDynastyGame(state)) {
    return { state: endInvestmentDynastyGame(state, playerId), action: "end-game" };
  }
  if (state.pendingSplit?.initiatorId === playerId) {
    if (!state.pendingSplit.retainedCoordinates) {
      return {
        state: chooseInvestmentDynastySplitRetained(state, state.pendingSplit.originalCandidates[0]![0]!),
        action: "choose-split",
      };
    }
    const dissolved = state.dynasties.find((dynasty) => !dynasty.active);
    if (dissolved) return { state: restartInvestmentDynastyFromSplit(state, playerId, dissolved.id), action: "restart-split" };
    const behavior = getAiBehaviorProfile(player.aiOpponentId!);
    const color = INVESTMENT_DYNASTY_COLORS
      .filter((candidate) => !state.dynasties.some((dynasty) => dynasty.color === candidate))
      .sort((left, right) => aiPreferenceKey(left, behavior.preference) - aiPreferenceKey(right, behavior.preference))[0];
    const baseValue = behavior.risk >= 1 ? 400 : behavior.conservation >= 1 ? 200 : 300;
    return color
      ? { state: createInvestmentDynastyFromSplit(state, playerId, color, baseValue), action: "create-split" }
      : { state, action: "ignored" };
  }
  if (state.pendingFounding?.founderId === playerId) {
    const dissolved = state.dynasties.find((dynasty) => !dynasty.active);
    if (dissolved) return { state: restartInvestmentDynasty(state, playerId, dissolved.id), action: "restart-dynasty" };
    const behavior = getAiBehaviorProfile(player.aiOpponentId!);
    const color = INVESTMENT_DYNASTY_COLORS
      .filter((candidate) => !state.dynasties.some((dynasty) => dynasty.color === candidate))
      .sort((left, right) => aiPreferenceKey(left, behavior.preference) - aiPreferenceKey(right, behavior.preference))[0];
    const baseValue = behavior.risk >= 1 ? 400 : behavior.conservation >= 1 ? 200 : 300;
    return color
      ? { state: foundInvestmentDynasty(state, playerId, color, baseValue), action: "found-dynasty" }
      : { state, action: "ignored" };
  }
  if (state.pendingPurchase?.playerId === playerId) {
    const dynastyId = selectComputerSharePurchase(state, playerId);
    if (dynastyId && state.pendingPurchase.remainingShares > 0) {
      return { state: buyInvestmentDynastyShare(state, playerId, dynastyId), action: "buy-share" };
    }
    return { state: finishInvestmentDynastyPurchases(state, playerId, random), action: "finish-purchases" };
  }
  const behavior = getAiBehaviorProfile(player.aiOpponentId!);
  const firstHandIndex = (randomIndex(player.hand.length, random) + behavior.preference) % player.hand.length;
  for (let offset = 0; offset < player.hand.length; offset += 1) {
    const handIndex = (firstHandIndex + offset) % player.hand.length;
    try {
      return { state: playInvestmentDynastyTile(state, playerId, handIndex), action: "play-tile" };
    } catch {
      // Try another coordinate before exchanging an unplayable tile.
    }
  }
  const unplayableIndex = player.hand.findIndex((_, index) => !isInvestmentDynastyTilePlayable(state, playerId, index));
  if (unplayableIndex >= 0 && !state.exchangedThisTurn) {
    return { state: exchangeUnplayableInvestmentDynastyTile(state, playerId, unplayableIndex, random), action: "exchange-tile" };
  }
  return { state, action: "ignored" };
}

function seededInvestmentDynastyRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function simulateInvestmentDynastyGame(options: {
  seed: number;
  playerCount: 2 | 3 | 4;
  difficulties?: readonly AiDifficulty[];
  opponentIds?: readonly AiOpponentId[];
  decisionLimit?: number;
}): { state: InvestmentDynastyGameState; decisions: number; turns: number } {
  const random = seededInvestmentDynastyRandom(options.seed);
  let state = startInvestmentDynastyGame(createInvestmentDynastySetup({
    mode: "offline",
    playerCount: options.playerCount,
    humanPlayerCount: 1,
    humanPlayerNames: ["Oliver Twist"],
  }, random));
  if (options.difficulties && options.difficulties.length !== state.players.length) {
    throw new Error("Investment Tinesty simulation difficulty count must match the player count");
  }
  const configuredSeats = configuredAiSeats(state.players.length, {
    opponentIds: options.opponentIds,
    difficulties: options.difficulties,
  });
  state = {
    ...state,
    players: state.players.map((player, index) => {
      const ai = configuredSeats[index]!;
      return {
        ...player,
        kind: "computer" as const,
        name: getAiOpponent(ai.opponentId)!.name,
        aiOpponentId: ai.opponentId,
        aiDifficulty: ai.difficulty,
        avatarId: null,
        avatarBackground: null,
      };
    }),
  };
  const decisionLimit = options.decisionLimit ?? 100_000;
  let decisions = 0;
  while (!state.gameResult && decisions < decisionLimit) {
    if (state.mergerResult && !state.pendingMerger) {
      state = acknowledgeInvestmentDynastyMergerResult(state);
    } else {
      const step = advanceInvestmentDynastyComputer(state, random);
      if (step.action === "ignored") throw new Error("Investment Tinesty simulation reached a non-progressing decision");
      state = step.state;
    }
    decisions += 1;
  }
  if (!state.gameResult) throw new Error(`Investment Tinesty simulation exceeded ${decisionLimit} decisions`);
  return { state, decisions, turns: state.turnNumber };
}

export function finishInvestmentDynastyPurchases(
  state: InvestmentDynastyGameState,
  playerId: string,
  random: () => number = Math.random,
): InvestmentDynastyGameState {
  const pending = state.pendingPurchase;
  if (!pending || pending.playerId !== playerId) {
    throw new Error("This player does not have a purchase phase to finish");
  }
  const playerIndex = state.players.findIndex((player) => player.id === playerId);
  if (playerIndex < 0) throw new Error("Player is not part of this game");
  return finishInvestmentDynastyTurn(state, playerIndex, pending.handIndex, random);
}

export function endInvestmentDynastyGame(
  state: InvestmentDynastyGameState,
  playerId: string,
): InvestmentDynastyGameState {
  if (state.turnOrder[state.currentTurnIndex] !== playerId) {
    throw new Error("It is not this player's turn");
  }
  if (state.pendingFounding || state.pendingMerger || state.pendingSplit || state.pendingPurchase) {
    throw new Error("The game can only end before a tile is played");
  }
  if (!canEndInvestmentDynastyGame(state)) {
    throw new Error("The game is not eligible to end");
  }

  const settlements: InvestmentDynastyGameResult["settlements"] = [];
  const bonusPayouts = new Map<string, number>();
  const sharePayouts = new Map<string, number>();
  for (const dynasty of state.dynasties.filter((candidate) => candidate.active)) {
    const sharePrice = dynastySharePrice(dynasty.baseSharePrice, dynasty.tiles.length);
    const { awards } = mergerBonuses(state, dynasty.id);
    settlements.push({ dynastyId: dynasty.id, sharePrice, awards });
    for (const award of awards) {
      bonusPayouts.set(award.playerId, (bonusPayouts.get(award.playerId) ?? 0) + award.amount);
    }
    for (const player of state.players) {
      const payout = (player.shares[dynasty.id] ?? 0) * sharePrice;
      sharePayouts.set(player.id, (sharePayouts.get(player.id) ?? 0) + payout);
    }
  }

  const playerResults: InvestmentDynastyGameResult["players"] = state.players.map((player) => {
    const bonusPayout = bonusPayouts.get(player.id) ?? 0;
    const sharePayout = sharePayouts.get(player.id) ?? 0;
    const finalBank = player.bank + bonusPayout + sharePayout;
    return {
      playerId: player.id,
      bonusPayout,
      sharePayout,
      finalBank,
      eligibleToWin: finalBank >= 0,
    };
  });
  const eligiblePlayers = playerResults.filter((player) => player.eligibleToWin);
  const winningBank = eligiblePlayers.length > 0
    ? Math.max(...eligiblePlayers.map((player) => player.finalBank))
    : null;
  const winnerIds = winningBank == null
    ? []
    : eligiblePlayers.filter((player) => player.finalBank === winningBank).map((player) => player.playerId);
  const outcome: InvestmentDynastyGameResult["outcome"] = winnerIds.length === 1
    ? "winner"
    : winnerIds.length > 1 ? "draw" : "no-winner";

  return {
    ...state,
    players: state.players.map((player) => ({
      ...player,
      bank: playerResults.find((result) => result.playerId === player.id)!.finalBank,
    })),
    pendingEndGame: null,
    gameResult: {
      endedByPlayerId: playerId,
      settlements,
      players: playerResults,
      winnerIds,
      outcome,
      isDraw: outcome === "draw",
    },
  };
}

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const next = [...values];
  for (let index = next.length - 1; index > 0; index--) {
    const swapIndex = randomIndex(index + 1, random);
    [next[index], next[swapIndex]] = [next[swapIndex]!, next[index]!];
  }
  return next;
}

export function createInvestmentDynastySetup(
  options: {
    mode: InvestmentDynastyMode;
    playerCount: number;
    humanPlayerCount?: number;
    humanPlayerNames?: readonly string[];
    humanPlayerIdentities?: readonly HumanPlayerIdentity[];
    aiPlayers?: readonly AiSeatConfiguration[];
    startingCapital?: number;
  },
  random: () => number = Math.random,
): InvestmentDynastySetup {
  if (!Number.isInteger(options.playerCount) || options.playerCount < 2 || options.playerCount > 4) {
    throw new Error("Investment Tinesty requires two to four players");
  }

  const humanPlayerCount = options.mode === "offline" ? options.humanPlayerCount ?? 1 : 1;
  if (!Number.isInteger(humanPlayerCount) || humanPlayerCount < 1 || humanPlayerCount > options.playerCount) {
    throw new Error("Offline games require between one human and the total number of players");
  }
  const generated = humanPlayerCount === 0 ? [] : generatePlayerIdentities(humanPlayerCount, () => 0);
  const humanIdentities = Array.from({ length: humanPlayerCount }, (_, index) => validateHumanPlayerIdentity(
    options.humanPlayerIdentities?.[index]
      ?? { ...generated[index]!, displayName: options.humanPlayerNames?.[index]?.trim() || generated[index]!.displayName },
  ));
  const humanPlayerNames = humanIdentities.map(({ displayName }) => displayName);
  if (new Set(humanPlayerNames).size !== humanPlayerNames.length) {
    throw new Error("Each human player must have a different Dickens character name");
  }
  const aiPlayers = options.mode === "offline"
    ? validateAiSeatConfigurations(options.aiPlayers, options.playerCount - humanPlayerCount)
    : [];

  const startingCapital = options.startingCapital ?? INVESTMENT_DYNASTY_RULES.defaultStartingCapital;
  if (!Number.isInteger(startingCapital) || startingCapital < INVESTMENT_DYNASTY_RULES.defaultStartingCapital) {
    throw new Error("Starting capital must be a whole-dollar amount of at least $10,000");
  }

  const players: InvestmentDynastyPlayer[] = [];
  const dealtCoordinates = new Set<Coordinate>();
  for (let index = 0; index < options.playerCount; index++) {
    const playerNumber = index + 1;
    const kind: InvestmentDynastyPlayerKind = index < humanPlayerCount
      ? "human"
      : options.mode === "offline"
        ? "computer"
        : "invited";
    const ai = kind === "computer" ? aiPlayers[index - humanPlayerCount]! : null;
    const hand: Coordinate[] = [];
    while (hand.length < INVESTMENT_DYNASTY_RULES.startingHandSize) {
      const coordinate = drawInvestmentDynastyCoordinate(dealtCoordinates, random, dealtCoordinates);
      dealtCoordinates.add(coordinate);
      hand.push(coordinate);
    }
    players.push({
      id: index === 0 ? "local-player" : `${kind}-${playerNumber}`,
      name: options.mode === "offline"
        ? kind === "human" ? humanPlayerNames[index]! : getAiOpponent(ai!.opponentId)!.name
        : index === 0 ? "You" : `Invited player ${playerNumber}`,
      kind,
      aiOpponentId: ai?.opponentId ?? null,
      aiDifficulty: ai?.difficulty ?? null,
      avatarId: kind === "human" ? humanIdentities[index]!.avatarId : null,
      avatarBackground: kind === "human" ? humanIdentities[index]!.avatarBackground : null,
      bank: startingCapital,
      shares: {},
      hand,
    });
  }

  return {
    rulesVersion: INVESTMENT_DYNASTY_RULES.version,
    mode: options.mode,
    startingCapital,
    board: {},
    players,
    turnOrder: shuffled(players.map((player) => player.id), random),
  };
}

export function connectedComponents(coordinates: readonly Coordinate[]): Coordinate[][] {
  const remaining = new Set(coordinates);
  const components: Coordinate[][] = [];

  while (remaining.size > 0) {
    const first = [...remaining].sort()[0]!;
    const queue = [first];
    const component: Coordinate[] = [];
    remaining.delete(first);

    for (let head = 0; head < queue.length; head++) {
      const current = queue[head]!;
      component.push(current);
      for (const neighbor of orthogonalNeighbors(current)) {
        if (!remaining.delete(neighbor)) continue;
        queue.push(neighbor);
      }
    }

    components.push(component.sort());
  }

  return components.sort((left, right) => right.length - left.length || left[0]!.localeCompare(right[0]!));
}

export function analyzeDynastyRemoval(
  dynastyTiles: readonly Coordinate[],
  removedCoordinate: Coordinate,
  activeDynastyCount: number,
): RemovalAnalysis {
  if (!dynastyTiles.includes(removedCoordinate)) {
    throw new Error("The removed coordinate does not belong to this dynasty");
  }
  if (!Number.isInteger(activeDynastyCount) || activeDynastyCount < 1) {
    throw new Error("Active dynasty count must include the dynasty being split");
  }

  const components = connectedComponents(
    dynastyTiles.filter((coordinate) => coordinate !== removedCoordinate),
  );
  const dynastySized = components.filter((component) => component.length >= 2);
  const largestSize = dynastySized[0]?.length ?? 0;
  const originalDynastyCandidates = dynastySized.filter(
    (component) => component.length === largestSize,
  );
  const requiredNewDynasties = Math.max(0, dynastySized.length - 1);
  const legal = activeDynastyCount + requiredNewDynasties <= INVESTMENT_DYNASTY_RULES.maximumDynasties;

  return {
    legal,
    components,
    originalDynastyCandidates,
    requiredNewDynasties,
    ...(!legal
      ? { reason: "This removal would require more than six dynasty slots." }
      : {}),
  };
}

export function analyzeDynastyConnection(
  coordinate: Coordinate,
  dynasties: readonly DynastySnapshot[],
): { legal: boolean; adjacentDynastyIds: string[]; reason?: string } {
  const neighbors = new Set(orthogonalNeighbors(coordinate));
  const adjacent = dynasties.filter((dynasty) =>
    dynasty.tiles.some((tile) => neighbors.has(tile)),
  );
  const safeCount = adjacent.filter((dynasty) => isSafeDynasty(dynasty.tiles.length)).length;
  if (safeCount >= 2) {
    return {
      legal: false,
      adjacentDynastyIds: adjacent.map((dynasty) => dynasty.id),
      reason: "A tile cannot connect two or more safe dynasties.",
    };
  }
  return {
    legal: true,
    adjacentDynastyIds: adjacent.map((dynasty) => dynasty.id),
  };
}
