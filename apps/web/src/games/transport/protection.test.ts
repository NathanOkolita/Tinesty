import assert from "node:assert/strict";
import test from "node:test";
import {
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  selectTransportStartingVillage,
  validateTransportSetupState,
  type TransportMap,
  type TransportPreset,
  type TransportSetupState,
} from "./domain.ts";
import { placeTransportRoadCell, undoLastTransportConstruction } from "./construction.ts";
import { protectTransportRouteCells, transportProtectionOptions } from "./protection.ts";

function mapFixture(): TransportMap {
  const positions = [[1, 1], [5, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  return {
    id: "protection-fixture", version: "fixture-1", name: "Protection fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
}

function operationalState(preset: TransportPreset): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset, victory: "network", density: "sparse" }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 4; index += 1) state = placeTransportRoadCell(state, player.id, { x: start.x + direction * index, y: start.y });
  assert.equal(state.routes[0]!.status, "operational");
  return state;
}

test("Merchant and Dynasty may protect operational route cells using development moves", () => {
  let state = operationalState("merchant");
  const player = currentTransportPlayer(state)!;
  const route = state.routes[0]!;
  const option = transportProtectionOptions(state, player.id).find(({ routeId }) => routeId === route.id)!;
  const beforeCash = player.cashCents;
  state = protectTransportRouteCells(state, player.id, route.id, option.cells);
  assert.equal(state.protectedCells.length, 1);
  assert.equal(state.turnAllowances.developmentMoves, 1);
  assert.equal(state.players.find(({ id }) => id === player.id)!.cashCents, beforeCash - 50_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);

  const tampered = structuredClone(state);
  (tampered.events.at(-1) as { cashCostCents: number }).cashCostCents = 1;
  assert.throws(() => validateTransportSetupState(tampered), /route-protection/);
});

test("Pioneer cannot protect routes and the latest protection can be undone exactly", () => {
  const pioneer = operationalState("pioneer");
  assert.equal(transportProtectionOptions(pioneer, currentTransportPlayer(pioneer)!.id).length, 0);

  let merchant = operationalState("merchant");
  const player = currentTransportPlayer(merchant)!;
  const route = merchant.routes[0]!;
  const option = transportProtectionOptions(merchant, player.id)[0]!;
  const beforeCash = player.cashCents;
  merchant = protectTransportRouteCells(merchant, player.id, route.id, option.cells);
  merchant = undoLastTransportConstruction(merchant, player.id);
  assert.equal(merchant.protectedCells.length, 0);
  assert.equal(merchant.turnAllowances.developmentMoves, 0);
  assert.equal(merchant.players.find(({ id }) => id === player.id)!.cashCents, beforeCash);
});
