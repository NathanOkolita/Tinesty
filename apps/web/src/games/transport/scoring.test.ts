import assert from "node:assert/strict";
import test from "node:test";
import {
  buyTransportMaterials,
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  endTransportTurn,
  selectTransportStartingVillage,
  type TransportMap,
  type TransportSetupState,
} from "./domain.ts";
import { placeTransportRoadCell } from "./construction.ts";
import { buildTransportDistributionCenter, transportDistributionCenterOptions } from "./facilities.ts";
import { protectTransportRouteCells, transportProtectionOptions } from "./protection.ts";
import {
  calculateTransportPlayerScore,
  calculateTransportStandings,
  transportFacilityAssetValueCents,
  transportRouteAssetValueCents,
  transportRouteStandardBasisCents,
} from "./scoring.ts";

function mapFixture(): TransportMap {
  const positions = [[1, 1], [5, 1], [10, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  return {
    id: "scoring-fixture", version: "fixture-1", name: "Scoring fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
}

function operationalState(victory: "network" | "wealth" = "wealth"): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory, density: "sparse" }),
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
  return state;
}

test("completed routes use 150 percent of standard invested basis", () => {
  let state = operationalState();
  const player = currentTransportPlayer(state)!;
  const route = state.routes[0]!;
  assert.equal(transportRouteStandardBasisCents(state, route.id), 200_000);
  assert.equal(transportRouteAssetValueCents(state, route.id), 300_000);

  const protection = transportProtectionOptions(state, player.id)[0]!;
  state = protectTransportRouteCells(state, player.id, route.id, protection.cells);
  assert.equal(transportRouteStandardBasisCents(state, route.id), 250_000);
  assert.equal(transportRouteAssetValueCents(state, route.id), 375_000);
});

test("facility value and gross wealth count current assets exactly once", () => {
  let state = operationalState();
  const ownerId = currentTransportPlayer(state)!.id;
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  state = buyTransportMaterials(state, ownerId, "wood", 4);
  state = buyTransportMaterials(state, ownerId, "stone", 4);
  state = buyTransportMaterials(state, ownerId, "iron", 4);
  const option = transportDistributionCenterOptions(state, ownerId).find(({ routeId }) => routeId === state.routes[0]!.id)!;
  state = buildTransportDistributionCenter(state, ownerId, option.routeId, option.cell);
  const facility = state.distributionCenters[0]!;
  assert.equal(transportFacilityAssetValueCents(state, facility.id), 525_000);
  const score = calculateTransportPlayerScore(state, ownerId);
  assert.equal(score.routeAssetValueCents, 300_000);
  assert.equal(score.facilityAssetValueCents, 525_000);
  assert.equal(score.grossWealthCents, score.cashCents + score.unusedTileValueCents
    + score.materialValueCents + score.routeAssetValueCents + score.facilityAssetValueCents);
});

test("network scoring counts unique served towns plus the starting village and preserves exact ties", () => {
  const initial = operationalState("network");
  const owner = currentTransportPlayer(initial)!;
  const score = calculateTransportPlayerScore(initial, owner.id);
  assert.equal(score.networkTowns, 2);

  let tied = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    7,
  );
  tied = selectTransportStartingVillage(tied, tied.selectionOrder[0]!, "town-1");
  tied = selectTransportStartingVillage(tied, tied.selectionOrder[1]!, "town-2");
  assert.equal(calculateTransportStandings(tied).winnerIds.length, 2);
});

test("the configured round cap finishes after equal scheduled turns without extra income", () => {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse", roundCap: 15 }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    9,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  while (state.status === "playing") state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  assert.equal(state.status, "completed");
  assert.equal(state.roundNumber, 15);
  assert.equal(state.events.filter(({ type }) => type === "turn-ended").length, 30);
  assert.equal(state.events.at(-1)?.type, "turn-ended");
  assert.deepEqual(calculateTransportStandings(state).winnerIds.sort(), state.players.map(({ id }) => id).sort());
});
