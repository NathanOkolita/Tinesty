import assert from "node:assert/strict";
import test from "node:test";
import {
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  endTransportTurn,
  selectTransportStartingVillage,
  validateTransportSetupState,
  type TransportMap,
} from "./domain.ts";
import { placeTransportRoadCell } from "./construction.ts";
import { buildTransportBridge, transportBridgeOptions } from "./bridges.ts";
import {
  repositionTransportBridge,
  repositionTransportInfrastructure,
  transportBridgeRepositionOptions,
  transportRepositionOptions,
} from "./repositioning.ts";

function mapFixture(): TransportMap {
  const positions = [[0, 0], [5, 0], [10, 0], [15, 0], [0, 5], [5, 5], [10, 5], [15, 5], [0, 10], [15, 10]];
  return {
    id: "reposition-fixture", version: "fixture-1", name: "Reposition fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({
      id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false,
    })),
  };
}

test("an unfinished terminal road tile repositions atomically without changing inventory", () => {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-2");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-1");
  const player = currentTransportPlayer(state)!;
  state = placeTransportRoadCell(state, player.id, { x: 1, y: 0 });
  state = placeTransportRoadCell(state, player.id, { x: 2, y: 0 });
  const before = currentTransportPlayer(state)!;
  const option = transportRepositionOptions(state, player.id).find((candidate) => candidate.source.x === 2
    && candidate.source.y === 0 && candidate.destination.x === 1 && candidate.destination.y === 1)!;
  assert.ok(option);
  state = repositionTransportInfrastructure(state, player.id, option.routeId, option.source, option.destination);
  const after = currentTransportPlayer(state)!;
  assert.equal(after.routeTiles, before.routeTiles);
  assert.equal(after.cashCents, before.cashCents - 50_000);
  assert.equal(state.turnAllowances.constructionPlacements, 4);
  assert.equal(state.routes[0]!.cells.some(({ x, y }) => x === 2 && y === 0), false);
  assert.equal(state.routes[0]!.cells.some(({ x, y }) => x === 1 && y === 1), true);
  assert.equal(state.events.at(-1)?.type, "route-infrastructure-repositioned");
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("an unfinished declared bridge repositions only as a whole same-size span", () => {
  const map = mapFixture();
  const terrain = [...map.terrain];
  for (const [x, y] of [[2, 2], [3, 2], [1, 3], [1, 4]]) terrain[y! * map.width + x!] = "water";
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" }),
    {
      ...map,
      id: "bridge-reposition-fixture",
      terrain,
      towns: map.towns.map((town, index) => index === 0 ? { ...town, x: 0, y: 2 } : town),
      bridgeSpans: [
        { id: "east-span", cells: [{ x: 2, y: 2 }, { x: 3, y: 2 }] },
        { id: "south-span", cells: [{ x: 1, y: 3 }, { x: 1, y: 4 }] },
      ],
    },
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    43,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-2");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-1");
  const player = currentTransportPlayer(state)!;
  state = placeTransportRoadCell(state, player.id, { x: 1, y: 2 });
  const bridge = transportBridgeOptions(state, player.id).find(({ spanId }) => spanId === "east-span")!;
  state = buildTransportBridge(state, player.id, bridge.spanId, bridge.routeId);
  state = endTransportTurn(state, player.id);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  const before = currentTransportPlayer(state)!;
  const option = transportBridgeRepositionOptions(state, player.id).find(({ destinationSpanId }) => destinationSpanId === "south-span")!;
  assert.ok(option);
  state = repositionTransportBridge(state, player.id, option.routeId, option.sourceSpanId, option.destinationSpanId);
  const after = currentTransportPlayer(state)!;
  assert.equal(after.routeTiles, before.routeTiles);
  assert.equal(after.cashCents, before.cashCents - 100_000);
  assert.equal(state.turnAllowances.constructionPlacements, 2);
  assert.equal(state.routes[0]!.cells.some(({ x, y }) => x === 2 && y === 2), false);
  assert.equal(state.routes[0]!.cells.some(({ x, y }) => x === 1 && y === 3), true);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});
