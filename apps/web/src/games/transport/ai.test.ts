import assert from "node:assert/strict";
import test from "node:test";
import {
  buyTransportMaterials,
  buyTransportRouteTiles,
  createTransportMatchConfig,
  createTransportSetup,
  createTransportTradeOffer,
  currentTransportPlayer,
  drawTransportActionCard,
  endTransportTurn,
  selectTransportStartingVillage,
  validateTransportSetupState,
  type TransportSetupState,
} from "./domain.ts";
import { getTransportCandidateMap } from "./maps.ts";
import {
  playTransportComputerAction,
  transportComputerActionKey,
  transportComputerEndgameDecision,
  transportComputerOrdinaryAcquisitionDecision,
} from "./ai.ts";
import { placeTransportRoadCell } from "./construction.ts";

function createMixedGame(seed = 20261212): TransportSetupState {
  return createTransportSetup(
    createTransportMatchConfig({
      playerCount: 2,
      preset: "pioneer",
      victory: "network",
      density: "sparse",
      roundCap: 15,
    }),
    getTransportCandidateMap("inland-plains-sparse")!,
    [
      { id: "human", name: "Brave Raccoon", kind: "human" },
      {
        id: "computer",
        name: "Herbert Pocket",
        kind: "computer",
        aiOpponentId: "herbert-pocket",
        aiDifficulty: "intermediate",
      },
    ],
    seed,
  );
}

function finishVillageSelection(initial: TransportSetupState): TransportSetupState {
  let state = initial;
  while (state.status === "selecting-villages") {
    const playerId = state.selectionOrder[state.selectionIndex]!;
    const player = state.players.find(({ id }) => id === playerId)!;
    if (player.kind === "computer") {
      state = playTransportComputerAction(state);
    } else {
      const claimed = new Set(state.players.flatMap(({ startingVillageId }) => startingVillageId ? [startingVillageId] : []));
      const town = state.map.towns.find(({ id }) => !claimed.has(id))!;
      state = selectTransportStartingVillage(state, player.id, town.id);
    }
    validateTransportSetupState(state);
  }
  return state;
}

test("Transport computer selects a legal village using the shared opponent identity", () => {
  const initial = createMixedGame();
  const computerIndex = initial.selectionOrder.indexOf("computer");
  let state = initial;
  while (state.status === "selecting-villages" && state.selectionIndex <= computerIndex) {
    const activeId = state.selectionOrder[state.selectionIndex]!;
    state = activeId === "computer"
      ? playTransportComputerAction(state)
      : selectTransportStartingVillage(state, activeId, state.map.towns[0]!.id);
  }
  const computer = state.players.find(({ id }) => id === "computer")!;
  assert.ok(computer.startingVillageId);
  assert.equal(computer.aiOpponentId, "herbert-pocket");
  assert.equal(computer.aiDifficulty, "intermediate");
  validateTransportSetupState(state);
});

test("Transport computer performs deterministic validated micro-actions and ends its turn", () => {
  let first = finishVillageSelection(createMixedGame(17));
  while (currentTransportPlayer(first).kind === "human") {
    first = endTransportTurn(first, currentTransportPlayer(first).id);
  }
  let second = finishVillageSelection(createMixedGame(17));
  while (currentTransportPlayer(second).kind === "human") {
    second = endTransportTurn(second, currentTransportPlayer(second).id);
  }
  const startingTurn = first.turnNumber;
  const keys = new Set<string>();
  for (let steps = 0; first.status === "playing" && first.turnNumber === startingTurn && steps < 8; steps += 1) {
    const key = transportComputerActionKey(first);
    assert.ok(key);
    assert.equal(keys.has(key), false, "every visible computer micro-action needs a distinct turn key");
    keys.add(key);
    first = playTransportComputerAction(first);
    second = playTransportComputerAction(second);
    assert.deepEqual(first, second, "the same public state and seed must produce the same computer choice");
    validateTransportSetupState(first);
  }
  assert.ok(first.turnNumber > startingTurn, "the computer must finish rather than stall");
  assert.ok(first.routes.some(({ ownerId }) => ownerId === "computer"), "the computer should construct a legal route when one is available");
});

test("Transport setup rejects forged or mismatched computer identities", () => {
  const config = createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" });
  const map = getTransportCandidateMap("inland-plains-sparse")!;
  assert.throws(() => createTransportSetup(config, map, [
    { id: "human", name: "Brave Raccoon", kind: "human" },
    {
      id: "computer",
      name: "Not Herbert",
      kind: "computer",
      aiOpponentId: "herbert-pocket",
      aiDifficulty: "intermediate",
    },
  ], 2), /does not match/);
});

test("expert Transport computer uses direct rail through the ordinary construction command", () => {
  const initial = createMixedGame(29);
  let state = finishVillageSelection({
    ...initial,
    players: initial.players.map((player) => player.id === "computer" ? { ...player, aiDifficulty: "expert" as const } : player),
  });
  while (currentTransportPlayer(state)!.kind === "human") state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  state = playTransportComputerAction(state);
  assert.equal(state.events.at(-1)?.type, "rail-cell-placed");
  assert.equal(state.routes.find(({ ownerId }) => ownerId === "computer")?.mode, "rail");
  validateTransportSetupState(state);
});

test("a conservative expert prefers a legal road while an enterprising expert prefers rail", () => {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse", roundCap: 15 }),
    getTransportCandidateMap("inland-plains-sparse")!,
    [
      { id: "human", name: "Brave Raccoon", kind: "human" },
      { id: "computer", name: "Betsey Trotwood", kind: "computer", aiOpponentId: "betsey-trotwood", aiDifficulty: "expert" },
    ],
    29,
  );
  state = finishVillageSelection(state);
  while (currentTransportPlayer(state)!.kind === "human") state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  state = playTransportComputerAction(state);
  assert.equal(state.events.at(-1)?.type, "route-cell-placed");
  assert.equal(state.routes.find(({ ownerId }) => ownerId === "computer")?.mode, "road");
  validateTransportSetupState(state);
});

test("expert Transport computer can open shipping from a selected coastal port", () => {
  const map = getTransportCandidateMap("coast-islands-sparse")!;
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse", roundCap: 15 }),
    map,
    [
      { id: "human", name: "Brave Raccoon", kind: "human" },
      { id: "computer", name: "Herbert Pocket", kind: "computer", aiOpponentId: "herbert-pocket", aiDifficulty: "expert" },
    ],
    31,
  );
  for (let index = 0; index < state.selectionOrder.length; index += 1) {
    const playerId = state.selectionOrder[index]!;
    const claimed = new Set(state.players.flatMap(({ startingVillageId }) => startingVillageId ? [startingVillageId] : []));
    const town = playerId === "computer"
      ? map.towns.find(({ id, portEligible }) => portEligible && !claimed.has(id))!
      : map.towns.find(({ id }) => !claimed.has(id))!;
    state = selectTransportStartingVillage(state, playerId, town.id);
  }
  while (currentTransportPlayer(state)!.kind === "human") state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  state = playTransportComputerAction(state);
  assert.equal(state.events.at(-1)?.type, "shipping-cell-placed");
  assert.equal(state.routes.find(({ ownerId }) => ownerId === "computer")?.mode, "shipping");
  validateTransportSetupState(state);
});

function computerWithCompletedRouteAndCard(
  cardId: "railway-conversion-1" | "route-security-6-1" | "production-boom-1-1" | "construction-subsidy-1-1" | "rapid-construction-6-1",
  preset: "merchant" | "dynasty" = "merchant",
): TransportSetupState {
  const positions = [[0, 0], [2, 0], [5, 0], [12, 0], [16, 0], [0, 5], [5, 5], [10, 5], [15, 5], [19, 9]];
  const map = {
    id: "ai-card-fixture", version: "fixture-1", name: "AI card fixture", family: "inland-plains" as const,
    density: "sparse" as const, width: 20 as const, height: 20 as const,
    terrain: Array.from({ length: 400 }, () => "land" as const),
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
    bridgeSpans: [],
  };
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset, victory: "network", density: "sparse", roundCap: 15 }),
    map,
    [
      { id: "herbert", name: "Herbert Pocket", kind: "computer", aiOpponentId: "herbert-pocket", aiDifficulty: "expert" },
      { id: "betsey", name: "Betsey Trotwood", kind: "computer", aiOpponentId: "betsey-trotwood", aiDifficulty: "beginner" },
    ],
    4,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-3");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-1");
  const owner = currentTransportPlayer(state);
  state = placeTransportRoadCell(state, owner.id, { x: 1, y: 0 });
  state = endTransportTurn(state, owner.id);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  state = placeTransportRoadCell(state, owner.id, { x: 3, y: 0 });
  state = endTransportTurn(state, owner.id);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  state = { ...state, actionCardOrder: [cardId, ...state.actionCardOrder.filter((candidate) => candidate !== cardId)] };
  state = drawTransportActionCard(state, owner.id);
  state = endTransportTurn(state, owner.id);
  state = endTransportTurn(state, currentTransportPlayer(state).id);
  return state;
}

test("Transport computer plays eligible immediate cards through ordinary validated commands", () => {
  for (const [cardId, eventType] of [
    ["railway-conversion-1", "action-card-railway-conversion-played"],
    ["route-security-6-1", "action-card-route-security-played"],
    ["production-boom-1-1", "action-card-production-boom-played"],
    ["construction-subsidy-1-1", "action-card-construction-subsidy-played"],
  ] as const) {
    const state = computerWithCompletedRouteAndCard(cardId);
    const played = playTransportComputerAction(state);
    assert.equal(played.events.at(-1)?.type, eventType);
    assert.equal(played.turnAllowances.regularActionCardPlayed, true);
    assert.equal(played.retiredActionCards.includes(cardId), true);
    assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(played))), played);
  }
});

test("Transport computer plays and completes a construction card only after proving a legal route", () => {
  let state = computerWithCompletedRouteAndCard("rapid-construction-6-1");
  const playerId = currentTransportPlayer(state)!.id;
  state = playTransportComputerAction(state);
  assert.equal(state.events.at(-1)?.type, "action-card-construction-played");
  assert.equal(state.activeConstructionCard?.completedOperationalRoute, false);
  for (let steps = 0; state.activeConstructionCard && !state.activeConstructionCard.completedOperationalRoute && steps < 20; steps += 1) {
    state = playTransportComputerAction(state);
  }
  assert.equal(state.activeConstructionCard?.completedOperationalRoute, true);
  assert.equal(state.turnAllowances.constructionPlacements, 0);
  const cardPlacements = state.events.filter((event) => (event.type === "route-cell-placed" || event.type === "rail-cell-placed"
    || event.type === "shipping-cell-placed") && event.allowanceSource === "card" && event.playerId === playerId).length;
  assert.equal(cardPlacements, state.activeConstructionCard?.placementsUsed);
  assert.ok(cardPlacements > 0 && cardPlacements <= 6);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("Transport computer acquires exact materials and builds an eligible distribution center", () => {
  let state = computerWithCompletedRouteAndCard("production-boom-1-1", "dynasty");
  const playerId = currentTransportPlayer(state)!.id;
  for (let steps = 0; state.distributionCenters.length === 0 && steps < 8; steps += 1) {
    state = playTransportComputerAction(state);
    validateTransportSetupState(state);
  }
  const facility = state.distributionCenters[0];
  assert.ok(facility, "the computer should progress from a completed route to a facility");
  assert.equal(facility.ownerId, playerId);
  assert.equal(state.players.find(({ id }) => id === playerId)!.distributionCentersRemaining, 1);
  const turnAfterBuild = state.turnNumber;
  for (let steps = 0; state.turnNumber === turnAfterBuild && steps < 8; steps += 1) {
    state = playTransportComputerAction(state);
    validateTransportSetupState(state);
  }
  assert.ok(state.turnNumber > turnAfterBuild, "a primary-action facility build must end cleanly without attempting road construction");
  for (let steps = 0; state.distributionCenters.find(({ ownerId }) => ownerId === playerId)?.tier === "basic" && steps < 80; steps += 1) {
    state = playTransportComputerAction(state);
    validateTransportSetupState(state);
  }
  assert.equal(state.distributionCenters.find(({ ownerId }) => ownerId === playerId)?.tier, "terminal");
});

function computerMerchantGame(seed = 41): TransportSetupState {
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory: "wealth", density: "sparse", roundCap: 15 }),
    getTransportCandidateMap("inland-plains-sparse")!,
    [
      { id: "herbert", name: "Herbert Pocket", kind: "computer", aiOpponentId: "herbert-pocket", aiDifficulty: "intermediate" },
      { id: "betsey", name: "Betsey Trotwood", kind: "computer", aiOpponentId: "betsey-trotwood", aiDifficulty: "intermediate" },
    ],
    seed,
  );
  while (state.status === "selecting-villages") state = playTransportComputerAction(state);
  return state;
}

test("Transport computer publishes one deterministic material offer through the shared trade command", () => {
  const state = computerMerchantGame();
  const player = currentTransportPlayer(state)!;
  const traded = playTransportComputerAction(state);
  assert.equal(traded.events.at(-1)?.type, "trade-offer-created");
  assert.equal(traded.tradeOffers.length, 1);
  assert.equal(traded.tradeOffers[0]?.ownerId, player.id);
  assert.deepEqual(traded.tradeOffers[0]?.want, { cashCents: 0, wood: 0, stone: 0, iron: 1 });
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(traded))), traded);
});

test("Transport computer accepts a fair affordable offer atomically", () => {
  let state = computerMerchantGame(43);
  const owner = currentTransportPlayer(state)!;
  state = buyTransportMaterials(state, owner.id, "wood", 1);
  state = createTransportTradeOffer(state, owner.id, {
    give: { cashCents: 0, wood: 1, stone: 0, iron: 0 },
    want: { cashCents: 12_500, wood: 0, stone: 0, iron: 0 },
  });
  state = endTransportTurn(state, owner.id);
  const acceptor = currentTransportPlayer(state)!;
  const accepted = playTransportComputerAction(state);
  assert.equal(accepted.events.at(-1)?.type, "trade-offer-accepted");
  assert.equal(accepted.tradeOffers.length, 0);
  assert.equal(accepted.players.find(({ id }) => id === acceptor.id)?.materials.wood, 1);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(accepted))), accepted);
});

test("Transport computer intentionally joins eligible unfinished roads", () => {
  const positions = [[0, 0], [4, 0], [8, 0], [12, 0], [16, 0], [0, 5], [5, 5], [10, 5], [15, 5], [19, 9]];
  const map = {
    id: "ai-merge-fixture", version: "fixture-1", name: "AI merge fixture", family: "inland-plains" as const,
    density: "sparse" as const, width: 20 as const, height: 20 as const,
    terrain: Array.from({ length: 400 }, () => "land" as const),
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
    bridgeSpans: [],
  };
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse", roundCap: 15 }),
    map,
    [
      { id: "herbert", name: "Herbert Pocket", kind: "computer", aiOpponentId: "herbert-pocket", aiDifficulty: "intermediate" },
      { id: "betsey", name: "Betsey Trotwood", kind: "computer", aiOpponentId: "betsey-trotwood", aiDifficulty: "intermediate" },
    ],
    47,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-3");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-1");
  const owner = currentTransportPlayer(state)!;
  for (const x of [1, 2, 3]) state = placeTransportRoadCell(state, owner.id, { x, y: 0 });
  state = endTransportTurn(state, owner.id);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  for (const x of [0, 1]) state = placeTransportRoadCell(state, owner.id, { x, y: 1 });
  state = endTransportTurn(state, owner.id);
  state = endTransportTurn(state, currentTransportPlayer(state)!.id);
  state = buyTransportRouteTiles(state, owner.id, 3);
  for (const x of [4, 3]) state = placeTransportRoadCell(state, owner.id, { x, y: 1 });
  const beforeRoutes = state.routes.length;
  const joined = playTransportComputerAction(state);
  assert.equal(joined.events.at(-1)?.type, "route-cell-placed");
  assert.equal(joined.routes.length, beforeRoutes - 1);
  assert.equal(joined.routes.filter(({ status }) => status === "operational").length, 2);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(joined))), joined);
});

test("Transport computer endgame votes use public standing, outlook, difficulty, and personality", () => {
  const initial = computerMerchantGame(53);
  const active = currentTransportPlayer(initial)!;
  const other = initial.players.find(({ id }) => id !== active.id)!;
  const leading = {
    ...initial,
    tileBankCount: 0,
    players: initial.players.map((player) => player.id === active.id
      ? { ...player, cashCents: player.cashCents + 500_000 }
      : player),
  };
  assert.equal(transportComputerEndgameDecision(leading, leading.players.find(({ id }) => id === active.id)!), "initiate");

  const trailing = {
    ...leading,
    players: leading.players.map((player) => player.id === other.id
      ? { ...player, cashCents: player.cashCents + 1_000_000 }
      : player),
  };
  assert.equal(transportComputerEndgameDecision(trailing, trailing.players.find(({ id }) => id === active.id)!), null);

  const tie = {
    ...initial,
    tileBankCount: 0,
    players: initial.players.map((player) => ({ ...player, cashCents: 1_000_000 })),
  };
  const quickActive = {
    ...tie.players.find(({ id }) => id === active.id)!,
    name: "Herbert Pocket",
    aiOpponentId: "herbert-pocket" as const,
    aiDifficulty: "beginner" as const,
  };
  assert.equal(transportComputerEndgameDecision(tie, quickActive), "initiate");
  assert.equal(transportComputerEndgameDecision(tie, {
    ...quickActive,
    name: "Betsey Trotwood",
    aiOpponentId: "betsey-trotwood",
  }), null);

  const countdown = {
    ...leading,
    endgame: {
      reason: "countdown" as const,
      initiatorId: other.id,
      triggeredRound: leading.roundNumber,
      initialFinalRound: leading.roundNumber + 10,
      finalRound: leading.roundNumber + 10,
      secondedPlayerIds: [] as string[],
    },
  };
  assert.equal(transportComputerEndgameDecision(countdown, countdown.players.find(({ id }) => id === active.id)!), "second");
});

function computerOrdinaryAcquisitionState(victory: "network" | "wealth"): TransportSetupState {
  const positions = [[1, 1], [5, 1], [9, 1], [15, 1], [1, 6], [5, 6], [10, 6], [15, 6], [1, 12], [15, 12]];
  const map = {
    id: "ai-acquisition-fixture", version: "fixture-1", name: "AI acquisition fixture",
    family: "inland-plains" as const, density: "sparse" as const, width: 20 as const, height: 20 as const,
    terrain: Array.from({ length: 400 }, () => "land" as const), bridgeSpans: [],
    towns: positions.map(([x, y], index) => ({
      id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false,
    })),
  };
  let state = createTransportSetup(
    createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory, density: "sparse", roundCap: 15 }),
    map,
    [
      { id: "first", name: "Brave Raccoon", kind: "human" },
      { id: "second", name: "Calm Owl", kind: "human" },
    ],
    17,
  );
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-3");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const defender = currentTransportPlayer(state)!;
  const start = state.map.towns.find(({ id }) => id === defender.startingVillageId)!;
  const direction = start.x === 5 ? 1 : -1;
  for (let index = 1; index <= 3; index += 1) {
    state = placeTransportRoadCell(state, defender.id, { x: start.x + direction * index, y: start.y });
  }
  state = endTransportTurn(state, defender.id);
  const attacker = currentTransportPlayer(state)!;
  return {
    ...state,
    players: state.players.map((player) => player.id === attacker.id ? {
      ...player,
      name: "Herbert Pocket",
      kind: "computer" as const,
      aiOpponentId: "herbert-pocket" as const,
      aiDifficulty: "expert" as const,
    } : player),
  };
}

test("expert network computer acquires a connected route through the ordinary validated command", () => {
  const state = computerOrdinaryAcquisitionState("network");
  const player = currentTransportPlayer(state)!;
  const quote = transportComputerOrdinaryAcquisitionDecision(state, player);
  assert.ok(quote);
  const acquired = playTransportComputerAction(state);
  assert.equal(acquired.events.at(-1)?.type, "acquisition-initiated");
  assert.equal(acquired.turnAllowances.primaryActionUsed, true);
  assert.deepEqual(acquired.ordinaryAcquisitionPlayerIds, [player.id]);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(acquired))), acquired);
});

test("computer preserves cash instead of using an ordinary acquisition in Gross Wealth", () => {
  const state = computerOrdinaryAcquisitionState("wealth");
  assert.equal(transportComputerOrdinaryAcquisitionDecision(state, currentTransportPlayer(state)!), null);
});
