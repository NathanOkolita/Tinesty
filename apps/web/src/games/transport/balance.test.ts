import assert from "node:assert/strict";
import test from "node:test";
import { summarizeTransportBalance, type TransportBalanceRecord } from "./balance.ts";

const base: TransportBalanceRecord = {
  seed: 1,
  mapId: "map-a",
  family: "inland-plains",
  density: "sparse",
  preset: "pioneer",
  victory: "network",
  difficulty: "beginner",
  playerCount: 2,
  actions: 100,
  rounds: 15,
  events: 80,
  tie: false,
  endReason: "round-cap",
  averageConnectedTowns: 3,
  averageGrossWealthCents: 1_000_000,
  operationalRoads: 4,
  operationalRailways: 0,
  operationalShippingRoutes: 0,
  distributionCenters: 0,
  cardsPlayed: 0,
  acquisitions: 0,
};

test("Transport balance report aggregates every approved comparison dimension", () => {
  const report = summarizeTransportBalance([
    base,
    {
      ...base,
      seed: 2,
      mapId: "map-b",
      family: "coast-islands",
      density: "dense",
      preset: "dynasty",
      victory: "wealth",
      difficulty: "expert",
      playerCount: 4,
      actions: 300,
      rounds: 40,
      events: 240,
      tie: true,
      endReason: "natural",
      averageConnectedTowns: 7,
      averageGrossWealthCents: 3_000_000,
      operationalRoads: 8,
      operationalRailways: 2,
      operationalShippingRoutes: 1,
      distributionCenters: 2,
      cardsPlayed: 4,
      acquisitions: 1,
    },
  ]);

  assert.equal(report.games, 2);
  assert.equal(report.overall.averageActions, 200);
  assert.equal(report.overall.averageRounds, 27.5);
  assert.equal(report.overall.tieRate, 0.5);
  assert.deepEqual(report.overall.endReasons, { "round-cap": 1, natural: 1, countdown: 0 });
  assert.deepEqual(report.byDensity.map(({ key, games }) => [key, games]), [["dense", 1], ["sparse", 1]]);
  assert.deepEqual(report.byPlayerCount.map(({ key }) => key), ["2", "4"]);
  assert.deepEqual(report.unobservedFeatures, []);
});

test("Transport balance report calls out advanced systems not exercised by a sample", () => {
  const report = summarizeTransportBalance([base]);
  assert.deepEqual(report.unobservedFeatures, [
    "operational railways",
    "operational shipping routes",
    "distribution centers",
    "action-card plays",
    "acquisitions",
  ]);
});

test("Transport balance report rejects empty evidence", () => {
  assert.throws(() => summarizeTransportBalance([]), /at least one completed game/);
});
