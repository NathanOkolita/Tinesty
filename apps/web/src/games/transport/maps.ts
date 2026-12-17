import {
  TRANSPORT_DENSITY_CONFIG,
  validateTransportMap,
  type TransportBridgeSpan,
  type TransportDensity,
  type TransportGeographyFamily,
  type TransportMap,
} from "./domain.ts";

type TownSeed = Readonly<{ name: string; x: number; y: number }>;
type FamilyDefinition = Readonly<{
  family: TransportGeographyFamily;
  terrain: readonly ("land" | "water")[];
  towns: readonly TownSeed[];
  bridgeSpans: readonly TransportBridgeSpan[];
}>;

const BOARD_SIZE = 20;
// Keep the approved immutable value for save compatibility even though the
// twelve maps have now graduated from candidate review to the Phase 1 set.
const PHASE_ONE_MAP_VERSION = "candidate-2026-12-13.1";

function terrainGrid(cell: (x: number, y: number) => "land" | "water"): readonly ("land" | "water")[] {
  return Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, index) => cell(index % BOARD_SIZE, Math.floor(index / BOARD_SIZE)));
}

const plainsTowns: readonly TownSeed[] = [
  ["Oakmere", 1, 1], ["Amberfield", 5, 1], ["Westbarrow", 9, 1], ["Sunstead", 13, 1], ["Elmwatch", 17, 1],
  ["Cloverton", 3, 4], ["Millcross", 7, 4], ["Brighton Vale", 11, 4], ["Redwillow", 15, 4], ["Fairmead", 18, 5],
  ["Lowhaven", 1, 8], ["Orchard Hill", 5, 8], ["Grainford", 9, 8], ["Bluebell", 13, 8], ["Eastmere", 17, 8],
  ["Foxgrove", 3, 12], ["Harveston", 7, 12], ["Windrow", 11, 12], ["Maplewick", 15, 12], ["Goldacre", 18, 13],
  ["Southfield", 1, 16], ["Larkspur", 5, 16], ["Prairie Gate", 10, 17], ["New Briar", 16, 17],
].map(([name, x, y]) => ({ name: String(name), x: Number(x), y: Number(y) }));

const riverTowns: readonly TownSeed[] = [
  ["Northbank", 1, 1], ["Alder Bend", 5, 1], ["Ferrywatch", 8, 1], ["Rivermark", 11, 1], ["Brookstead", 15, 1], ["East Fork", 18, 2],
  ["Willow Run", 2, 5], ["Stonebank", 6, 5], ["Old Quay", 8, 5], ["New Quay", 10, 5], ["Reedham", 14, 5], ["Clearwater", 18, 6],
  ["West Reach", 1, 9], ["Mill Bend", 5, 9], ["Bridge End", 8, 9], ["Bridge Rise", 10, 9], ["Silver Creek", 15, 9], ["Heron Bay", 18, 10],
  ["Southbank", 2, 14], ["Cottonwood", 6, 14], ["Lockhaven", 8, 14], ["Canal Point", 10, 14], ["Delta Grove", 14, 14], ["River Crown", 18, 16],
].map(([name, x, y]) => ({ name: String(name), x: Number(x), y: Number(y) }));

const mountainTowns: readonly TownSeed[] = [
  ["Pinecrest", 1, 1], ["Granite Foot", 5, 1], ["North Summit", 9, 1], ["Cloudrest", 13, 1], ["Eagle Ridge", 17, 1],
  ["Aspen Gate", 3, 4], ["Slate Hollow", 7, 4], ["High Meadow", 12, 4], ["Cedar Pass", 16, 4], ["Lookout", 19, 5],
  ["West Tarn", 1, 8], ["Juniper", 5, 8], ["Cragstone", 13, 8], ["Timberline", 17, 8],
  ["Echo Vale", 2, 12], ["Iron Peak", 6, 12], ["Lakeward", 12, 12], ["Boulder Run", 16, 12], ["Falcon Gap", 19, 13],
  ["South Summit", 1, 16], ["Snowmelt", 5, 16], ["Rockbridge", 9, 16], ["Alpine Crown", 13, 17], ["Ponderosa", 18, 17],
].map(([name, x, y]) => ({ name: String(name), x: Number(x), y: Number(y) }));

const coastTowns: readonly TownSeed[] = [
  ["Gull Isle", 1, 2], ["Lantern Isle", 1, 14], ["Saltwick", 6, 1], ["Harborview", 10, 1], ["Duneshore", 14, 1], ["Cape Rowan", 18, 1],
  ["Tidegate", 7, 4], ["Mariner's Rest", 11, 4], ["Seagrass", 15, 4], ["Coral Point", 18, 5],
  ["Westport", 5, 8], ["Blue Harbor", 10, 8], ["Shellhaven", 14, 8], ["Windward", 18, 9],
  ["Anchor Bay", 7, 12], ["Pelican Reach", 11, 12], ["Driftwood", 15, 12], ["Whitecap", 18, 13],
  ["Southport", 6, 16], ["Starfish Bay", 10, 16], ["Breakwater", 14, 16], ["Ocean Crown", 18, 17], ["Sandbar", 8, 19], ["Far Beacon", 16, 19],
].map(([name, x, y]) => ({ name: String(name), x: Number(x), y: Number(y) }));

const familyDefinitions: Readonly<Record<TransportGeographyFamily, FamilyDefinition>> = {
  "inland-plains": {
    family: "inland-plains",
    terrain: terrainGrid(() => "land"),
    towns: plainsTowns,
    bridgeSpans: [],
  },
  "river-valley": {
    family: "river-valley",
    terrain: terrainGrid((x) => x === 9 ? "water" : "land"),
    towns: riverTowns,
    bridgeSpans: [3, 9, 15].map((y, index) => ({ id: `river-crossing-${index + 1}`, cells: [{ x: 9, y }] })),
  },
  "mountain-pass": {
    family: "mountain-pass",
    terrain: terrainGrid((x, y) => x >= 8 && x <= 11 && y >= 7 && y <= 11 ? "water" : "land"),
    towns: mountainTowns,
    bridgeSpans: [],
  },
  "coast-islands": {
    family: "coast-islands",
    terrain: terrainGrid((x, y) => (x === 5 && y === 1) ? "water"
      : x >= 5 || (x >= 1 && x <= 3 && ((y >= 1 && y <= 4) || (y >= 13 && y <= 16))) ? "land" : "water"),
    towns: coastTowns,
    bridgeSpans: [],
  },
};

const mapNames: Readonly<Record<TransportGeographyFamily, Readonly<Record<TransportDensity, string>>>> = {
  "inland-plains": { sparse: "Meadowreach", moderate: "Broadacre", dense: "Grand Prairie" },
  "river-valley": { sparse: "Willow Run", moderate: "Twin Rivers", dense: "River Crown" },
  "mountain-pass": { sparse: "High Trail", moderate: "Stone Divide", dense: "Summit Web" },
  "coast-islands": { sparse: "Saltwind", moderate: "Blue Harbor", dense: "Island Crown" },
};

function portEligible(terrain: readonly ("land" | "water")[], x: number, y: number): boolean {
  return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([neighborX, neighborY]) =>
    neighborX! >= 0 && neighborX! < BOARD_SIZE && neighborY! >= 0 && neighborY! < BOARD_SIZE
    && terrain[neighborY! * BOARD_SIZE + neighborX!] === "water");
}

/**
 * Town seeds are authored in north-to-south reading order. Taking the first
 * density-sized slice therefore clusters sparse and moderate maps in the
 * north. Sample the complete authored list at even intervals instead, keeping
 * both endpoints so every density uses the full board height. Dense maps keep
 * the complete authored list unchanged.
 */
function townsForDensity(towns: readonly TownSeed[], count: number): readonly TownSeed[] {
  if (count >= towns.length) return towns;
  return Array.from({ length: count }, (_, index) => towns[Math.round(index * (towns.length - 1) / (count - 1))]!);
}

function candidateMap(family: TransportGeographyFamily, density: TransportDensity): TransportMap {
  const definition = familyDefinitions[family];
  const count = TRANSPORT_DENSITY_CONFIG[density].townCount;
  const map: TransportMap = {
    id: `${family}-${density}`,
    version: PHASE_ONE_MAP_VERSION,
    name: mapNames[family][density],
    family,
    density,
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    terrain: definition.terrain,
    towns: townsForDensity(definition.towns, count).map((town, index) => ({
      id: `${family}-town-${index + 1}`,
      ...town,
      portEligible: portEligible(definition.terrain, town.x, town.y),
    })),
    bridgeSpans: definition.bridgeSpans,
  };
  return validateTransportMap(map);
}

export const TRANSPORT_CANDIDATE_MAPS: readonly TransportMap[] = ([
  "inland-plains", "river-valley", "mountain-pass", "coast-islands",
] as const).flatMap((family) => (["sparse", "moderate", "dense"] as const).map((density) => candidateMap(family, density)));

export const DEFAULT_TRANSPORT_CANDIDATE_MAP_ID = "river-valley-moderate";

export function transportCandidateMapsForDensity(density: TransportDensity): readonly TransportMap[] {
  return TRANSPORT_CANDIDATE_MAPS.filter((map) => map.density === density);
}

export function getTransportCandidateMap(mapId: string): TransportMap | null {
  return TRANSPORT_CANDIDATE_MAPS.find(({ id }) => id === mapId) ?? null;
}

/** Physical reachability audit used for candidate review, not route advice. */
export function transportReachableTownIds(map: TransportMap, startingTownId: string): ReadonlySet<string> {
  validateTransportMap(map);
  const start = map.towns.find(({ id }) => id === startingTownId);
  if (!start) throw new Error("Transport reachability needs a town on the map");
  const coordinateKey = (x: number, y: number) => `${x},${y}`;
  const bridgeLinks = new Map<string, string[]>();
  for (const span of map.bridgeSpans) {
    const ordered = [...span.cells].sort((left, right) => left.y === right.y ? left.x - right.x : left.y - right.y);
    const horizontal = ordered[0]!.y === ordered.at(-1)!.y;
    const before = horizontal ? { x: ordered[0]!.x - 1, y: ordered[0]!.y } : { x: ordered[0]!.x, y: ordered[0]!.y - 1 };
    const after = horizontal ? { x: ordered.at(-1)!.x + 1, y: ordered[0]!.y } : { x: ordered[0]!.x, y: ordered.at(-1)!.y + 1 };
    bridgeLinks.set(coordinateKey(before.x, before.y), [...(bridgeLinks.get(coordinateKey(before.x, before.y)) ?? []), coordinateKey(after.x, after.y)]);
    bridgeLinks.set(coordinateKey(after.x, after.y), [...(bridgeLinks.get(coordinateKey(after.x, after.y)) ?? []), coordinateKey(before.x, before.y)]);
  }
  const portKeys = map.towns.filter(({ portEligible }) => portEligible).map(({ x, y }) => coordinateKey(x, y));
  const visited = new Set<string>();
  const queue = [coordinateKey(start.x, start.y)];
  for (let index = 0; index < queue.length; index += 1) {
    const current = queue[index]!;
    if (visited.has(current)) continue;
    visited.add(current);
    const [x, y] = current.split(",").map(Number) as [number, number];
    const neighbors = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]
      .filter(([nextX, nextY]) => nextX! >= 0 && nextX! < map.width && nextY! >= 0 && nextY! < map.height
        && map.terrain[nextY! * map.width + nextX!] === "land")
      .map(([nextX, nextY]) => coordinateKey(nextX!, nextY!));
    queue.push(...neighbors, ...(bridgeLinks.get(current) ?? []));
    if (portKeys.includes(current)) queue.push(...portKeys);
  }
  return new Set(map.towns.filter(({ x, y }) => visited.has(coordinateKey(x, y))).map(({ id }) => id));
}
