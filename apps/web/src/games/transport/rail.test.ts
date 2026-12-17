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
import { placeTransportRoadCell, undoLastTransportConstruction } from "./construction.ts";
import { buildTransportBridge, transportBridgeOptions } from "./bridges.ts";
import { convertTransportRouteCellsToRail, transportRailConversionOptions } from "./rail.ts";

function mapFixture(): TransportMap {
  const positions = [[1, 1], [5, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  return {
    id: "rail-fixture", version: "fixture-1", name: "Rail fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
}

function operationalState(preset: TransportPreset = "pioneer"): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset, victory: "network", density: "sparse" }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 4; index += 1) {
    state = placeTransportRoadCell(state, playerId, { x: start.x + direction * index, y: start.y });
  }
  assert.equal(state.routes[0]!.status, "operational");
  return state;
}

function operationalBridgeState(): TransportSetupState {
  const map = mapFixture();
  const terrain = [...map.terrain];
  terrain[1 * 20 + 3] = "water";
  terrain[1 * 20 + 4] = "water";
  const towns = map.towns.map((town, index) => index === 1 ? { ...town, x: 6 } : town);
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" }),
    { ...map, id: "rail-bridge-fixture", family: "river-valley", terrain, towns,
      bridgeSpans: [{ id: "river-two", cells: [{ x: 3, y: 1 }, { x: 4, y: 1 }] }] },
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  state = placeTransportRoadCell(state, player.id, start.x < 3 ? { x: 2, y: 1 } : { x: 5, y: 1 });
  const bridge = transportBridgeOptions(state, player.id).find(({ spanId }) => spanId === "river-two")!;
  state = buildTransportBridge(state, player.id, bridge.spanId, bridge.routeId);
  state = placeTransportRoadCell(state, player.id, bridge.toApproach);
  assert.equal(state.routes[0]!.status, "operational");
  return state;
}

test("progressive conversion keeps road economics until every route cell is rail", () => {
  let state = operationalState();
  const playerId = currentTransportPlayer(state)!.id;
  const route = state.routes[0]!;
  const roadIncome = calculateTransportTurnIncome(state, playerId);
  assert.equal(roadIncome.routeRevenueCents, 50_000);
  assert.equal(roadIncome.maintenanceCents, 10_000);

  for (let index = 0; index < route.cells.length; index += 1) {
    const option = transportRailConversionOptions(state, playerId).find(({ routeId, cells }) => routeId === route.id
      && cells.some((cell) => cell.x === route.cells[index]!.x && cell.y === route.cells[index]!.y))!;
    state = convertTransportRouteCellsToRail(state, playerId, route.id, option.cells);
    const income = calculateTransportTurnIncome(state, playerId);
    if (index < route.cells.length - 1) {
      assert.equal(income.routeRevenueCents, roadIncome.routeRevenueCents);
      assert.equal(income.maintenanceCents, roadIncome.maintenanceCents);
    }
  }

  assert.equal(state.cellModes.length, route.cells.length);
  assert.equal(state.turnAllowances.developmentMoves, route.cells.length);
  const railIncome = calculateTransportTurnIncome(state, playerId);
  assert.equal(railIncome.routeRevenueCents, 100_000);
  assert.equal(railIncome.maintenanceCents, 30_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("the latest conversion is reversible with exact costs and mode restored", () => {
  let state = operationalState();
  const playerId = currentTransportPlayer(state)!.id;
  const route = state.routes[0]!;
  const before = state.players.find(({ id }) => id === playerId)!;
  const option = transportRailConversionOptions(state, playerId).find(({ routeId }) => routeId === route.id)!;
  state = convertTransportRouteCellsToRail(state, playerId, route.id, option.cells);
  assert.equal(state.players.find(({ id }) => id === playerId)!.cashCents, before.cashCents - 50_000);
  state = undoLastTransportConstruction(state, playerId);
  assert.equal(state.cellModes.length, 0);
  assert.equal(state.turnAllowances.developmentMoves, 0);
  assert.equal(state.players.find(({ id }) => id === playerId)!.cashCents, before.cashCents);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("resource presets require two stone and two iron per converted cell", () => {
  let state = operationalState("merchant");
  const playerId = currentTransportPlayer(state)!.id;
  const route = state.routes[0]!;
  assert.match(transportRailConversionOptions(state, playerId)[0]!.unavailableReason!, /stone and iron/);
  state = buyTransportMaterials(state, playerId, "stone", 8);
  state = buyTransportMaterials(state, playerId, "iron", 8);
  for (const cell of route.cells) {
    const option = transportRailConversionOptions(state, playerId).find(({ cells }) => cells.some((candidate) => candidate.x === cell.x && candidate.y === cell.y))!;
    state = convertTransportRouteCellsToRail(state, playerId, route.id, option.cells);
  }
  const player = state.players.find(({ id }) => id === playerId)!;
  assert.equal(player.materials.stone, 0);
  assert.equal(player.materials.iron, 0);
  const income = calculateTransportTurnIncome(state, playerId);
  const production = income.materialsProduced.wood + income.materialsProduced.stone + income.materialsProduced.iron
    + income.foodCashCents / 12_500;
  assert.equal(production > 0, true);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("unfinished routes cannot be converted", () => {
  let state = operationalState();
  const playerId = currentTransportPlayer(state)!.id;
  state = {
    ...state,
    routes: state.routes.map((route) => ({ ...route, destination: null, status: "unfinished" as const })),
  };
  assert.equal(transportRailConversionOptions(state, playerId).length, 0);
});

test("every cell in a declared bridge span converts atomically", () => {
  let state = operationalBridgeState();
  const playerId = currentTransportPlayer(state)!.id;
  const route = state.routes[0]!;
  const option = transportRailConversionOptions(state, playerId).find(({ cells }) => cells.length === 2)!;
  assert.equal(option.developmentMoveCost, 2);
  assert.equal(option.cashCostCents, 100_000);
  state = convertTransportRouteCellsToRail(state, playerId, route.id, option.cells);
  assert.deepEqual(state.cellModes.map(({ cell }) => cell), option.cells);
  assert.equal(state.turnAllowances.developmentMoves, 2);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});
