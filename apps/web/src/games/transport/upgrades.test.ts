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
  type TransportSetupState,
} from "./domain.ts";
import { placeTransportRoadCell, undoLastTransportConstruction } from "./construction.ts";
import { buildTransportBridge, transportBridgeOptions } from "./bridges.ts";
import { convertTransportRouteCellsToRail } from "./rail.ts";
import { transportRouteAssetValueCents } from "./scoring.ts";
import { transportInfrastructureUpgradeOptions, upgradeTransportInfrastructure } from "./upgrades.ts";
import { placeTransportShippingCell } from "./shipping.ts";

function operationalDynasty(): TransportSetupState {
  const positions = [[1, 1], [5, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  const map: TransportMap = {
    id: "upgrade-fixture", version: "fixture-1", name: "Upgrade fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "dynasty", victory: "network", density: "sparse" }),
    map,
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 4; index += 1) state = placeTransportRoadCell(state, player.id, { x: start.x + direction * index, y: start.y });
  return state;
}

function operationalDynastyBridge(): TransportSetupState {
  const positions = [[1, 1], [6, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  const terrain = Array.from({ length: 400 }, () => "land" as const) as ("land" | "water")[];
  terrain[23] = "water"; terrain[24] = "water";
  const map: TransportMap = {
    id: "upgrade-bridge-fixture", version: "fixture-1", name: "Upgrade bridge fixture",
    family: "river-valley", density: "sparse", width: 20, height: 20, terrain,
    bridgeSpans: [{ id: "river-two", cells: [{ x: 3, y: 1 }, { x: 4, y: 1 }] }],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "dynasty", victory: "network", density: "sparse" }), map,
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }], 42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const player = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, player.id, "stone", 12);
  state = buyTransportMaterials(state, player.id, "iron", 4);
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  state = placeTransportRoadCell(state, player.id, start.x < 3 ? { x: 2, y: 1 } : { x: 5, y: 1 });
  const bridge = transportBridgeOptions(state, player.id).find(({ spanId }) => spanId === "river-two")!;
  state = buildTransportBridge(state, player.id, bridge.spanId, bridge.routeId);
  state = placeTransportRoadCell(state, player.id, start.x < 3 ? { x: 5, y: 1 } : { x: 2, y: 1 });
  return state;
}

function operationalDynastyShipping(): TransportSetupState {
  const terrain = Array.from({ length: 400 }, () => "land" as const) as ("land" | "water")[];
  for (const x of [2, 3, 4]) terrain[20 + x] = "water";
  const positions = [[1, 1], [5, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  const map: TransportMap = {
    id: "upgrade-shipping-fixture", version: "fixture-1", name: "Upgrade shipping fixture",
    family: "coast-islands", density: "sparse", width: 20, height: 20, terrain, bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: index < 2 })),
  };
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "dynasty", victory: "network", density: "sparse" }), map,
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }], 42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const player = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, player.id, "wood", 12);
  state = buyTransportMaterials(state, player.id, "iron", 12);
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const direction = start.x === 5 ? -1 : 1;
  for (let index = 1; index <= 3; index += 1) state = placeTransportShippingCell(state, player.id, { x: start.x + direction * index, y: 1 });
  return state;
}

test("Dynasty road upgrades use exact per-cell costs and lowest common route level", () => {
  let state = operationalDynasty();
  const player = currentTransportPlayer(state)!;
  const route = state.routes[0]!;
  assert.equal(transportInfrastructureUpgradeOptions(state, player.id)[0]!.affordable, false);
  const beforeValue = transportRouteAssetValueCents(state, route.id);
  state = buyTransportMaterials(state, player.id, "stone", 16);
  for (const cell of route.cells) {
    const option = transportInfrastructureUpgradeOptions(state, player.id).find((candidate) => candidate.cells.some((value) => value.x === cell.x && value.y === cell.y))!;
    state = upgradeTransportInfrastructure(state, player.id, route.id, option.cells);
  }
  assert.equal(state.cellLevels.length, 4);
  assert.equal(state.turnAllowances.developmentMoves, 4);
  const income = calculateTransportTurnIncome(state, player.id);
  assert.equal(income.routeRevenueCents, 75_000);
  assert.equal(income.maintenanceCents, 15_000);
  assert.equal(transportRouteAssetValueCents(state, route.id), beforeValue + 600_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  const tampered = structuredClone(state);
  (tampered.events.at(-1) as { cashCostCents: number }).cashCostCents = 1;
  assert.throws(() => validateTransportSetupState(tampered), /infrastructure-upgrade/);
});

test("rail conversion preserves a developed cell level and undo restores both steps exactly", () => {
  let state = operationalDynasty();
  const player = currentTransportPlayer(state)!;
  const route = state.routes[0]!;
  state = buyTransportMaterials(state, player.id, "stone", 6);
  state = buyTransportMaterials(state, player.id, "iron", 2);
  const beforeDevelopment = structuredClone(state);
  const upgrade = transportInfrastructureUpgradeOptions(state, player.id)[0]!;
  state = upgradeTransportInfrastructure(state, player.id, route.id, upgrade.cells);
  const developed = state.cellLevels[0]!;
  state = convertTransportRouteCellsToRail(state, player.id, route.id, upgrade.cells);
  assert.equal(state.cellLevels.find(({ cell }) => cell.x === developed.cell.x && cell.y === developed.cell.y)?.level, 2);
  assert.equal(state.cellModes.length, 1);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  state = undoLastTransportConstruction(state, player.id);
  assert.equal(state.cellModes.length, 0);
  assert.equal(state.cellLevels[0]?.level, 2);
  state = undoLastTransportConstruction(state, player.id);
  assert.equal(state.cellLevels.length, 0);
  assert.deepEqual(state.players, beforeDevelopment.players);
  assert.equal(state.turnAllowances.developmentMoves, 0);
});

test("non-Dynasty presets cannot develop advanced route levels", () => {
  const dynasty = operationalDynasty();
  const merchant = { ...dynasty, config: { ...dynasty.config, preset: "merchant" as const } };
  assert.equal(transportInfrastructureUpgradeOptions(merchant, currentTransportPlayer(merchant)!.id).length, 0);
});

test("a single cell may advance multiple paid levels in one turn without raising the route tier early", () => {
  let state = operationalDynasty();
  const player = currentTransportPlayer(state)!;
  const route = state.routes[0]!;
  state = buyTransportMaterials(state, player.id, "stone", 8);
  let option = transportInfrastructureUpgradeOptions(state, player.id)[0]!;
  const target = option.cells[0]!;
  state = upgradeTransportInfrastructure(state, player.id, route.id, option.cells);
  option = transportInfrastructureUpgradeOptions(state, player.id).find((candidate) => candidate.cells[0]!.x === target.x
    && candidate.cells[0]!.y === target.y)!;
  assert.equal(option.fromLevel, 2);
  assert.equal(option.toLevel, 3);
  state = upgradeTransportInfrastructure(state, player.id, route.id, option.cells);
  assert.equal(state.cellLevels.find(({ cell }) => cell.x === option.cells[0]!.x && cell.y === option.cells[0]!.y)?.level, 3);
  assert.equal(calculateTransportTurnIncome(state, player.id).routeRevenueCents, 50_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("declared bridge development is atomic and cannot expose a partial tier", () => {
  let state = operationalDynastyBridge();
  const player = currentTransportPlayer(state)!;
  const option = transportInfrastructureUpgradeOptions(state, player.id).find(({ cells }) => cells.length === 2)!;
  assert.equal(option.stoneCost, 8);
  assert.equal(option.developmentMoveCost, 2);
  state = upgradeTransportInfrastructure(state, player.id, option.routeId, option.cells);
  assert.deepEqual(state.cellLevels.filter(({ cell }) => cell.y === 1 && (cell.x === 3 || cell.x === 4)).map(({ level }) => level), [2, 2]);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("commercial shipping applies its approved revenue, resource, and maintenance tier together", () => {
  let state = operationalDynastyShipping();
  const player = currentTransportPlayer(state)!;
  const route = state.routes[0]!;
  const minor = calculateTransportTurnIncome(state, player.id);
  for (const cell of route.cells) {
    const option = transportInfrastructureUpgradeOptions(state, player.id).find((candidate) => candidate.cells.some((value) => value.x === cell.x && value.y === cell.y))!;
    state = upgradeTransportInfrastructure(state, player.id, route.id, option.cells);
  }
  const commercial = calculateTransportTurnIncome(state, player.id);
  assert.equal(minor.routeRevenueCents, 75_000);
  assert.equal(commercial.routeRevenueCents, 112_500);
  assert.equal(commercial.maintenanceCents, 22_500);
  assert.equal(commercial.materialsProduced.wood + commercial.materialsProduced.stone + commercial.materialsProduced.iron,
    (minor.materialsProduced.wood + minor.materialsProduced.stone + minor.materialsProduced.iron) * 3 / 2);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});
