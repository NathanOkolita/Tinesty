import { INVESTMENT_DYNASTY_ANIMAL_NAMES } from "./investmentDynasty.ts";
import { getAiOpponentForSeat } from "./aiRoster.ts";

export const HIGH_ROLLER_RULES = {
  version: "high-roller-draft-2",
  tileCount: 6,
  entryScore: 60,
  minimumPlayers: 2,
  maximumPlayers: 8,
  targets: {
    fast: 500,
    normal: 1_000,
    extended: 1_500,
  },
} as const;

export const HIGH_ROLLER_ANIMAL_NAMES = INVESTMENT_DYNASTY_ANIMAL_NAMES;

export type HighRollerMode = "offline" | "online";
export type HighRollerLength = keyof typeof HIGH_ROLLER_RULES.targets;
export type HighRollerPlayerKind = "human" | "computer" | "invited";
export type HighRollerFace = 1 | 2 | 3 | 4 | 5 | 6;

export type HighRollerPlayer = {
  id: string;
  name: string;
  kind: HighRollerPlayerKind;
  score: number;
};

export type HighRollerTile = {
  id: number;
  value: HighRollerFace | null;
  kept: boolean;
  selected: boolean;
};

export type HighRollerCarryOffer = {
  fromPlayerName: string;
  score: number;
  tiles: HighRollerTile[];
};

export type HighRollerTurnSummary = {
  playerName: string;
  result: string;
  sessionScore: number;
  rolls: HighRollerFace[][];
  keeps: HighRollerFace[][];
};

export type HighRollerGameState = {
  rulesVersion: string;
  mode: HighRollerMode;
  length: HighRollerLength;
  targetScore: number;
  players: HighRollerPlayer[];
  turnOrder: string[];
  currentTurnIndex: number;
  turnNumber: number;
  turnScore: number;
  turnRolls: HighRollerFace[][];
  turnKeeps: HighRollerFace[][];
  tiles: HighRollerTile[];
  carryOffer: HighRollerCarryOffer | null;
  status: "playing" | "finished";
  winnerId: string | null;
  message: string | null;
  pendingBust: boolean;
  lastTurnSummary: HighRollerTurnSummary | null;
};

function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)));
}

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const swapIndex = randomIndex(index + 1, random);
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

function blankTiles(): HighRollerTile[] {
  return Array.from({ length: HIGH_ROLLER_RULES.tileCount }, (_, id) => ({
    id,
    value: null,
    kept: false,
    selected: false,
  }));
}

function cloneTiles(tiles: readonly HighRollerTile[]): HighRollerTile[] {
  return tiles.map((tile) => ({ ...tile, selected: false }));
}

export function createHighRollerGame(
  options: {
    mode: HighRollerMode;
    length: HighRollerLength;
    playerCount: number;
    humanPlayerCount?: number;
    humanPlayerNames?: readonly string[];
  },
  random: () => number = Math.random,
): HighRollerGameState {
  if (!Number.isInteger(options.playerCount)
    || options.playerCount < HIGH_ROLLER_RULES.minimumPlayers
    || options.playerCount > HIGH_ROLLER_RULES.maximumPlayers) {
    throw new Error("Busted requires two to eight players");
  }

  const humanPlayerCount = options.mode === "offline" ? options.humanPlayerCount ?? 1 : 1;
  if (!Number.isInteger(humanPlayerCount) || humanPlayerCount < 1 || humanPlayerCount > options.playerCount) {
    throw new Error("Offline games require between one human and the total number of players");
  }
  const humanNames = Array.from({ length: humanPlayerCount }, (_, index) =>
    options.humanPlayerNames?.[index]?.trim() || HIGH_ROLLER_ANIMAL_NAMES[index]!,
  );
  if (new Set(humanNames).size !== humanNames.length) {
    throw new Error("Each human player must have a different animal name");
  }

  const players = Array.from({ length: options.playerCount }, (_, index): HighRollerPlayer => {
    const number = index + 1;
    const kind: HighRollerPlayerKind = index < humanPlayerCount
      ? "human"
      : options.mode === "offline"
        ? "computer"
        : "invited";
    return {
      id: index === 0 ? "local-player" : `${kind}-${number}`,
      name: options.mode === "offline"
        ? kind === "human" ? humanNames[index]! : getAiOpponentForSeat(index - humanPlayerCount).name
        : index === 0 ? "You" : `Invited player ${number}`,
      kind,
      score: 0,
    };
  });

  return {
    rulesVersion: HIGH_ROLLER_RULES.version,
    mode: options.mode,
    length: options.length,
    targetScore: HIGH_ROLLER_RULES.targets[options.length],
    players,
    turnOrder: shuffled(players.map((player) => player.id), random),
    currentTurnIndex: 0,
    turnNumber: 1,
    turnScore: 0,
    turnRolls: [],
    turnKeeps: [],
    tiles: blankTiles(),
    carryOffer: null,
    status: "playing",
    winnerId: null,
    message: null,
    pendingBust: false,
    lastTurnSummary: null,
  };
}

export function currentHighRollerPlayer(state: HighRollerGameState): HighRollerPlayer {
  const id = state.turnOrder[state.currentTurnIndex]!;
  return state.players.find((player) => player.id === id)!;
}

function countsFor(values: readonly HighRollerFace[]): number[] {
  const counts = Array.from({ length: 7 }, () => 0);
  for (const value of values) counts[value] += 1;
  return counts;
}

export function scoreHighRollerSelection(values: readonly HighRollerFace[]): number | null {
  if (values.length === 0) return null;
  const counts = countsFor(values);
  const groups = counts.slice(1).filter((count) => count > 0).sort((a, b) => a - b);

  if (values.length === 6) {
    if (groups.length === 6) return 150;
    if (groups.length === 3 && groups.every((count) => count === 2)) return 150;
    if (groups.length === 2 && groups.every((count) => count === 3)) return 250;
    if (groups.length === 2 && groups[0] === 2 && groups[1] === 4) return 150;
  }

  let score = 0;
  for (let face = 1; face <= 6; face++) {
    const count = counts[face]!;
    if (count === 0) continue;
    if (count >= 3) {
      if (count === 3) score += face === 1 ? 100 : face * 10;
      else if (count === 4) score += 100;
      else if (count === 5) score += 200;
      else score += 300;
      continue;
    }
    if (face === 1) score += count * 10;
    else if (face === 5) score += count * 5;
    else return null;
  }
  return score > 0 ? score : null;
}

export function bestHighRollerSelection(
  tiles: readonly HighRollerTile[],
  maximumScore = Number.POSITIVE_INFINITY,
): { tileIds: number[]; score: number } | null {
  const candidates = tiles.filter((tile) => !tile.kept && tile.value != null);
  let best: { tileIds: number[]; score: number } | null = null;
  for (let mask = 1; mask < 2 ** candidates.length; mask++) {
    const selected = candidates.filter((_, index) => (mask & (1 << index)) !== 0);
    const score = scoreHighRollerSelection(selected.map((tile) => tile.value!));
    if (score != null && score <= maximumScore && (best == null || score > best.score)) {
      best = { tileIds: selected.map((tile) => tile.id), score };
    }
  }
  return best;
}

function advanceTurn(
  state: HighRollerGameState,
  message: string,
  carryOffer: HighRollerCarryOffer | null = null,
): HighRollerGameState {
  const player = currentHighRollerPlayer(state);
  return {
    ...state,
    currentTurnIndex: (state.currentTurnIndex + 1) % state.turnOrder.length,
    turnNumber: state.turnNumber + 1,
    turnScore: 0,
    turnRolls: [],
    turnKeeps: [],
    tiles: blankTiles(),
    carryOffer,
    message,
    pendingBust: false,
    lastTurnSummary: {
      playerName: player.name,
      result: message,
      sessionScore: state.turnScore,
      rolls: state.turnRolls ?? [],
      keeps: state.turnKeeps ?? [],
    },
  };
}

export function chooseHighRollerCarry(
  state: HighRollerGameState,
  playerId: string,
  accept: boolean,
): HighRollerGameState {
  if (currentHighRollerPlayer(state).id !== playerId || state.carryOffer == null) return state;
  const player = currentHighRollerPlayer(state);
  const canAccept = player.score > 0;
  if (!accept || !canAccept) {
    return { ...state, carryOffer: null, tiles: blankTiles(), turnScore: 0, turnRolls: [], turnKeeps: [], message: null, pendingBust: false };
  }
  return {
    ...state,
    carryOffer: null,
    tiles: cloneTiles(state.carryOffer.tiles).map((tile) => tile.kept ? tile : { ...tile, value: null }),
    turnScore: state.carryOffer.score,
    turnRolls: [],
    turnKeeps: [],
    message: `Continuing ${state.carryOffer.fromPlayerName}'s ${state.carryOffer.score}-point session.`,
    pendingBust: false,
  };
}

export function revealHighRollerTile(
  state: HighRollerGameState,
  playerId: string,
  tileId: number,
  random: () => number = Math.random,
): HighRollerGameState {
  if (state.status !== "playing" || state.pendingBust || state.carryOffer != null || currentHighRollerPlayer(state).id !== playerId) return state;
  const tile = state.tiles.find((candidate) => candidate.id === tileId);
  if (!tile || tile.kept || tile.value != null) return state;
  const tiles = state.tiles.map((candidate) => candidate.id === tileId
    ? { ...candidate, value: (randomIndex(6, random) + 1) as HighRollerFace }
    : candidate);
  const allRevealed = tiles.filter((candidate) => !candidate.kept).every((candidate) => candidate.value != null);
  const turnRolls = allRevealed
    ? [...(state.turnRolls ?? []), tiles.filter((candidate) => !candidate.kept).map((candidate) => candidate.value!)]
    : state.turnRolls ?? [];
  if (allRevealed && bestHighRollerSelection(tiles) == null) {
    return {
      ...state,
      tiles,
      turnRolls,
      pendingBust: true,
      message: "Busted!",
    };
  }
  return { ...state, tiles, turnRolls, message: null };
}

export function revealAllHighRollerTiles(
  state: HighRollerGameState,
  playerId: string,
  random: () => number = Math.random,
): HighRollerGameState {
  let next = state;
  for (const tile of state.tiles) {
    if (!tile.kept && tile.value == null) next = revealHighRollerTile(next, playerId, tile.id, random);
  }
  return next;
}

export function toggleHighRollerTile(
  state: HighRollerGameState,
  playerId: string,
  tileId: number,
): HighRollerGameState {
  if (currentHighRollerPlayer(state).id !== playerId || state.pendingBust || state.carryOffer != null) return state;
  const available = state.tiles.filter((tile) => !tile.kept);
  if (!available.every((tile) => tile.value != null)) return state;
  return {
    ...state,
    tiles: state.tiles.map((tile) => tile.id === tileId && !tile.kept && tile.value != null
      ? { ...tile, selected: !tile.selected }
      : tile),
  };
}

export function keepHighRollerTiles(state: HighRollerGameState, playerId: string): HighRollerGameState {
  const player = currentHighRollerPlayer(state);
  if (player.id !== playerId || state.pendingBust) return state;
  const selected = state.tiles.filter((tile) => tile.selected && !tile.kept && tile.value != null);
  const selectionScore = scoreHighRollerSelection(selected.map((tile) => tile.value!));
  if (selectionScore == null) return { ...state, message: "Select only tiles that form a scoring combination." };
  if (player.score + state.turnScore + selectionScore > state.targetScore) {
    return advanceTurn(state, `${player.name} went over ${state.targetScore} and busted.`);
  }

  let tiles = state.tiles.map((tile) => tile.selected
    ? { ...tile, kept: true, selected: false }
    : tile.kept ? tile : { ...tile, value: null, selected: false });
  if (tiles.every((tile) => tile.kept)) tiles = blankTiles();
  return {
    ...state,
    tiles,
    turnScore: state.turnScore + selectionScore,
    turnKeeps: [...(state.turnKeeps ?? []), selected.map((tile) => tile.value!)],
    message: null,
  };
}

export function bankHighRollerTurn(state: HighRollerGameState, playerId: string): HighRollerGameState {
  const player = currentHighRollerPlayer(state);
  if (player.id !== playerId || state.pendingBust || state.turnScore <= 0) return state;
  if (state.tiles.some((tile) => !tile.kept && tile.value != null)) {
    return { ...state, message: "Keep a scoring selection before banking." };
  }
  if (player.score === 0 && state.turnScore < HIGH_ROLLER_RULES.entryScore) {
    return { ...state, message: `Reach at least ${HIGH_ROLLER_RULES.entryScore} points in one session to get on the board.` };
  }
  const score = player.score + state.turnScore;
  if (score > state.targetScore) return advanceTurn(state, `${player.name} went over and busted.`);
  const players = state.players.map((candidate) => candidate.id === playerId ? { ...candidate, score } : candidate);
  if (score === state.targetScore) {
    return { ...state, players, status: "finished", winnerId: playerId, message: `${player.name} wins!` };
  }
  const remainingTiles = state.tiles.filter((tile) => !tile.kept).length;
  const nextTurnIndex = (state.currentTurnIndex + 1) % state.turnOrder.length;
  const nextPlayerId = state.turnOrder[nextTurnIndex]!;
  const nextPlayerIsOnBoard = players.find((candidate) => candidate.id === nextPlayerId)?.score !== 0;
  const carryOffer = nextPlayerIsOnBoard && remainingTiles > 0 && remainingTiles < HIGH_ROLLER_RULES.tileCount
    ? { fromPlayerName: player.name, score: state.turnScore, tiles: cloneTiles(state.tiles) }
    : null;
  return advanceTurn({ ...state, players }, `${player.name} banked ${state.turnScore} points.`, carryOffer);
}

export function canBankHighRollerTurn(state: HighRollerGameState, playerId: string): boolean {
  const player = currentHighRollerPlayer(state);
  if (state.status !== "playing" || player.id !== playerId || state.pendingBust || state.carryOffer != null || state.turnScore <= 0) return false;
  if (state.tiles.some((tile) => !tile.kept && tile.value != null)) return false;
  return player.score > 0 || state.turnScore >= HIGH_ROLLER_RULES.entryScore;
}

export function finishHighRollerBust(state: HighRollerGameState, playerId: string): HighRollerGameState {
  if (!state.pendingBust || currentHighRollerPlayer(state).id !== playerId) return state;
  return advanceTurn(state, "Busted!");
}
