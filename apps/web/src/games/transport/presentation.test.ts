import assert from "node:assert/strict";
import test from "node:test";
import { describeTransportEvent, describeTransportRoute } from "./presentation.ts";
import type { TransportEvent, TransportSetupState } from "./domain.ts";
import type { TransportRouteRecord } from "./routes.ts";

const state = {
  players: [{ id: "fox", name: "Brave Fox" }],
  map: { towns: [{ id: "oak", name: "Oakmere" }] },
  cellModes: [],
  cellLevels: [],
  protectedCells: [],
  endgame: null,
} as unknown as Pick<TransportSetupState, "players" | "map" | "cellModes">;

test("Transport history descriptions use player-facing language", () => {
  assert.equal(describeTransportEvent({ type: "starting-village-selected", playerId: "fox", townId: "oak" }, state), "Brave Fox selected Oakmere");
  assert.equal(describeTransportEvent({ type: "route-tiles-bought", playerId: "fox", turnNumber: 1, quantity: 1 }, state), "Brave Fox bought 1 route tile");
  assert.equal(describeTransportEvent({ type: "materials-bought", playerId: "fox", turnNumber: 1, material: "stone", quantity: 2 }, state), "Brave Fox bought 2 stone");
  assert.equal(describeTransportEvent({ type: "bridge-built", playerId: "fox", turnNumber: 1, route: {} as never, shippingCrossings: [],
    spanId: "river", routeTileCost: 2, placementAllowanceCost: 4, cashCostCents: 100_000, stoneCost: 0, ironCost: 0 }, state),
  "Brave Fox built a 2-cell river bridge");
});

test("Transport history identifies route completion and intentional joins", () => {
  const base = { type: "route-cell-placed", playerId: "fox", turnNumber: 1, placementCostCents: 0,
    route: { status: "operational" } } as unknown as Extract<TransportEvent, { type: "route-cell-placed" }>;
  assert.equal(describeTransportEvent({ ...base, absorbedRouteIds: [] }, state), "Brave Fox placed a road tile and completed a route");
  assert.equal(describeTransportEvent({ ...base, absorbedRouteIds: ["route-2"] }, state), "Brave Fox joined two unfinished roads");
});

test("Transport route summaries use named endpoints, status, tile count, and lineage", () => {
  const route = {
    ownerId: "fox", origin: { kind: "town", id: "oak", x: 1, y: 1 }, destination: null,
    cells: [{ x: 2, y: 1 }], status: "unfinished", absorbedRouteIds: [],
  } as unknown as TransportRouteRecord;
  assert.equal(describeTransportRoute(route, state), "Brave Fox: Oakmere → unfinished · 1 road tile · unfinished");
  assert.equal(describeTransportRoute({
    ...route,
    destination: { kind: "town", id: "missing", x: 5, y: 1 },
    cells: [{ x: 2, y: 1 }, { x: 3, y: 1 }], status: "operational", absorbedRouteIds: ["route-2"],
  }, state), "Brave Fox: Oakmere → unknown town · 2 road tiles · operational · joined from 2 roads");
});
