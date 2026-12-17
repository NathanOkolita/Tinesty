import { aiPreferenceKey, configuredAiSeats, defaultAiSeatConfigurations, getAiBehaviorProfile, getAiOpponent, isAiDifficulty, validateAiSeatConfigurations, type AiDifficulty, type AiOpponentId, type AiSeatConfiguration } from "./aiRoster.ts";
import { generatePlayerIdentities, isPlayerAvatarBackground, isPlayerAvatarId, validateHumanPlayerIdentity, type HumanPlayerIdentity, type PlayerAvatarBackgroundId, type PlayerAvatarId } from "./playerIdentities.ts";

export const RUN_DOWN_RULES = {
  version: "run-down-local-3",
  minimumPlayers: 2,
  maximumPlayers: 4,
  faceDownCount: 3,
  setupHandCount: 8,
  faceUpCount: 3,
  retainedHandCount: 5,
  drawToCount: 5,
} as const;

export const RUN_DOWN_COLORS = ["violet", "cyan", "amber", "rose"] as const;
export const RUN_DOWN_RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;

export type RunDownColor = (typeof RUN_DOWN_COLORS)[number];
export type RunDownRank = (typeof RUN_DOWN_RANKS)[number];
export type RunDownPlayerKind = "human" | "computer";
export type RunDownDifficulty = AiDifficulty;
export type RunDownStage = "hand" | "face-up" | "face-down" | "finished";

export type RunDownTile = Readonly<{
  id: string;
  deck: 1 | 2;
  color: RunDownColor;
  rank: RunDownRank;
}>;

export type RunDownPlayer = {
  id: string;
  name: string;
  kind: RunDownPlayerKind;
  aiOpponentId: AiOpponentId | null;
  aiDifficulty: RunDownDifficulty | null;
  avatarId: PlayerAvatarId | null;
  avatarBackground: PlayerAvatarBackgroundId | null;
  setupCards: RunDownTile[];
  hand: RunDownTile[];
  faceUp: RunDownTile[];
  faceDown: RunDownTile[];
  setupConfirmed: boolean;
};

export type RunDownResult = Readonly<{
  playerId: string;
  playerName: string;
  remainingTiles: number;
  place: number;
}>;

export type RunDownEvent = Readonly<{
  turn: number;
  playerId: string;
  message: string;
}>;

export type RunDownGameState = {
  rulesVersion: string;
  status: "setup" | "playing" | "finished";
  players: RunDownPlayer[];
  turnOrder: string[];
  currentTurnIndex: number;
  starterIndex: number;
  turnNumber: number;
  drawPile: RunDownTile[];
  pile: RunDownTile[];
  cleared: RunDownTile[];
  winnerId: string | null;
  results: RunDownResult[];
  message: string;
  events: RunDownEvent[];
};

const ORDINARY_STRENGTH: Readonly<Record<Exclude<RunDownRank, "2" | "10">, number>> = {
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
};

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

export function createRunDownTiles(): RunDownTile[] {
  return ([1, 2] as const).flatMap((deck) =>
    RUN_DOWN_COLORS.flatMap((color) =>
      RUN_DOWN_RANKS.map((rank) => ({
        id: `${deck}-${color}-${rank}`,
        deck,
        color,
        rank,
      })),
    ),
  );
}

export function runDownPlayerStage(player: RunDownPlayer, drawPileCount: number): RunDownStage {
  if (player.hand.length > 0 || drawPileCount > 0) return "hand";
  if (player.faceUp.length > 0) return "face-up";
  if (player.faceDown.length > 0) return "face-down";
  return "finished";
}

function currentPlayer(state: RunDownGameState): RunDownPlayer {
  const id = state.turnOrder[state.currentTurnIndex]!;
  return state.players.find((player) => player.id === id)!;
}

export function currentRunDownPlayer(state: RunDownGameState): RunDownPlayer {
  return currentPlayer(state);
}

/**
 * Identifies one computer decision, including extra plays that intentionally
 * keep the same player and turn number after a 2 or pile clear.
 */
export function runDownComputerActionKey(state: RunDownGameState): string {
  if (state.status !== "playing") return "";
  const player = currentPlayer(state);
  const tileIds = (tiles: readonly RunDownTile[]) => tiles.map(({ id }) => id).join(",");
  return [
    state.rulesVersion,
    state.turnNumber,
    player.id,
    tileIds(state.drawPile),
    tileIds(state.pile),
    tileIds(state.cleared),
    tileIds(player.hand),
    tileIds(player.faceUp),
    tileIds(player.faceDown),
  ].join(":");
}

function drawToFive(player: RunDownPlayer, drawPile: RunDownTile[]) {
  const needed = Math.max(0, RUN_DOWN_RULES.drawToCount - player.hand.length);
  if (needed === 0 || drawPile.length === 0) return;
  player.hand.push(...drawPile.splice(0, needed));
}

function playerTileCount(player: RunDownPlayer): number {
  return player.hand.length + player.faceUp.length + player.faceDown.length;
}

function finalResults(players: readonly RunDownPlayer[], winnerId: string): RunDownResult[] {
  const winner = players.find((player) => player.id === winnerId)!;
  const remaining = players
    .filter((player) => player.id !== winnerId)
    .map((player) => ({ player, count: playerTileCount(player) }))
    .sort((left, right) => left.count - right.count || left.player.name.localeCompare(right.player.name));
  let previousCount = -1;
  let previousPlace = 1;
  return [
    { playerId: winner.id, playerName: winner.name, remainingTiles: 0, place: 1 },
    ...remaining.map(({ player, count }, index) => {
      const place = count === previousCount ? previousPlace : index + 2;
      previousCount = count;
      previousPlace = place;
      return { playerId: player.id, playerName: player.name, remainingTiles: count, place };
    }),
  ];
}

function addEvent(state: RunDownGameState, playerId: string, message: string): RunDownEvent[] {
  return [...state.events, { turn: state.turnNumber, playerId, message }].slice(-100);
}

function finishIfOut(state: RunDownGameState, playerId: string): RunDownGameState | null {
  const player = state.players.find((candidate) => candidate.id === playerId)!;
  if (state.drawPile.length > 0 || playerTileCount(player) > 0) return null;
  const message = `${player.name} ran down every tile and wins!`;
  return {
    ...state,
    status: "finished",
    winnerId: playerId,
    results: finalResults(state.players, playerId),
    message,
    events: addEvent(state, playerId, message),
  };
}

function advanceTurn(state: RunDownGameState, message: string): RunDownGameState {
  const player = currentPlayer(state);
  const nextIndex = (state.currentTurnIndex + 1) % state.turnOrder.length;
  return {
    ...state,
    currentTurnIndex: nextIndex,
    turnNumber: state.turnNumber + 1,
    message,
    events: addEvent(state, player.id, message),
  };
}

export function createRunDownGame(
  options: {
    playerCount: number;
    humanPlayerCount?: number;
    humanPlayerNames?: readonly string[];
    humanPlayerIdentities?: readonly HumanPlayerIdentity[];
    aiPlayers?: readonly AiSeatConfiguration[];
  },
  random: () => number = Math.random,
): RunDownGameState {
  if (!Number.isInteger(options.playerCount)
    || options.playerCount < RUN_DOWN_RULES.minimumPlayers
    || options.playerCount > RUN_DOWN_RULES.maximumPlayers) {
    throw new Error("Run Down requires two to four players");
  }
  const humanCount = options.humanPlayerCount ?? 1;
  if (!Number.isInteger(humanCount) || humanCount < 0 || humanCount > options.playerCount) {
    throw new Error("Human player count must fit within the selected seats");
  }
  const generated = humanCount === 0 ? [] : generatePlayerIdentities(humanCount, () => 0);
  const humanIdentities = Array.from({ length: humanCount }, (_, index) => validateHumanPlayerIdentity(
    options.humanPlayerIdentities?.[index]
      ?? { ...generated[index]!, displayName: options.humanPlayerNames?.[index]?.trim() || generated[index]!.displayName },
  ));
  const humanPlayerNames = humanIdentities.map(({ displayName }) => displayName);
  if (new Set(humanPlayerNames).size !== humanPlayerNames.length) {
    throw new Error("Human players must use different Dickens character names");
  }
  const aiPlayers = validateAiSeatConfigurations(options.aiPlayers, options.playerCount - humanCount);

  const deck = shuffled(createRunDownTiles(), random);
  const players: RunDownPlayer[] = Array.from({ length: options.playerCount }, (_, index) => {
    const kind: RunDownPlayerKind = index < humanCount ? "human" : "computer";
    const ai = kind === "computer" ? aiPlayers[index - humanCount]! : null;
    return {
      id: kind === "human" ? `local-${index + 1}` : `computer-${index + 1}`,
      name: kind === "human" ? humanPlayerNames[index]! : getAiOpponent(ai!.opponentId)!.name,
      kind,
      aiOpponentId: ai?.opponentId ?? null,
      aiDifficulty: ai?.difficulty ?? null,
      avatarId: kind === "human" ? humanIdentities[index]!.avatarId : null,
      avatarBackground: kind === "human" ? humanIdentities[index]!.avatarBackground : null,
      setupCards: [],
      hand: [],
      faceUp: [],
      faceDown: [],
      setupConfirmed: false,
    };
  });

  for (const player of players) {
    player.faceDown = deck.splice(0, RUN_DOWN_RULES.faceDownCount);
    player.setupCards = deck.splice(0, RUN_DOWN_RULES.setupHandCount);
  }

  const starterIndex = Math.min(players.length - 1, Math.floor(random() * players.length));
  const state: RunDownGameState = {
    rulesVersion: RUN_DOWN_RULES.version,
    status: "setup",
    players,
    turnOrder: players.map((player) => player.id),
    currentTurnIndex: starterIndex,
    starterIndex,
    turnNumber: 1,
    drawPile: deck,
    pile: [],
    cleared: [],
    winnerId: null,
    results: [],
    message: "Each player privately chooses three face-up tiles.",
    events: [],
  };
  return confirmComputerRunDownSetups(state);
}

function computerFaceUpChoice(
  cards: readonly RunDownTile[],
  difficulty: RunDownDifficulty,
  opponentId: AiOpponentId,
): string[] {
  const behavior = getAiBehaviorProfile(opponentId);
  const score = (tile: RunDownTile) => difficulty === "expert" && (tile.rank === "2" || tile.rank === "10")
    ? 100 + behavior.conservation * 4 - behavior.risk * 2
    : tile.rank === "2"
      ? 2 + behavior.conservation * 2
      : tile.rank === "10"
        ? 10 + behavior.conservation * 2
        : ORDINARY_STRENGTH[tile.rank] + behavior.planning - behavior.pace;
  return [...cards]
    .sort((left, right) => {
      const strategy = difficulty === "beginner"
        ? score(left) - score(right)
        : difficulty === "intermediate"
          ? Math.abs(score(left) - 8) - Math.abs(score(right) - 8)
          : score(right) - score(left);
      return strategy || left.id.localeCompare(right.id);
    })
    .slice(0, RUN_DOWN_RULES.faceUpCount)
    .map((tile) => tile.id);
}

function confirmComputerRunDownSetups(state: RunDownGameState): RunDownGameState {
  let next = state;
  for (const player of next.players) {
    if (player.kind === "computer" && !player.setupConfirmed) {
      next = confirmRunDownFaceUp(
        next,
        player.id,
        computerFaceUpChoice(player.setupCards, player.aiDifficulty!, player.aiOpponentId!),
      );
    }
  }
  return next;
}

export function confirmRunDownFaceUp(
  state: RunDownGameState,
  playerId: string,
  tileIds: readonly string[],
): RunDownGameState {
  if (state.status !== "setup") return state;
  const player = state.players.find((candidate) => candidate.id === playerId);
  if (!player || player.setupConfirmed) return state;
  if (tileIds.length !== RUN_DOWN_RULES.faceUpCount || new Set(tileIds).size !== tileIds.length) {
    throw new Error("Choose exactly three different face-up tiles");
  }
  if (!tileIds.every((id) => player.setupCards.some((tile) => tile.id === id))) {
    throw new Error("Face-up choices must come from that player's setup hand");
  }

  const selected = new Set(tileIds);
  const players = state.players.map((candidate) => candidate.id !== playerId ? candidate : {
    ...candidate,
    faceUp: candidate.setupCards.filter((tile) => selected.has(tile.id)),
    hand: candidate.setupCards.filter((tile) => !selected.has(tile.id)),
    setupCards: [],
    setupConfirmed: true,
  });
  const ready = players.every((candidate) => candidate.setupConfirmed);
  return {
    ...state,
    players,
    status: ready ? "playing" : "setup",
    message: ready
      ? `${players[state.starterIndex]!.name} starts.`
      : "Face-up tiles saved privately. Pass to the next player.",
  };
}

function ordinaryStrength(rank: RunDownRank): number | null {
  return rank === "2" || rank === "10" ? null : ORDINARY_STRENGTH[rank];
}

export function isRunDownRankPlayable(rank: RunDownRank, pile: readonly RunDownTile[]): boolean {
  if (rank === "2" || rank === "10" || pile.length === 0) return true;
  const top = pile[pile.length - 1]!.rank;
  if (top === "2") return true;
  const rankStrength = ordinaryStrength(rank);
  const topStrength = ordinaryStrength(top);
  return rankStrength != null && topStrength != null && rankStrength >= topStrength;
}

function stageTiles(player: RunDownPlayer, drawPileCount: number): RunDownTile[] {
  const stage = runDownPlayerStage(player, drawPileCount);
  if (stage === "hand") return player.hand;
  if (stage === "face-up") return player.faceUp;
  if (stage === "face-down") return player.faceDown;
  return [];
}

export function legalRunDownTileIds(state: RunDownGameState, playerId: string): string[] {
  if (state.status !== "playing" || currentPlayer(state).id !== playerId) return [];
  const player = currentPlayer(state);
  const stage = runDownPlayerStage(player, state.drawPile.length);
  const tiles = stageTiles(player, state.drawPile.length);
  if (stage === "face-down") return tiles.map((tile) => tile.id);
  return tiles.filter((tile) => isRunDownRankPlayable(tile.rank, state.pile)).map((tile) => tile.id);
}

export function mustPickUpRunDownPile(state: RunDownGameState, playerId: string): boolean {
  if (state.status !== "playing" || currentPlayer(state).id !== playerId || state.pile.length === 0) return false;
  const stage = runDownPlayerStage(currentPlayer(state), state.drawPile.length);
  return stage !== "face-down" && legalRunDownTileIds(state, playerId).length === 0;
}

function topConsecutiveCount(pile: readonly RunDownTile[]): number {
  if (pile.length === 0) return 0;
  const rank = pile[pile.length - 1]!.rank;
  let count = 0;
  for (let index = pile.length - 1; index >= 0 && pile[index]!.rank === rank; index -= 1) count += 1;
  return count;
}

export function playRunDownTiles(
  state: RunDownGameState,
  playerId: string,
  tileIds: readonly string[],
): RunDownGameState {
  if (state.status !== "playing" || currentPlayer(state).id !== playerId) return state;
  const player = currentPlayer(state);
  const stage = runDownPlayerStage(player, state.drawPile.length);
  if (tileIds.length === 0 || (stage === "face-down" && tileIds.length !== 1)) {
    throw new Error(stage === "face-down" ? "Choose one face-down tile" : "Choose at least one matching tile");
  }
  const available = stageTiles(player, state.drawPile.length);
  const chosen = tileIds.map((id) => available.find((tile) => tile.id === id));
  if (chosen.some((tile) => !tile) || new Set(tileIds).size !== tileIds.length) {
    throw new Error("Selected tiles must be available in the current stage");
  }
  const tiles = chosen as RunDownTile[];
  if (new Set(tiles.map((tile) => tile.rank)).size !== 1) {
    throw new Error("Every tile in a play must have the same value");
  }
  const rank = tiles[0]!.rank;
  const legal = isRunDownRankPlayable(rank, state.pile);
  const players = state.players.map((candidate) => {
    if (candidate.id !== playerId) return candidate;
    const selected = new Set(tileIds);
    return {
      ...candidate,
      hand: stage === "hand" ? candidate.hand.filter((tile) => !selected.has(tile.id)) : candidate.hand,
      faceUp: stage === "face-up" ? candidate.faceUp.filter((tile) => !selected.has(tile.id)) : candidate.faceUp,
      faceDown: stage === "face-down" ? candidate.faceDown.filter((tile) => !selected.has(tile.id)) : candidate.faceDown,
    };
  });
  const next: RunDownGameState = { ...state, players };

  if (!legal) {
    const recipient = next.players.find((candidate) => candidate.id === playerId)!;
    recipient.hand.push(...next.pile, ...tiles);
    next.pile = [];
    drawToFive(recipient, next.drawPile);
    return advanceTurn(next, `${recipient.name} revealed ${rank}, could not play it, and picked up the pile.`);
  }

  next.pile = [...next.pile, ...tiles];
  const clears = rank === "10" || topConsecutiveCount(next.pile) >= 4;
  const extraTurn = rank === "2" || clears;
  if (clears) {
    next.cleared = [...next.cleared, ...next.pile];
    next.pile = [];
  }

  const active = next.players.find((candidate) => candidate.id === playerId)!;
  if (extraTurn && active.hand.length === 0 && next.drawPile.length > 0) drawToFive(active, next.drawPile);
  const finished = finishIfOut(next, playerId);
  if (finished) return finished;

  const action = clears
    ? `${active.name} cleared the pile and plays again.`
    : rank === "2"
      ? `${active.name} reset the pile and plays again.`
      : `${active.name} played ${tiles.length} ${rank}${tiles.length > 1 ? "s" : ""}.`;
  if (extraTurn) {
    return { ...next, message: action, events: addEvent(next, playerId, action) };
  }

  drawToFive(active, next.drawPile);
  return advanceTurn(next, action);
}

export function pickUpRunDownPile(state: RunDownGameState, playerId: string): RunDownGameState {
  if (!mustPickUpRunDownPile(state, playerId)) return state;
  const next: RunDownGameState = {
    ...state,
    players: state.players.map((player) => ({ ...player, hand: [...player.hand] })),
    drawPile: [...state.drawPile],
    pile: [],
  };
  const player = next.players.find((candidate) => candidate.id === playerId)!;
  player.hand.push(...state.pile);
  drawToFive(player, next.drawPile);
  return advanceTurn(next, `${player.name} picked up ${state.pile.length} pile tiles.`);
}

export function playRunDownComputerAction(state: RunDownGameState): RunDownGameState {
  const player = currentPlayer(state);
  if (state.status !== "playing" || player.kind !== "computer") return state;
  if (mustPickUpRunDownPile(state, player.id)) return pickUpRunDownPile(state, player.id);
  const stage = runDownPlayerStage(player, state.drawPile.length);
  const legalIds = legalRunDownTileIds(state, player.id);
  if (legalIds.length === 0) return state;
  if (stage === "face-down") return playRunDownTiles(state, player.id, [legalIds[0]!]);
  const legalTiles = stageTiles(player, state.drawPile.length).filter((tile) => legalIds.includes(tile.id));
  const grouped = new Map<RunDownRank, RunDownTile[]>();
  for (const tile of legalTiles) grouped.set(tile.rank, [...(grouped.get(tile.rank) ?? []), tile]);
  const choices = [...grouped.entries()];
  const rankScore = (rank: RunDownRank) => ordinaryStrength(rank) ?? (rank === "2" ? 15 : 16);
  const behavior = getAiBehaviorProfile(player.aiOpponentId!);
  const rankedChoices = [...choices].sort(([left, leftTiles], [right, rightTiles]) => {
    const priority = (rank: RunDownRank, count: number) => {
      const special = rank === "2" || rank === "10";
      const difficultyConservation = player.aiDifficulty === "expert" ? 5 : player.aiDifficulty === "intermediate" ? 2 : -2;
      return (special ? 100 : rankScore(rank))
        + (special ? difficultyConservation + behavior.conservation * 3 - behavior.risk * 2 : -behavior.pace)
        - count * (behavior.opportunism + 1);
    };
    return priority(left, leftTiles.length) - priority(right, rightTiles.length)
      || aiPreferenceKey(left, behavior.preference) - aiPreferenceKey(right, behavior.preference);
  });
  const selectedRank = rankedChoices[0]![0];
  const selectedTiles = grouped.get(selectedRank)!;
  return playRunDownTiles(
    state,
    player.id,
    selectedTiles.map((tile) => tile.id),
  );
}

function seededRandom(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 0x1_0000_0000;
  };
}

export type RunDownSimulationResult = Readonly<{
  seed: number;
  playerCount: number;
  difficulty: RunDownDifficulty;
  finished: boolean;
  turns: number;
  actions: number;
  winnerId: string | null;
}>;

export type RunDownMixedSimulationResult = Readonly<{
  seed: number;
  difficulties: readonly RunDownDifficulty[];
  finished: boolean;
  turns: number;
  actions: number;
  winnerId: string | null;
  results: readonly Readonly<{ difficulty: RunDownDifficulty; opponentId: AiOpponentId; place: number }>[];
}>;

export function simulateRunDownMixedGame(options: {
  seed: number;
  difficulties: readonly RunDownDifficulty[];
  opponentIds?: readonly AiOpponentId[];
  maximumActions?: number;
}): RunDownMixedSimulationResult {
  if (options.difficulties.length < RUN_DOWN_RULES.minimumPlayers
    || options.difficulties.length > RUN_DOWN_RULES.maximumPlayers
    || options.difficulties.some((difficulty) => !isAiDifficulty(difficulty))) {
    throw new Error("Run Down mixed simulation requires two to four valid difficulty seats");
  }
  const aiPlayers = configuredAiSeats(options.difficulties.length, {
    opponentIds: options.opponentIds,
    difficulties: options.difficulties,
  });
  let state = createRunDownGame({
    playerCount: options.difficulties.length,
    humanPlayerCount: 0,
    aiPlayers,
  }, seededRandom(options.seed));
  const maximumActions = options.maximumActions ?? 10_000;
  let actions = 0;
  while (state.status === "playing" && actions < maximumActions) {
    state = playRunDownComputerAction(state);
    actions += 1;
  }
  return {
    seed: options.seed,
    difficulties: [...options.difficulties],
    finished: state.status === "finished",
    turns: state.turnNumber,
    actions,
    winnerId: state.winnerId,
    results: state.results.map((result) => ({
      difficulty: state.players.find(({ id }) => id === result.playerId)!.aiDifficulty!,
      opponentId: state.players.find(({ id }) => id === result.playerId)!.aiOpponentId!,
      place: result.place,
    })),
  };
}

export function simulateRunDownGame(options: {
  seed: number;
  playerCount: number;
  difficulty?: RunDownDifficulty;
  maximumActions?: number;
}): RunDownSimulationResult {
  const difficulty = options.difficulty ?? "intermediate";
  const mixed = simulateRunDownMixedGame({
    seed: options.seed,
    difficulties: Array.from({ length: options.playerCount }, () => difficulty),
    maximumActions: options.maximumActions,
  });
  return {
    seed: options.seed,
    playerCount: options.playerCount,
    difficulty,
    finished: mixed.finished,
    turns: mixed.turns,
    actions: mixed.actions,
    winnerId: mixed.winnerId,
  };
}

export function runDownTileConservation(state: RunDownGameState): number {
  return state.drawPile.length
    + state.pile.length
    + state.cleared.length
    + state.players.reduce((total, player) => total
      + player.setupCards.length
      + player.hand.length
      + player.faceUp.length
      + player.faceDown.length, 0);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validateRunDownTile(value: unknown): RunDownTile {
  if (!isRecord(value)
    || (value.deck !== 1 && value.deck !== 2)
    || !RUN_DOWN_COLORS.includes(value.color as RunDownColor)
    || !RUN_DOWN_RANKS.includes(value.rank as RunDownRank)
    || typeof value.id !== "string"
    || value.id !== `${value.deck}-${value.color}-${value.rank}`) {
    throw new Error("Saved Run Down game contains an invalid tile");
  }
  return value as unknown as RunDownTile;
}

function validateTileList(value: unknown): RunDownTile[] {
  if (!Array.isArray(value)) throw new Error("Saved Run Down game contains an invalid tile collection");
  return value.map(validateRunDownTile);
}

/**
 * Strict persistence boundary for local saves. Invalid or older state is
 * rejected without mutating the stored record so a future recovery path can
 * still inspect it.
 */
export function validateRunDownGameState(value: unknown): RunDownGameState {
  if (!isRecord(value)
    || value.rulesVersion !== RUN_DOWN_RULES.version
    || (value.status !== "setup" && value.status !== "playing" && value.status !== "finished")
    || !Array.isArray(value.players)
    || value.players.length < RUN_DOWN_RULES.minimumPlayers
    || value.players.length > RUN_DOWN_RULES.maximumPlayers
    || !Array.isArray(value.turnOrder)
    || !Number.isInteger(value.currentTurnIndex)
    || !Number.isInteger(value.starterIndex)
    || !Number.isInteger(value.turnNumber)
    || (value.turnNumber as number) < 1
    || typeof value.message !== "string"
    || !Array.isArray(value.results)
    || !Array.isArray(value.events)) {
    throw new Error("Saved Run Down game is incompatible or invalid");
  }

  const players = value.players.map((candidate): RunDownPlayer => {
    if (!isRecord(candidate)
      || typeof candidate.id !== "string" || !candidate.id
      || typeof candidate.name !== "string" || !candidate.name
      || (candidate.kind !== "human" && candidate.kind !== "computer")
      || !((candidate.kind === "human" && candidate.aiOpponentId === null && candidate.aiDifficulty === null
          && typeof candidate.avatarId === "string" && isPlayerAvatarId(candidate.avatarId)
          && typeof candidate.avatarBackground === "string" && isPlayerAvatarBackground(candidate.avatarBackground))
        || (candidate.kind === "computer" && typeof candidate.aiOpponentId === "string"
          && getAiOpponent(candidate.aiOpponentId as AiOpponentId)
          && getAiOpponent(candidate.aiOpponentId as AiOpponentId)!.name === candidate.name
          && isAiDifficulty(candidate.aiDifficulty) && candidate.avatarId === null && candidate.avatarBackground === null))
      || typeof candidate.setupConfirmed !== "boolean") {
      throw new Error("Saved Run Down game contains an invalid player");
    }
    return {
      id: candidate.id,
      name: candidate.name,
      kind: candidate.kind,
      aiOpponentId: candidate.aiOpponentId as AiOpponentId | null,
      aiDifficulty: candidate.aiDifficulty as RunDownDifficulty | null,
      avatarId: candidate.avatarId as PlayerAvatarId | null,
      avatarBackground: candidate.avatarBackground as PlayerAvatarBackgroundId | null,
      setupCards: validateTileList(candidate.setupCards),
      hand: validateTileList(candidate.hand),
      faceUp: validateTileList(candidate.faceUp),
      faceDown: validateTileList(candidate.faceDown),
      setupConfirmed: candidate.setupConfirmed,
    };
  });
  const playerIds = players.map(({ id }) => id);
  if (new Set(playerIds).size !== playerIds.length
    || value.turnOrder.length !== playerIds.length
    || new Set(value.turnOrder).size !== playerIds.length
    || !value.turnOrder.every((id) => typeof id === "string" && playerIds.includes(id))
    || (value.currentTurnIndex as number) < 0
    || (value.currentTurnIndex as number) >= players.length
    || (value.starterIndex as number) < 0
    || (value.starterIndex as number) >= players.length
    || new Set(players.filter(({ kind }) => kind === "computer").map(({ aiOpponentId }) => aiOpponentId)).size
      !== players.filter(({ kind }) => kind === "computer").length) {
    throw new Error("Saved Run Down game has an invalid turn order");
  }

  const drawPile = validateTileList(value.drawPile);
  const pile = validateTileList(value.pile);
  const cleared = validateTileList(value.cleared);
  const allTiles = [
    ...drawPile,
    ...pile,
    ...cleared,
    ...players.flatMap((player) => [
      ...player.setupCards,
      ...player.hand,
      ...player.faceUp,
      ...player.faceDown,
    ]),
  ];
  if (allTiles.length !== createRunDownTiles().length
    || new Set(allTiles.map(({ id }) => id)).size !== allTiles.length) {
    throw new Error("Saved Run Down game does not conserve its tile set");
  }

  const results = value.results.map((candidate): RunDownResult => {
    if (!isRecord(candidate)
      || typeof candidate.playerId !== "string"
      || typeof candidate.playerName !== "string"
      || !Number.isInteger(candidate.remainingTiles)
      || (candidate.remainingTiles as number) < 0
      || !Number.isInteger(candidate.place)
      || (candidate.place as number) < 1) {
      throw new Error("Saved Run Down game contains invalid results");
    }
    return candidate as unknown as RunDownResult;
  });
  const events = value.events.map((candidate): RunDownEvent => {
    if (!isRecord(candidate)
      || !Number.isInteger(candidate.turn)
      || (candidate.turn as number) < 1
      || typeof candidate.playerId !== "string"
      || typeof candidate.message !== "string") {
      throw new Error("Saved Run Down game contains invalid history");
    }
    return candidate as unknown as RunDownEvent;
  });
  if (!(value.winnerId === null || (typeof value.winnerId === "string" && playerIds.includes(value.winnerId)))) {
    throw new Error("Saved Run Down game contains an invalid winner");
  }
  if ((value.status === "finished") !== (value.winnerId !== null)
    || (value.status === "finished" && results.length !== players.length)
    || (value.status !== "finished" && results.length !== 0)) {
    throw new Error("Saved Run Down game has an inconsistent result state");
  }

  return {
    rulesVersion: value.rulesVersion,
    status: value.status,
    players,
    turnOrder: value.turnOrder as string[],
    currentTurnIndex: value.currentTurnIndex as number,
    starterIndex: value.starterIndex as number,
    turnNumber: value.turnNumber as number,
    drawPile,
    pile,
    cleared,
    winnerId: value.winnerId as string | null,
    results,
    message: value.message,
    events,
  };
}
