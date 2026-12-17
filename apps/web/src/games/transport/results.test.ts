import assert from "node:assert/strict";
import test from "node:test";
import { summarizeTransportPlayerResult } from "./results.ts";
import type { TransportSetupState } from "./domain.ts";

test("Transport result summaries derive only committed public activity", () => {
  const state = {
    players: [{ id: "p1" }],
    routes: [
      { id: "road", ownerId: "p1", mode: "road", cells: [{ x: 1, y: 1 }] },
      { id: "rail", ownerId: "p1", mode: "road", cells: [{ x: 2, y: 1 }] },
      { id: "ship", ownerId: "p1", mode: "shipping", cells: [{ x: 3, y: 1 }] },
    ],
    cellModes: [{ routeId: "rail", mode: "rail", cell: { x: 2, y: 1 } }],
    events: [
      { type: "turn-income-collected", playerId: "p1", turnNumber: 2, routeRevenueCents: 100_000, facilityRevenueCents: 50_000, sharedAccessRevenueCents: 25_000, maintenanceCents: 20_000, foodCashCents: 12_500, overflowCashCents: 6_250, materialsProduced: { wood: 3, stone: 2, iron: 1 }, overflowSold: { wood: 0, stone: 0, iron: 0 }, sharedAccessCounters: [] },
      { type: "materials-bought", playerId: "p1", turnNumber: 2, material: "wood", quantity: 4 },
      { type: "materials-sold", playerId: "p1", turnNumber: 2, material: "stone", quantity: 2 },
      { type: "route-cells-protected", playerId: "p1", turnNumber: 2, routeId: "road", cells: [{ x: 1, y: 1 }], developmentMoveCost: 1, cashCostCents: 50_000 },
      { type: "action-card-production-boom-played", playerId: "p1", turnNumber: 2, cardId: "production-boom-1#1", collections: 1 },
    ],
  } as unknown as TransportSetupState;
  assert.deepEqual(summarizeTransportPlayerResult(state, "p1"), {
    routes: { road: 1, rail: 1, shipping: 1 },
    totalIncomeCents: 193_750,
    maintenanceCents: 20_000,
    developmentSpendCents: 50_000,
    materialsProduced: { wood: 3, stone: 2, iron: 1 },
    materialsPurchased: 4,
    materialsSold: 2,
    cardsUsed: 1,
  });
});
