import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  occupiedTransportCellKeys,
  projectTransportInfrastructure,
  transportRouteCellDirections,
  type TransportCompetitorCrossingRecord,
  type TransportCellModeRecord,
} from "./infrastructure.ts";
import type { TransportRouteRecord } from "./routes.ts";

function route(input: {
  id: string;
  ownerId: string;
  mode?: "road" | "rail";
  cells: readonly { x: number; y: number }[];
  origin: { x: number; y: number };
  destination: { x: number; y: number };
}): TransportRouteRecord {
  return {
    id: input.id,
    ownerId: input.ownerId,
    mode: input.mode ?? "road",
    createdSequence: 1,
    parentRouteId: null,
    absorbedRouteIds: [],
    origin: { kind: "town", id: `${input.id}-origin`, ...input.origin },
    destination: { kind: "town", id: `${input.id}-destination`, ...input.destination },
    originConnectionCell: input.cells[0]!,
    cells: input.cells,
    status: "operational",
    assetValuePercent: 100,
  };
}

const horizontal = route({
  id: "horizontal", ownerId: "player-1",
  cells: [{ x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }],
  origin: { x: 0, y: 2 }, destination: { x: 4, y: 2 },
});
const vertical = route({
  id: "vertical", ownerId: "player-2", mode: "rail",
  cells: [{ x: 2, y: 1 }, { x: 2, y: 2 }, { x: 2, y: 3 }],
  origin: { x: 2, y: 0 }, destination: { x: 2, y: 4 },
});
const crossing: TransportCompetitorCrossingRecord = {
  id: "crossing-1", cell: { x: 2, y: 2 }, underRouteId: "horizontal", overRouteId: "vertical",
};

test("physical projection derives stable route directions and occupied cells", () => {
  assert.deepEqual(transportRouteCellDirections(horizontal, { x: 2, y: 2 }), ["east", "west"]);
  assert.deepEqual([...occupiedTransportCellKeys([horizontal])].sort(), ["1,2", "2,2", "3,2"]);
});

test("competitor crossings require an explicit perpendicular two-layer record", () => {
  assert.throws(() => projectTransportInfrastructure([horizontal, vertical]), /explicit competitor crossing/);
  const layers = projectTransportInfrastructure([horizontal, vertical], [crossing]).get("2,2")!;
  assert.deepEqual(layers.map(({ routeId, crossingRole }) => ({ routeId, crossingRole })), [
    { routeId: "horizontal", crossingRole: "under" },
    { routeId: "vertical", crossingRole: "over" },
  ]);
  assert.equal(new Set(layers.map(({ routeId }) => routeId)).size, 2, "a crossing must not merge logical routes");
});

test("TypeScript physical projection matches the shared Go golden fixture", () => {
  const golden = JSON.parse(readFileSync(new URL("../../../../api/internal/games/transport/testdata/infrastructure_projection.json", import.meta.url), "utf8")) as {
    routes: TransportRouteRecord[];
    crossings: TransportCompetitorCrossingRecord[];
    expected: Record<string, unknown>;
  };
  assert.deepEqual(Object.fromEntries(projectTransportInfrastructure(golden.routes, golden.crossings)), golden.expected);
});

test("competitor crossings reject same-owner, parallel, phantom, and stacked layers", () => {
  const sameOwner = { ...vertical, ownerId: horizontal.ownerId };
  assert.throws(() => projectTransportInfrastructure([horizontal, sameOwner], [crossing]), /competing land routes or a land bridge over shipping/);
  const parallel = route({
    id: "vertical", ownerId: "player-2", cells: [{ x: 2, y: 2 }, { x: 3, y: 2 }],
    origin: { x: 1, y: 2 }, destination: { x: 4, y: 2 },
  });
  assert.throws(() => projectTransportInfrastructure([horizontal, parallel], [crossing]), /straight and perpendicular/);
  assert.throws(() => projectTransportInfrastructure([horizontal], [crossing]), /exactly two infrastructure layers/);
  const third = { ...vertical, id: "third", ownerId: "player-3" };
  assert.throws(() => projectTransportInfrastructure([horizontal, vertical, third], [crossing]), /exactly two infrastructure layers/);
});

test("physical projection supports explicit progressive road-to-rail cell modes", () => {
  const cellModes: TransportCellModeRecord[] = [{ routeId: "horizontal", cell: { x: 1, y: 2 }, mode: "rail" }];
  const index = projectTransportInfrastructure([horizontal], [], cellModes);
  assert.equal(index.get("1,2")?.[0]?.mode, "rail");
  assert.equal(index.get("2,2")?.[0]?.mode, "road");
  assert.throws(() => projectTransportInfrastructure([horizontal], [], [
    ...cellModes, { routeId: "horizontal", cell: { x: 1, y: 2 }, mode: "road" },
  ]), /cell mode record/);
  assert.throws(() => projectTransportInfrastructure([horizontal], [], [
    { routeId: "missing", cell: { x: 1, y: 2 }, mode: "rail" },
  ]), /cell mode record/);
});
