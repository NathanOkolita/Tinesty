import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  TRANSPORT_ACTION_CARD_DEFINITIONS,
  TRANSPORT_ACTION_CARD_INSTANCE_IDS,
  getTransportActionCard,
} from "./cards.ts";
import {
  createTransportMatchConfig,
  createTransportSetup,
  buyTransportMaterials,
  currentTransportPlayer,
  calculateTransportTurnIncome,
  drawTransportActionCard,
  endTransportTurn,
  selectTransportStartingVillage,
  playTransportRailwayConversionCard,
  playTransportConstructionSubsidyCard,
  playTransportConstructionCard,
  playTransportProductionBoomCard,
  playTransportRouteSecurityCard,
  playTransportLegalProtectionCard,
  playTransportHostileLawyerCard,
  resolveTransportPendingHostileActions,
  validateTransportSetupState,
  type TransportPreset,
  type TransportSetupState,
} from "./domain.ts";
import { convertTransportRouteCellsToRail, transportRailConversionOptions } from "./rail.ts";
import { transportRecoveryOptions } from "./recovery.ts";
import { transportRouteStandardBasisCents } from "./scoring.ts";
import { getTransportCandidateMap } from "./maps.ts";
import { placeTransportRoadCell, undoLastTransportConstruction } from "./construction.ts";
import type { TransportActionCardInstanceId } from "./cards.ts";

function playingState(preset: TransportPreset, seed = 91): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset, victory: "network", density: "sparse", roundCap: 15 }),
    getTransportCandidateMap("inland-plains-sparse")!,
    [
      { id: "fox", name: "Brave Fox", kind: "human" },
      { id: "owl", name: "Calm Owl", kind: "human" },
    ],
    seed,
  );
  for (let index = 0; index < state.selectionOrder.length; index += 1) {
    state = selectTransportStartingVillage(state, state.selectionOrder[index]!, state.map.towns[index]!.id);
  }
  return state;
}

test("Transport card catalog contains the approved 22 variants and 45 unique cards", () => {
  assert.equal(TRANSPORT_ACTION_CARD_DEFINITIONS.length, 22);
  assert.equal(TRANSPORT_ACTION_CARD_INSTANCE_IDS.length, 45);
  assert.equal(new Set(TRANSPORT_ACTION_CARD_INSTANCE_IDS).size, 45);
  assert.equal(TRANSPORT_ACTION_CARD_DEFINITIONS.reduce((total, { copies }) => total + copies, 0), 45);
  assert.equal(TRANSPORT_ACTION_CARD_INSTANCE_IDS.every((cardId) => Boolean(getTransportActionCard(cardId))), true);
  const fixture = JSON.parse(readFileSync(new URL("../../../../api/internal/games/transport/testdata/action_cards.json", import.meta.url), "utf8"));
  assert.deepEqual(TRANSPORT_ACTION_CARD_DEFINITIONS, fixture);
});

test("Merchant deck order is deterministic, isolated, and Pioneer has no deck", () => {
  const first = playingState("merchant", 17);
  const second = playingState("merchant", 17);
  const different = playingState("merchant", 18);
  assert.deepEqual(first.actionCardOrder, second.actionCardOrder);
  assert.notDeepEqual(first.actionCardOrder, different.actionCardOrder);
  assert.equal(first.actionCardOrder.length, 45);
  assert.deepEqual(playingState("pioneer", 17).actionCardOrder, []);
});

test("drawing is private, irreversible, capped, and strictly replayed", () => {
  let state = playingState("merchant");
  const firstPlayer = currentTransportPlayer(state);
  const expectedCard = state.actionCardOrder[0]!;
  state = drawTransportActionCard(state, firstPlayer.id);
  assert.deepEqual(state.players.find(({ id }) => id === firstPlayer.id)!.actionCards, [
    { cardId: expectedCard, drawnTurn: 1 },
  ]);
  assert.equal(state.actionCardDrawCount, 1);
  assert.equal(state.turnAllowances.primaryActionUsed, true);
  assert.equal(state.events.at(-1)?.type, "action-card-drawn");
  assert.throws(() => drawTransportActionCard(state, firstPlayer.id), /primary action/);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);

  const forged = {
    ...state,
    players: state.players.map((player) => player.id === firstPlayer.id
      ? { ...player, actionCards: [{ ...player.actionCards[0]!, cardId: state.actionCardOrder[1]! }] }
      : player),
  };
  assert.throws(() => validateTransportSetupState(forged), /conservation|draw events/);
});

test("Pioneer and full hands cannot draw action cards", () => {
  const pioneer = playingState("pioneer");
  assert.throws(() => drawTransportActionCard(pioneer, currentTransportPlayer(pioneer).id), /does not use action cards/);

  let merchant = playingState("merchant");
  const playerId = currentTransportPlayer(merchant).id;
  for (let count = 0; count < 3; count += 1) {
    merchant = drawTransportActionCard(merchant, playerId);
    merchant = endTransportTurn(merchant, playerId);
    merchant = endTransportTurn(merchant, currentTransportPlayer(merchant).id);
  }
  assert.equal(currentTransportPlayer(merchant).id, playerId);
  assert.equal(currentTransportPlayer(merchant).actionCards.length, 3);
  assert.throws(() => drawTransportActionCard(merchant, playerId), /hand cap/);
});

function completedRouteWithCard(cardId: TransportActionCardInstanceId): TransportSetupState {
  const positions = [[0, 0], [2, 0], [8, 0], [12, 0], [16, 0], [0, 5], [5, 5], [10, 5], [15, 5], [19, 9]];
  const map = {
    id: "card-fixture", version: "fixture-1", name: "Card fixture", family: "inland-plains" as const,
    density: "sparse" as const, width: 20 as const, height: 20 as const,
    terrain: Array.from({ length: 400 }, () => "land" as const),
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
    bridgeSpans: [],
  };
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory: "network", density: "sparse", roundCap: 15 }),
    map,
    [{ id: "fox", name: "Brave Fox", kind: "human" }, { id: "owl", name: "Calm Owl", kind: "human" }],
    4,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-3");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-1");
  const owner = currentTransportPlayer(state);
  state = placeTransportRoadCell(state, owner.id, { x: 1, y: 0 });
  state = endTransportTurn(state, owner.id);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  state = {
    ...state,
    actionCardOrder: [cardId, ...state.actionCardOrder.filter((candidate) => candidate !== cardId)],
  };
  state = drawTransportActionCard(state, owner.id);
  state = endTransportTurn(state, owner.id);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  assert.equal(currentTransportPlayer(state).id, owner.id);
  return state;
}

test("Railway Conversion retires one eligible card and converts a whole land route for free", () => {
  const state = completedRouteWithCard("railway-conversion-1");
  const player = currentTransportPlayer(state);
  const route = state.routes.find(({ ownerId }) => ownerId === player.id)!;
  const cash = player.cashCents;
  const converted = playTransportRailwayConversionCard(state, player.id, "railway-conversion-1", route.id);
  assert.equal(converted.players.find(({ id }) => id === player.id)!.cashCents, cash);
  assert.equal(converted.cellModes.filter(({ routeId }) => routeId === route.id).length, route.cells.length);
  assert.equal(converted.retiredActionCards.includes("railway-conversion-1"), true);
  assert.equal(converted.turnAllowances.primaryActionUsed, false);
  assert.equal(converted.turnAllowances.regularActionCardPlayed, true);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(converted))), converted);
  const forged = { ...converted, events: converted.events.map((event, index) => index === converted.events.length - 1
    && event.type === "action-card-railway-conversion-played" ? { ...event, cells: [] } : event) };
  assert.throws(() => validateTransportSetupState(forged), /Railway Conversion/);
});

test("Route Security retires one eligible card and fully protects a bounded route for free", () => {
  const state = completedRouteWithCard("route-security-6-1");
  const player = currentTransportPlayer(state);
  const route = state.routes.find(({ ownerId }) => ownerId === player.id)!;
  const secured = playTransportRouteSecurityCard(state, player.id, "route-security-6-1", route.id);
  assert.deepEqual(secured.protectedCells, route.cells.map((cell) => ({ routeId: route.id, cell })));
  assert.equal(secured.retiredActionCards.includes("route-security-6-1"), true);
  assert.equal(secured.players.find(({ id }) => id === player.id)!.actionCards.length, 0);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(secured))), secured);
  assert.throws(() => validateTransportSetupState({ ...secured, retiredActionCards: [] }), /conservation|committed/);
  assert.throws(() => playTransportRouteSecurityCard(secured, player.id, "route-security-6-1", route.id), /one regular|not in/);
});

test("Production Boom doubles only terrain production and expires by the player's collections", () => {
  let state = completedRouteWithCard("production-boom-2-1");
  const player = currentTransportPlayer(state);
  const ordinary = calculateTransportTurnIncome(state, player.id);
  state = playTransportProductionBoomCard(state, player.id, "production-boom-2-1");
  assert.deepEqual(state.productionBooms, [{ cardId: "production-boom-2-1", playerId: player.id, collectionsRemaining: 2 }]);
  assert.equal(state.turnAllowances.primaryActionUsed, false);
  state = endTransportTurn(state, player.id);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  const income = state.events.findLast((event) => event.type === "turn-income-collected" && event.playerId === player.id)!;
  assert.equal(income.type, "turn-income-collected");
  if (income.type === "turn-income-collected") {
    assert.deepEqual(income.materialsProduced, {
      wood: ordinary.materialsProduced.wood * 2,
      stone: ordinary.materialsProduced.stone * 2,
      iron: ordinary.materialsProduced.iron * 2,
    });
    assert.equal(income.foodCashCents, ordinary.foodCashCents * 2);
    assert.equal(income.routeRevenueCents, ordinary.routeRevenueCents);
    assert.equal(income.maintenanceCents, ordinary.maintenanceCents);
  }
  assert.equal(state.productionBooms[0]?.collectionsRemaining, 1);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  state = endTransportTurn(state, player.id);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  assert.deepEqual(state.productionBooms, []);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("Construction Subsidy discounts approved cash costs immediately and expires on the owner's turns", () => {
  let state = completedRouteWithCard("construction-subsidy-2-1");
  const player = currentTransportPlayer(state);
  state = buyTransportMaterials(state, player.id, "stone", 2);
  state = buyTransportMaterials(state, player.id, "iron", 2);
  const ordinary = transportRailConversionOptions(state, player.id)[0]!;
  assert.ok(ordinary.cashCostCents > 0);
  state = playTransportConstructionSubsidyCard(state, player.id, "construction-subsidy-2-1");
  assert.deepEqual(state.constructionSubsidies, [{
    cardId: "construction-subsidy-2-1", playerId: player.id, turnsRemaining: 2,
  }]);
  const discountedOption = transportRailConversionOptions(state, player.id)[0]!;
  assert.equal(discountedOption.cashCostCents, ordinary.cashCostCents / 2);
  const discounted = convertTransportRouteCellsToRail(state, player.id, discountedOption.routeId, discountedOption.cells);
  assert.equal(discounted.events.at(-1)?.type, "route-cells-converted-to-rail");
  assert.equal(transportRouteStandardBasisCents(discounted, discountedOption.routeId), 150_000);
  const recovery = transportRecoveryOptions(discounted, player.id)
    .find(({ routeId }) => routeId === discountedOption.routeId)!;
  assert.equal(recovery.cashCents, 12_500);
  assert.deepEqual(recovery.materials, { wood: 0, stone: 1, iron: 1 });
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(discounted))), discounted);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  state = endTransportTurn(state, player.id);
  assert.equal(state.constructionSubsidies[0]?.turnsRemaining, 1);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  assert.equal(currentTransportPlayer(state).id, player.id);
  assert.equal(transportRailConversionOptions(state, player.id)[0]!.cashCostCents, ordinary.cashCostCents / 2);
  state = endTransportTurn(state, player.id);
  assert.deepEqual(state.constructionSubsidies, []);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);

  const forged = {
    ...playTransportConstructionSubsidyCard(
      completedRouteWithCard("construction-subsidy-1-1"),
      player.id,
      "construction-subsidy-1-1",
    ),
    constructionSubsidies: [],
  };
  assert.throws(() => validateTransportSetupState(forged), /Construction Subsidy/);
});

test("Rapid Construction retires into a strict independent draft without consuming the primary action", () => {
  const state = completedRouteWithCard("rapid-construction-6-1");
  const player = currentTransportPlayer(state);
  const played = playTransportConstructionCard(state, player.id, "rapid-construction-6-1");
  assert.deepEqual(played.activeConstructionCard, {
    cardId: "rapid-construction-6-1",
    playerId: player.id,
    turnNumber: played.turnNumber,
    placementLimit: 6,
    placementsUsed: 0,
    completedOperationalRoute: false,
  });
  assert.equal(played.turnAllowances.primaryActionUsed, false);
  assert.equal(played.turnAllowances.regularActionCardPlayed, true);
  assert.equal(played.retiredActionCards.includes("rapid-construction-6-1"), true);
  assert.throws(() => endTransportTurn(played, player.id), /Complete at least one/);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(played))), played);
  assert.throws(() => validateTransportSetupState({
    ...played,
    activeConstructionCard: { ...played.activeConstructionCard!, placementLimit: 9 },
  }), /draft is invalid|does not match/);
});

test("Rapid Construction completes a fee-free road while preserving the normal primary action", () => {
  let state = completedRouteWithCard("rapid-construction-6-1");
  const player = currentTransportPlayer(state);
  state = playTransportConstructionCard(state, player.id, "rapid-construction-6-1");
  for (let x = 3; x <= 7; x += 1) {
    state = placeTransportRoadCell(state, player.id, { x, y: 0 }, { allowanceSource: "card" });
  }
  assert.deepEqual(state.activeConstructionCard, {
    cardId: "rapid-construction-6-1",
    playerId: player.id,
    turnNumber: state.turnNumber,
    placementLimit: 6,
    placementsUsed: 5,
    completedOperationalRoute: true,
  });
  assert.equal(state.turnAllowances.constructionPlacements, 0);
  assert.equal(state.turnAllowances.primaryActionUsed, false);
  const cardPlacements = state.events.filter((event) => event.type === "route-cell-placed"
    && event.allowanceSource === "card");
  assert.equal(cardPlacements.length, 5);
  assert.equal(cardPlacements.every(({ placementCostCents }) => placementCostCents === 0), true);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  state = undoLastTransportConstruction(state, player.id);
  assert.equal(state.activeConstructionCard?.placementsUsed, 4);
  assert.equal(state.activeConstructionCard?.completedOperationalRoute, false);
  assert.throws(() => endTransportTurn(state, player.id), /Complete at least one/);
  state = placeTransportRoadCell(state, player.id, { x: 7, y: 0 }, { allowanceSource: "card" });
  state = endTransportTurn(state, player.id);
  assert.equal(state.activeConstructionCard, null);
});

function eligibleCardState(cardId: TransportActionCardInstanceId): TransportSetupState {
  let state = playingState("merchant", 404);
  const playerId = currentTransportPlayer(state).id;
  state = { ...state, actionCardOrder: [cardId, ...state.actionCardOrder.filter((candidate) => candidate !== cardId)] };
  state = drawTransportActionCard(state, playerId);
  state = endTransportTurn(state, playerId);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  assert.equal(currentTransportPlayer(state).id, playerId);
  return state;
}

test("Legal Protection adds complete owner-turn cycles and expires before the next protected turn", () => {
  let state = eligibleCardState("legal-protection-2-1");
  const playerId = currentTransportPlayer(state).id;
  state = playTransportLegalProtectionCard(state, playerId, "legal-protection-2-1");
  assert.deepEqual(state.legalProtections, [{ playerId, roundsRemaining: 2 }]);
  state = endTransportTurn(state, playerId);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  assert.deepEqual(state.legalProtections, [{ playerId, roundsRemaining: 1 }]);
  state = endTransportTurn(state, playerId);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  assert.deepEqual(state.legalProtections, []);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("Cease and Desist waits for defense, adds duration, and blocks only construction", () => {
  let state = eligibleCardState("cease-and-desist-1-1");
  const attackerId = currentTransportPlayer(state).id;
  const defenderId = state.turnOrder.find((id) => id !== attackerId)!;
  state = playTransportHostileLawyerCard(state, attackerId, defenderId, "cease-and-desist-1-1");
  assert.equal(state.pendingHostileActions.length, 1);
  state = endTransportTurn(state, attackerId);
  assert.equal(currentTransportPlayer(state).id, defenderId);
  assert.throws(() => drawTransportActionCard(state, defenderId), /Resolve pending hostile/);
  state = resolveTransportPendingHostileActions(state, defenderId);
  assert.deepEqual(state.ceaseAndDesists, [{ playerId: defenderId, turnsRemaining: 1 }]);
  assert.throws(() => placeTransportRoadCell(state, defenderId, { x: 1, y: 1 }), /Cease and Desist/);
  state = drawTransportActionCard(state, defenderId);
  state = endTransportTurn(state, defenderId);
  assert.deepEqual(state.ceaseAndDesists, []);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("one reactive Legal Protection card blocks every pending hostile lawyer action", () => {
  let state = playingState("merchant", 405);
  const firstId = currentTransportPlayer(state).id;
  const secondId = state.turnOrder.find((id) => id !== firstId)!;
  state = endTransportTurn(state, firstId);
  state = {
    ...state,
    actionCardOrder: [
      "legal-protection-1-1",
      "production-restriction-2-1",
      ...state.actionCardOrder.filter((cardId) => cardId !== "legal-protection-1-1" && cardId !== "production-restriction-2-1"),
    ],
  };
  state = drawTransportActionCard(state, secondId);
  state = endTransportTurn(state, secondId);
  state = drawTransportActionCard(state, firstId);
  state = endTransportTurn(state, firstId);
  state = endTransportTurn(state, secondId);
  state = playTransportHostileLawyerCard(state, firstId, secondId, "production-restriction-2-1");
  state = endTransportTurn(state, firstId);
  state = resolveTransportPendingHostileActions(state, secondId, "legal-protection-1-1");
  assert.deepEqual(state.pendingHostileActions, []);
  assert.deepEqual(state.productionRestrictions, []);
  assert.deepEqual(state.legalProtections, [{ playerId: secondId, roundsRemaining: 1 }]);
  assert.equal(state.retiredActionCards.includes("legal-protection-1-1"), true);
  assert.equal(state.turnAllowances.regularActionCardPlayed, false);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});
