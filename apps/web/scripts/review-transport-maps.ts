import { TRANSPORT_CANDIDATE_MAPS, transportReachableTownIds } from "../src/games/transport/maps.ts";

const approvedNames = [
  "Meadowreach", "Broadacre", "Grand Prairie",
  "Willow Run", "Twin Rivers", "River Crown",
  "High Trail", "Stone Divide", "Summit Web",
  "Saltwind", "Blue Harbor", "Island Crown",
] as const;

const reports = TRANSPORT_CANDIDATE_MAPS.map((map) => {
  const xs = map.towns.map(({ x }) => x);
  const ys = map.towns.map(({ y }) => y);
  const minimumTownDistance = Math.min(...map.towns.flatMap((town, index) =>
    map.towns.slice(index + 1).map((other) => Math.abs(town.x - other.x) + Math.abs(town.y - other.y))));
  const uniqueTownNames = new Set(map.towns.map(({ name }) => name)).size;
  const reachable = transportReachableTownIds(map, map.towns[0]!.id).size;
  return {
    id: map.id,
    name: map.name,
    version: map.version,
    family: map.family,
    density: map.density,
    towns: map.towns.length,
    uniqueTownNames,
    reachableTowns: reachable,
    portTowns: map.towns.filter(({ portEligible }) => portEligible).length,
    bridgeSpans: map.bridgeSpans.length,
    minimumTownDistance,
    extent: { west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...ys), south: Math.max(...ys) },
  };
});

if (new Set(reports.map(({ name }) => name)).size !== approvedNames.length
  || approvedNames.some((name) => !reports.some((report) => report.name === name))) {
  throw new Error("Transport map names do not match the approved Phase 1 set");
}
for (const report of reports) {
  if (report.uniqueTownNames !== report.towns || report.reachableTowns !== report.towns) {
    throw new Error(`${report.id} failed town-name or reachability review`);
  }
}

console.log(JSON.stringify({ approvedNames, maps: reports }, null, 2));
