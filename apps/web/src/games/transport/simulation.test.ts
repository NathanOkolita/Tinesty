import assert from "node:assert/strict";
import test from "node:test";
import { TRANSPORT_CANDIDATE_MAPS } from "./maps.ts";
import { runTransportLocalPreviewProbe, simulateTransportComputerGame } from "./simulation.ts";

test("every candidate map supports two strictly replayed local road turns", () => {
  for (const map of TRANSPORT_CANDIDATE_MAPS) {
    const state = runTransportLocalPreviewProbe(map, 20261212);
    assert.equal(state.status, "playing", map.id);
    assert.equal(state.turnNumber, 3, map.id);
    assert.equal(state.roundNumber, 2, map.id);
    assert.equal(state.routes.length, 2, map.id);
    assert.equal(state.routes.every(({ cells }) => cells.length === 1), true, map.id);
  }
});

test("every geography family completes a strict local computer game", () => {
  for (const map of TRANSPORT_CANDIDATE_MAPS.filter(({ density }) => density === "sparse")) {
    const result = simulateTransportComputerGame({ map, seed: 20261212 });
    assert.equal(result.state.status, "completed", map.id);
    assert.ok(result.state.roundNumber <= 15, map.id);
    assert.ok(result.actions > result.state.turnNumber, map.id);
  }
});

test("expert Dynasty simulation exercises advanced Transport computer policy", () => {
  const map = TRANSPORT_CANDIDATE_MAPS.find(({ family, density }) => family === "coast-islands" && density === "sparse")!;
  const result = simulateTransportComputerGame({ map, seed: 77, difficulty: "expert", preset: "dynasty", victory: "wealth" });
  assert.equal(result.state.status, "completed");
  assert.ok(result.state.routes.some(({ mode }) => mode === "rail" || mode === "shipping"));
  assert.ok(result.state.events.some(({ type }) => type === "distribution-center-built"));
  assert.ok(result.state.events.some(({ type }) => type === "distribution-center-upgraded"));
});

test("Transport simulation supports both approved victory conditions", () => {
  const map = TRANSPORT_CANDIDATE_MAPS.find(({ family, density }) => family === "river-valley" && density === "sparse")!;
  for (const victory of ["network", "wealth"] as const) {
    const result = simulateTransportComputerGame({ map, seed: 91, victory, playerCount: 3 });
    assert.equal(result.state.status, "completed", victory);
    assert.equal(result.state.config.victory, victory);
  }
});

test("Transport simulation persists independent mixed difficulties", () => {
  const map = TRANSPORT_CANDIDATE_MAPS.find(({ family, density }) => family === "inland-plains" && density === "sparse")!;
  const difficulties = ["beginner", "intermediate", "expert"] as const;
  const result = simulateTransportComputerGame({ map, seed: 101, playerCount: 3, difficulties });
  assert.deepEqual(result.state.players.map(({ aiDifficulty }) => aiDifficulty), difficulties);
  assert.throws(() => simulateTransportComputerGame({ map, seed: 101, playerCount: 3, difficulties: ["expert"] }), /match the player count/);
});

test("moderate expert play completes when the natural endgame is reached on a round boundary", () => {
  const map = TRANSPORT_CANDIDATE_MAPS.find(({ family, density }) => family === "inland-plains" && density === "moderate")!;
  const result = simulateTransportComputerGame({
    map,
    seed: 1,
    preset: "pioneer",
    victory: "network",
    difficulty: "expert",
    playerCount: 4,
  });
  assert.equal(result.state.status, "completed");
});
