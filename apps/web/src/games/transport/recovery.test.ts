import assert from "node:assert/strict";
import test from "node:test";
import {
  buyTransportMaterials, createTransportMatchConfig, createTransportSetup, currentTransportPlayer,
  selectTransportStartingVillage, validateTransportSetupState, type TransportMap, type TransportSetupState,
} from "./domain.ts";
import { placeTransportRailCell, placeTransportRoadCell } from "./construction.ts";
import { dismantleTransportInfrastructure } from "./dismantling.ts";
import { buildTransportBridge, transportBridgeOptions } from "./bridges.ts";
import { placeTransportShippingCell } from "./shipping.ts";
import { transportInfrastructureUpgradeOptions, upgradeTransportInfrastructure } from "./upgrades.ts";
import { transportRecoveryOptions } from "./recovery.ts";
import { transportRouteStandardBasisCents } from "./scoring.ts";

function mapFixture(shipping = false): TransportMap {
  const terrain = Array.from({ length: 400 }, () => "land" as const) as ("land" | "water")[];
  if (shipping) for (const x of [2, 3, 4]) terrain[20 + x] = "water";
  const positions = [[1, 1], [5, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  return { id: shipping ? "recovery-shipping" : "recovery-land", version: "fixture-1", name: "Recovery",
    family: shipping ? "coast-islands" : "inland-plains", density: "sparse", width: 20, height: 20, terrain, bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: shipping && index < 2 })) };
}

function playing(map: TransportMap): TransportSetupState {
  let state = createTransportSetup(createTransportMatchConfig({ playerCount: 2, preset: "dynasty", victory: "wealth", density: "sparse" }), map,
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }], 42);
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  return selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
}

test("direct rail recovery returns its tile and half eligible cash/material spend", () => {
  let state = playing(mapFixture());
  const player = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, player.id, "stone", 2);
  state = buyTransportMaterials(state, player.id, "iron", 2);
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const cell = { x: start.x === 5 ? 4 : 2, y: 1 };
  state = placeTransportRailCell(state, player.id, cell);
  const quote = transportRecoveryOptions(state, player.id).find((option) => option.cells[0]!.x === cell.x)!;
  assert.equal(quote.routeTiles, 1);
  assert.equal(quote.cashCents, 25_000);
  assert.deepEqual(quote.materials, { wood: 0, stone: 1, iron: 1 });
});

test("shipping development recovery aggregates construction and upgrade before flooring", () => {
  let state = playing(mapFixture(true));
  const player = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, player.id, "wood", 8);
  state = buyTransportMaterials(state, player.id, "iron", 8);
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const direction = start.x === 5 ? -1 : 1;
  for (let index = 1; index <= 3; index += 1) state = placeTransportShippingCell(state, player.id, { x: start.x + direction * index, y: 1 });
  const cell = state.routes[0]!.cells[0]!;
  const upgrade = transportInfrastructureUpgradeOptions(state, player.id).find((option) => option.cells[0]!.x === cell.x && option.cells[0]!.y === cell.y)!;
  state = upgradeTransportInfrastructure(state, player.id, upgrade.routeId, upgrade.cells);
  const quote = transportRecoveryOptions(state, player.id).find((option) => option.cells[0]!.x === cell.x && option.cells[0]!.y === cell.y)!;
  assert.equal(quote.cashCents, 50_000);
  assert.deepEqual(quote.materials, { wood: 2, stone: 0, iron: 2 });
});

test("recovery quotes refuse to spend unavailable placement allowance", () => {
  let state = playing(mapFixture());
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  state = placeTransportRoadCell(state, player.id, { x: start.x === 5 ? 4 : 2, y: 1 });
  state = { ...state, turnAllowances: { ...state.turnAllowances, constructionPlacements: 6 } };
  const quote = transportRecoveryOptions(state, player.id)[0]!;
  assert.equal(quote.available, false);
  assert.match(quote.unavailableReason!, /placements/);
});

function threeCellRoad(): Readonly<{ state: TransportSetupState; playerId: string; cells: readonly Readonly<{ x: number; y: number }>[] }> {
  let state = playing(mapFixture());
  const player = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  const direction = start.x === 5 ? -1 : 1;
  const cells = [1, 2, 3].map((offset) => ({ x: start.x + direction * offset, y: start.y }));
  for (const cell of cells) state = placeTransportRoadCell(state, player.id, cell);
  assert.equal(state.routes[0]!.status, "operational");
  return { state, playerId: player.id, cells };
}

test("recovering an operational route end returns the tile and makes the route unfinished", () => {
  const fixture = threeCellRoad();
  const before = fixture.state.players.find(({ id }) => id === fixture.playerId)!;
  const state = dismantleTransportInfrastructure(fixture.state, fixture.playerId, fixture.state.routes[0]!.id, [fixture.cells[2]!]);
  const player = state.players.find(({ id }) => id === fixture.playerId)!;
  assert.equal(state.routes[0]!.status, "unfinished");
  assert.equal(state.routes[0]!.cells.length, 2);
  assert.equal(player.routeTiles, before.routeTiles + 1);
  assert.equal(state.turnAllowances.constructionPlacements, 4);
  assert.equal(state.events.at(-1)!.type, "route-structure-dismantled");
});

test("recovering a middle cell preserves the original identity and creates an owned child fragment", () => {
  const fixture = threeCellRoad();
  const originalId = fixture.state.routes[0]!.id;
  const state = dismantleTransportInfrastructure(fixture.state, fixture.playerId, originalId, [fixture.cells[1]!]);
  const original = state.routes.find(({ id }) => id === originalId)!;
  const fragment = state.routes.find(({ status }) => status === "fragment")!;
  assert.deepEqual(original.cells, [fixture.cells[0]]);
  assert.equal(original.status, "unfinished");
  assert.equal(fragment.parentRouteId, originalId);
  assert.deepEqual(fragment.cells, [fixture.cells[2]]);
  assert.equal(fragment.assetValuePercent, 50);
  assert.equal(state.routes.reduce((total, route) => total + transportRouteStandardBasisCents(state, route.id), 0), 100_000);
});

test("strict replay rejects tampered infrastructure recovery proceeds", () => {
  const fixture = threeCellRoad();
  const state = dismantleTransportInfrastructure(fixture.state, fixture.playerId, fixture.state.routes[0]!.id, [fixture.cells[2]!]);
  const events = [...state.events];
  const event = events.at(-1)!;
  assert.equal(event.type, "route-structure-dismantled");
  events[events.length - 1] = { ...event, recoveredCashCents: event.recoveredCashCents + 1 };
  assert.throws(() => validateTransportSetupState({ ...state, events }), /invalid infrastructure-recovery/);
});

test("declared bridges recover atomically while later bridge cash remains nonrefundable", () => {
  const map = mapFixture();
  const terrain = [...map.terrain];
  terrain[1 * 20 + 3] = "water";
  let state = playing({ ...map, id: "recovery-bridge", family: "river-valley", terrain,
    bridgeSpans: [{ id: "span-1", cells: [{ x: 3, y: 1 }] }] });
  const player = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, player.id, "stone", 2);
  state = buyTransportMaterials(state, player.id, "iron", 2);
  const start = state.map.towns.find(({ id }) => id === player.startingVillageId)!;
  state = placeTransportRoadCell(state, player.id, { x: start.x === 5 ? 4 : 2, y: 1 });
  const bridge = transportBridgeOptions(state, player.id)[0]!;
  state = buildTransportBridge(state, player.id, bridge.spanId, bridge.routeId);
  const before = state.players.find(({ id }) => id === player.id)!;
  const quote = transportRecoveryOptions(state, player.id).find((option) => option.cells.some(({ x, y }) => x === 3 && y === 1))!;
  assert.equal(quote.cashCents, 0);
  assert.deepEqual(quote.materials, { wood: 0, stone: 0, iron: 0 });
  state = dismantleTransportInfrastructure(state, player.id, quote.routeId, quote.cells);
  const after = state.players.find(({ id }) => id === player.id)!;
  assert.equal(after.cashCents, before.cashCents);
  assert.equal(after.routeTiles, before.routeTiles + 1);
  assert.equal(state.routes[0]!.cells.some(({ x, y }) => x === 3 && y === 1), false);
});
