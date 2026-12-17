import { getAiOpponentForSeat, type AiDifficulty } from "../src/lib/aiRoster.ts";
import { summarizeTransportBalance, type TransportBalanceRecord } from "../src/games/transport/balance.ts";
import type { TransportPreset, TransportVictory } from "../src/games/transport/domain.ts";
import { TRANSPORT_CANDIDATE_MAPS } from "../src/games/transport/maps.ts";
import { summarizeTransportPlayerResult } from "../src/games/transport/results.ts";
import { calculateTransportStandings } from "../src/games/transport/scoring.ts";
import { simulateTransportComputerGame } from "../src/games/transport/simulation.ts";

const seedCount = Number.parseInt(process.argv[2] ?? "1", 10);
if (!Number.isInteger(seedCount) || seedCount < 1 || seedCount > 10) {
  throw new Error("Transport balance seed count must be an integer from 1 through 10");
}
const mode = process.argv[3] ?? "smoke";
if (mode !== "smoke" && mode !== "representative" && mode !== "exhaustive") {
  throw new Error("Transport balance mode must be smoke, representative, or exhaustive");
}
const mapFilter = process.argv[4];
if (mapFilter && !TRANSPORT_CANDIDATE_MAPS.some(({ id }) => id === mapFilter)) {
  throw new Error(`Unknown Transport map filter: ${mapFilter}`);
}

const presets: readonly TransportPreset[] = ["pioneer", "merchant", "dynasty"];
const victories: readonly TransportVictory[] = ["network", "wealth"];
const difficulties: readonly AiDifficulty[] = ["beginner", "intermediate", "expert"];
const playerCounts = [2, 3, 4] as const;
const records: TransportBalanceRecord[] = [];
const started = Date.now();

type Scenario = Readonly<{
  map: (typeof TRANSPORT_CANDIDATE_MAPS)[number];
  preset: TransportPreset;
  victory: TransportVictory;
  difficulty: AiDifficulty;
  playerCount: (typeof playerCounts)[number];
}>;

const scenarios: Scenario[] = [];
if (mode === "exhaustive") {
  for (const map of TRANSPORT_CANDIDATE_MAPS) for (const preset of presets) for (const victory of victories) {
    for (const difficulty of difficulties) for (const playerCount of playerCounts) {
      scenarios.push({ map, preset, victory, difficulty, playerCount });
    }
  }
} else {
  // One rotating scenario per approved map catches topology/density failures.
  TRANSPORT_CANDIDATE_MAPS.forEach((map, index) => scenarios.push({
    map,
    preset: presets[index % presets.length]!,
    victory: victories[index % victories.length]!,
    difficulty: difficulties[index % difficulties.length]!,
    playerCount: playerCounts[index % playerCounts.length]!,
  }));
  if (mode === "representative") {
    // One approved moderate reference map then covers the complete strategy matrix.
    const referenceMap = TRANSPORT_CANDIDATE_MAPS.find(({ family, density }) => family === "river-valley" && density === "moderate")!;
    for (const preset of presets) for (const victory of victories) for (const difficulty of difficulties) {
      for (const playerCount of playerCounts) scenarios.push({ map: referenceMap, preset, victory, difficulty, playerCount });
    }
  }
}
if (mapFilter) {
  const matching = scenarios.filter(({ map }) => map.id === mapFilter);
  scenarios.splice(0, scenarios.length, ...matching);
}

for (let seed = 1; seed <= seedCount; seed += 1) {
  for (let scenarioIndex = 0; scenarioIndex < scenarios.length; scenarioIndex += 1) {
      const { map, preset, victory, difficulty, playerCount } = scenarios[scenarioIndex]!;
      let result: ReturnType<typeof simulateTransportComputerGame>;
      try {
        result = simulateTransportComputerGame({ map, seed, preset, victory, difficulty, playerCount });
      } catch (error) {
        throw new Error(`Transport balance simulation failed: seed=${seed}, map=${map.id}, preset=${preset}, victory=${victory}, difficulty=${difficulty}, players=${playerCount}`, { cause: error });
      }
      const { state, actions } = result;
      const standings = calculateTransportStandings(state);
      const scores = standings.scores;
      const playerResults = state.players.map(({ id }) => summarizeTransportPlayerResult(state, id));
      const acquisitions = state.events.filter(({ type }) => type === "acquisition-initiated").length;
      const cardsPlayed = playerResults.reduce((total, resultSummary) => total + resultSummary.cardsUsed, 0);
      records.push({
        seed,
        mapId: map.id,
        family: map.family,
        density: map.density,
        preset,
        victory,
        difficulty,
        playerCount,
        actions,
        rounds: state.roundNumber,
        events: state.events.length,
        tie: standings.winnerIds.length > 1,
        endReason: state.endgame?.reason ?? "round-cap",
        averageConnectedTowns: scores.reduce((total, score) => total + score.networkTowns, 0) / scores.length,
        averageGrossWealthCents: scores.reduce((total, score) => total + score.grossWealthCents, 0) / scores.length,
        operationalRoads: state.routes.filter(({ status, mode }) => status === "operational" && mode === "road").length,
        operationalRailways: state.routes.filter(({ status, mode }) => status === "operational" && mode === "rail").length,
        operationalShippingRoutes: state.routes.filter(({ status, mode }) => status === "operational" && mode === "shipping").length,
        distributionCenters: state.distributionCenters.length,
        cardsPlayed,
        acquisitions,
      });
      const progressInterval = Math.max(1, Math.floor(scenarios.length / 12));
      if ((scenarioIndex + 1) % progressInterval === 0 || scenarioIndex + 1 === scenarios.length) {
        console.error(`Transport balance progress: seed ${seed}/${seedCount}, scenario ${scenarioIndex + 1}/${scenarios.length}`);
      }
  }
}

console.log(JSON.stringify({
  seedCount,
  mode,
  scenarioCount: scenarios.length,
  mapFilter: mapFilter ?? null,
  elapsedMs: Date.now() - started,
  opponentSeats: Array.from({ length: 4 }, (_, index) => getAiOpponentForSeat(index).id),
  report: summarizeTransportBalance(records),
}, null, 2));
