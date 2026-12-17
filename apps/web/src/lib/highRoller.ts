import {
  AI_OPPONENTS,
  defaultAiSeatConfigurations,
  configuredAiSeats,
  getAiBehaviorProfile,
  getAiOpponent,
  isAiDifficulty,
  validateAiSeatConfigurations,
  type AiDifficulty,
  type AiOpponentId,
  type AiSeatConfiguration,
} from "./aiRoster.ts";
import { generatePlayerIdentities, generatePlayerNames, identityForDickensName, isPlayerAvatarBackground, isPlayerAvatarId, PLAYER_AVATAR_IDS, validateHumanPlayerIdentity, type HumanPlayerIdentity, type PlayerAvatarBackgroundId, type PlayerAvatarId } from "./playerIdentities.ts";

export const HIGH_ROLLER_ANIMAL_NAMES = PLAYER_AVATAR_IDS;

export const HIGH_ROLLER_RULES = {
  version: "high-roller-draft-5",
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

export type HighRollerMode = "offline" | "online";
export type HighRollerLength = keyof typeof HIGH_ROLLER_RULES.targets;
export type HighRollerPlayerKind = "human" | "computer" | "invited";
export type HighRollerFace = 1 | 2 | 3 | 4 | 5 | 6;

export type HighRollerPlayer = {
  id: string;
  name: string;
  kind: HighRollerPlayerKind;
  aiOpponentId: AiOpponentId | null;
  aiDifficulty: AiDifficulty | null;
  avatarId: PlayerAvatarId | null;
  avatarBackground: PlayerAvatarBackgroundId | null;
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

export type HighRollerComputerReview = {
  playerName: string;
  result: string;
  sessionScore: number;
  rolls: HighRollerFace[][];
  keeps: HighRollerFace[][];
};

export type HighRollerComputerStep = {
  state: HighRollerGameState;
  review: HighRollerComputerReview | null;
  action: "ignored" | "carry" | "reveal" | "keep" | "bank" | "bust";
};

export function highRollerAiRiskPolicy(difficulty: AiDifficulty, opponentId: AiOpponentId) {
  const behavior = getAiBehaviorProfile(opponentId);
  const baseCarryMinimum = difficulty === "beginner" ? 2 : difficulty === "intermediate" ? 4 : 5;
  const carryMinimum = Math.max(2, Math.min(6,
    baseCarryMinimum - Math.max(0, behavior.risk) - behavior.opportunism + Math.max(0, behavior.conservation)));
  const baseBankThreshold = difficulty === "beginner" ? 150 : difficulty === "expert" ? 70 : 65;
  const bankThreshold = Math.max(HIGH_ROLLER_RULES.entryScore + 10, Math.min(90,
    baseBankThreshold + behavior.risk * 8 + behavior.pace * 3 - behavior.conservation * 4));
  const baseLowDiceThreshold = difficulty === "beginner" ? 1 : 2;
  const lowDiceThreshold = Math.max(1, Math.min(4,
    baseLowDiceThreshold - Math.max(0, Math.sign(behavior.risk))));
  return { carryMinimum, bankThreshold, lowDiceThreshold } as const;
}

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
  carryRollRequired: boolean;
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
    humanPlayerIdentities?: readonly HumanPlayerIdentity[];
    aiPlayers?: readonly AiSeatConfiguration[];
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
  const generated = humanPlayerCount === 0 ? [] : generatePlayerIdentities(humanPlayerCount, () => 0);
  const humanIdentities = Array.from({ length: humanPlayerCount }, (_, index) => validateHumanPlayerIdentity(
    options.humanPlayerIdentities?.[index]
      ?? { ...generated[index]!, displayName: options.humanPlayerNames?.[index]?.trim() || generated[index]!.displayName },
  ));
  const humanNames = humanIdentities.map(({ displayName }) => displayName);
  if (new Set(humanNames).size !== humanNames.length) {
    throw new Error("Each human player must have a different Dickens character name");
  }
  const aiPlayers = options.mode === "offline"
    ? validateAiSeatConfigurations(options.aiPlayers, options.playerCount - humanPlayerCount)
    : [];

  const players = Array.from({ length: options.playerCount }, (_, index): HighRollerPlayer => {
    const number = index + 1;
    const kind: HighRollerPlayerKind = index < humanPlayerCount
      ? "human"
      : options.mode === "offline"
        ? "computer"
        : "invited";
    const ai = kind === "computer" ? aiPlayers[index - humanPlayerCount]! : null;
    return {
      id: index === 0 ? "local-player" : `${kind}-${number}`,
      name: options.mode === "offline"
        ? kind === "human" ? humanNames[index]! : getAiOpponent(ai!.opponentId)!.name
        : index === 0 ? "You" : `Invited player ${number}`,
      kind,
      aiOpponentId: ai?.opponentId ?? null,
      aiDifficulty: ai?.difficulty ?? null,
      avatarId: kind === "human" ? humanIdentities[index]!.avatarId : null,
      avatarBackground: kind === "human" ? humanIdentities[index]!.avatarBackground : null,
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
    carryRollRequired: false,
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

/** Stable key for exactly one visible computer decision, including extra actions in the same turn. */
export function highRollerComputerActionKey(state: HighRollerGameState): string {
  const player = currentHighRollerPlayer(state);
  if (state.status !== "playing" || player.kind !== "computer") return "";
  return JSON.stringify({
    turn: state.turnNumber,
    player: player.id,
    score: state.turnScore,
    carryRollRequired: state.carryRollRequired,
    bust: state.pendingBust,
    carry: state.carryOffer,
    tiles: state.tiles.map(({ id, value, kept, selected }) => [id, value, kept, selected]),
  });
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
    carryRollRequired: false,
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
    return { ...state, carryOffer: null, carryRollRequired: false, tiles: blankTiles(), turnScore: 0, turnRolls: [], turnKeeps: [], message: null, pendingBust: false };
  }
  return {
    ...state,
    carryOffer: null,
    carryRollRequired: true,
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
      carryRollRequired: false,
      pendingBust: true,
      message: "Busted!",
    };
  }
  return { ...state, tiles, turnRolls, carryRollRequired: false, message: null };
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
  if (state.carryRollRequired) {
    return { ...state, message: "Roll at least one die before banking carried points." };
  }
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
  if (state.status !== "playing" || player.id !== playerId || state.pendingBust || state.carryOffer != null || state.carryRollRequired || state.turnScore <= 0) return false;
  if (state.tiles.some((tile) => !tile.kept && tile.value != null)) return false;
  return player.score > 0 || state.turnScore >= HIGH_ROLLER_RULES.entryScore;
}

export function finishHighRollerBust(state: HighRollerGameState, playerId: string): HighRollerGameState {
  if (!state.pendingBust || currentHighRollerPlayer(state).id !== playerId) return state;
  return advanceTurn(state, "Busted!");
}

/**
 * Advances one deterministic computer decision without any UI timing. Keeping
 * this policy in the engine lets native/web clients render the same decisions
 * and gives simulations a stable way to exercise complete games.
 */
export function advanceHighRollerComputer(
  state: HighRollerGameState,
  random: () => number = Math.random,
): HighRollerComputerStep {
  if (state.status !== "playing") return { state, review: null, action: "ignored" };
  const computer = currentHighRollerPlayer(state);
  if (computer.kind !== "computer") return { state, review: null, action: "ignored" };
  if (state.pendingBust) {
    return {
      state: finishHighRollerBust(state, computer.id),
      review: {
        playerName: computer.name,
        result: "Busted!",
        sessionScore: state.turnScore,
        rolls: state.turnRolls,
        keeps: state.turnKeeps,
      },
      action: "bust",
    };
  }
  if (state.carryOffer) {
    const canFinish = computer.score + state.carryOffer.score <= state.targetScore;
    const remainingDice = state.carryOffer.tiles.filter((tile) => !tile.kept).length;
    const { carryMinimum } = highRollerAiRiskPolicy(computer.aiDifficulty!, computer.aiOpponentId!);
    const acceptCarry = computer.score > 0 && canFinish && remainingDice >= carryMinimum;
    return {
      state: chooseHighRollerCarry(state, computer.id, acceptCarry),
      review: null,
      action: "carry",
    };
  }
  const remainingToTarget = state.targetScore - computer.score - state.turnScore;
  const blank = state.tiles.find((tile) => !tile.kept && tile.value == null);
  if (blank) {
    const remainingDice = state.tiles.filter((tile) => !tile.kept).length;
    const { bankThreshold, lowDiceThreshold } = highRollerAiRiskPolicy(computer.aiDifficulty!, computer.aiOpponentId!);
    if ((state.turnScore >= bankThreshold || remainingDice <= lowDiceThreshold || remainingToTarget === 0)
      && canBankHighRollerTurn(state, computer.id)) {
      return {
        state: bankHighRollerTurn(state, computer.id),
        review: {
          playerName: computer.name,
          result: `Banked ${state.turnScore} points.`,
          sessionScore: state.turnScore,
          rolls: state.turnRolls,
          keeps: state.turnKeeps,
        },
        action: "bank",
      };
    }
    return {
      state: revealHighRollerTile(state, computer.id, blank.id, random),
      review: null,
      action: "reveal",
    };
  }
  // If every scoring choice would exceed the exact target, keep the best one
  // anyway so the normal over-target rule records a bust instead of stalling.
  const best = bestHighRollerSelection(state.tiles, remainingToTarget)
    ?? bestHighRollerSelection(state.tiles);
  if (!best) return { state, review: null, action: "ignored" };
  let next = state;
  for (const tileId of best.tileIds) next = toggleHighRollerTile(next, computer.id, tileId);
  return {
    state: keepHighRollerTiles(next, computer.id),
    review: null,
    action: "keep",
  };
}

function seededHighRollerRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export type HighRollerSimulationResult = {
  state: HighRollerGameState;
  decisions: number;
  turns: number;
  banks: number;
  busts: number;
};

/** Runs a reproducible all-computer Busted game for balance and regression checks. */
export function simulateHighRollerGame(options: {
  seed: number;
  length: HighRollerLength;
  playerCount: number;
  difficulties?: readonly AiDifficulty[];
  opponentIds?: readonly AiOpponentId[];
  decisionLimit?: number;
}): HighRollerSimulationResult {
  const random = seededHighRollerRandom(options.seed);
  let state = createHighRollerGame({
    mode: "offline",
    length: options.length,
    playerCount: options.playerCount,
    humanPlayerCount: 1,
  }, random);
  if (options.difficulties && options.difficulties.length !== state.players.length) {
    throw new Error("Busted simulation difficulty count must match the player count");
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
  let banks = 0;
  let busts = 0;
  while (state.status === "playing" && decisions < decisionLimit) {
    const step = advanceHighRollerComputer(state, random);
    if (step.action === "ignored") throw new Error("Busted simulation reached a non-progressing computer decision");
    if (step.action === "bank") banks += 1;
    if (step.action === "bust") busts += 1;
    state = step.state;
    decisions += 1;
  }
  if (state.status !== "finished") {
    throw new Error(`Busted simulation exceeded ${decisionLimit} decisions`);
  }
  return { state, decisions, turns: state.turnNumber, banks, busts };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isFace(value: unknown): value is HighRollerFace {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= 6;
}

function validateFaceGroups(value: unknown): HighRollerFace[][] {
  if (!Array.isArray(value) || value.some((group) => !Array.isArray(group) || group.some((face) => !isFace(face)))) {
    throw new Error("Saved Busted game contains invalid roll history");
  }
  return value as HighRollerFace[][];
}

function validateTiles(value: unknown): HighRollerTile[] {
  if (!Array.isArray(value) || value.length !== HIGH_ROLLER_RULES.tileCount) {
    throw new Error("Saved Busted game contains an invalid tile rack");
  }
  const tiles = value.map((candidate): HighRollerTile => {
    if (!isRecord(candidate)
      || !Number.isInteger(candidate.id) || (candidate.id as number) < 0 || (candidate.id as number) >= HIGH_ROLLER_RULES.tileCount
      || !(candidate.value === null || isFace(candidate.value))
      || typeof candidate.kept !== "boolean"
      || typeof candidate.selected !== "boolean") {
      throw new Error("Saved Busted game contains an invalid tile");
    }
    return {
      id: candidate.id as number,
      value: candidate.value as HighRollerFace | null,
      kept: candidate.kept,
      selected: candidate.selected,
    };
  });
  if (new Set(tiles.map(({ id }) => id)).size !== HIGH_ROLLER_RULES.tileCount) {
    throw new Error("Saved Busted game contains duplicate tile positions");
  }
  return tiles.sort((left, right) => left.id - right.id);
}

function validateTurnSummary(value: unknown): HighRollerTurnSummary | null {
  if (value === null) return null;
  if (!isRecord(value)
    || typeof value.playerName !== "string"
    || typeof value.result !== "string"
    || !Number.isInteger(value.sessionScore) || (value.sessionScore as number) < 0) {
    throw new Error("Saved Busted game contains an invalid turn summary");
  }
  return {
    playerName: value.playerName,
    result: value.result,
    sessionScore: value.sessionScore as number,
    rolls: validateFaceGroups(value.rolls),
    keeps: validateFaceGroups(value.keeps),
  };
}

/** Strict read boundary used by the shared current-generation save store. */
export function validateHighRollerGameState(value: unknown): HighRollerGameState {
  value = migrateHighRollerGameState(value);
  if (!isRecord(value)
    || value.rulesVersion !== HIGH_ROLLER_RULES.version
    || (value.mode !== "offline" && value.mode !== "online")
    || (value.length !== "fast" && value.length !== "normal" && value.length !== "extended")
    || value.targetScore !== HIGH_ROLLER_RULES.targets[value.length]
    || !Array.isArray(value.players)
    || value.players.length < HIGH_ROLLER_RULES.minimumPlayers
    || value.players.length > HIGH_ROLLER_RULES.maximumPlayers
    || !Array.isArray(value.turnOrder)
    || !Number.isInteger(value.currentTurnIndex)
    || !Number.isInteger(value.turnNumber) || (value.turnNumber as number) < 1
    || !Number.isInteger(value.turnScore) || (value.turnScore as number) < 0
    || (value.status !== "playing" && value.status !== "finished")
    || typeof value.pendingBust !== "boolean"
    || typeof value.carryRollRequired !== "boolean"
    || !(value.message === null || typeof value.message === "string")) {
    throw new Error("Saved Busted game is incompatible or invalid");
  }
  const players = value.players.map((candidate): HighRollerPlayer => {
    if (!isRecord(candidate)
      || typeof candidate.id !== "string" || !candidate.id
      || typeof candidate.name !== "string" || !candidate.name
      || (candidate.kind !== "human" && candidate.kind !== "computer" && candidate.kind !== "invited")
      || !(candidate.aiOpponentId === null || typeof candidate.aiOpponentId === "string")
      || !(candidate.aiDifficulty === null || typeof candidate.aiDifficulty === "string")
      || !Number.isInteger(candidate.score) || (candidate.score as number) < 0 || (candidate.score as number) > (value.targetScore as number)) {
      throw new Error("Saved Busted game contains an invalid player");
    }
    const opponent = candidate.kind === "computer" && typeof candidate.aiOpponentId === "string"
      ? getAiOpponent(candidate.aiOpponentId as AiOpponentId)
      : undefined;
    if (candidate.kind === "computer"
      ? !opponent || candidate.name !== opponent.name || !isAiDifficulty(candidate.aiDifficulty)
      : candidate.aiOpponentId !== null || candidate.aiDifficulty !== null) {
      throw new Error("Saved Busted game contains invalid computer configuration");
    }
    const fallbackIdentity = candidate.kind === "human" ? identityForDickensName(candidate.name) : null;
    const avatarId = candidate.kind === "human"
      ? (typeof candidate.avatarId === "string" && isPlayerAvatarId(candidate.avatarId) ? candidate.avatarId : fallbackIdentity?.avatarId)
      : null;
    const avatarBackground = candidate.kind === "human"
      ? (typeof candidate.avatarBackground === "string" && isPlayerAvatarBackground(candidate.avatarBackground) ? candidate.avatarBackground : fallbackIdentity?.avatarBackground)
      : null;
    if (candidate.kind === "human" && (!avatarId || !avatarBackground)) throw new Error("Saved Busted game contains an invalid player identity");
    return {
      id: candidate.id,
      name: candidate.name,
      kind: candidate.kind,
      aiOpponentId: candidate.aiOpponentId as AiOpponentId | null,
      aiDifficulty: candidate.aiDifficulty as AiDifficulty | null,
      avatarId: avatarId ?? null,
      avatarBackground: avatarBackground ?? null,
      score: candidate.score as number,
    };
  });
  const playerIds = players.map(({ id }) => id);
  if (new Set(playerIds).size !== players.length
    || new Set(players.filter(({ kind }) => kind === "computer").map(({ aiOpponentId }) => aiOpponentId)).size !== players.filter(({ kind }) => kind === "computer").length
    || value.turnOrder.length !== players.length
    || new Set(value.turnOrder).size !== players.length
    || !value.turnOrder.every((id) => typeof id === "string" && playerIds.includes(id))
    || (value.currentTurnIndex as number) < 0 || (value.currentTurnIndex as number) >= players.length) {
    throw new Error("Saved Busted game has an invalid turn order");
  }
  let carryOffer: HighRollerCarryOffer | null = null;
  if (value.carryOffer !== null) {
    if (!isRecord(value.carryOffer)
      || typeof value.carryOffer.fromPlayerName !== "string"
      || !Number.isInteger(value.carryOffer.score) || (value.carryOffer.score as number) <= 0) {
      throw new Error("Saved Busted game contains an invalid carry offer");
    }
    carryOffer = {
      fromPlayerName: value.carryOffer.fromPlayerName,
      score: value.carryOffer.score as number,
      tiles: validateTiles(value.carryOffer.tiles),
    };
  }
  const tiles = validateTiles(value.tiles);
  if (!(value.winnerId === null || (typeof value.winnerId === "string" && playerIds.includes(value.winnerId)))
    || (value.status === "finished") !== (value.winnerId !== null)
    || (value.winnerId !== null && players.find(({ id }) => id === value.winnerId)?.score !== value.targetScore)) {
    throw new Error("Saved Busted game has an inconsistent winner");
  }
  if (value.carryRollRequired
    && (value.status !== "playing"
      || carryOffer !== null
      || (value.turnScore as number) <= 0
      || !tiles.some((tile) => !tile.kept && tile.value === null))) {
    throw new Error("Saved Busted game has an inconsistent carry-over roll requirement");
  }
  return {
    rulesVersion: value.rulesVersion,
    mode: value.mode,
    length: value.length,
    targetScore: value.targetScore as number,
    players,
    turnOrder: value.turnOrder as string[],
    currentTurnIndex: value.currentTurnIndex as number,
    turnNumber: value.turnNumber as number,
    turnScore: value.turnScore as number,
    turnRolls: validateFaceGroups(value.turnRolls),
    turnKeeps: validateFaceGroups(value.turnKeeps),
    tiles,
    carryOffer,
    carryRollRequired: value.carryRollRequired,
    status: value.status,
    winnerId: value.winnerId as string | null,
    message: value.message,
    pendingBust: value.pendingBust,
    lastTurnSummary: validateTurnSummary(value.lastTurnSummary),
  };
}

/**
 * Draft 2 predates the shared AI-seat identity fields and the carry-roll flag.
 * A save with no points currently carried can be upgraded without guessing any
 * gameplay decision. Everything else continues to fail closed for recovery.
 */
function migrateHighRollerGameState(value: unknown): unknown {
  if (!isRecord(value) || value.rulesVersion !== "high-roller-draft-2") return value;
  if (value.turnScore !== 0 || value.carryOffer !== null || !Array.isArray(value.players)) return value;

  const usedOpponents = new Set<AiOpponentId>();
  const players = value.players.map((candidate) => {
    if (!isRecord(candidate) || typeof candidate.name !== "string" || typeof candidate.kind !== "string") return candidate;
    if (candidate.kind !== "computer") {
      return { ...candidate, aiOpponentId: null, aiDifficulty: null };
    }
    const opponent = AI_OPPONENTS.find(({ name, id }) => name === candidate.name && !usedOpponents.has(id));
    if (!opponent) return candidate;
    usedOpponents.add(opponent.id);
    return { ...candidate, aiOpponentId: opponent.id, aiDifficulty: "intermediate" };
  });

  return {
    ...value,
    rulesVersion: HIGH_ROLLER_RULES.version,
    players,
    carryRollRequired: false,
  };
}
