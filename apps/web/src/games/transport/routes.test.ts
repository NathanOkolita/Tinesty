import assert from "node:assert/strict";
import test from "node:test";
import {
  chooseTransportConnection,
  createTransportDcBranch,
  isLegalTransportEndpointPair,
  mergeTransportUnfinishedRoutes,
  reconnectTransportFragments,
  severTransportRoute,
  validateTransportInfrastructureConnections,
  validateTransportRouteRecord,
  type TransportRouteEndpoint,
  type TransportRouteRecord,
} from "./routes.ts";

const town = (id: string, x: number, y: number): TransportRouteEndpoint => ({ kind: "town", id, x, y });
const dc = (id: string, x: number, y: number): TransportRouteEndpoint => ({ kind: "dc", id, x, y });

function unfinished(id: string, createdSequence: number, cells: readonly { x: number; y: number }[]): TransportRouteRecord {
  return {
    id,
    ownerId: "player-1",
    mode: "road",
    createdSequence,
    parentRouteId: null,
    absorbedRouteIds: [],
    origin: town(`${id}-origin`, cells[0]!.x - 1, cells[0]!.y),
    destination: null,
    originConnectionCell: cells[0]!,
    cells,
    status: "unfinished",
    assetValuePercent: 100,
  };
}

test("town and DC endpoints are direction-independent while DC to DC remains illegal", () => {
  assert.equal(isLegalTransportEndpointPair(town("town", 0, 0), dc("dc", 3, 0)), true);
  assert.equal(isLegalTransportEndpointPair(dc("dc", 3, 0), town("town", 0, 0)), true);
  assert.equal(isLegalTransportEndpointPair(dc("a", 0, 0), dc("b", 3, 0)), false);
});

test("ordinary infrastructure has at most two same-mode connections", () => {
  assert.doesNotThrow(() => validateTransportInfrastructureConnections({ kind: "ordinary", directions: ["east", "west"], modes: ["road", "road"] }));
  assert.throws(() => validateTransportInfrastructureConnections({ kind: "ordinary", directions: ["north", "east", "south"], modes: ["road", "road", "road"] }), /connection limit/);
  assert.throws(() => validateTransportInfrastructureConnections({ kind: "ordinary", directions: ["east", "west"], modes: ["road", "rail"] }), /town or distribution center/);
  assert.doesNotThrow(() => validateTransportInfrastructureConnections({ kind: "dc", directions: ["north", "east", "south", "west"], modes: ["road", "rail", "road", "rail"] }));
});

test("an ambiguous placement requires the player to choose its intended route", () => {
  assert.equal(chooseTransportConnection(["route-a"]), "route-a");
  assert.throws(() => chooseTransportConnection(["route-a", "route-b"]), /Choose the intended/);
  assert.equal(chooseTransportConnection(["route-a", "route-b"], "route-b"), "route-b");
  assert.throws(() => chooseTransportConnection(["route-a", "route-b"], "route-c"), /not eligible/);
});

test("merging unfinished paths preserves the oldest identity and complete lineage", () => {
  const older = unfinished("route-old", 1, [{ x: 1, y: 1 }, { x: 2, y: 1 }]);
  const newer = unfinished("route-new", 2, [{ x: 3, y: 1 }, { x: 4, y: 1 }]);
  const result = mergeTransportUnfinishedRoutes([newer, older]);
  assert.equal(result.survivor.id, "route-old");
  assert.deepEqual(result.absorbedRouteIds, ["route-new"]);
  assert.deepEqual(result.survivor.absorbedRouteIds, ["route-new"]);
  assert.equal(result.survivor.cells.length, 4);
});

test("severing keeps the origin identity and creates half-value owned fragments", () => {
  const route: TransportRouteRecord = {
    ...unfinished("route-main", 1, [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }]),
    destination: town("destination", 5, 1),
    status: "operational",
  };
  const severed = severTransportRoute(route, [
    [{ x: 1, y: 1 }, { x: 2, y: 1 }],
    [{ x: 3, y: 1 }, { x: 4, y: 1 }],
  ]);
  assert.equal(severed.original.id, route.id);
  assert.equal(severed.original.status, "unfinished");
  assert.equal(severed.fragments.length, 1);
  assert.equal(severed.fragments[0]!.parentRouteId, route.id);
  assert.equal(severed.fragments[0]!.assetValuePercent, 50);
  assert.equal(severed.fragments[0]!.status, "fragment");

  const restored = reconnectTransportFragments(severed.original, severed.fragments, town("destination", 5, 1));
  assert.equal(restored.status, "operational");
  assert.equal(restored.cells.length, 4);
  assert.deepEqual(restored.absorbedRouteIds, [severed.fragments[0]!.id]);
  assert.equal(validateTransportRouteRecord(restored), restored);
});

test("a DC branch receives a child identity without duplicating its parent route", () => {
  const branch = createTransportDcBranch({
    id: "branch-1",
    ownerId: "player-1",
    mode: "rail",
    createdSequence: 8,
    parentRouteId: "route-main",
    distributionCenter: dc("dc-1", 5, 5),
    firstCell: { x: 6, y: 5 },
  });
  assert.equal(branch.parentRouteId, "route-main");
  assert.equal(branch.origin?.kind, "dc");
  assert.equal(branch.destination, null);
  assert.equal(branch.status, "unfinished");
});
