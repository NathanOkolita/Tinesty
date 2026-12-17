import assert from "node:assert/strict";
import test from "node:test";
import {
  buyTransportMaterials,
  calculateTransportTurnIncome,
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  selectTransportStartingVillage,
  validateTransportSetupState,
  type TransportMap,
  type TransportPreset,
  type TransportSetupState,
} from "./domain.ts";
import { undoLastTransportConstruction } from "./construction.ts";
import { placeTransportShippingCell, transportShippingOptions } from "./shipping.ts";

function shippingMap(): TransportMap {
  const terrain = Array.from({ length: 400 }, () => "land" as const) as ("land" | "water")[];
  for (const x of [2, 3, 4]) terrain[1 * 20 + x] = "water";
  const positions = [[1, 1], [5, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  return {
    id: "shipping-fixture", version: "fixture-1", name: "Shipping fixture",
    family: "coast-islands", density: "sparse", width: 20, height: 20, terrain, bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({
      id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: index < 2,
    })),
  };
}

function playingState(preset: TransportPreset = "pioneer"): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset, victory: "network", density: "sparse" }),
    shippingMap(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  return state;
}

function completeShippingRoute(state: TransportSetupState): TransportSetupState {
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  const direction = start.x === 5 ? -1 : 1;
  for (let index = 1; index <= 3; index += 1) {
    state = placeTransportShippingCell(state, playerId, { x: start.x + direction * index, y: 1 });
  }
  return state;
}

test("shipping builds only over water between accessible ports with exact Pioneer costs", () => {
  let state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  assert.deepEqual(transportShippingOptions(state, playerId).map(({ x, y }) => ({ x, y })), [{ x: 4, y: 1 }]);
  state = completeShippingRoute(state);
  const route = state.routes[0]!;
  const player = state.players.find(({ id }) => id === playerId)!;
  assert.equal(route.mode, "shipping");
  assert.equal(route.status, "operational");
  assert.equal(route.cells.length, 3);
  assert.equal(player.cashCents, 1_100_000);
  assert.equal(player.routeTiles, 3);
  assert.equal(state.turnAllowances.constructionPlacements, 3);
  const income = calculateTransportTurnIncome(state, playerId);
  assert.equal(income.routeRevenueCents, 75_000);
  assert.equal(income.maintenanceCents, 15_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("Merchant shipping requires two wood and two iron per occupied water cell", () => {
  let state = playingState("merchant");
  const playerId = currentTransportPlayer(state)!.id;
  assert.match(transportShippingOptions(state, playerId)[0]!.unavailableReason!, /wood and iron/);
  state = buyTransportMaterials(state, playerId, "wood", 6);
  state = buyTransportMaterials(state, playerId, "iron", 6);
  state = completeShippingRoute(state);
  const player = state.players.find(({ id }) => id === playerId)!;
  assert.deepEqual(player.materials, { wood: 0, stone: 0, iron: 0 });
  const shippingIncome = calculateTransportTurnIncome(state, playerId);
  const roadIncome = calculateTransportTurnIncome({ ...state, routes: state.routes.map((route) => ({ ...route, mode: "road" as const })) }, playerId);
  assert.equal(shippingIncome.materialsProduced.wood, roadIncome.materialsProduced.wood * 2);
  assert.equal(shippingIncome.materialsProduced.stone, roadIncome.materialsProduced.stone * 2);
  assert.equal(shippingIncome.materialsProduced.iron, roadIncome.materialsProduced.iron * 2);
  assert.equal(shippingIncome.foodCashCents, roadIncome.foodCashCents * 2);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("the latest shipping placement and completion reward undo exactly", () => {
  let state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  const direction = start.x === 5 ? -1 : 1;
  state = placeTransportShippingCell(state, playerId, { x: start.x + direction, y: 1 });
  state = placeTransportShippingCell(state, playerId, { x: start.x + direction * 2, y: 1 });
  const beforeCompletion = state;
  state = placeTransportShippingCell(state, playerId, { x: start.x + direction * 3, y: 1 });
  assert.equal(state.routes[0]!.status, "operational");
  state = undoLastTransportConstruction(state, playerId);
  assert.deepEqual(state, beforeCompletion);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("non-port towns and land cells never become shipping origins or paths", () => {
  const state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  assert.equal(transportShippingOptions(state, playerId).some(({ x, y }) => state.map.terrain[y * state.map.width + x] !== "water"), false);
  assert.throws(() => placeTransportShippingCell(state, playerId, { x: 6, y: 1 }), /not a legal shipping placement/);
});
