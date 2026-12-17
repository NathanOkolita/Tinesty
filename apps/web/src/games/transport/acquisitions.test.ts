import assert from "node:assert/strict";
import test from "node:test";
import {
  createTransportMatchConfig,
  createTransportSetup,
  currentTransportPlayer,
  drawTransportActionCard,
  endTransportTurn,
  resolveTransportPendingHostileActions,
  selectTransportStartingVillage,
  type TransportMap,
  type TransportSetupState,
} from "./domain.ts";
import { placeTransportRoadCell } from "./construction.ts";
import { protectTransportRouteCells, transportProtectionOptions } from "./protection.ts";
import {
  planTransportAcquisitionTransfer,
  initiateTransportAcquisition,
  quoteTransportRouteAcquisitions,
  type TransportRouteAcquisitionQuote,
} from "./acquisitions.ts";
import { transportRouteAssetValueCents } from "./scoring.ts";

function mapFixture(): TransportMap {
  const positions = [[1, 1], [5, 1], [9, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  return {
    id: "acquisition-fixture", version: "fixture-1", name: "Acquisition fixture",
    family: "inland-plains", density: "sparse", width: 20, height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
}

function acquisitionState(): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory: "wealth", density: "sparse" }),
    mapFixture(),
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    17,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-3");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const owner = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === owner.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 3; index += 1) {
    state = placeTransportRoadCell(state, owner.id, { x: start.x + direction * index, y: start.y });
  }
  return state;
}

test("ordinary acquisition quotes fix the approved four-times asset price and shared-town foothold", () => {
  let state = acquisitionState();
  const route = state.routes[0]!;
  const defenderId = route.ownerId;
  state = endTransportTurn(state, defenderId);
  const attacker = currentTransportPlayer(state)!;
  state = {
    ...state,
    players: state.players.map((player) => player.id === attacker.id ? { ...player, cashCents: 2_000_000 } : player),
  };
  const quote = quoteTransportRouteAcquisitions(state, attacker.id, "ordinary")[0]!;
  assert.equal(quote.eligible, true, quote.unavailableReasons.join("; "));
  assert.deepEqual(quote.foothold, { kind: "town", id: attacker.startingVillageId });
  assert.equal(quote.priceCents, transportRouteAssetValueCents(state, route.id) * 4);
  assert.equal(quote.defenderId, defenderId);
});

test("whole-route protection blocks ordinary and Hostile takeovers but Corporate Takeover overrides it", () => {
  let state = acquisitionState();
  const route = state.routes[0]!;
  const defenderId = route.ownerId;
  for (const option of transportProtectionOptions(state, defenderId).filter(({ routeId }) => routeId === route.id)) {
    state = protectTransportRouteCells(state, defenderId, route.id, option.cells);
  }
  assert.equal(state.protectedCells.length, route.cells.length);
  state = endTransportTurn(state, defenderId);
  const attacker = currentTransportPlayer(state)!;
  state = {
    ...state,
    players: state.players.map((player) => player.id === attacker.id ? {
      ...player,
      cashCents: 2_000_000,
      actionCards: [{ cardId: "corporate-takeover-1", drawnTurn: 1 }],
    } : player),
  };
  assert.match(quoteTransportRouteAcquisitions(state, attacker.id, "ordinary")[0]!.unavailableReasons.join(" "), /whole route is protected/i);
  assert.match(quoteTransportRouteAcquisitions(state, attacker.id, "hostile-card")[0]!.unavailableReasons.join(" "), /whole route is protected/i);
  const corporate = quoteTransportRouteAcquisitions(state, attacker.id, "corporate-card")[0]!;
  assert.equal(corporate.eligible, true, corporate.unavailableReasons.join("; "));
});

test("the atomic route transfer pays the fixed price, preserves infrastructure, and strips route protection", () => {
  const state = acquisitionState();
  const route = state.routes[0]!;
  const attacker = state.players.find(({ id }) => id !== route.ownerId)!;
  const defender = state.players.find(({ id }) => id === route.ownerId)!;
  const priceCents = 400_000;
  const quote: TransportRouteAcquisitionQuote = {
    target: "route", mode: "ordinary", attackerId: attacker.id, defenderId: defender.id,
    routeId: route.id, cardId: null, foothold: { kind: "town", id: attacker.startingVillageId! },
    priceCents, eligible: true, unavailableReasons: [],
  };
  const withProtection = { ...state, protectedCells: [{ routeId: route.id, cell: route.cells[0]! }] };
  const transfer = planTransportAcquisitionTransfer(withProtection, quote);
  assert.equal(transfer.routes.find(({ id }) => id === route.id)!.ownerId, attacker.id);
  assert.equal(transfer.routes.find(({ id }) => id === route.id)!.mode, route.mode);
  assert.equal(transfer.players.find(({ id }) => id === attacker.id)!.cashCents, attacker.cashCents - priceCents);
  assert.equal(transfer.players.find(({ id }) => id === defender.id)!.cashCents, defender.cashCents + priceCents);
  assert.equal(transfer.protectedCells.some(({ routeId }) => routeId === route.id), false);
});

test("ordinary acquisition reserves cash, waits for post-income defense, and commits through strict replay", () => {
  let state = acquisitionState();
  const route = state.routes[0]!;
  const defenderId = route.ownerId;
  const defenderCash = state.players.find(({ id }) => id === defenderId)!.cashCents;
  state = endTransportTurn(state, defenderId);
  const attacker = currentTransportPlayer(state)!;
  const quote = quoteTransportRouteAcquisitions(state, attacker.id, "ordinary")[0]!;
  assert.equal(quote.eligible, true, quote.unavailableReasons.join("; "));
  const attackerCash = attacker.cashCents;

  state = initiateTransportAcquisition(state, attacker.id, "ordinary", "route", route.id);
  assert.equal(state.pendingHostileActions.length, 1);
  assert.deepEqual(state.ordinaryAcquisitionPlayerIds, [attacker.id]);
  assert.equal(state.players.find(({ id }) => id === attacker.id)!.cashCents, attackerCash - quote.priceCents);
  assert.equal(state.routes.find(({ id }) => id === route.id)!.ownerId, defenderId);

  state = endTransportTurn(state, attacker.id);
  assert.equal(currentTransportPlayer(state)!.id, defenderId);
  state = resolveTransportPendingHostileActions(state, defenderId);
  assert.equal(state.pendingHostileActions.length, 0);
  assert.equal(state.routes.find(({ id }) => id === route.id)!.ownerId, attacker.id);
  const income = state.events.findLast((event) => event.type === "turn-income-collected" && event.playerId === defenderId);
  assert.ok(income?.type === "turn-income-collected");
  assert.equal(state.players.find(({ id }) => id === defenderId)!.cashCents, defenderCash + quote.priceCents
    + income.routeRevenueCents + income.facilityRevenueCents + income.sharedAccessRevenueCents
    + income.foodCashCents + income.overflowCashCents - income.maintenanceCents);
  assert.deepEqual(state.acquisitionImmunities, [{
    target: "route", targetId: route.id, ownerId: attacker.id, expiresAfterRound: state.roundNumber + 3,
  }]);
});

test("reactive Legal Protection blocks the pending acquisition, refunds reserved cash, and spends the allowance", () => {
  let state = acquisitionState();
  const route = state.routes[0]!;
  const defenderId = route.ownerId;
  state = endTransportTurn(state, defenderId);
  const attackerId = currentTransportPlayer(state)!.id;
  state = endTransportTurn(state, attackerId);
  state = {
    ...state,
    actionCardOrder: [
      "legal-protection-1-1",
      ...state.actionCardOrder.filter((cardId) => cardId !== "legal-protection-1-1"),
    ],
  };
  state = drawTransportActionCard(state, defenderId);
  state = endTransportTurn(state, defenderId);
  const cashBefore = state.players.find(({ id }) => id === attackerId)!.cashCents;
  state = initiateTransportAcquisition(state, attackerId, "ordinary", "route", route.id);
  state = endTransportTurn(state, attackerId);
  state = resolveTransportPendingHostileActions(state, defenderId, "legal-protection-1-1");
  assert.equal(state.routes.find(({ id }) => id === route.id)!.ownerId, defenderId);
  assert.equal(state.players.find(({ id }) => id === attackerId)!.cashCents, cashBefore);
  assert.deepEqual(state.ordinaryAcquisitionPlayerIds, [attackerId]);
  assert.deepEqual(state.acquisitionImmunities, []);
  assert.equal(state.retiredActionCards.includes("legal-protection-1-1"), true);
});

test("Hostile Takeover retires its card and transfers an eligible bounded route without compensation", () => {
  let state = acquisitionState();
  const route = state.routes[0]!;
  const defenderId = route.ownerId;
  state = endTransportTurn(state, defenderId);
  const attackerId = currentTransportPlayer(state)!.id;
  state = {
    ...state,
    actionCardOrder: [
      "hostile-takeover-1",
      ...state.actionCardOrder.filter((cardId) => cardId !== "hostile-takeover-1"),
    ],
  };
  state = drawTransportActionCard(state, attackerId);
  state = endTransportTurn(state, attackerId);
  state = endTransportTurn(state, defenderId);
  state = initiateTransportAcquisition(state, attackerId, "hostile-card", "route", route.id);
  assert.equal(state.retiredActionCards.includes("hostile-takeover-1"), true);
  const defenderCashBeforeDefense = state.players.find(({ id }) => id === defenderId)!.cashCents;
  state = endTransportTurn(state, attackerId);
  const defenderIncome = state.events.findLast((event) => event.type === "turn-income-collected" && event.playerId === defenderId);
  assert.ok(defenderIncome?.type === "turn-income-collected");
  state = resolveTransportPendingHostileActions(state, defenderId);
  assert.equal(state.routes.find(({ id }) => id === route.id)!.ownerId, attackerId);
  assert.equal(state.players.find(({ id }) => id === defenderId)!.cashCents, defenderCashBeforeDefense
    + defenderIncome.routeRevenueCents + defenderIncome.facilityRevenueCents + defenderIncome.sharedAccessRevenueCents
    + defenderIncome.foodCashCents + defenderIncome.overflowCashCents - defenderIncome.maintenanceCents);
});

test("takeover cards cannot target a player who finished their final regular turn", () => {
  let state = acquisitionState();
  const route = state.routes[0]!;
  const defenderId = route.ownerId;
  state = endTransportTurn(state, defenderId);
  const attackerId = currentTransportPlayer(state)!.id;
  state = {
    ...state,
    endgame: {
      reason: "natural", initiatorId: defenderId, triggeredRound: 1,
      initialFinalRound: 1, finalRound: 1, secondedPlayerIds: [],
    },
    players: state.players.map((player) => player.id === attackerId ? {
      ...player,
      actionCards: [{ cardId: "hostile-takeover-1", drawnTurn: 0 }],
    } : player),
  };
  const quote = quoteTransportRouteAcquisitions(state, attackerId, "hostile-card")[0]!;
  assert.equal(quote.eligible, false);
  assert.match(quote.unavailableReasons.join(" "), /finished their final regular turn/i);
});
