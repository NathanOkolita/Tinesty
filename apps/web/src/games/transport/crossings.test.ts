import assert from "node:assert/strict";
import test from "node:test";
import {
  buyTransportRouteTiles,
  buyTransportMaterials,
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  endTransportTurn,
  selectTransportStartingVillage,
  sellTransportMaterials,
  validateTransportSetupState,
  type TransportMap,
  type TransportSetupState,
} from "./domain.ts";
import { placeTransportRoadCell, undoLastTransportConstruction } from "./construction.ts";
import { buildTransportCompetitorCrossing, transportCompetitorCrossingOptions } from "./crossings.ts";
import { projectTransportInfrastructure } from "./infrastructure.ts";
import { dismantleTransportInfrastructure } from "./dismantling.ts";
import { transportRecoveryOptions } from "./recovery.ts";

function crossingMap(): TransportMap {
  const positions = [[1, 4], [5, 4], [3, 1], [3, 7], [10, 1], [15, 1], [10, 6], [15, 6], [10, 12], [15, 12]];
  return {
    id: "crossing-fixture", version: "fixture-1", name: "Crossing fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
}

function endCurrentTurn(state: TransportSetupState): TransportSetupState {
  return endTransportTurn(state, currentTransportPlayer(state)!.id);
}

function crossingReadyState(preset: "pioneer" | "merchant" = "pioneer"): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset, victory: "network", density: "sparse" }),
    crossingMap(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  const firstSelector = state.selectionOrder[0]!;
  const secondSelector = state.selectionOrder[1]!;
  state = selectTransportStartingVillage(state, firstSelector, "town-3");
  state = selectTransportStartingVillage(state, secondSelector, "town-1");
  assert.equal(currentTransportPlayer(state)!.id, secondSelector);

  state = buyTransportRouteTiles(state, secondSelector, 3);
  for (const cell of [{ x: 1, y: 5 }, { x: 1, y: 6 }, { x: 1, y: 7 }, { x: 1, y: 8 }, { x: 1, y: 9 }, { x: 2, y: 9 }]) {
    state = placeTransportRoadCell(state, secondSelector, cell);
  }
  state = endCurrentTurn(state);

  for (const cell of [{ x: 3, y: 2 }, { x: 3, y: 3 }, { x: 3, y: 4 }, { x: 3, y: 5 }, { x: 3, y: 6 }]) {
    state = placeTransportRoadCell(state, firstSelector, cell);
  }
  state = endCurrentTurn(state);

  state = buyTransportRouteTiles(state, secondSelector, 3);
  for (const cell of [{ x: 3, y: 9 }, { x: 4, y: 9 }, { x: 5, y: 9 }, { x: 5, y: 8 }, { x: 5, y: 7 }]) {
    state = placeTransportRoadCell(state, secondSelector, cell);
  }
  state = endCurrentTurn(state);
  state = endCurrentTurn(state);

  state = buyTransportRouteTiles(state, secondSelector, 3);
  for (const cell of [{ x: 5, y: 6 }, { x: 5, y: 5 }, { x: 2, y: 4 }]) {
    state = placeTransportRoadCell(state, secondSelector, cell);
  }
  state = endCurrentTurn(state);
  state = endCurrentTurn(state);

  state = buyTransportRouteTiles(state, secondSelector, 3);
  state = placeTransportRoadCell(state, secondSelector, { x: 4, y: 4 });
  return state;
}

test("a competitor crossing atomically joins two open route ends without connecting owners", () => {
  const ready = crossingReadyState();
  const player = currentTransportPlayer(ready)!;
  const options = transportCompetitorCrossingOptions(ready, player.id);
  assert.equal(options.length, 1);
  assert.deepEqual(options[0]!.cell, { x: 3, y: 4 });
  assert.equal(options[0]!.affordable, true);
  const crossed = buildTransportCompetitorCrossing(ready, player.id, options[0]!.cell, options[0]!.approachRouteIds);
  assert.equal(crossed.crossings.length, 1);
  assert.equal(crossed.turnAllowances.constructionPlacements, ready.turnAllowances.constructionPlacements + 2);
  const reward = (crossed.events.at(-1) as Extract<(typeof crossed.events)[number], { type: "competitor-crossing-built" }>).townReward!;
  assert.equal(currentTransportPlayer(crossed)!.routeTiles, player.routeTiles - 2 + reward.routeTiles);
  assert.equal(currentTransportPlayer(crossed)!.cashCents, player.cashCents - 50_000 + reward.cashCents);
  assert.deepEqual(crossed.townMilestoneAwards.at(-1), { townId: reward.townId, milestone: reward.milestone });
  const layers = projectTransportInfrastructure(crossed.routes, crossed.crossings).get("3,4")!;
  assert.equal(layers.length, 2);
  assert.equal(new Set(layers.map(({ ownerId }) => ownerId)).size, 2);
  assert.deepEqual(layers.map(({ crossingRole }) => crossingRole), ["under", "over"]);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(crossed))), crossed);
  assert.deepEqual(undoLastTransportConstruction(crossed, player.id), ready);
});

test("a competitor overpass is recovered atomically while the underlying route remains", () => {
  const ready = crossingReadyState();
  const player = currentTransportPlayer(ready)!;
  const option = transportCompetitorCrossingOptions(ready, player.id)[0]!;
  const crossed = buildTransportCompetitorCrossing(ready, player.id, option.cell, option.approachRouteIds);
  const crossing = crossed.crossings[0]!;
  const before = crossed.players.find(({ id }) => id === player.id)!;
  const quote = transportRecoveryOptions(crossed, player.id).find((candidate) => candidate.routeId === crossing.overRouteId
    && candidate.cells.some(({ x, y }) => x === crossing.cell.x && y === crossing.cell.y))!;
  assert.equal(quote.available, true);
  assert.equal(quote.routeTiles, 2);
  assert.equal(quote.placementAllowances, 2);
  assert.equal(quote.cashCents, 25_000);
  const recovered = dismantleTransportInfrastructure(crossed, player.id, quote.routeId, quote.cells);
  const after = recovered.players.find(({ id }) => id === player.id)!;
  assert.equal(recovered.crossings.length, 0);
  assert.equal(after.routeTiles, before.routeTiles + 2);
  assert.equal(after.cashCents, before.cashCents + 25_000);
  const layers = projectTransportInfrastructure(recovered.routes, recovered.crossings).get("3,4")!;
  assert.equal(layers.length, 1);
  assert.equal(layers[0]!.routeId, crossing.underRouteId);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(recovered))), recovered);
});

test("a competitor crossing fails closed when its approved atomic cost is unavailable", () => {
  const ready = crossingReadyState();
  const player = currentTransportPlayer(ready)!;
  const insufficient = {
    ...ready,
    players: ready.players.map((candidate) => candidate.id === player.id ? { ...candidate, routeTiles: 1 } : candidate),
  };
  const option = transportCompetitorCrossingOptions(insufficient, player.id)[0]!;
  assert.equal(option.affordable, false);
  assert.match(option.unavailableReason!, /route tiles/);
  assert.throws(() => buildTransportCompetitorCrossing(insufficient, player.id, option.cell, option.approachRouteIds), /route tiles/);
});

test("resource-mode competitor crossings require and atomically consume stone and iron", () => {
  let ready = crossingReadyState("merchant");
  let player = currentTransportPlayer(ready)!;
  if (player.materials.stone) ready = sellTransportMaterials(ready, player.id, "stone", player.materials.stone);
  player = currentTransportPlayer(ready)!;
  if (player.materials.iron) ready = sellTransportMaterials(ready, player.id, "iron", player.materials.iron);
  let option = transportCompetitorCrossingOptions(ready, player.id)[0]!;
  assert.equal(option.affordable, false);
  assert.match(option.unavailableReason!, /stone and iron/);
  ready = buyTransportMaterials(ready, player.id, "stone", 2);
  ready = buyTransportMaterials(ready, player.id, "iron", 2);
  option = transportCompetitorCrossingOptions(ready, player.id)[0]!;
  assert.equal(option.affordable, true);
  const crossed = buildTransportCompetitorCrossing(ready, player.id, option.cell, option.approachRouteIds);
  const crossedPlayer = currentTransportPlayer(crossed)!;
  assert.equal(crossedPlayer.materials.stone, 0);
  assert.equal(crossedPlayer.materials.iron, 0);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(crossed))), crossed);
  const crossing = crossed.crossings[0]!;
  const recovery = transportRecoveryOptions(crossed, player.id).find((candidate) => candidate.routeId === crossing.overRouteId
    && candidate.cells.some(({ x, y }) => x === crossing.cell.x && y === crossing.cell.y))!;
  assert.deepEqual(recovery.materials, { wood: 0, stone: 1, iron: 1 });
  const recovered = dismantleTransportInfrastructure(crossed, player.id, recovery.routeId, recovery.cells);
  assert.deepEqual(currentTransportPlayer(recovered)!.materials, {
    wood: crossedPlayer.materials.wood,
    stone: crossedPlayer.materials.stone + 1,
    iron: crossedPlayer.materials.iron + 1,
  });
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(recovered))), recovered);
});
