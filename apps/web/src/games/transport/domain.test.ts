import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  createTransportMatchConfig,
  createTransportRandomStreams,
  createTransportSetup,
  createTransportTurnAllowances,
  currentTransportPlayer,
  drawTransportRandom,
  generateTransportResources,
  buyTransportRouteTiles,
  endTransportTurn,
  multiplyTransportCents,
  selectTransportStartingVillage,
  sellTransportRouteTiles,
  transportResourceForRoll,
  TRANSPORT_DENSITY_CONFIG,
  TRANSPORT_PRESET_FEATURES,
  TRANSPORT_RULES,
  validateTransportMap,
  validateTransportMatchConfig,
  validateTransportSetupState,
  type TransportMap,
} from "./domain.ts";

function sparseFixture(): TransportMap {
  const positions = [[0, 0], [3, 0], [6, 0], [9, 0], [12, 0], [15, 0], [18, 0], [1, 3], [5, 3], [9, 3]];
  return {
    id: "fixture-sparse",
    version: "fixture-1",
    name: "Test fixture",
    density: "sparse",
    width: 20,
    height: 20,
    terrain: Array.from({ length: 400 }, () => "land" as const),
    towns: positions.map(([x, y], index) => ({ id: `town-${index + 1}`, name: `Town ${index + 1}`, x: x!, y: y!, portEligible: false })),
  };
}

test("approved Transport presets and density values are explicit", () => {
  assert.deepEqual(TRANSPORT_DENSITY_CONFIG.sparse, { townCount: 10, tileBankCount: 90, defaultRoundCap: 15 });
  assert.deepEqual(TRANSPORT_DENSITY_CONFIG.moderate, { townCount: 16, tileBankCount: 120, defaultRoundCap: 25 });
  assert.deepEqual(TRANSPORT_DENSITY_CONFIG.dense, { townCount: 24, tileBankCount: 150, defaultRoundCap: 40 });
  assert.equal(TRANSPORT_PRESET_FEATURES.pioneer.actionCards, false);
  assert.equal(TRANSPORT_PRESET_FEATURES.merchant.resources, true);
  assert.equal(TRANSPORT_PRESET_FEATURES.merchant.advancedInfrastructure, false);
  assert.equal(TRANSPORT_PRESET_FEATURES.dynasty.advancedInfrastructure, true);
});

test("TypeScript derives the same setup values as the shared Go golden fixture", () => {
  const golden = JSON.parse(readFileSync(new URL("../../../../api/internal/games/transport/testdata/setup_config.json", import.meta.url), "utf8")) as {
    config: Parameters<typeof validateTransportMatchConfig>[0];
    density: typeof TRANSPORT_DENSITY_CONFIG.moderate;
    features: typeof TRANSPORT_PRESET_FEATURES.merchant;
  };
  const config = validateTransportMatchConfig(golden.config);
  assert.deepEqual(TRANSPORT_DENSITY_CONFIG[config.density], golden.density);
  assert.deepEqual(TRANSPORT_PRESET_FEATURES[config.preset], golden.features);
});

test("match configuration uses density cap defaults and rejects unsupported setup", () => {
  const config = createTransportMatchConfig({ playerCount: 3, preset: "merchant", victory: "wealth", density: "moderate" });
  assert.equal(config.roundCap, 25);
  assert.deepEqual(validateTransportMatchConfig(JSON.parse(JSON.stringify(config))), config);
  assert.throws(() => createTransportMatchConfig({ playerCount: 5, preset: "pioneer", victory: "network", density: "sparse" }), /invalid/);
  assert.throws(() => validateTransportMatchConfig({ ...config, rulesVersion: "old" }), /invalid/);
});

test("currency multiplication rounds exact half cents away from zero", () => {
  assert.equal(multiplyTransportCents(5, 1, 2), 3);
  assert.equal(multiplyTransportCents(-5, 1, 2), -3);
  assert.equal(multiplyTransportCents(5, 3, 2), 8);
  assert.equal(multiplyTransportCents(-5, 3, 2), -8);
  assert.equal(multiplyTransportCents(10_000, 3, 2), 15_000);
  assert.throws(() => multiplyTransportCents(100, 1, 0), /safe integers/);
});

test("domain-separated random streams are reproducible and isolated", () => {
  const golden = JSON.parse(readFileSync(new URL("../../../../api/internal/games/transport/testdata/random_streams.json", import.meta.url), "utf8")) as {
    seed: number;
    initial: ReturnType<typeof createTransportRandomStreams>;
    drawBound: number;
    draws: Record<"setup" | "resources" | "cards" | "map" | "ai", number>;
    after: ReturnType<typeof createTransportRandomStreams>;
  };
  const initial = createTransportRandomStreams(golden.seed);
  assert.deepEqual(initial, golden.initial);
  assert.deepEqual(createTransportRandomStreams(golden.seed), initial);
  const cardDraw = drawTransportRandom(initial, "cards", 45);
  const resourceDraw = drawTransportRandom(initial, "resources", 6);
  assert.notEqual(cardDraw.streams.cards, initial.cards);
  assert.equal(cardDraw.streams.resources, initial.resources);
  assert.notEqual(resourceDraw.streams.resources, initial.resources);
  assert.equal(resourceDraw.streams.cards, initial.cards);
  let streams = initial;
  for (const name of ["setup", "resources", "cards", "map", "ai"] as const) {
    const draw = drawTransportRandom(streams, name, golden.drawBound);
    assert.equal(draw.value, golden.draws[name]);
    streams = draw.streams;
  }
  assert.deepEqual(streams, golden.after);
  assert.throws(() => createTransportRandomStreams(-1), /unsigned/);
  assert.throws(() => drawTransportRandom(initial, "cards", 0), /positive/);
});

test("resource thresholds match the approved 30/30/15/25 targets", () => {
  const golden = JSON.parse(readFileSync(new URL("../../../../api/internal/games/transport/testdata/resource_rolls.json", import.meta.url), "utf8")) as {
    cases: { roll: number; resource: string }[];
  };
  for (const fixture of golden.cases) assert.equal(transportResourceForRoll(fixture.roll), fixture.resource);
  assert.throws(() => transportResourceForRoll(100), /0 through 99/);
});

test("map validation enforces launch dimensions, density, and separated unique towns", () => {
  const map = sparseFixture();
  assert.equal(validateTransportMap(map), map);
  assert.throws(() => validateTransportMap({ ...map, towns: map.towns.slice(1) }), /metadata/);
  const adjacent = { ...map, towns: map.towns.map((town, index) => index === 1 ? { ...town, x: 1, y: 0 } : town) };
  assert.throws(() => validateTransportMap(adjacent), /adjacent/);
  const terrain = [...map.terrain];
  terrain[1] = "water";
  assert.throws(() => validateTransportMap({ ...map, terrain }), /port eligibility/);
  const portMap = { ...map, terrain, towns: map.towns.map((town, index) => index === 0 ? { ...town, portEligible: true } : town) };
  assert.equal(validateTransportMap(portMap), portMap);
  const initialStreams = createTransportRandomStreams(99);
  const generated = generateTransportResources(portMap, initialStreams);
  assert.equal(generated.resources[1], "food");
  assert.equal(generated.resources.length, 400);
  assert.equal(generated.streams.setup, initialStreams.setup);
  assert.notEqual(generated.streams.resources, initialStreams.resources);
});

test("starting villages are unique and gameplay order reverses selection order", () => {
  const config = createTransportMatchConfig({ playerCount: 3, preset: "pioneer", victory: "network", density: "sparse" });
  const players = [
    { id: "fox", name: "Fox", kind: "human" as const },
    { id: "owl", name: "Owl", kind: "human" as const },
    { id: "computer-1", name: "Herbert Pocket", kind: "computer" as const },
  ];
  let state = createTransportSetup(config, sparseFixture(), players, 12345);
  assert.equal(state.tileBankCount, 90);
  assert.equal(state.players.every((player) => player.cashCents === TRANSPORT_RULES.startingCashCents && player.routeTiles === 5), true);
  const selectionOrder = [...state.selectionOrder];
  state = selectTransportStartingVillage(state, selectionOrder[0]!, "town-1");
  assert.throws(() => selectTransportStartingVillage(state, selectionOrder[1]!, "town-1"), /unique/);
  state = selectTransportStartingVillage(state, selectionOrder[1]!, "town-2");
  state = selectTransportStartingVillage(state, selectionOrder[2]!, "town-3");
  assert.equal(state.status, "playing");
  assert.deepEqual(state.turnOrder, selectionOrder.reverse());
  assert.equal(state.roundNumber, 1);
  assert.equal(state.turnNumber, 1);
  assert.equal(state.events.length, 3);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
});

test("local turn commits rotate players and rounds while resetting approved allowances", () => {
  const config = createTransportMatchConfig({ playerCount: 3, preset: "dynasty", victory: "wealth", density: "sparse" });
  let state = createTransportSetup(config, sparseFixture(), [
    { id: "fox", name: "Fox", kind: "human" },
    { id: "owl", name: "Owl", kind: "human" },
    { id: "bear", name: "Bear", kind: "human" },
  ], 98);
  state.selectionOrder.forEach((playerId, index) => {
    state = selectTransportStartingVillage(state, playerId, `town-${index + 1}`);
  });
  assert.equal(currentTransportPlayer(state)?.id, state.turnOrder[0]);
  for (let index = 0; index < 4; index += 1) {
    const player = currentTransportPlayer(state)!;
    state = endTransportTurn({ ...state, turnAllowances: { ...createTransportTurnAllowances(), routeTilesBought: 2 } }, player.id);
  }
  assert.equal(state.roundNumber, 2);
  assert.equal(state.turnNumber, 5);
  assert.equal(currentTransportPlayer(state)?.id, state.turnOrder[1]);
  assert.deepEqual(state.turnAllowances, createTransportTurnAllowances());
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  assert.throws(() => endTransportTurn(state, "wrong-player"), /not this player's/);
});

test("turn submission rejects unresolved temporary hand overflow", () => {
  const config = createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" });
  let state = createTransportSetup(config, sparseFixture(), [
    { id: "fox", name: "Fox", kind: "human" },
    { id: "owl", name: "Owl", kind: "human" },
  ], 11);
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const current = currentTransportPlayer(state)!;
  const overflow = {
    ...state,
    players: state.players.map((player) => player.id === current.id ? { ...player, routeTiles: 25 } : player),
  };
  assert.throws(() => endTransportTurn(overflow, current.id), /overflow/);
});

test("route-tile purchases and sales enforce cash, bank, cap, and independent per-turn limits", () => {
  const config = createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory: "wealth", density: "sparse" });
  let state = createTransportSetup(config, sparseFixture(), [
    { id: "fox", name: "Fox", kind: "human" },
    { id: "owl", name: "Owl", kind: "human" },
  ], 19);
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  state = selectTransportStartingVillage(state, state.selectionOrder[1]!, "town-2");
  const playerId = currentTransportPlayer(state)!.id;
  const originalBank = state.tileBankCount;
  state = buyTransportRouteTiles(state, playerId, 2);
  assert.equal(state.tileBankCount, originalBank - 2);
  assert.equal(currentTransportPlayer(state)?.routeTiles, 7);
  assert.equal(currentTransportPlayer(state)?.cashCents, 900_000);
  state = sellTransportRouteTiles(state, playerId, 1);
  assert.equal(state.tileBankCount, originalBank - 1);
  assert.equal(currentTransportPlayer(state)?.routeTiles, 6);
  assert.equal(currentTransportPlayer(state)?.cashCents, 925_000);
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  assert.throws(() => buyTransportRouteTiles(state, playerId, 2), /at most three/);
  assert.throws(() => sellTransportRouteTiles(state, playerId, 3), /at most three/);
  assert.throws(() => buyTransportRouteTiles(state, "wrong-player", 1), /not this player's/);
});

test("route-tile inventory corruption fails validation without normalization", () => {
  const config = createTransportMatchConfig({ playerCount: 2, preset: "pioneer", victory: "network", density: "sparse" });
  const state = createTransportSetup(config, sparseFixture(), [
    { id: "fox", name: "Fox", kind: "human" },
    { id: "owl", name: "Owl", kind: "human" },
  ], 3);
  assert.throws(() => validateTransportSetupState({ ...state, tileBankCount: state.tileBankCount + 1 }), /committed events/);
  assert.throws(() => validateTransportSetupState({
    ...state,
    players: state.players.map((player, index) => index === 0 ? { ...player, cashCents: player.cashCents + 1 } : player),
  }), /cash does not match/);
});

test("strict setup validation rejects corrupt identity, inventory, phase, and event state", () => {
  const config = createTransportMatchConfig({ playerCount: 2, preset: "merchant", victory: "wealth", density: "sparse" });
  let state = createTransportSetup(config, sparseFixture(), [
    { id: "fox", name: "Fox", kind: "human" },
    { id: "owl", name: "Owl", kind: "human" },
  ], 77);
  state = selectTransportStartingVillage(state, state.selectionOrder[0]!, "town-1");
  assert.deepEqual(validateTransportSetupState(JSON.parse(JSON.stringify(state))), state);
  assert.throws(() => validateTransportSetupState({ ...state, selectionOrder: ["fox", "fox"] }), /player order/);
  assert.throws(() => validateTransportSetupState({
    ...state,
    players: state.players.map((player, index) => index === 0 ? { ...player, routeTiles: -1 } : player),
  }), /invalid player/);
  assert.throws(() => validateTransportSetupState({ ...state, turnOrder: ["fox", "owl"] }), /selection phase/);
  assert.throws(() => validateTransportSetupState({ ...state, events: [] }), /invalid events/);
});
