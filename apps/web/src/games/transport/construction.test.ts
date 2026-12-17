import assert from "node:assert/strict";
import test from "node:test";
import {
  buyTransportRouteTiles,
  buyTransportMaterials,
  calculateTransportRouteEconomy,
  calculateTransportTurnIncome,
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  endTransportTurn,
  selectTransportStartingVillage,
  sellTransportMaterials,
  TRANSPORT_RULES,
  validateTransportSetupState,
  type TransportMap,
  type TransportSetupState,
} from "./domain.ts";
import {
  canUndoLastTransportConstruction,
  placeTransportRailCell,
  placeTransportRoadCell,
  transportConstructionOptions,
  transportRailConstructionOptions,
  undoLastTransportConstruction,
} from "./construction.ts";
import { buildTransportBridge, transportBridgeOptions } from "./bridges.ts";
import { placeTransportShippingCell } from "./shipping.ts";

function mapFixture(): TransportMap {
  const positions = [[1, 1], [5, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  return {
    id: "construction-fixture", version: "fixture-1", name: "Construction fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
}

function playingState(): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  return state;
}

function bridgeMapFixture(): TransportMap {
  const map = mapFixture();
  const terrain = [...map.terrain];
  terrain[1 * 20 + 3] = "water";
  return { ...map, id: "bridge-fixture", family: "river-valley", terrain, bridgeSpans: [{ id: "river-1", cells: [{ x: 3, y: 1 }] }] };
}

function bridgePlayingState(preset: "pioneer" | "merchant" = "pioneer"): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset, victory: "network", density: "sparse" }),
    bridgeMapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  return state;
}

function longBridgePlayingState(): TransportSetupState {
  const map = mapFixture();
  const terrain = [...map.terrain];
  terrain[2 * 20 + 3] = "water";
  terrain[2 * 20 + 4] = "water";
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" }),
    { ...map, id: "long-bridge-fixture", family: "river-valley", terrain, bridgeSpans: [{ id: "river-2", cells: [{ x: 3, y: 2 }, { x: 4, y: 2 }] }] },
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  return state;
}

function shippingBridgePlayingState(): TransportSetupState {
  const terrain = Array.from({ length: 400 }, () => "land" as const) as ("land" | "water")[];
  terrain[1 * 20 + 3] = "water";
  const towns = [
    { id: "road-port", name: "Roadstead", x: 1, y: 1, portEligible: false },
    { id: "north-port", name: "North Harbor", x: 3, y: 0, portEligible: true },
    { id: "south-port", name: "South Harbor", x: 3, y: 2, portEligible: true },
    { id: "town-4", name: "Town 4", x: 8, y: 1, portEligible: false },
    { id: "town-5", name: "Town 5", x: 12, y: 1, portEligible: false },
    { id: "town-6", name: "Town 6", x: 16, y: 1, portEligible: false },
    { id: "town-7", name: "Town 7", x: 1, y: 7, portEligible: false },
    { id: "town-8", name: "Town 8", x: 7, y: 7, portEligible: false },
    { id: "town-9", name: "Town 9", x: 13, y: 7, portEligible: false },
    { id: "town-10", name: "Town 10", x: 18, y: 12, portEligible: false },
  ];
  const map: TransportMap = {
    id: "shipping-bridge-fixture", version: "fixture-1", name: "Shipping bridge fixture",
    family: "river-valley", density: "sparse", width: 20, height: 20, terrain, towns,
    bridgeSpans: [{ id: "shipping-crossing", cells: [{ x: 3, y: 1 }] }],
  };
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" }),
    map,
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  // Selection reverses into turn order, so the second selector receives the
  // port and opens the shipping lane before the land player's bridge turn.
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "road-port");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "north-port");
  return state;
}

test("a player's first route can begin only beside their starting village", () => {
  const state = playingState();
  const player = currentTransportPlayer(state)!;
  const village = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const options = transportConstructionOptions(state, player.id);
  assert.equal(options.length, 4);
  assert.equal(options.every((cell) => Math.abs(cell.x - village.x) + Math.abs(cell.y - village.y) === 1), true);
  assert.throws(() => placeTransportRoadCell(state, player.id, { x: 10, y: 10 }), /not a legal/);
});

test("road placements consume tiles, charge only placements four through six, and replay strictly", () => {
  let state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 4; index += 1) {
    state = placeTransportRoadCell(state, playerId, { x: start.x + direction * index, y: start.y });
  }
  const player = currentTransportPlayer(state)!;
  assert.equal(player.routeTiles, 2);
  assert.equal(player.cashCents, 1_200_000);
  assert.equal(state.turnAllowances.constructionPlacements, 4);
  assert.equal(state.routes.length, 1);
  assert.equal(state.routes[0]!.status, "operational");
  assert.equal(player.materialStorage, 36);
  assert.notEqual(state.routes[0]!.destination?.id, start.id);
  assert.deepEqual(state.townMilestoneAwards, [{ townId: state.routes[0]!.destination!.id, milestone: 1 }]);
  assert.deepEqual((state.events.at(-1) as Extract<(typeof state.events)[number], { type: "route-cell-placed" }>).townReward, {
    townId: state.routes[0]!.destination!.id,
    milestone: 1,
    cashCents: 250_000,
    routeTiles: 1,
  });
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("direct rail construction charges every cell and immediately uses rail economy", () => {
  let state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 4; index += 1) {
    state = placeTransportRailCell(state, playerId, { x: start.x + direction * index, y: start.y });
  }
  const route = state.routes[0]!;
  assert.equal(route.mode, "rail");
  assert.equal(route.status, "operational");
  assert.equal(currentTransportPlayer(state)!.cashCents, 1_000_000, "four rail costs and the fourth-placement fee offset the first town reward");
  const income = calculateTransportTurnIncome(state, playerId);
  assert.equal(income.routeRevenueCents, 100_000);
  assert.equal(income.maintenanceCents, 30_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  state = undoLastTransportConstruction(state, playerId);
  assert.equal(state.routes[0]!.cells.length, 3);
  assert.equal(currentTransportPlayer(state)!.cashCents, 850_000);
  assert.equal(state.routes[0]!.status, "unfinished");
});

test("resource-mode direct rail requires two stone and two iron per cell", () => {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory: "wealth", density: "sparse" }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const player = currentTransportPlayer(state)!;
  const option = transportRailConstructionOptions(state, player.id)[0]!;
  assert.throws(() => placeTransportRailCell(state, player.id, option), /stone and iron/);
  state = buyTransportMaterials(state, player.id, "stone", 2);
  state = buyTransportMaterials(state, player.id, "iron", 2);
  state = placeTransportRailCell(state, player.id, option);
  assert.deepEqual(currentTransportPlayer(state)!.materials, { wood: 0, stone: 0, iron: 0 });
  assert.equal(state.routes[0]!.mode, "rail");
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("construction allowance resets on the next turn while committed roads stay on the board", () => {
  let state = playingState();
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const cell = transportConstructionOptions(state, player.id)[0]!;
  state = placeTransportRoadCell(state, player.id, cell);
  state = endTransportTurn(state, player.id);
  assert.equal(state.turnAllowances.constructionPlacements, 0);
  assert.equal(state.routes.length, 1);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  assert.notEqual(currentTransportPlayer(state)?.id, player.id);
  assert.notEqual(`${start.x},${start.y}`, `${cell.x},${cell.y}`);
});

test("availability income pays operational road revenue and charges each owned tile once", () => {
  let state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 4; index += 1) state = placeTransportRoadCell(state, playerId, { x: start.x + direction * index, y: start.y });
  const beforeIncome = state.players.find(({ id }) => id === playerId)!.cashCents;
  const expected = calculateTransportTurnIncome(state, playerId);
  assert.equal(expected.routeRevenueCents, 50_000);
  assert.equal(expected.maintenanceCents, 10_000);
  assert.deepEqual(calculateTransportRouteEconomy(state, state.routes[0]!.id), {
    revenueCents: 50_000,
    maintenanceCents: 10_000,
    production: { wood: 0, stone: 0, iron: 0, food: 0 },
  });
  state = endTransportTurn(state, playerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  assert.equal(state.players.find(({ id }) => id === playerId)!.cashCents, beforeIncome + 40_000);
  const income = state.events.at(-1)!;
  assert.equal(income.type, "turn-income-collected");
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("resource presets produce endpoint terrain and convert food at turn availability", () => {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory: "wealth", density: "sparse" }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 4; index += 1) state = placeTransportRoadCell(state, playerId, { x: start.x + direction * index, y: start.y });
  const expected = calculateTransportTurnIncome(state, playerId);
  assert.equal(expected.materialsProduced.wood + expected.materialsProduced.stone
    + expected.materialsProduced.iron + expected.foodCashCents / TRANSPORT_RULES.foodConversionCents > 0, true);
  state = endTransportTurn(state, playerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  assert.deepEqual(state.players.find(({ id }) => id === playerId)!.materials, expected.resultingMaterials);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("the latest road draft can be undone with its tile and paid fee restored", () => {
  let state = playingState();
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const cells = [
    { x: start.x, y: start.y + 1 }, { x: start.x + 1, y: start.y + 1 },
    { x: start.x + 2, y: start.y + 1 }, { x: start.x + 3, y: start.y + 1 },
  ];
  for (const cell of cells) state = placeTransportRoadCell(state, player.id, cell);
  assert.equal(currentTransportPlayer(state)!.cashCents, 950_000);
  assert.equal(canUndoLastTransportConstruction(state, player.id), true);
  state = undoLastTransportConstruction(state, player.id);
  assert.equal(currentTransportPlayer(state)!.cashCents, 1_000_000);
  assert.equal(currentTransportPlayer(state)!.routeTiles, 2);
  assert.equal(state.turnAllowances.constructionPlacements, 3);
  assert.equal(state.routes[0]!.cells.length, 3);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("ordinary route cells cannot branch and a player cannot exceed six placements", () => {
  let state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  state = placeTransportRoadCell(state, playerId, { x: start.x, y: start.y + 1 });
  state = placeTransportRoadCell(state, playerId, { x: start.x + 1, y: start.y + 1 });
  assert.equal(transportConstructionOptions(state, playerId).some(({ x, y }) => x === start.x - 1 && y === start.y + 1), false);
  // Give the player enough inventory to exercise the full allowance without
  // involving the independent tile-purchase action.
  state = { ...state, players: state.players.map((player) => player.id === playerId ? { ...player, routeTiles: 10 } : player) };
  state = placeTransportRoadCell(state, playerId, { x: start.x + 2, y: start.y + 1 });
  state = placeTransportRoadCell(state, playerId, { x: start.x + 3, y: start.y + 1 });
  state = placeTransportRoadCell(state, playerId, { x: start.x + 4, y: start.y + 1 });
  state = placeTransportRoadCell(state, playerId, { x: start.x + 5, y: start.y + 1 });
  assert.equal(transportConstructionOptions(state, playerId).length, 0);
  assert.throws(() => placeTransportRoadCell(state, playerId, { x: start.x + 6, y: start.y + 1 }), /not a legal/);
});

test("completing a route cannot create a three-way ordinary cell beside its origin", () => {
  const state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  const routes = [{
    id: "dc-u-turn", ownerId: playerId, mode: "road" as const, createdSequence: 1,
    parentRouteId: "support", absorbedRouteIds: [],
    origin: { kind: "dc" as const, id: "dc-origin", x: 8, y: 1 }, destination: null,
    originConnectionCell: { x: 8, y: 2 }, cells: [{ x: 8, y: 2 }, { x: 9, y: 2 }],
    status: "unfinished" as const, assetValuePercent: 100 as const,
  }];
  const option = transportConstructionOptions({ ...state, routes }, playerId)
    .find(({ x, y }) => x === 9 && y === 1);
  assert.equal(option?.routeIds.includes("dc-u-turn") ?? false, false);
});

test("a placement touching two unfinished routes requires an explicit route choice", () => {
  let state = playingState();
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const first = { x: start.x + 1, y: start.y };
  const second = { x: start.x, y: start.y + 1 };
  state = placeTransportRoadCell(state, player.id, first);
  state = endTransportTurn(state, player.id);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  state = placeTransportRoadCell(state, player.id, second);
  const ambiguous = transportConstructionOptions(state, player.id).find(({ x, y }) => x === start.x + 1 && y === start.y + 1)!;
  assert.equal(ambiguous.routeIds.length, 2);
  assert.throws(() => placeTransportRoadCell(state, player.id, ambiguous), /Choose the intended/);
  const chosen = placeTransportRoadCell(state, player.id, ambiguous, { routeId: ambiguous.routeIds[0] });
  assert.equal(chosen.routes.find(({ id }) => id === ambiguous.routeIds[0])?.cells.length, 2);
  assert.equal(chosen.routes.find(({ id }) => id === ambiguous.routeIds[1])?.cells.length, 1);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(chosen))), chosen);
});

test("two eligible unfinished paths can be intentionally merged with the oldest identity", () => {
  let state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  const start = state.map.towns.find(({ id }) => id === currentTransportPlayer(state)!.startingVillageId)!;
  const other = state.map.towns.find((town) => town.y === start.y && Math.abs(town.x - start.x) === 4)!;
  const left = start.x < other.x ? start : other;
  const right = start.x < other.x ? other : start;
  const direction = other.x > start.x ? 1 : -1;
  for (let index = 1; index <= 3; index += 1) state = placeTransportRoadCell(state, playerId, { x: start.x + direction * index, y: start.y });
  state = endTransportTurn(state, playerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);

  state = buyTransportRouteTiles(state, playerId, 3);
  state = placeTransportRoadCell(state, playerId, { x: left.x, y: left.y + 1 });
  state = placeTransportRoadCell(state, playerId, { x: left.x + 1, y: left.y + 1 });
  const olderId = state.routes.find((route) => route.status === "unfinished")!.id;
  state = endTransportTurn(state, playerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);

  state = buyTransportRouteTiles(state, playerId, 3);
  state = placeTransportRoadCell(state, playerId, { x: right.x, y: right.y + 1 });
  state = placeTransportRoadCell(state, playerId, { x: right.x - 1, y: right.y + 1 });
  const target = transportConstructionOptions(state, playerId).find(({ x, y }) => x === left.x + 2 && y === left.y + 1)!;
  assert.equal(target.mergeAllowed, true);
  const beforeMerge = state;
  const merged = placeTransportRoadCell(state, playerId, target, { mergeRouteIds: target.routeIds });
  const joined = merged.routes.find(({ id }) => id === olderId)!;
  assert.equal(joined.status, "operational");
  assert.equal(joined.cells.length, 5);
  assert.equal(joined.absorbedRouteIds.length, 1);
  assert.equal(merged.players.find(({ id }) => id === playerId)?.materialStorage, 48);
  assert.equal(merged.routes.some(({ id }) => id === joined.absorbedRouteIds[0]), false);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(merged))), merged);
  const restored = undoLastTransportConstruction(merged, playerId);
  assert.equal(restored.players.find(({ id }) => id === playerId)?.routeTiles, beforeMerge.players.find(({ id }) => id === playerId)?.routeTiles);
  assert.deepEqual([...restored.routes].sort((a, b) => a.id.localeCompare(b.id)), [...beforeMerge.routes].sort((a, b) => a.id.localeCompare(b.id)));
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(restored))), restored);
});

test("two distribution-center branches cannot merge into an invalid DC-to-DC route", () => {
  const state = playingState();
  const playerId = currentTransportPlayer(state)!.id;
  const routes = [
    {
      id: "branch-west", ownerId: playerId, mode: "road" as const, createdSequence: 1,
      parentRouteId: "support-west", absorbedRouteIds: [],
      origin: { kind: "dc" as const, id: "dc-west", x: 1, y: 1 }, destination: null,
      originConnectionCell: { x: 2, y: 1 }, cells: [{ x: 2, y: 1 }],
      status: "unfinished" as const, assetValuePercent: 100 as const,
    },
    {
      id: "branch-east", ownerId: playerId, mode: "road" as const, createdSequence: 2,
      parentRouteId: "support-east", absorbedRouteIds: [],
      origin: { kind: "dc" as const, id: "dc-east", x: 5, y: 1 }, destination: null,
      originConnectionCell: { x: 4, y: 1 }, cells: [{ x: 4, y: 1 }],
      status: "unfinished" as const, assetValuePercent: 100 as const,
    },
  ];
  const option = transportConstructionOptions({ ...state, routes }, playerId)
    .find(({ x, y }) => x === 3 && y === 1)!;
  assert.deepEqual([...option.routeIds].sort(), ["branch-east", "branch-west"]);
  assert.equal(option.mergeAllowed, false);
});

test("a declared river bridge is built atomically and its draft can be undone", () => {
  let state = bridgePlayingState();
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const approach = start.x < 3 ? { x: 2, y: 1 } : { x: 4, y: 1 };
  state = placeTransportRoadCell(state, player.id, approach);
  const beforeBridge = state;
  const option = transportBridgeOptions(state, player.id).find(({ spanId }) => spanId === "river-1")!;
  assert.equal(option.affordable, true);
  assert.equal(option.routeTileCost, 1);
  assert.equal(option.placementAllowanceCost, 2);
  assert.equal(option.cashCostCents, 50_000);
  state = buildTransportBridge(state, player.id, option.spanId, option.routeId);
  assert.equal(state.routes[0]!.cells.some(({ x, y }) => x === 3 && y === 1), true);
  assert.equal(state.turnAllowances.constructionPlacements, 3);
  assert.equal(currentTransportPlayer(state)!.cashCents, 950_000);
  assert.equal(currentTransportPlayer(state)!.routeTiles, 3);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  const builtBridge = state;
  state = placeTransportRoadCell(state, player.id, option.toApproach);
  assert.equal(state.routes[0]!.status, "operational");
  assert.equal(currentTransportPlayer(state)!.cashCents, 1_150_000);
  state = undoLastTransportConstruction(state, player.id);
  assert.deepEqual(state, builtBridge);
  state = undoLastTransportConstruction(state, player.id);
  assert.deepEqual(state, beforeBridge);
});

test("resource presets expose bridge requirements without partially applying an unaffordable build", () => {
  let state = bridgePlayingState("merchant");
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  state = placeTransportRoadCell(state, player.id, start.x < 3 ? { x: 2, y: 1 } : { x: 4, y: 1 });
  const option = transportBridgeOptions(state, player.id).find(({ spanId }) => spanId === "river-1")!;
  assert.equal(option.affordable, false);
  assert.equal(option.stoneCost, 2);
  assert.equal(option.ironCost, 2);
  assert.match(option.unavailableReason!, /stone and iron/);
  assert.throws(() => buildTransportBridge(state, player.id, option.spanId, option.routeId), /stone and iron/);
  assert.equal(state.events.some(({ type }) => type === "bridge-built"), false);
  state = buyTransportMaterials(state, player.id, "stone", 2);
  state = buyTransportMaterials(state, player.id, "iron", 2);
  const funded = transportBridgeOptions(state, player.id).find(({ spanId }) => spanId === "river-1")!;
  assert.equal(funded.affordable, true);
  state = buildTransportBridge(state, player.id, funded.spanId, funded.routeId);
  assert.deepEqual(currentTransportPlayer(state)!.materials, { wood: 0, stone: 0, iron: 0 });
  assert.equal(currentTransportPlayer(state)!.cashCents, 850_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("a direct railway bridge adds rail construction cost to the atomic bridge cost", () => {
  let state = bridgePlayingState();
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  state = placeTransportRailCell(state, player.id, start.x < 3 ? { x: 2, y: 1 } : { x: 4, y: 1 });
  const option = transportBridgeOptions(state, player.id).find(({ spanId, routeId }) => spanId === "river-1"
    && state.routes.find(({ id }) => id === routeId)?.mode === "rail")!;
  assert.equal(option.cashCostCents, 100_000);
  const built = buildTransportBridge(state, player.id, option.spanId, option.routeId);
  assert.equal(built.routes[0]!.mode, "rail");
  assert.equal(currentTransportPlayer(built)!.cashCents, 850_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(built))), built);
});

test("material bank trades enforce preset, turn, storage, and sale values", () => {
  let state = bridgePlayingState("merchant");
  const player = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, player.id, "wood", 24);
  assert.equal(currentTransportPlayer(state)!.materials.wood, 24);
  assert.equal(currentTransportPlayer(state)!.cashCents, 400_000);
  assert.throws(() => buyTransportMaterials(state, player.id, "stone", 1), /at most 24/);
  state = sellTransportMaterials(state, player.id, "wood", 4);
  assert.equal(currentTransportPlayer(state)!.materials.wood, 20);
  assert.equal(currentTransportPlayer(state)!.cashCents, 450_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  assert.throws(() => validateTransportSetupState({
    ...state,
    players: state.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, materials: { ...candidate.materials, wood: candidate.materials.wood + 1 } }
      : candidate),
  }), /materials do not match committed events/);
  assert.throws(() => validateTransportSetupState({
    ...state,
    players: state.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, materialStorage: candidate.materialStorage + 12 }
      : candidate),
  }), /storage does not match operational routes/);
  assert.throws(() => validateTransportSetupState({
    ...state,
    events: state.events.map((event, index) => index === state.events.length - 1 && event.type === "materials-sold"
      ? { ...event, quantity: 0 }
      : event),
  }), /invalid material events/);
  const pioneer = playingState();
  assert.throws(() => buyTransportMaterials(pioneer, currentTransportPlayer(pioneer)!.id, "wood", 1), /does not use materials/);
});

test("a two-cell bridge doubles every atomic bridge requirement", () => {
  let state = longBridgePlayingState();
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  if (start.x < 3) {
    state = placeTransportRoadCell(state, player.id, { x: 1, y: 2 });
    state = placeTransportRoadCell(state, player.id, { x: 2, y: 2 });
  } else {
    state = placeTransportRoadCell(state, player.id, { x: 5, y: 2 });
  }
  const option = transportBridgeOptions(state, player.id).find(({ spanId }) => spanId === "river-2")!;
  assert.deepEqual({ tiles: option.routeTileCost, placements: option.placementAllowanceCost, cash: option.cashCostCents },
    { tiles: 2, placements: 4, cash: 100_000 });
  const built = buildTransportBridge(state, player.id, option.spanId, option.routeId);
  assert.equal(built.routes[0]!.cells.filter(({ x, y }) => y === 2 && (x === 3 || x === 4)).length, 2);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(built))), built);
});

test("a river bridge may cross an existing perpendicular shipping lane without an extra fee", () => {
  let state = shippingBridgePlayingState();
  const shippingPlayerId = currentTransportPlayer(state)!.id;
  state = placeTransportShippingCell(state, shippingPlayerId, { x: 3, y: 1 });
  assert.equal(state.routes.find(({ mode }) => mode === "shipping")?.status, "operational");
  state = endTransportTurn(state, shippingPlayerId);

  const roadPlayerId = currentTransportPlayer(state)!.id;
  state = placeTransportRoadCell(state, roadPlayerId, { x: 2, y: 1 });
  const beforeBridge = state;
  const option = transportBridgeOptions(state, roadPlayerId).find(({ spanId }) => spanId === "shipping-crossing")!;
  assert.equal(option.affordable, true);
  assert.equal(option.cashCostCents, TRANSPORT_RULES.bridgeCashCentsPerWaterCell);
  assert.equal(option.shippingCrossings.length, 1);

  const bridged = buildTransportBridge(state, roadPlayerId, option.spanId, option.routeId);
  assert.equal(bridged.crossings.length, 1);
  assert.equal(bridged.crossings[0]!.underRouteId, state.routes.find(({ mode }) => mode === "shipping")!.id);
  assert.equal(bridged.crossings[0]!.overRouteId, option.routeId);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(bridged))), bridged);
  assert.throws(() => validateTransportSetupState({
    ...bridged,
    crossings: [],
    events: bridged.events.map((event, index) => index === bridged.events.length - 1 && event.type === "bridge-built"
      ? { ...event, shippingCrossings: [] }
      : event),
  }), /bridge does not atomically extend|explicit competitor crossing/);
  assert.deepEqual(undoLastTransportConstruction(bridged, roadPlayerId), beforeBridge);
});
