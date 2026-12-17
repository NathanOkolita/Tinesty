import assert from "node:assert/strict";
import test from "node:test";
import { TRANSPORT_DENSITY_CONFIG, validateTransportMap } from "./domain.ts";
import {
  DEFAULT_TRANSPORT_CANDIDATE_MAP_ID,
  getTransportCandidateMap,
  TRANSPORT_CANDIDATE_MAPS,
  transportCandidateMapsForDensity,
  transportReachableTownIds,
} from "./maps.ts";

test("the approved Phase 1 map library contains four families at every density", () => {
  assert.equal(TRANSPORT_CANDIDATE_MAPS.length, 12);
  assert.equal(new Set(TRANSPORT_CANDIDATE_MAPS.map(({ id }) => id)).size, 12);
  assert.equal(new Set(TRANSPORT_CANDIDATE_MAPS.map(({ name }) => name)).size, 12);
  for (const density of ["sparse", "moderate", "dense"] as const) {
    const maps = transportCandidateMapsForDensity(density);
    assert.equal(maps.length, 4);
    assert.equal(new Set(maps.map(({ family }) => family)).size, 4);
    assert.equal(maps.every(({ towns }) => towns.length === TRANSPORT_DENSITY_CONFIG[density].townCount), true);
  }
});

test("the Phase 1 map names match the owner-approved set", () => {
  assert.deepEqual(TRANSPORT_CANDIDATE_MAPS.map(({ name }) => name), [
    "Meadowreach", "Broadacre", "Grand Prairie",
    "Willow Run", "Twin Rivers", "River Crown",
    "High Trail", "Stone Divide", "Summit Web",
    "Saltwind", "Blue Harbor", "Island Crown",
  ]);
  for (const map of TRANSPORT_CANDIDATE_MAPS) {
    assert.equal(new Set(map.towns.map(({ name }) => name)).size, map.towns.length, `${map.id} repeats a town name`);
  }
});

test("every Phase 1 map is a valid fixed 20 by 20 versioned map", () => {
  for (const map of TRANSPORT_CANDIDATE_MAPS) {
    assert.equal(validateTransportMap(map), map);
    assert.equal(map.terrain.length, 400);
    assert.match(map.version, /^candidate-/u);
  }
});

test("every Phase 1 density distributes towns across the full board", () => {
  for (const map of TRANSPORT_CANDIDATE_MAPS) {
    const xCoordinates = map.towns.map(({ x }) => x);
    const yCoordinates = map.towns.map(({ y }) => y);
    assert.equal(Math.min(...xCoordinates) <= 2, true, `${map.id} has no western town`);
    assert.equal(Math.max(...xCoordinates) >= 16, true, `${map.id} has no eastern town`);
    assert.equal(Math.min(...yCoordinates) <= 2, true, `${map.id} has no northern town`);
    assert.equal(Math.max(...yCoordinates) >= 16, true, `${map.id} has no southern town`);
    assert.equal(yCoordinates.some((y) => y >= 7 && y <= 13), true, `${map.id} has no central town`);
  }
});

test("the approved first-game default selects moderate River Valley content", () => {
  const map = getTransportCandidateMap(DEFAULT_TRANSPORT_CANDIDATE_MAP_ID);
  assert.ok(map);
  assert.equal(map.family, "river-valley");
  assert.equal(map.density, "moderate");
});

test("Phase 1 bridge spans are bounded water crossings with land approaches", () => {
  const riverMaps = TRANSPORT_CANDIDATE_MAPS.filter(({ family }) => family === "river-valley");
  assert.equal(riverMaps.every(({ bridgeSpans }) => bridgeSpans.length === 3), true);
  assert.equal(riverMaps.every(({ bridgeSpans, terrain, width }) => bridgeSpans.every(({ cells }) => cells.every(({ x, y }) =>
    terrain[y * width + x] === "water"))), true);
});

test("every Phase 1 town is physically reachable through land, declared bridges, or port shipping", () => {
  for (const map of TRANSPORT_CANDIDATE_MAPS) {
    const reachable = transportReachableTownIds(map, map.towns[0]!.id);
    assert.equal(reachable.size, map.towns.length, `${map.id} has inaccessible candidate towns`);
  }
});
