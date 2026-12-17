import {
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  endTransportTurn,
  selectTransportStartingVillage,
  validateTransportSetupState,
  type TransportMap,
  type TransportPreset,
  type TransportSetupState,
  type TransportVictory,
} from "./domain.ts";
import { placeTransportRoadCell, transportConstructionOptions } from "./construction.ts";
import { playTransportComputerAction } from "./ai.ts";
import { configuredAiSeats, getAiOpponent, type AiDifficulty, type AiOpponentId } from "../../lib/aiRoster.ts";

function canStartRoad(map: TransportMap, townId: string): boolean {
  const town = map.towns.find(({ id }) => id === townId)!;
  const townCells = new Set(map.towns.map(({ x, y }) => `${x},${y}`));
  return [[town.x - 1, town.y], [town.x + 1, town.y], [town.x, town.y - 1], [town.x, town.y + 1]]
    .some(([x, y]) => x! >= 0 && x! < map.width && y! >= 0 && y! < map.height
      && map.terrain[y! * map.width + x!] === "land" && !townCells.has(`${x},${y}`));
}

/**
 * Exercises only Transport's implemented local-human boundary. It intentionally
 * does not invent computer policy, scoring, or an endgame.
 */
export function runTransportLocalPreviewProbe(map: TransportMap, seed: number): TransportSetupState {
  const villages = map.towns.filter(({ id }) => canStartRoad(map, id)).slice(0, 2);
  if (villages.length !== 2) throw new Error(`${map.id} does not offer two legal local road starts`);
  let state: TransportSetupState = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: map.density }),
    map,
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    seed,
  );
  for (let index = 0; index < state.selectionOrder.length; index += 1) {
    state = selectTransportStartingVillage(state, state.selectionOrder[index]!, villages[index]!.id);
  }
  for (let turn = 0; turn < 2; turn += 1) {
    const player = currentTransportPlayer(state);
    if (!player) throw new Error(`${map.id} did not enter local Transport play`);
    const option = transportConstructionOptions(state, player.id)[0];
    if (!option) throw new Error(`${map.id} did not expose a legal first road for ${player.name}`);
    state = placeTransportRoadCell(state, player.id, option);
    state = validateTransportSetupState(JSON.parse(JSON.stringify(state)));
    state = endTransportTurn(state, player.id);
    state = validateTransportSetupState(JSON.parse(JSON.stringify(state)));
  }
  return state;
}

export type TransportComputerSimulationResult = Readonly<{
  state: TransportSetupState;
  actions: number;
}>;

/** Runs the strict local computer adapter without presentation delays. */
export function simulateTransportComputerGame({
  map,
  seed,
  playerCount = 2,
  difficulty = "intermediate",
  difficulties,
  opponentIds,
  preset = "pioneer",
  victory = "network",
  actionLimit = 1_000,
}: {
  map: TransportMap;
  seed: number;
  playerCount?: 2 | 3 | 4;
  difficulty?: AiDifficulty;
  difficulties?: readonly AiDifficulty[];
  opponentIds?: readonly AiOpponentId[];
  preset?: TransportPreset;
  victory?: TransportVictory;
  actionLimit?: number;
}): TransportComputerSimulationResult {
  if (!Number.isInteger(actionLimit) || actionLimit < 1) throw new Error("Transport computer action limit must be positive");
  if (difficulties && difficulties.length !== playerCount) {
    throw new Error("Transport mixed difficulties must match the player count");
  }
  const configuredSeats = configuredAiSeats(playerCount, { opponentIds, difficulties });
  let state = createTransportSetup(
    createTransportMatchConfig({
      playerCount,
      preset,
      victory,
      density: map.density,
      roundCap: map.density === "sparse" ? 15 : map.density === "moderate" ? 25 : 40,
    }),
    map,
    Array.from({ length: playerCount }, (_, index) => {
      const seat = configuredSeats[index]!;
      const opponent = getAiOpponent(seat.opponentId)!;
      return {
        id: `computer-${index + 1}`,
        name: opponent.name,
        kind: "computer" as const,
        aiOpponentId: opponent.id,
        aiDifficulty: difficulties ? seat.difficulty : difficulty,
      };
    }),
    seed,
  );
  let actions = 0;
  while (state.status !== "completed" && actions < actionLimit) {
    let attemptedState: TransportSetupState | null = null;
    try {
      attemptedState = playTransportComputerAction(state);
      state = attemptedState;
    } catch (error) {
      const active = currentTransportPlayer(state);
      const diagnosticState = attemptedState ?? state;
      const routes = diagnosticState.routes.map(({ id, ownerId, mode, origin, destination, cells, status }) => ({
        id, ownerId, mode, origin: origin?.id ?? null, destination: destination?.id ?? null, cells, status,
      }));
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`${map.id} Transport computer action ${actions + 1} failed at turn ${state.turnNumber} for ${active?.id ?? "no active player"}; reason=${reason}; event=${JSON.stringify(diagnosticState.events.at(-1) ?? null)}; routes=${JSON.stringify(routes)}`, { cause: error });
    }
    actions += 1;
  }
  if (state.status !== "completed") throw new Error(`${map.id} exceeded the Transport computer action limit`);
  return { state: validateTransportSetupState(JSON.parse(JSON.stringify(state))), actions };
}
