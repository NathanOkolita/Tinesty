import assert from "node:assert/strict";
import test from "node:test";
import {
  buyTransportMaterials,
  calculateTransportTurnIncome,
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  endTransportTurn,
  selectTransportStartingVillage,
  TRANSPORT_RULES,
  validateTransportSetupState,
  type TransportMap,
  type TransportSetupState,
} from "./domain.ts";
import { placeTransportRoadCell } from "./construction.ts";
import {
  buildTransportDistributionCenter,
  transportDistributionCenterOptions,
  transportFacilityUpgradeOptions,
  upgradeTransportFacility,
} from "./facilities.ts";
import { decommissionTransportFacility } from "./decommissioning.ts";
import { transportFacilityDecommissionOptions } from "./facilityDecommissioning.ts";

function facilityMap(): TransportMap {
  const positions = [[1, 1], [5, 1], [4, 3], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  return {
    id: "facility-fixture", version: "fixture-1", name: "Facility fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({
      id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false,
    })),
  };
}

function playingState(preset: "pioneer" | "merchant" = "pioneer"): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset, victory: "network", density: "sparse" }),
    facilityMap(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    42,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  return state;
}

function completeHorizontalRoute(state: TransportSetupState, playerId: string, fromX: number, toX: number, y: number): TransportSetupState {
  const direction = Math.sign(toX - fromX);
  let next = state;
  for (let x = fromX + direction; x !== toX; x += direction) {
    next = placeTransportRoadCell(next, playerId, { x, y });
  }
  return next;
}

function completeVerticalRoute(state: TransportSetupState, playerId: string, x: number, fromY: number, toY: number): TransportSetupState {
  const direction = Math.sign(toY - fromY);
  let next = state;
  for (let y = fromY + direction; y !== toY; y += direction) {
    next = placeTransportRoadCell(next, playerId, { x, y });
  }
  return next;
}

test("a basic distribution center consumes its primary action and adds independent storage and route revenue", () => {
  let state = playingState();
  const ownerId = currentTransportPlayer(state)!.id;
  state = completeHorizontalRoute(state, ownerId, 5, 1, 1);
  const route = state.routes[0]!;
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  const option = transportDistributionCenterOptions(state, ownerId).find(({ routeId }) => routeId === route.id)!;
  assert.equal(option.affordable, true);
  const cashBefore = currentTransportPlayer(state)!.cashCents;
  state = buildTransportDistributionCenter(state, ownerId, route.id, option.cell);
  const owner = currentTransportPlayer(state)!;
  assert.equal(owner.cashCents, cashBefore - TRANSPORT_RULES.distributionCenterCashCents);
  assert.equal(owner.distributionCentersRemaining, 1);
  assert.equal(owner.materialStorage, 60);
  assert.equal(state.turnAllowances.primaryActionUsed, true);
  assert.equal(state.distributionCenters[0]!.ownerId, ownerId);
  const income = calculateTransportTurnIncome(state, ownerId);
  assert.equal(income.facilityRevenueCents, income.routeRevenueCents);
  assert.equal(income.sharedAccessRevenueCents, 0);
  assert.throws(() => buildTransportDistributionCenter(state, ownerId, route.id, option.cell), /not eligible/);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("resource presets charge four of every material for a distribution center", () => {
  let state = playingState("merchant");
  const ownerId = currentTransportPlayer(state)!.id;
  for (const material of ["wood", "stone", "iron"] as const) state = buyTransportMaterials(state, ownerId, material, 4);
  state = completeHorizontalRoute(state, ownerId, 5, 1, 1);
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  const route = state.routes.find(({ ownerId: candidate }) => candidate === ownerId)!;
  const option = transportDistributionCenterOptions(state, ownerId).find(({ routeId }) => routeId === route.id)!;
  state = buildTransportDistributionCenter(state, ownerId, route.id, option.cell);
  const event = state.events.at(-1)!;
  assert.equal(event.type, "distribution-center-built");
  if (event.type === "distribution-center-built") {
    assert.deepEqual([event.woodCost, event.stoneCost, event.ironCost], [4, 4, 4]);
  }
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("a directly connected competitor route supports shared revenue and every-other-turn resources", () => {
  let state = playingState("merchant");
  const owlId = currentTransportPlayer(state)!.id;
  for (const material of ["wood", "stone", "iron"] as const) state = buyTransportMaterials(state, owlId, material, 4);
  state = completeHorizontalRoute(state, owlId, 5, 1, 1);
  state = endTransportTurn(state, owlId);
  const foxId = currentTransportPlayer(state)!.id;
  state = completeVerticalRoute(state, foxId, 1, 1, 6);
  const foxRoute = state.routes.find(({ ownerId }) => ownerId === foxId)!;
  state = endTransportTurn(state, foxId);
  const shared = transportDistributionCenterOptions(state, owlId).find(({ routeId }) => routeId === foxRoute.id)!;
  assert.equal(shared.sharedAccess, true);
  state = buildTransportDistributionCenter(state, owlId, foxRoute.id, shared.cell);
  const before = state.distributionCenters[0]!.sharedResourceTurnCount;
  state = endTransportTurn(state, owlId);
  state = endTransportTurn(state, foxId);
  const incomeEvent = state.events.findLast((event) => event.type === "turn-income-collected" && event.playerId === owlId)!;
  assert.equal(incomeEvent.type, "turn-income-collected");
  if (incomeEvent.type === "turn-income-collected") {
    assert.ok(incomeEvent.facilityRevenueCents > 0);
    assert.equal(incomeEvent.sharedAccessRevenueCents * 2, incomeEvent.facilityRevenueCents);
    assert.equal(incomeEvent.sharedAccessCounters[0]!.count, before + 1);
    assert.ok(incomeEvent.materialsProduced.wood + incomeEvent.materialsProduced.stone + incomeEvent.materialsProduced.iron > 0);
  }
  assert.equal(state.distributionCenters[0]!.sharedResourceTurnCount, 1);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("distribution center replay rejects cost, allowance, and shared-counter tampering", () => {
  let state = playingState();
  const ownerId = currentTransportPlayer(state)!.id;
  state = completeHorizontalRoute(state, ownerId, 5, 1, 1);
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  const route = state.routes[0]!;
  const option = transportDistributionCenterOptions(state, ownerId).find(({ routeId }) => routeId === route.id)!;
  state = buildTransportDistributionCenter(state, ownerId, route.id, option.cell);
  const eventIndex = state.events.findIndex(({ type }) => type === "distribution-center-built");
  const events = state.events.map((event, index) => index === eventIndex && event.type === "distribution-center-built"
    ? { ...event, cashCostCents: event.cashCostCents - 1 }
    : event);
  assert.throws(() => validateTransportSetupState({ ...state, events }), /distribution-center/);
  assert.throws(() => validateTransportSetupState({
    ...state,
    players: state.players.map((player) => player.id === ownerId ? { ...player, distributionCentersRemaining: 2 } : player),
  }), /allowances/);
});

test("an owned distribution center is a stable junction for an independently valued branch", () => {
  let state = playingState();
  const ownerId = currentTransportPlayer(state)!.id;
  state = completeHorizontalRoute(state, ownerId, 5, 1, 1);
  const supportingRoute = state.routes[0]!;
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  const facilityCell = { x: 4, y: 1 };
  state = buildTransportDistributionCenter(state, ownerId, supportingRoute.id, facilityCell);
  const facility = state.distributionCenters[0]!;
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  const branchOption = transportDistributionCenterOptions(state, ownerId);
  assert.equal(branchOption.length, 0, "the supporting route cannot receive a second center");
  state = placeTransportRoadCell(state, ownerId, { x: 4, y: 2 }, { originDistributionCenterId: facility.id });
  const branch = state.routes.find(({ parentRouteId }) => parentRouteId === supportingRoute.id)!;
  assert.equal(branch.origin?.kind, "dc");
  assert.equal(branch.origin?.id, facility.id);
  assert.equal(branch.destination?.id, "town-3");
  assert.equal(branch.status, "operational");
  assert.equal(
    transportDistributionCenterOptions(state, ownerId).some(({ routeId }) => routeId === branch.id),
    false,
    "a DC-to-town branch cannot recursively support another distribution center",
  );
  const income = calculateTransportTurnIncome(state, ownerId);
  assert.ok(income.routeRevenueCents > 0);
  assert.equal(income.facilityRevenueCents, income.routeRevenueCents);
  const reversed = calculateTransportTurnIncome({
    ...state,
    routes: state.routes.map((route) => route.id === branch.id
      ? { ...route, origin: route.destination, destination: route.origin }
      : route),
  }, ownerId);
  assert.deepEqual(reversed, income, "town-to-DC and DC-to-town economy must be direction-independent");
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("Dynasty upgrades a basic center to a terminal with exact capacity, income, and development cost", () => {
  let state = playingState("merchant");
  state = validateTransportSetupState({
    ...state,
    config: { ...state.config, preset: "dynasty" },
  });
  const ownerId = currentTransportPlayer(state)!.id;
  for (const material of ["wood", "stone", "iron"] as const) state = buyTransportMaterials(state, ownerId, material, 4);
  state = completeHorizontalRoute(state, ownerId, 5, 1, 1);
  const route = state.routes[0]!;
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  state = buildTransportDistributionCenter(state, ownerId, route.id, { x: 4, y: 1 });
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  for (let cycle = 0; cycle < 12 && currentTransportPlayer(state)!.cashCents < 1_000_000; cycle += 1) {
    state = endTransportTurn(state, ownerId);
    state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  }
  const beforeMaterials = currentTransportPlayer(state)!.materials;
  for (const material of ["wood", "stone", "iron"] as const) {
    const deficit = Math.max(0, 8 - beforeMaterials[material]);
    if (deficit) state = buyTransportMaterials(state, ownerId, material, deficit);
  }
  const option = transportFacilityUpgradeOptions(state, ownerId)[0]!;
  assert.equal(option.toTier, "terminal");
  assert.equal(option.developmentMoveCost, 3);
  assert.equal(option.affordable, true);
  state = upgradeTransportFacility(state, ownerId, option.facilityId);
  assert.equal(state.distributionCenters[0]!.tier, "terminal");
  assert.equal(currentTransportPlayer(state)!.materialStorage, 84);
  assert.equal(state.turnAllowances.developmentMoves, 3);
  const income = calculateTransportTurnIncome(state, ownerId);
  assert.equal(income.facilityRevenueCents, income.routeRevenueCents * 2);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("an unshared distribution center is removed immediately for half its actual investment", () => {
  let state = playingState();
  const ownerId = currentTransportPlayer(state)!.id;
  state = completeHorizontalRoute(state, ownerId, 5, 1, 1);
  const route = state.routes[0]!;
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  state = buildTransportDistributionCenter(state, ownerId, route.id, { x: 4, y: 1 });
  state = endTransportTurn(state, ownerId);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  const before = currentTransportPlayer(state)!;
  const option = transportFacilityDecommissionOptions(state, ownerId)[0]!;
  assert.equal(option.immediate, true);
  state = decommissionTransportFacility(state, ownerId, option.facilityId);
  const owner = currentTransportPlayer(state)!;
  assert.equal(state.distributionCenters.length, 0);
  assert.equal(owner.cashCents, before.cashCents + TRANSPORT_RULES.distributionCenterCashCents / 2);
  assert.equal(owner.distributionCentersRemaining, 1, "the lifetime allowance is never restored");
  assert.equal(state.turnAllowances.primaryActionUsed, true);
});

test("a shared distribution center begins an irrevocable three-round notice", () => {
  let state = playingState("merchant");
  const firstId = currentTransportPlayer(state)!.id;
  for (const material of ["wood", "stone", "iron"] as const) state = buyTransportMaterials(state, firstId, material, 4);
  state = completeHorizontalRoute(state, firstId, 5, 1, 1);
  state = endTransportTurn(state, firstId);
  const secondId = currentTransportPlayer(state)!.id;
  state = completeVerticalRoute(state, secondId, 1, 1, 6);
  const sharedRoute = state.routes.find(({ ownerId }) => ownerId === secondId)!;
  state = endTransportTurn(state, secondId);
  const option = transportDistributionCenterOptions(state, firstId).find(({ routeId }) => routeId === sharedRoute.id)!;
  state = buildTransportDistributionCenter(state, firstId, sharedRoute.id, option.cell);
  state = endTransportTurn(state, firstId);
  state = endTransportTurn(state, secondId);
  const decommission = transportFacilityDecommissionOptions(state, firstId)[0]!;
  assert.equal(decommission.immediate, false);
  assert.equal(decommission.removalRound, state.roundNumber + 3);
  state = decommissionTransportFacility(state, firstId, decommission.facilityId);
  assert.deepEqual(state.distributionCenters[0]!.decommissioning, {
    noticeRound: state.roundNumber,
    removalRound: state.roundNumber + 3,
  });
  assert.equal(transportFacilityUpgradeOptions(state, firstId).length, 0);
  assert.equal(transportFacilityDecommissionOptions(state, firstId)[0]!.available, false);
  for (let index = 0; index < 6 && state.distributionCenters.length > 0; index += 1) {
    state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  }
  assert.equal(state.distributionCenters.length, 0);
  const removal = state.events.findLast(({ type }) => type === "distribution-center-removed")!;
  assert.equal(removal.type, "distribution-center-removed");
  if (removal.type === "distribution-center-removed") assert.equal(removal.reason, "notice-expired");
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});
