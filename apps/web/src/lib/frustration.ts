import { aiPreferenceKey, configuredAiSeats, getAiBehaviorProfile, getAiOpponent, isAiDifficulty, validateAiSeatConfigurations, type AiDifficulty, type AiOpponentId, type AiSeatConfiguration } from "./aiRoster.ts";
import { generatePlayerIdentities, isPlayerAvatarBackground, isPlayerAvatarId, validateHumanPlayerIdentity, type HumanPlayerIdentity, type PlayerAvatarBackgroundId, type PlayerAvatarId } from "./playerIdentities.ts";

export const FRUSTRATION_RULES = {
  version: "frustration-local-4",
  minimumPlayers: 2,
  maximumPlayers: 4,
  handSize: 13,
  tileCount: 108,
  maximumStage: 9,
} as const;

export const FRUSTRATION_COLORS = ["violet", "cyan", "amber", "rose"] as const;
export const FRUSTRATION_RANKS = ["2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K", "A"] as const;
export type FrustrationColor = (typeof FRUSTRATION_COLORS)[number];
export type FrustrationRank = (typeof FRUSTRATION_RANKS)[number] | "JOKER";
export type FrustrationNaturalRank = Exclude<FrustrationRank, "A" | "JOKER">;
export type FrustrationMeldKind = "set" | "run";

export type FrustrationTile = Readonly<{
  id: string;
  deck: 1 | 2 | null;
  color: FrustrationColor | null;
  rank: FrustrationRank;
}>;

export function frustrationCurrentHandTileIds(
  hand: readonly FrustrationTile[],
  candidateIds: readonly string[],
): string[] {
  const handIds = new Set(hand.map(({ id }) => id));
  return [...new Set(candidateIds)].filter((id) => handIds.has(id));
}

export type FrustrationWildAssignment = Readonly<{
  rank: FrustrationRank;
  color: FrustrationColor;
}>;

export type FrustrationMeldTile = Readonly<{
  tile: FrustrationTile;
  representedRank: FrustrationRank;
  representedColor: FrustrationColor | null;
}>;

export type FrustrationMeld = Readonly<{
  id: string;
  ownerId: string;
  kind: FrustrationMeldKind;
  stage: number;
  tiles: readonly FrustrationMeldTile[];
}>;

export type FrustrationStageRequirement = Readonly<{
  kind: FrustrationMeldKind;
  minimum: number;
}>;

export const FRUSTRATION_STAGES: Readonly<Record<number, readonly FrustrationStageRequirement[]>> = {
  1: [{ kind: "set", minimum: 3 }, { kind: "set", minimum: 3 }],
  2: [{ kind: "run", minimum: 4 }, { kind: "set", minimum: 3 }],
  3: [{ kind: "run", minimum: 4 }, { kind: "run", minimum: 4 }],
  4: [{ kind: "set", minimum: 4 }, { kind: "set", minimum: 4 }],
  5: [{ kind: "run", minimum: 4 }, { kind: "set", minimum: 4 }],
  6: [{ kind: "set", minimum: 3 }, { kind: "set", minimum: 3 }, { kind: "set", minimum: 3 }],
  7: [{ kind: "run", minimum: 7 }, { kind: "set", minimum: 3 }],
  8: [{ kind: "set", minimum: 4 }, { kind: "set", minimum: 4 }, { kind: "run", minimum: 3 }],
  9: [{ kind: "run", minimum: 4 }, { kind: "run", minimum: 4 }, { kind: "run", minimum: 3 }],
};

export type FrustrationPlayer = {
  id: string;
  name: string;
  kind: "human" | "computer";
  aiOpponentId: AiOpponentId | null;
  aiDifficulty: AiDifficulty | null;
  avatarId: PlayerAvatarId | null;
  avatarBackground: PlayerAvatarBackgroundId | null;
  teamId: "team-1" | "team-2" | null;
  stage: number;
  score: number;
  hand: FrustrationTile[];
  completedStageThisRound: boolean;
  qualifiedThisRound: boolean;
};

export type FrustrationEvent = Readonly<{ turn: number; message: string }>;
export type FrustrationGameState = {
  rulesVersion: string;
  status: "playing" | "round-finished" | "game-finished";
  phase: "initial" | "draw" | "play" | "finished";
  roundNumber: number;
  turnNumber: number;
  starterIndex: number;
  currentTurnIndex: number;
  teamMode: boolean;
  players: FrustrationPlayer[];
  turnOrder: string[];
  stock: FrustrationTile[];
  discardPile: FrustrationTile[];
  melds: FrustrationMeld[];
  positionOccurrences: Record<string, number>;
  roundEndReason: "went-out" | "stalemate" | null;
  roundWinnerId: string | null;
  winnerId: string | null;
  message: string;
  events: FrustrationEvent[];
};

export type FrustrationMeldInput = Readonly<{
  kind: FrustrationMeldKind;
  tileIds: readonly string[];
  wildAssignments?: Readonly<Record<string, FrustrationWildAssignment>>;
}>;

const RUN_STRENGTH: Readonly<Record<FrustrationNaturalRank, number>> = {
  "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7,
  "8": 8, "9": 9, "10": 10, J: 11, Q: 12, K: 13,
};

function shuffled<T>(values: readonly T[], random: () => number): T[] {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
    [result[index], result[swapIndex]] = [result[swapIndex]!, result[index]!];
  }
  return result;
}

export function createFrustrationTiles(): FrustrationTile[] {
  const ordinary = ([1, 2] as const).flatMap((deck) =>
    FRUSTRATION_COLORS.flatMap((color) => FRUSTRATION_RANKS.map((rank) => ({
      id: `${deck}-${color}-${rank}`,
      deck,
      color,
      rank,
    }))),
  );
  return [...ordinary, ...Array.from({ length: 4 }, (_, index): FrustrationTile => ({
    id: `joker-${index + 1}`,
    deck: null,
    color: null,
    rank: "JOKER",
  }))];
}

export function isFrustrationWild(tile: FrustrationTile, stage: number): boolean {
  return stage > 1 && (tile.rank === "A" || tile.rank === "JOKER");
}

function runRankForStrength(strength: number): FrustrationNaturalRank {
  const entry = (Object.entries(RUN_STRENGTH) as [FrustrationNaturalRank, number][])
    .find(([, candidate]) => candidate === strength);
  if (!entry) throw new Error("A wild cannot be represented outside 2 through K");
  return entry[0];
}

function inferRunWildAssignments(
  naturals: readonly FrustrationTile[],
  wilds: readonly FrustrationTile[],
  fixedStrengths: readonly number[] = [],
  requiredColor?: FrustrationColor,
): Record<string, FrustrationWildAssignment> {
  const naturalColor = naturals[0]?.color ?? requiredColor;
  if (!naturalColor || (requiredColor && naturalColor !== requiredColor)
    || naturals.some((tile) => tile.color !== naturalColor || !(tile.rank in RUN_STRENGTH))) {
    throw new Error("A run needs natural tiles of one color from 2 through K");
  }
  const naturalStrengths = naturals.map(({ rank }) => RUN_STRENGTH[rank as FrustrationNaturalRank]);
  const known = [...fixedStrengths, ...naturalStrengths];
  if (known.some((strength) => strength === undefined) || new Set(known).size !== known.length) {
    throw new Error("A run cannot repeat a represented value");
  }
  const finalLength = known.length + wilds.length;
  for (let start = 2; start + finalLength - 1 <= 13; start += 1) {
    const window = Array.from({ length: finalLength }, (_, index) => start + index);
    if (!known.every((strength) => window.includes(strength))) continue;
    const missing = window.filter((strength) => !known.includes(strength));
    if (missing.length !== wilds.length) continue;
    return Object.fromEntries(wilds.map((tile, index) => [tile.id, {
      rank: runRankForStrength(missing[index]!),
      color: naturalColor,
    }]));
  }
  throw new Error("Those tiles cannot form one consecutive run");
}

/**
 * Derives permanent wild representations from the selected meld. When a run
 * can extend in either direction, the lowest valid consecutive run wins so
 * the same context always produces the same assignment.
 */
export function inferFrustrationWildAssignments(
  tiles: readonly FrustrationTile[],
  kind: FrustrationMeldKind,
  stage: number,
): Record<string, FrustrationWildAssignment> {
  const wilds = tiles.filter((tile) => isFrustrationWild(tile, stage));
  if (wilds.length === 0) return {};
  const naturals = tiles.filter((tile) => !isFrustrationWild(tile, stage));
  if (naturals.length === 0) throw new Error("A meld needs at least one natural anchor");
  if (kind === "set") {
    const rank = naturals[0]!.rank;
    if (naturals.some((tile) => tile.rank !== rank)) {
      throw new Error("Every natural tile in a set must have the same value");
    }
    const color = naturals[0]!.color ?? "violet";
    return Object.fromEntries(wilds.map((tile) => [tile.id, { rank, color }]));
  }
  return inferRunWildAssignments(naturals, wilds);
}

export function inferFrustrationExtensionWildAssignments(
  playerStage: number,
  meld: FrustrationMeld,
  tiles: readonly FrustrationTile[],
): Record<string, FrustrationWildAssignment> {
  const wilds = tiles.filter((tile) => isFrustrationWild(tile, playerStage));
  if (wilds.length === 0) return {};
  if (meld.kind === "set") {
    const rank = meld.tiles[0]!.representedRank;
    const color = meld.tiles[0]!.representedColor ?? "violet";
    return Object.fromEntries(wilds.map((tile) => [tile.id, { rank, color }]));
  }
  const fixedStrengths = meld.tiles.map(({ representedRank }) => RUN_STRENGTH[representedRank as FrustrationNaturalRank]);
  const naturals = tiles.filter((tile) => !isFrustrationWild(tile, playerStage));
  const targetColor = meld.tiles[0]!.representedColor;
  if (!targetColor) throw new Error("The saved run has no represented color");
  if (naturals.some(({ color }) => color !== targetColor)) {
    throw new Error("A run extension must use its represented color");
  }
  return inferRunWildAssignments(naturals, wilds, fixedStrengths, targetColor);
}

function normalizeMeldTiles(
  tiles: readonly FrustrationTile[],
  kind: FrustrationMeldKind,
  stage: number,
  assignments: Readonly<Record<string, FrustrationWildAssignment>> = {},
): FrustrationMeldTile[] {
  if (tiles.length < 3 || new Set(tiles.map(({ id }) => id)).size !== tiles.length) {
    throw new Error("A meld needs at least three different physical tiles");
  }
  const wilds = tiles.filter((tile) => isFrustrationWild(tile, stage));
  const naturals = tiles.filter((tile) => !isFrustrationWild(tile, stage));
  if (stage > 1 && naturals.length === 0) throw new Error("A meld needs at least one natural anchor");

  if (kind === "set") {
    const naturalRank = naturals[0]?.rank;
    if (!naturalRank || naturals.some((tile) => tile.rank !== naturalRank)) {
      throw new Error("Every natural tile in a set must have the same value");
    }
    if (stage === 1 && wilds.length > 0) throw new Error("Stage one does not allow wild substitutions");
    return tiles.map((tile) => {
      if (!isFrustrationWild(tile, stage)) {
        return { tile, representedRank: tile.rank, representedColor: tile.color };
      }
      const assignment = assignments[tile.id];
      if (!assignment || assignment.rank !== naturalRank) {
        throw new Error("Every wild tile in a set must be assigned to its anchored value");
      }
      return { tile, representedRank: assignment.rank, representedColor: assignment.color };
    });
  }

  if (stage === 1) throw new Error("Stage one requirements contain sets only");
  const naturalColor = naturals[0]?.color;
  if (!naturalColor || naturals.some((tile) => tile.color !== naturalColor || !(tile.rank in RUN_STRENGTH))) {
    throw new Error("A run needs natural tiles of one color from 2 through K");
  }
  const normalized = tiles.map((tile): FrustrationMeldTile => {
    if (!isFrustrationWild(tile, stage)) {
      return { tile, representedRank: tile.rank, representedColor: tile.color };
    }
    const assignment = assignments[tile.id];
    if (!assignment || assignment.color !== naturalColor) {
      throw new Error("Every run wild must have a permanent rank and matching color assignment");
    }
    return { tile, representedRank: assignment.rank, representedColor: assignment.color };
  });
  const strengths = normalized.map(({ representedRank }) => RUN_STRENGTH[representedRank as FrustrationNaturalRank]);
  if (strengths.some((strength) => strength === undefined)
    || new Set(strengths).size !== strengths.length) {
    throw new Error("A run cannot repeat a represented value");
  }
  const ordered = [...strengths].sort((left, right) => left - right);
  if (ordered.some((strength, index) => index > 0 && strength !== ordered[index - 1]! + 1)) {
    throw new Error("A run must contain consecutive represented values");
  }
  return normalized.sort((left, right) => RUN_STRENGTH[left.representedRank as FrustrationNaturalRank]
    - RUN_STRENGTH[right.representedRank as FrustrationNaturalRank]);
}

export function validateFrustrationMeld(
  tiles: readonly FrustrationTile[],
  kind: FrustrationMeldKind,
  stage: number,
  assignments?: Readonly<Record<string, FrustrationWildAssignment>>,
): FrustrationMeldTile[] {
  if (!Number.isInteger(stage) || stage < 1 || stage > FRUSTRATION_RULES.maximumStage) {
    throw new Error("Frustration stage is invalid");
  }
  return normalizeMeldTiles(
    tiles,
    kind,
    stage,
    assignments ?? inferFrustrationWildAssignments(tiles, kind, stage),
  );
}

function matchRequirements(
  groups: readonly { kind: FrustrationMeldKind; size: number }[],
  requirements: readonly FrustrationStageRequirement[],
  used = new Set<number>(),
  requirementIndex = 0,
): boolean {
  if (requirementIndex === requirements.length) return used.size === groups.length;
  const requirement = requirements[requirementIndex]!;
  return groups.some((group, index) => !used.has(index)
    && group.kind === requirement.kind
    && group.size >= requirement.minimum
    && matchRequirements(groups, requirements, new Set([...used, index]), requirementIndex + 1));
}

export function validateFrustrationInitialStage(
  hand: readonly FrustrationTile[],
  stage: number,
  inputs: readonly FrustrationMeldInput[],
): readonly FrustrationMeldTile[][] {
  const requirements = FRUSTRATION_STAGES[stage];
  if (!requirements || inputs.length !== requirements.length) {
    throw new Error("The complete stage must be placed simultaneously");
  }
  const handIds = new Set(hand.map(({ id }) => id));
  const usedIds = inputs.flatMap(({ tileIds }) => [...tileIds]);
  if (new Set(usedIds).size !== usedIds.length || !usedIds.every((id) => handIds.has(id))) {
    throw new Error("Stage tiles must be different tiles from the current hand");
  }
  const normalized = inputs.map((input) => validateFrustrationMeld(
    input.tileIds.map((id) => hand.find((tile) => tile.id === id)!),
    input.kind,
    stage,
    input.wildAssignments,
  ));
  if (!matchRequirements(inputs.map((input, index) => ({ kind: input.kind, size: normalized[index]!.length })), requirements)) {
    throw new Error("Those melds do not satisfy the current stage");
  }
  return normalized;
}

type FrustrationCandidateMeld = FrustrationMeldInput & { wildCount: number };

function combinations<T>(values: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  if (values.length < size) return [];
  const results: T[][] = [];
  for (let index = 0; index <= values.length - size; index += 1) {
    for (const suffix of combinations(values.slice(index + 1), size - 1)) {
      results.push([values[index]!, ...suffix]);
    }
  }
  return results;
}

function candidateSetMelds(
  hand: readonly FrustrationTile[],
  stage: number,
  minimum: number,
): FrustrationCandidateMeld[] {
  const wilds = hand.filter((tile) => isFrustrationWild(tile, stage));
  const naturals = hand.filter((tile) => !isFrustrationWild(tile, stage));
  const ranks = [...new Set(naturals.map(({ rank }) => rank))];
  return ranks.flatMap((rank) => {
    const matching = naturals.filter((tile) => tile.rank === rank);
    return combinations([...matching, ...wilds], minimum)
      .filter((tiles) => tiles.some((tile) => !isFrustrationWild(tile, stage)))
      .map((tiles): FrustrationCandidateMeld => {
        const anchor = tiles.find((tile) => !isFrustrationWild(tile, stage))!;
        const wildAssignments = Object.fromEntries(tiles
          .filter((tile) => isFrustrationWild(tile, stage))
          .map((tile) => [tile.id, {
            rank: anchor.rank as FrustrationNaturalRank,
            color: anchor.color ?? "violet",
          }]));
        return {
          kind: "set",
          tileIds: tiles.map(({ id }) => id),
          wildAssignments,
          wildCount: Object.keys(wildAssignments).length,
        };
      }).slice(0, 512);
  });
}

function candidateRunMelds(
  hand: readonly FrustrationTile[],
  stage: number,
  minimum: number,
): FrustrationCandidateMeld[] {
  if (stage === 1) return [];
  const rankEntries = Object.entries(RUN_STRENGTH) as [FrustrationNaturalRank, number][];
  const wilds = hand.filter((tile) => isFrustrationWild(tile, stage));
  const results: FrustrationCandidateMeld[] = [];
  for (const color of FRUSTRATION_COLORS) {
    for (let start = 2; start <= 14 - minimum; start += 1) {
      const sequence = rankEntries.filter(([, strength]) => strength >= start && strength < start + minimum);
      const choose = (
        index: number,
        used: Set<string>,
        tiles: FrustrationTile[],
        assignments: Record<string, FrustrationWildAssignment>,
      ) => {
        if (results.length >= 512) return;
        if (index === sequence.length) {
          // A run may use wilds, but the rules require at least one natural
          // tile to anchor its permanent color. Do not emit a candidate that
          // the public meld validator will necessarily reject.
          if (!tiles.some((tile) => !isFrustrationWild(tile, stage))) return;
          results.push({
            kind: "run",
            tileIds: tiles.map(({ id }) => id),
            wildAssignments: assignments,
            wildCount: Object.keys(assignments).length,
          });
          return;
        }
        const [rank] = sequence[index]!;
        const options = [
          ...hand.filter((tile) => tile.color === color && tile.rank === rank),
          ...wilds,
        ].filter(({ id }) => !used.has(id));
        for (const tile of options) {
          if (results.length >= 512) break;
          const nextAssignments = isFrustrationWild(tile, stage)
            ? { ...assignments, [tile.id]: { rank, color } }
            : assignments;
          choose(index + 1, new Set([...used, tile.id]), [...tiles, tile], nextAssignments);
        }
      };
      choose(0, new Set(), [], {});
    }
  }
  return results;
}

function candidateRequirementMelds(
  hand: readonly FrustrationTile[],
  stage: number,
  requirement: FrustrationStageRequirement,
): FrustrationCandidateMeld[] {
  const candidates = requirement.kind === "set"
    ? candidateSetMelds(hand, stage, requirement.minimum)
    : candidateRunMelds(hand, stage, requirement.minimum);
  return candidates.sort((left, right) => left.wildCount - right.wildCount
    || left.tileIds.join("|").localeCompare(right.tileIds.join("|")));
}

/** Deterministic stage search shared by computer policy and future hint presentation. */
export function findFrustrationInitialStage(
  hand: readonly FrustrationTile[],
  stage: number,
): FrustrationMeldInput[] | null {
  const requirements = FRUSTRATION_STAGES[stage];
  if (!requirements) return null;
  const search = (remaining: readonly FrustrationTile[], index: number): FrustrationMeldInput[] | null => {
    if (index === requirements.length) return [];
    for (const candidate of candidateRequirementMelds(remaining, stage, requirements[index]!)) {
      const used = new Set(candidate.tileIds);
      const suffix = search(remaining.filter(({ id }) => !used.has(id)), index + 1);
      if (suffix) {
        const input: FrustrationMeldInput = {
          kind: candidate.kind,
          tileIds: candidate.tileIds,
          wildAssignments: candidate.wildAssignments,
        };
        return [input, ...suffix];
      }
    }
    return null;
  };
  const result = search(hand, 0);
  if (!result) return null;
  validateFrustrationInitialStage(hand, stage, result);
  return result;
}

function currentPlayer(state: FrustrationGameState): FrustrationPlayer {
  return state.players.find(({ id }) => id === state.turnOrder[state.currentTurnIndex])!;
}

export function currentFrustrationPlayer(state: FrustrationGameState): FrustrationPlayer {
  return currentPlayer(state);
}

export function createFrustrationGame(
  options: {
    playerCount: number;
    humanPlayerCount?: number;
    humanPlayerNames?: readonly string[];
    humanPlayerIdentities?: readonly HumanPlayerIdentity[];
    teamMode?: boolean;
    aiPlayers?: readonly AiSeatConfiguration[];
  },
  random: () => number = Math.random,
): FrustrationGameState {
  if (!Number.isInteger(options.playerCount)
    || options.playerCount < FRUSTRATION_RULES.minimumPlayers
    || options.playerCount > FRUSTRATION_RULES.maximumPlayers) {
    throw new Error("Frustration requires two to four players");
  }
  const humanCount = options.humanPlayerCount ?? 1;
  if (!Number.isInteger(humanCount) || humanCount < 0 || humanCount > options.playerCount) {
    throw new Error("Human player count must fit within the selected seats");
  }
  if (options.teamMode && options.playerCount !== 4) {
    throw new Error("Frustration team mode requires exactly four players");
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
  const deck = shuffled(createFrustrationTiles(), random);
  const players: FrustrationPlayer[] = Array.from({ length: options.playerCount }, (_, index) => {
    const kind = index < humanCount ? "human" as const : "computer" as const;
    const ai = kind === "computer" ? aiPlayers[index - humanCount]! : null;
    return {
      id: kind === "human" ? `local-${index + 1}` : `computer-${index + 1}`,
      name: kind === "human" ? humanPlayerNames[index]! : getAiOpponent(ai!.opponentId)!.name,
      kind,
      aiOpponentId: ai?.opponentId ?? null,
      aiDifficulty: ai?.difficulty ?? null,
      avatarId: kind === "human" ? humanIdentities[index]!.avatarId : null,
      avatarBackground: kind === "human" ? humanIdentities[index]!.avatarBackground : null,
      teamId: options.teamMode ? (index % 2 === 0 ? "team-1" : "team-2") : null,
      stage: 1,
      score: 0,
      hand: deck.splice(0, FRUSTRATION_RULES.handSize),
      completedStageThisRound: false,
      qualifiedThisRound: false,
    };
  });
  const discard = deck.pop()!;
  const starterIndex = Math.min(players.length - 1, Math.floor(random() * players.length));
  return {
    rulesVersion: FRUSTRATION_RULES.version,
    status: "playing",
    phase: "initial",
    roundNumber: 1,
    turnNumber: 1,
    starterIndex,
    currentTurnIndex: starterIndex,
    teamMode: Boolean(options.teamMode),
    players,
    turnOrder: players.map(({ id }) => id),
    stock: deck,
    discardPile: [discard],
    melds: [],
    positionOccurrences: {},
    roundEndReason: null,
    roundWinnerId: null,
    winnerId: null,
    message: `${players[starterIndex]!.name} may place the complete stage before drawing.`,
    events: [],
  };
}

function event(state: FrustrationGameState, message: string): FrustrationEvent[] {
  return [...state.events, { turn: state.turnNumber, message }].slice(-100);
}

export function skipFrustrationInitialPlacement(state: FrustrationGameState, playerId: string): FrustrationGameState {
  if (state.status !== "playing" || state.phase !== "initial" || currentPlayer(state).id !== playerId) return state;
  const message = `${currentPlayer(state).name} kept the stage private and must draw.`;
  return { ...state, phase: "draw", message, events: event(state, message) };
}

export function commitFrustrationInitialStage(
  state: FrustrationGameState,
  playerId: string,
  inputs: readonly FrustrationMeldInput[],
): FrustrationGameState {
  if (state.status !== "playing" || state.phase !== "initial" || currentPlayer(state).id !== playerId) return state;
  const player = currentPlayer(state);
  if (player.qualifiedThisRound) throw new Error("This player already completed the current stage");
  const normalized = validateFrustrationInitialStage(player.hand, player.stage, inputs);
  const used = new Set(inputs.flatMap(({ tileIds }) => [...tileIds]));
  const players = state.players.map((candidate) => {
    const sharesQualification = candidate.id === playerId
      || (state.teamMode && player.teamId !== null && candidate.teamId === player.teamId);
    if (!sharesQualification) return candidate;
    return {
      ...candidate,
      hand: candidate.id === playerId ? candidate.hand.filter(({ id }) => !used.has(id)) : candidate.hand,
      completedStageThisRound: true,
      qualifiedThisRound: true,
    };
  });
  const melds = inputs.map((input, index): FrustrationMeld => ({
    id: `round-${state.roundNumber}-turn-${state.turnNumber}-meld-${index + 1}`,
    ownerId: playerId,
    kind: input.kind,
    stage: player.stage,
    tiles: normalized[index]!,
  }));
  const message = `${player.name} completed stage ${player.stage} and must draw.`;
  return { ...state, players, melds: [...state.melds, ...melds], phase: "draw", message, events: event(state, message) };
}

export function recycleFrustrationStock(state: FrustrationGameState, random: () => number = Math.random): FrustrationGameState {
  if (state.stock.length > 0 || state.discardPile.length <= 1) return state;
  const top = state.discardPile[state.discardPile.length - 1]!;
  return { ...state, stock: shuffled(state.discardPile.slice(0, -1), random), discardPile: [top] };
}

function hashFrustrationPosition(value: string): string {
  const hashes = [0x811c9dc5, 0x9e3779b1, 0x85ebca77, 0xc2b2ae3d];
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    for (let hashIndex = 0; hashIndex < hashes.length; hashIndex += 1) {
      hashes[hashIndex] = Math.imul((hashes[hashIndex]! ^ code) >>> 0, 0x01000193 + hashIndex * 2) >>> 0;
    }
  }
  return hashes.map((hash) => hash.toString(16).padStart(8, "0")).join("");
}

/** Stable committed-position fingerprint used for the approved threefold-stalemate rule. */
export function frustrationCanonicalPositionFingerprint(state: FrustrationGameState): string {
  const playersByTurn = state.turnOrder.map((playerId) => {
    const player = state.players.find(({ id }) => id === playerId)!;
    return {
      id: player.id,
      stage: player.stage,
      completedStageThisRound: player.completedStageThisRound,
      qualifiedThisRound: player.qualifiedThisRound,
      hand: player.hand.map(({ id }) => id).sort(),
    };
  });
  const melds = [...state.melds]
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((meld) => ({
      id: meld.id,
      ownerId: meld.ownerId,
      kind: meld.kind,
      stage: meld.stage,
      tiles: meld.tiles.map(({ tile, representedRank, representedColor }) => ({
        id: tile.id,
        representedRank,
        representedColor,
      })),
    }));
  return hashFrustrationPosition(JSON.stringify({
    currentPlayerId: state.turnOrder[state.currentTurnIndex],
    players: playersByTurn,
    stock: state.stock.map(({ id }) => id),
    discardPile: state.discardPile.map(({ id }) => id),
    melds,
  }));
}

function recordFrustrationDrawPosition(state: FrustrationGameState): { state: FrustrationGameState; occurrences: number } {
  const fingerprint = frustrationCanonicalPositionFingerprint(state);
  const occurrences = (state.positionOccurrences[fingerprint] ?? 0) + 1;
  return {
    state: {
      ...state,
      positionOccurrences: { ...state.positionOccurrences, [fingerprint]: occurrences },
    },
    occurrences,
  };
}

export function drawFrustrationTile(
  state: FrustrationGameState,
  playerId: string,
  source: "stock" | "discard",
  random: () => number = Math.random,
): FrustrationGameState {
  if (state.status !== "playing" || state.phase !== "draw" || currentPlayer(state).id !== playerId) return state;
  const recorded = recordFrustrationDrawPosition(state);
  if ((recorded.state.stock.length === 0 && recorded.state.discardPile.length <= 1) || recorded.occurrences >= 3) {
    return settleFrustrationStalemate(recorded.state);
  }
  let next = source === "stock" ? recycleFrustrationStock(recorded.state, random) : recorded.state;
  const collection = source === "stock" ? next.stock : next.discardPile;
  if (collection.length === 0 || (source === "discard" && collection.length < 1)) throw new Error("That draw source is empty");
  const tile = collection[collection.length - 1]!;
  next = {
    ...next,
    stock: source === "stock" ? next.stock.slice(0, -1) : next.stock,
    discardPile: source === "discard" ? next.discardPile.slice(0, -1) : next.discardPile,
    players: next.players.map((player) => player.id === playerId ? { ...player, hand: [...player.hand, tile] } : player),
    phase: "play",
  };
  const message = `${currentPlayer(next).name} drew ${source === "stock" ? "a concealed tile" : tile.rank}.`;
  return { ...next, message, events: event(next, message) };
}

function tilePoints(tile: FrustrationTile): number {
  if (tile.rank === "A" || tile.rank === "JOKER") return 20;
  if (tile.rank === "10" || tile.rank === "J" || tile.rank === "Q" || tile.rank === "K") return 10;
  return 5;
}

function settleRound(state: FrustrationGameState, playerId: string): FrustrationGameState {
  const handPoints = new Map(state.players.map((player) => [
    player.id,
    player.hand.reduce((total, tile) => total + tilePoints(tile), 0),
  ]));
  const teamRoundPoints = new Map<string, number>();
  if (state.teamMode) {
    for (const player of state.players) {
      teamRoundPoints.set(player.teamId!, (teamRoundPoints.get(player.teamId!) ?? 0) + handPoints.get(player.id)!);
    }
  }
  const players = state.players.map((player) => ({
    ...player,
    score: player.score + (state.teamMode ? teamRoundPoints.get(player.teamId!)! : handPoints.get(player.id)!),
    stage: player.completedStageThisRound
      ? (player.stage === FRUSTRATION_RULES.maximumStage ? 1 : player.stage + 1)
      : player.stage,
  }));
  const roundWinner = players.find(({ id }) => id === playerId)!;
  const opponents = state.teamMode
    ? players.filter(({ teamId }) => teamId !== roundWinner.teamId)
    : players.filter(({ id }) => id !== playerId);
  const won = state.players.find(({ id }) => id === playerId)!.stage === FRUSTRATION_RULES.maximumStage
    && roundWinner.score < Math.min(...opponents.map(({ score }) => score));
  const message = won
    ? `${roundWinner.name} completed stage 9, went out, and wins with the lowest score!`
    : `${roundWinner.name} went out. Round ${state.roundNumber} is complete.`;
  return {
    ...state,
    status: won ? "game-finished" : "round-finished",
    phase: "finished",
    players,
    roundEndReason: "went-out",
    roundWinnerId: playerId,
    winnerId: won ? playerId : null,
    message,
    events: event(state, message),
  };
}

function settleFrustrationStalemate(state: FrustrationGameState): FrustrationGameState {
  const individualPoints = new Map(state.players.map((player) => [
    player.id,
    player.hand.reduce((total, tile) => total + tilePoints(tile), 0),
  ]));
  const teamPoints = new Map<string, number>();
  if (state.teamMode) {
    for (const player of state.players) {
      teamPoints.set(player.teamId!, (teamPoints.get(player.teamId!) ?? 0) + individualPoints.get(player.id)!);
    }
  }
  const players = state.players.map((player) => ({
    ...player,
    score: player.score + (state.teamMode ? teamPoints.get(player.teamId!)! : individualPoints.get(player.id)!),
    stage: player.completedStageThisRound
      ? (player.stage === FRUSTRATION_RULES.maximumStage ? 1 : player.stage + 1)
      : player.stage,
  }));
  const message = `Round ${state.roundNumber} ended in a stalemate. Remaining hands were scored and completed stages advance.`;
  return {
    ...state,
    status: "round-finished",
    phase: "finished",
    players,
    roundEndReason: "stalemate",
    roundWinnerId: null,
    winnerId: null,
    message,
    events: event(state, message),
  };
}

export function placeFrustrationExtraMeld(
  state: FrustrationGameState,
  playerId: string,
  input: FrustrationMeldInput,
): FrustrationGameState {
  if (state.status !== "playing" || state.phase !== "play" || currentPlayer(state).id !== playerId) return state;
  const player = currentPlayer(state);
  if (!player.qualifiedThisRound) throw new Error("Complete the current stage before adding extra melds");
  const tileIds = new Set(input.tileIds);
  if (tileIds.size !== input.tileIds.length || !input.tileIds.every((id) => player.hand.some((tile) => tile.id === id))) {
    throw new Error("Extra meld tiles must come from the current hand");
  }
  const tiles = input.tileIds.map((id) => player.hand.find((tile) => tile.id === id)!);
  const normalized = validateFrustrationMeld(tiles, input.kind, player.stage, input.wildAssignments);
  const players = state.players.map((candidate) => candidate.id === playerId
    ? { ...candidate, hand: candidate.hand.filter(({ id }) => !tileIds.has(id)) }
    : candidate);
  const meld: FrustrationMeld = {
    id: `round-${state.roundNumber}-turn-${state.turnNumber}-extra-${state.melds.length + 1}`,
    ownerId: playerId,
    kind: input.kind,
    stage: player.stage,
    tiles: normalized,
  };
  const next = { ...state, players, melds: [...state.melds, meld] };
  if (players.find(({ id }) => id === playerId)!.hand.length === 0) return settleRound(next, playerId);
  const message = `${player.name} placed an extra ${input.kind}.`;
  return { ...next, message, events: event(next, message) };
}

function normalizeExtensionTiles(
  player: FrustrationPlayer,
  meld: FrustrationMeld,
  tiles: readonly FrustrationTile[],
  assignments?: Readonly<Record<string, FrustrationWildAssignment>>,
): FrustrationMeldTile[] {
  const resolvedAssignments = assignments
    ?? inferFrustrationExtensionWildAssignments(player.stage, meld, tiles);
  const targetRank = meld.tiles[0]!.representedRank;
  const targetColor = meld.tiles[0]!.representedColor;
  if (meld.kind === "set") {
    return tiles.map((tile): FrustrationMeldTile => {
      if (!isFrustrationWild(tile, player.stage)) {
        if (tile.rank !== targetRank) throw new Error("A set extension must match its represented value");
        return { tile, representedRank: tile.rank, representedColor: tile.color };
      }
      const assignment = resolvedAssignments[tile.id];
      if (!assignment || assignment.rank !== targetRank) {
        throw new Error("A wild set extension must keep the set's represented value");
      }
      return { tile, representedRank: assignment.rank, representedColor: assignment.color };
    });
  }
  if (!targetColor) throw new Error("The saved run has no represented color");
  const existingStrengths = meld.tiles.map(({ representedRank }) => RUN_STRENGTH[representedRank as FrustrationNaturalRank]);
  const additions = tiles.map((tile): FrustrationMeldTile => {
    if (!isFrustrationWild(tile, player.stage)) {
      if (tile.color !== targetColor || !(tile.rank in RUN_STRENGTH)) {
        throw new Error("A run extension must use its represented color and a value from 2 through K");
      }
      return { tile, representedRank: tile.rank, representedColor: tile.color };
    }
    const assignment = resolvedAssignments[tile.id];
    if (!assignment || assignment.color !== targetColor) {
      throw new Error("A wild run extension must keep the run's represented color");
    }
    return { tile, representedRank: assignment.rank, representedColor: assignment.color };
  });
  const addedStrengths = additions.map(({ representedRank }) => RUN_STRENGTH[representedRank as FrustrationNaturalRank]);
  const all = [...existingStrengths, ...addedStrengths].sort((left, right) => left - right);
  if (new Set(all).size !== all.length
    || all.some((strength, index) => index > 0 && strength !== all[index - 1]! + 1)) {
    throw new Error("A run extension must add consecutive values at an endpoint without overlap");
  }
  const minimum = Math.min(...existingStrengths);
  const maximum = Math.max(...existingStrengths);
  if (addedStrengths.some((strength) => strength > minimum && strength < maximum)) {
    throw new Error("A run cannot be split or filled from the middle");
  }
  return additions;
}

export function extendFrustrationMeld(
  state: FrustrationGameState,
  playerId: string,
  meldId: string,
  tileIds: readonly string[],
  wildAssignments?: Readonly<Record<string, FrustrationWildAssignment>>,
): FrustrationGameState {
  if (state.status !== "playing" || state.phase !== "play" || currentPlayer(state).id !== playerId) return state;
  const player = currentPlayer(state);
  if (!player.qualifiedThisRound) throw new Error("Complete the current stage before extending table melds");
  const meld = state.melds.find(({ id }) => id === meldId);
  if (!meld) throw new Error("That table meld does not exist");
  if (tileIds.length === 0 || new Set(tileIds).size !== tileIds.length) throw new Error("Choose different hand tiles to extend a meld");
  const tiles = tileIds.map((id) => player.hand.find((tile) => tile.id === id));
  if (tiles.some((tile) => !tile)) throw new Error("Extension tiles must come from the current hand");
  const normalized = normalizeExtensionTiles(player, meld, tiles as FrustrationTile[], wildAssignments);
  const used = new Set(tileIds);
  const players = state.players.map((candidate) => candidate.id === playerId
    ? { ...candidate, hand: candidate.hand.filter(({ id }) => !used.has(id)) }
    : candidate);
  const melds = state.melds.map((candidate) => candidate.id !== meldId ? candidate : {
    ...candidate,
    tiles: candidate.kind === "run"
      ? [...candidate.tiles, ...normalized].sort((left, right) => RUN_STRENGTH[left.representedRank as FrustrationNaturalRank]
        - RUN_STRENGTH[right.representedRank as FrustrationNaturalRank])
      : [...candidate.tiles, ...normalized],
  });
  const next = { ...state, players, melds };
  if (players.find(({ id }) => id === playerId)!.hand.length === 0) return settleRound(next, playerId);
  const message = `${player.name} added ${tiles.length} tile${tiles.length === 1 ? "" : "s"} to a table ${meld.kind}.`;
  return { ...next, message, events: event(next, message) };
}

function advanceTurn(state: FrustrationGameState, message: string): FrustrationGameState {
  return {
    ...state,
    currentTurnIndex: (state.currentTurnIndex + 1) % state.turnOrder.length,
    turnNumber: state.turnNumber + 1,
    phase: "initial",
    message,
    events: event(state, message),
  };
}

export function discardFrustrationTile(state: FrustrationGameState, playerId: string, tileId: string): FrustrationGameState {
  if (state.status !== "playing" || state.phase !== "play" || currentPlayer(state).id !== playerId) return state;
  const player = currentPlayer(state);
  const tile = player.hand.find(({ id }) => id === tileId);
  if (!tile) throw new Error("Discard a tile from the current hand");
  const next = {
    ...state,
    players: state.players.map((candidate) => candidate.id === playerId
      ? { ...candidate, hand: candidate.hand.filter(({ id }) => id !== tileId) }
      : candidate),
    discardPile: [...state.discardPile, tile],
  };
  if (player.hand.length === 1) return settleRound(next, playerId);
  return advanceTurn(next, `${player.name} discarded ${tile.rank}.`);
}

export function startNextFrustrationRound(
  state: FrustrationGameState,
  random: () => number = Math.random,
): FrustrationGameState {
  if (state.status !== "round-finished") return state;
  const deck = shuffled(createFrustrationTiles(), random);
  const starterIndex = (state.starterIndex + 1) % state.players.length;
  const players = state.players.map((player) => ({
    ...player,
    hand: deck.splice(0, FRUSTRATION_RULES.handSize),
    completedStageThisRound: false,
    qualifiedThisRound: false,
  }));
  const discard = deck.pop()!;
  const message = `Round ${state.roundNumber + 1}: ${players[starterIndex]!.name} starts.`;
  return {
    ...state,
    status: "playing",
    phase: "initial",
    roundNumber: state.roundNumber + 1,
    turnNumber: 1,
    starterIndex,
    currentTurnIndex: starterIndex,
    players,
    stock: deck,
    discardPile: [discard],
    melds: [],
    positionOccurrences: {},
    roundEndReason: null,
    roundWinnerId: null,
    winnerId: null,
    message,
    events: [{ turn: 1, message }],
  };
}

function computerExtensionAssignments(
  player: FrustrationPlayer,
  meld: FrustrationMeld,
  tile: FrustrationTile,
): Readonly<Record<string, FrustrationWildAssignment>>[] {
  if (!isFrustrationWild(tile, player.stage)) return [{}];
  if (meld.kind === "set") {
    const rank = meld.tiles[0]!.representedRank;
    if (!(rank in RUN_STRENGTH)) return [];
    return [{ [tile.id]: { rank: rank as FrustrationNaturalRank, color: tile.color ?? "violet" } }];
  }
  const color = meld.tiles[0]!.representedColor;
  if (!color) return [];
  const strengths = meld.tiles.map(({ representedRank }) => RUN_STRENGTH[representedRank as FrustrationNaturalRank]);
  const candidates = [Math.min(...strengths) - 1, Math.max(...strengths) + 1]
    .filter((strength) => strength >= 2 && strength <= 13);
  return candidates.map((strength) => {
    const rank = (Object.entries(RUN_STRENGTH) as [FrustrationNaturalRank, number][])
      .find(([, value]) => value === strength)![0];
    return { [tile.id]: { rank, color } };
  });
}

function tryComputerTablePlay(state: FrustrationGameState, playerId: string): FrustrationGameState | null {
  const player = currentPlayer(state);
  const orderedTiles = [...player.hand].sort((left, right) => tilePoints(right) - tilePoints(left) || left.id.localeCompare(right.id));
  for (const meld of state.melds) {
    for (const tile of orderedTiles) {
      for (const assignments of computerExtensionAssignments(player, meld, tile)) {
        try {
          return extendFrustrationMeld(state, playerId, meld.id, [tile.id], assignments);
        } catch {
          // Try the next permanent wild assignment or table destination.
        }
      }
    }
  }
  for (const kind of ["set", "run"] as const) {
    const candidate = candidateRequirementMelds(player.hand, player.stage, { kind, minimum: 3 })[0];
    if (!candidate) continue;
    try {
      return placeFrustrationExtraMeld(state, playerId, {
        kind,
        tileIds: candidate.tileIds,
        wildAssignments: candidate.wildAssignments,
      });
    } catch {
      // A candidate can be structurally possible but unavailable under the current table state.
    }
  }
  return null;
}

function computerPrefersDiscard(state: FrustrationGameState, player: FrustrationPlayer): boolean {
  const top = state.discardPile.at(-1);
  if (!top) return false;
  if (!player.qualifiedThisRound) {
    return findFrustrationInitialStage([...player.hand, top], player.stage) !== null;
  }
  const preview = {
    ...state,
    players: state.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, hand: [...candidate.hand, top] }
      : candidate),
    phase: "play" as const,
  };
  return tryComputerTablePlay(preview, player.id) !== null;
}

function computerDrawSource(state: FrustrationGameState, player: FrustrationPlayer): "stock" | "discard" {
  if (state.stock.length === 0) return "discard";
  const behavior = getAiBehaviorProfile(player.aiOpponentId!);
  const top = state.discardPile.at(-1);
  const immediatelyQualifies = Boolean(top && !player.qualifiedThisRound
    && findFrustrationInitialStage([...player.hand, top], player.stage) !== null);
  if (player.aiDifficulty === "beginner") {
    return behavior.opportunism === 2 && immediatelyQualifies ? "discard" : "stock";
  }
  if (player.aiDifficulty === "intermediate") {
    return immediatelyQualifies || (behavior.opportunism === 2 && computerPrefersDiscard(state, player))
      ? "discard" : "stock";
  }
  if (!computerPrefersDiscard(state, player)) return "stock";
  return behavior.conservation === 2 && !immediatelyQualifies && behavior.opportunism === 0 ? "stock" : "discard";
}

function computerTileRetention(
  tile: FrustrationTile,
  hand: readonly FrustrationTile[],
  stage: number,
): number {
  if (isFrustrationWild(tile, stage)) return 1_000;
  const requirements = FRUSTRATION_STAGES[stage] ?? [];
  const setWeight = requirements.filter(({ kind }) => kind === "set").length;
  const runWeight = requirements.filter(({ kind }) => kind === "run").length;
  const sameRank = hand.filter((candidate) => candidate.id !== tile.id && candidate.rank === tile.rank).length;
  let utility = setWeight * sameRank * 30;
  if (runWeight > 0 && tile.color && tile.rank in RUN_STRENGTH) {
    const strength = RUN_STRENGTH[tile.rank as FrustrationNaturalRank];
    for (const candidate of hand) {
      if (candidate.id === tile.id || candidate.color !== tile.color || !(candidate.rank in RUN_STRENGTH)) continue;
      const distance = Math.abs(RUN_STRENGTH[candidate.rank as FrustrationNaturalRank] - strength);
      if (distance === 1) utility += runWeight * 20;
      else if (distance === 2) utility += runWeight * 8;
    }
  }
  return utility;
}

/** Plays one complete deterministic computer turn, including approved stalemate settlement. */
export function playFrustrationComputerTurn(
  state: FrustrationGameState,
  random: () => number = Math.random,
): FrustrationGameState {
  if (state.status !== "playing") return state;
  const player = currentPlayer(state);
  if (player.kind !== "computer") throw new Error("The current Frustration player is not a computer");
  let next = state;
  if (next.phase === "initial") {
    const stage = findFrustrationInitialStage(player.hand, player.stage);
    next = stage
      ? commitFrustrationInitialStage(next, player.id, stage)
      : skipFrustrationInitialPlacement(next, player.id);
  }
  if (next.phase === "draw") {
    const source = computerDrawSource(next, currentPlayer(next));
    next = drawFrustrationTile(next, player.id, source, random);
  }
  const behavior = getAiBehaviorProfile(player.aiOpponentId!);
  const baseTableActions = player.aiDifficulty === "beginner" ? 1 : player.aiDifficulty === "intermediate" ? 4 : 20;
  const maximumTableActions = Math.max(1, baseTableActions + behavior.pace + behavior.opportunism - 1);
  for (let actions = 0; actions < maximumTableActions && next.status === "playing" && next.phase === "play"; actions += 1) {
    const active = currentPlayer(next);
    if (!active.qualifiedThisRound) break;
    const played = tryComputerTablePlay(next, active.id);
    if (!played) break;
    next = played;
  }
  if (next.status !== "playing" || next.phase !== "play") return next;
  const active = currentPlayer(next);
  const activeBehavior = getAiBehaviorProfile(active.aiOpponentId!);
  const retentionWeight = active.aiDifficulty === "beginner" ? 0
    : active.aiDifficulty === "intermediate" ? 1 + activeBehavior.planning * 0.25
      : 2 + activeBehavior.planning * 0.5 + Math.max(0, activeBehavior.conservation) * 0.25;
  const pointWeight = 1 + Math.max(0, activeBehavior.pace) * 0.2 + Math.max(0, activeBehavior.risk) * 0.1;
  const discard = [...active.hand]
    .sort((left, right) => {
      const leftPriority = computerTileRetention(left, active.hand, active.stage) * retentionWeight
        - tilePoints(left) * pointWeight;
      const rightPriority = computerTileRetention(right, active.hand, active.stage) * retentionWeight
        - tilePoints(right) * pointWeight;
      return leftPriority - rightPriority
        || aiPreferenceKey(left.id, activeBehavior.preference) - aiPreferenceKey(right.id, activeBehavior.preference);
    })[0];
  if (!discard) throw new Error("Frustration computer has no tile to discard");
  return discardFrustrationTile(next, active.id, discard.id);
}

export function frustrationTileConservation(state: FrustrationGameState): number {
  return state.stock.length
    + state.discardPile.length
    + state.melds.reduce((total, meld) => total + meld.tiles.length, 0)
    + state.players.reduce((total, player) => total + player.hand.length, 0);
}

export type FrustrationSimulationResult = {
  state: FrustrationGameState;
  actions: number;
  rounds: number;
  stageCompletions: Readonly<Record<string, number>>;
  stopped: "finished" | "limit";
};

export function simulateFrustrationCampaign(options: {
  seed: number;
  playerCount: 2 | 3 | 4;
  difficulty?: AiDifficulty;
  difficulties?: readonly AiDifficulty[];
  opponentIds?: readonly AiOpponentId[];
  actionLimit?: number;
}): FrustrationSimulationResult {
  let randomState = options.seed >>> 0;
  const random = () => {
    randomState = (Math.imul(randomState, 1_664_525) + 1_013_904_223) >>> 0;
    return randomState / 2 ** 32;
  };
  if (options.difficulties && (options.difficulties.length !== options.playerCount
    || options.difficulties.some((difficulty) => !isAiDifficulty(difficulty)))) {
    throw new Error("Frustration mixed simulation requires one valid difficulty per seat");
  }
  const difficulties = options.difficulties
    ?? Array.from({ length: options.playerCount }, () => options.difficulty ?? "intermediate");
  const aiPlayers = configuredAiSeats(options.playerCount, {
    opponentIds: options.opponentIds,
    difficulties,
  });
  let state = createFrustrationGame({ playerCount: options.playerCount, humanPlayerCount: 0, aiPlayers }, random);
  const stageCompletions = Object.fromEntries(state.players.map(({ id }) => [id, 0]));
  const actionLimit = options.actionLimit ?? 10_000;
  let actions = 0;
  while (actions < actionLimit && state.status !== "game-finished") {
    if (state.status === "round-finished") {
      state = startNextFrustrationRound(state, random);
    }
    const activePlayer = currentPlayer(state);
    const hadCompletedStage = activePlayer.completedStageThisRound;
    state = playFrustrationComputerTurn(state, random);
    const updatedPlayer = state.players.find(({ id }) => id === activePlayer.id)!;
    if (!hadCompletedStage && updatedPlayer.completedStageThisRound) {
      stageCompletions[activePlayer.id] = (stageCompletions[activePlayer.id] ?? 0) + 1;
    }
    const conservedTiles = frustrationTileConservation(state);
    if (conservedTiles !== FRUSTRATION_RULES.tileCount) {
      throw new Error(
        `Frustration simulation conserved ${conservedTiles}/${FRUSTRATION_RULES.tileCount} physical tiles `
        + `(seed ${options.seed}, players ${options.playerCount}, action ${actions}, status ${state.status})`,
      );
    }
    validateFrustrationGameState(JSON.parse(JSON.stringify(state)));
    actions += 1;
  }
  return {
    state,
    actions,
    rounds: state.roundNumber,
    stageCompletions,
    stopped: state.status === "game-finished" ? "finished" : "limit",
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validateTile(value: unknown): FrustrationTile {
  if (!isRecord(value) || typeof value.id !== "string") throw new Error("Saved Frustration game contains an invalid tile");
  if (value.rank === "JOKER") {
    if (value.deck !== null || value.color !== null || !/^joker-[1-4]$/u.test(value.id)) {
      throw new Error("Saved Frustration game contains an invalid joker");
    }
  } else if ((value.deck !== 1 && value.deck !== 2)
    || !FRUSTRATION_COLORS.includes(value.color as FrustrationColor)
    || !FRUSTRATION_RANKS.includes(value.rank as (typeof FRUSTRATION_RANKS)[number])
    || value.id !== `${value.deck}-${value.color}-${value.rank}`) {
    throw new Error("Saved Frustration game contains an invalid tile");
  }
  return value as unknown as FrustrationTile;
}

function validateTileList(value: unknown): FrustrationTile[] {
  if (!Array.isArray(value)) throw new Error("Saved Frustration game contains an invalid tile collection");
  return value.map(validateTile);
}

function validateSavedMeldTile(value: unknown): FrustrationMeldTile {
  if (!isRecord(value)
    || !(value.representedRank === "JOKER"
      || FRUSTRATION_RANKS.includes(value.representedRank as (typeof FRUSTRATION_RANKS)[number]))
    || !(value.representedColor === null || FRUSTRATION_COLORS.includes(value.representedColor as FrustrationColor))) {
    throw new Error("Saved Frustration game contains an invalid meld tile");
  }
  return {
    tile: validateTile(value.tile),
    representedRank: value.representedRank as FrustrationRank,
    representedColor: value.representedColor as FrustrationColor | null,
  };
}

function validateSavedMeld(value: unknown, playerIds: readonly string[]): FrustrationMeld {
  if (!isRecord(value)
    || typeof value.id !== "string" || !value.id
    || typeof value.ownerId !== "string" || !playerIds.includes(value.ownerId)
    || (value.kind !== "set" && value.kind !== "run")
    || !Number.isInteger(value.stage) || (value.stage as number) < 1 || (value.stage as number) > 9
    || !Array.isArray(value.tiles) || value.tiles.length < 3) {
    throw new Error("Saved Frustration game contains an invalid meld");
  }
  const tiles = value.tiles.map(validateSavedMeldTile);
  if (value.kind === "set") {
    if (new Set(tiles.map(({ representedRank }) => representedRank)).size !== 1) {
      throw new Error("Saved Frustration set has inconsistent represented values");
    }
  } else {
    const colors = new Set(tiles.map(({ representedColor }) => representedColor));
    const strengths = tiles.map(({ representedRank }) => RUN_STRENGTH[representedRank as FrustrationNaturalRank]);
    const ordered = [...strengths].sort((left, right) => left - right);
    if (colors.size !== 1 || colors.has(null) || strengths.some((strength) => strength === undefined)
      || new Set(strengths).size !== strengths.length
      || ordered.some((strength, index) => index > 0 && strength !== ordered[index - 1]! + 1)) {
      throw new Error("Saved Frustration run is invalid");
    }
  }
  return {
    id: value.id,
    ownerId: value.ownerId,
    kind: value.kind,
    stage: value.stage as number,
    tiles,
  };
}

/** Strict read boundary used by the shared local-game repository. */
export function validateFrustrationGameState(value: unknown): FrustrationGameState {
  if (!isRecord(value)
    || value.rulesVersion !== FRUSTRATION_RULES.version
    || (value.status !== "playing" && value.status !== "round-finished" && value.status !== "game-finished")
    || (value.phase !== "initial" && value.phase !== "draw" && value.phase !== "play" && value.phase !== "finished")
    || !Number.isInteger(value.roundNumber) || (value.roundNumber as number) < 1
    || !Number.isInteger(value.turnNumber) || (value.turnNumber as number) < 1
    || !Number.isInteger(value.starterIndex)
    || !Number.isInteger(value.currentTurnIndex)
    || typeof value.teamMode !== "boolean"
    || !isRecord(value.positionOccurrences)
    || !(value.roundEndReason === null || value.roundEndReason === "went-out" || value.roundEndReason === "stalemate")
    || !Array.isArray(value.players)
    || value.players.length < 2 || value.players.length > 4
    || !Array.isArray(value.turnOrder)
    || typeof value.message !== "string"
    || !Array.isArray(value.events)) {
    throw new Error("Saved Frustration game is incompatible or invalid");
  }
  const players = value.players.map((candidate): FrustrationPlayer => {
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
      || !(candidate.teamId === null || candidate.teamId === "team-1" || candidate.teamId === "team-2")
      || !Number.isInteger(candidate.stage) || (candidate.stage as number) < 1 || (candidate.stage as number) > 9
      || !Number.isInteger(candidate.score) || (candidate.score as number) < 0
      || typeof candidate.completedStageThisRound !== "boolean"
      || typeof candidate.qualifiedThisRound !== "boolean") {
      throw new Error("Saved Frustration game contains an invalid player");
    }
    return {
      id: candidate.id,
      name: candidate.name,
      kind: candidate.kind,
      aiOpponentId: candidate.aiOpponentId as AiOpponentId | null,
      aiDifficulty: candidate.aiDifficulty as AiDifficulty | null,
      avatarId: candidate.avatarId as PlayerAvatarId | null,
      avatarBackground: candidate.avatarBackground as PlayerAvatarBackgroundId | null,
      teamId: candidate.teamId,
      stage: candidate.stage as number,
      score: candidate.score as number,
      hand: validateTileList(candidate.hand),
      completedStageThisRound: candidate.completedStageThisRound,
      qualifiedThisRound: candidate.qualifiedThisRound,
    };
  });
  const playerIds = players.map(({ id }) => id);
  const positionOccurrences = Object.fromEntries(Object.entries(value.positionOccurrences).map(([fingerprint, occurrences]) => {
    if (!/^[0-9a-f]{32}$/u.test(fingerprint)
      || !Number.isInteger(occurrences) || (occurrences as number) < 1 || (occurrences as number) > 3) {
      throw new Error("Saved Frustration game contains invalid position history");
    }
    return [fingerprint, occurrences as number];
  }));
  if (new Set(playerIds).size !== players.length
    || value.turnOrder.length !== players.length
    || new Set(value.turnOrder).size !== players.length
    || !value.turnOrder.every((id) => typeof id === "string" && playerIds.includes(id))
    || (value.currentTurnIndex as number) < 0 || (value.currentTurnIndex as number) >= players.length
    || (value.starterIndex as number) < 0 || (value.starterIndex as number) >= players.length
    || (value.teamMode && (players.length !== 4 || players.some(({ teamId }) => teamId === null)))
    || (!value.teamMode && players.some(({ teamId }) => teamId !== null))
    || new Set(players.filter(({ kind }) => kind === "computer").map(({ aiOpponentId }) => aiOpponentId)).size
      !== players.filter(({ kind }) => kind === "computer").length) {
    throw new Error("Saved Frustration game has an invalid turn or team configuration");
  }
  const stock = validateTileList(value.stock);
  const discardPile = validateTileList(value.discardPile);
  if (!Array.isArray(value.melds)) throw new Error("Saved Frustration game contains an invalid table");
  const melds = value.melds.map((meld) => validateSavedMeld(meld, playerIds));
  const physicalTiles = [
    ...stock,
    ...discardPile,
    ...players.flatMap(({ hand }) => hand),
    ...melds.flatMap(({ tiles }) => tiles.map(({ tile }) => tile)),
  ];
  if (physicalTiles.length !== createFrustrationTiles().length
    || new Set(physicalTiles.map(({ id }) => id)).size !== physicalTiles.length) {
    throw new Error("Saved Frustration game does not conserve its tile set");
  }
  if (!(value.roundWinnerId === null || (typeof value.roundWinnerId === "string" && playerIds.includes(value.roundWinnerId)))
    || !(value.winnerId === null || (typeof value.winnerId === "string" && playerIds.includes(value.winnerId)))
    || (value.status === "playing" && (value.phase === "finished" || value.roundWinnerId !== null || value.winnerId !== null))
    || (value.status !== "playing" && value.phase !== "finished")
    || (value.roundEndReason === "went-out" && value.roundWinnerId === null)
    || (value.roundEndReason === "stalemate" && value.roundWinnerId !== null)
    || (value.status === "playing" && value.roundEndReason !== null)
    || (value.status !== "playing" && value.roundEndReason === null)
    || (value.status === "game-finished") !== (value.winnerId !== null)) {
    throw new Error("Saved Frustration game has inconsistent completion state");
  }
  const events = value.events.map((candidate): FrustrationEvent => {
    if (!isRecord(candidate) || !Number.isInteger(candidate.turn) || (candidate.turn as number) < 1 || typeof candidate.message !== "string") {
      throw new Error("Saved Frustration game contains invalid history");
    }
    return { turn: candidate.turn as number, message: candidate.message };
  });
  return {
    rulesVersion: value.rulesVersion,
    status: value.status,
    phase: value.phase,
    roundNumber: value.roundNumber as number,
    turnNumber: value.turnNumber as number,
    starterIndex: value.starterIndex as number,
    currentTurnIndex: value.currentTurnIndex as number,
    teamMode: value.teamMode,
    players,
    turnOrder: value.turnOrder as string[],
    stock,
    discardPile,
    melds,
    positionOccurrences,
    roundEndReason: value.roundEndReason,
    roundWinnerId: value.roundWinnerId as string | null,
    winnerId: value.winnerId as string | null,
    message: value.message,
    events,
  };
}
