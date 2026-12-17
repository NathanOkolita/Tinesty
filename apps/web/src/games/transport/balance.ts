import type { AiDifficulty } from "../../lib/aiRoster.ts";
import type {
  TransportDensity,
  TransportGeographyFamily,
  TransportPreset,
  TransportVictory,
} from "./domain.ts";

export type TransportBalanceRecord = Readonly<{
  seed: number;
  mapId: string;
  family: TransportGeographyFamily;
  density: TransportDensity;
  preset: TransportPreset;
  victory: TransportVictory;
  difficulty: AiDifficulty;
  playerCount: 2 | 3 | 4;
  actions: number;
  rounds: number;
  events: number;
  tie: boolean;
  endReason: "round-cap" | "natural" | "countdown";
  averageConnectedTowns: number;
  averageGrossWealthCents: number;
  operationalRoads: number;
  operationalRailways: number;
  operationalShippingRoutes: number;
  distributionCenters: number;
  cardsPlayed: number;
  acquisitions: number;
}>;

export type TransportBalanceGroup = Readonly<{
  key: string;
  games: number;
  tieRate: number;
  averageActions: number;
  averageRounds: number;
  averageEvents: number;
  averageConnectedTowns: number;
  averageGrossWealthCents: number;
  operationalRoadsPerGame: number;
  operationalRailwaysPerGame: number;
  operationalShippingRoutesPerGame: number;
  distributionCentersPerGame: number;
  cardsPlayedPerGame: number;
  acquisitionsPerGame: number;
  endReasons: Readonly<Record<TransportBalanceRecord["endReason"], number>>;
}>;

export type TransportBalanceReport = Readonly<{
  games: number;
  overall: TransportBalanceGroup;
  byMap: readonly TransportBalanceGroup[];
  byFamily: readonly TransportBalanceGroup[];
  byDensity: readonly TransportBalanceGroup[];
  byPreset: readonly TransportBalanceGroup[];
  byVictory: readonly TransportBalanceGroup[];
  byDifficulty: readonly TransportBalanceGroup[];
  byPlayerCount: readonly TransportBalanceGroup[];
  unobservedFeatures: readonly string[];
}>;

function rounded(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function summarizeGroup(key: string, records: readonly TransportBalanceRecord[]): TransportBalanceGroup {
  if (records.length === 0) throw new Error("Transport balance groups cannot be empty");
  const total = <K extends keyof TransportBalanceRecord>(field: K): number => records
    .reduce((sum, record) => sum + Number(record[field]), 0);
  const mean = <K extends keyof TransportBalanceRecord>(field: K): number => rounded(total(field) / records.length);
  return {
    key,
    games: records.length,
    tieRate: rounded(records.filter(({ tie }) => tie).length / records.length),
    averageActions: mean("actions"),
    averageRounds: mean("rounds"),
    averageEvents: mean("events"),
    averageConnectedTowns: mean("averageConnectedTowns"),
    averageGrossWealthCents: mean("averageGrossWealthCents"),
    operationalRoadsPerGame: rounded(total("operationalRoads") / records.length),
    operationalRailwaysPerGame: rounded(total("operationalRailways") / records.length),
    operationalShippingRoutesPerGame: rounded(total("operationalShippingRoutes") / records.length),
    distributionCentersPerGame: rounded(total("distributionCenters") / records.length),
    cardsPlayedPerGame: rounded(total("cardsPlayed") / records.length),
    acquisitionsPerGame: rounded(total("acquisitions") / records.length),
    endReasons: {
      "round-cap": records.filter(({ endReason }) => endReason === "round-cap").length,
      natural: records.filter(({ endReason }) => endReason === "natural").length,
      countdown: records.filter(({ endReason }) => endReason === "countdown").length,
    },
  };
}

function grouped(
  records: readonly TransportBalanceRecord[],
  key: (record: TransportBalanceRecord) => string,
): readonly TransportBalanceGroup[] {
  const groups = new Map<string, TransportBalanceRecord[]>();
  for (const record of records) {
    const value = key(record);
    groups.set(value, [...(groups.get(value) ?? []), record]);
  }
  return [...groups.entries()].sort(([left], [right]) => left.localeCompare(right))
    .map(([value, members]) => summarizeGroup(value, members));
}

/** Pure aggregation only. Any economy change remains an owner-reviewed decision. */
export function summarizeTransportBalance(records: readonly TransportBalanceRecord[]): TransportBalanceReport {
  if (records.length === 0) throw new Error("Transport balance analysis requires at least one completed game");
  const total = (field: keyof Pick<TransportBalanceRecord,
    "operationalRailways" | "operationalShippingRoutes" | "distributionCenters" | "cardsPlayed" | "acquisitions">) => records
      .reduce((sum, record) => sum + record[field], 0);
  const unobservedFeatures = [
    total("operationalRailways") === 0 ? "operational railways" : null,
    total("operationalShippingRoutes") === 0 ? "operational shipping routes" : null,
    total("distributionCenters") === 0 ? "distribution centers" : null,
    total("cardsPlayed") === 0 ? "action-card plays" : null,
    total("acquisitions") === 0 ? "acquisitions" : null,
  ].filter((value): value is string => value !== null);
  return {
    games: records.length,
    overall: summarizeGroup("all", records),
    byMap: grouped(records, ({ mapId }) => mapId),
    byFamily: grouped(records, ({ family }) => family),
    byDensity: grouped(records, ({ density }) => density),
    byPreset: grouped(records, ({ preset }) => preset),
    byVictory: grouped(records, ({ victory }) => victory),
    byDifficulty: grouped(records, ({ difficulty }) => difficulty),
    byPlayerCount: grouped(records, ({ playerCount }) => String(playerCount)),
    unobservedFeatures,
  };
}
