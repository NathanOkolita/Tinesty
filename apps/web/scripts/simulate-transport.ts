import { getAiOpponentForSeat, type AiDifficulty } from "../src/lib/aiRoster.ts";
import { TRANSPORT_CANDIDATE_MAPS } from "../src/games/transport/maps.ts";
import { calculateTransportStandings } from "../src/games/transport/scoring.ts";
import { simulateTransportComputerGame } from "../src/games/transport/simulation.ts";
import type { TransportPreset, TransportVictory } from "../src/games/transport/domain.ts";

const seedCount = Number.parseInt(process.argv[2] ?? "1", 10);
if (!Number.isInteger(seedCount) || seedCount < 1 || seedCount > 25) {
  throw new Error("Transport simulation seed count must be an integer from 1 through 25");
}

const presets: readonly TransportPreset[] = ["pioneer", "merchant", "dynasty"];
const victories: readonly TransportVictory[] = ["network", "wealth"];
const difficulties: readonly AiDifficulty[] = ["beginner", "intermediate", "expert"];
const playerCounts = [2, 3, 4] as const;
const maps = TRANSPORT_CANDIDATE_MAPS.filter(({ density }) => density === "sparse");
const started = Date.now();
const wins = Object.fromEntries(
  Array.from({ length: 4 }, (_, index) => [getAiOpponentForSeat(index).id, 0]),
) as Record<string, number>;
let games = 0;
let actions = 0;
let ties = 0;
const acquisitions = {
  ordinary: 0,
  hostileCard: 0,
  corporateCard: 0,
  route: 0,
  facility: 0,
  blockedBatches: 0,
  byDifficulty: Object.fromEntries(difficulties.map((difficulty) => [difficulty, 0])) as Record<AiDifficulty, number>,
};

for (let seed = 1; seed <= seedCount; seed += 1) {
  for (const map of maps) for (const preset of presets) for (const victory of victories) {
    for (const difficulty of difficulties) for (const playerCount of playerCounts) {
      let result: ReturnType<typeof simulateTransportComputerGame>;
      try {
        result = simulateTransportComputerGame({ map, seed, preset, victory, difficulty, playerCount });
      } catch (error) {
        throw new Error(`Transport simulation failed: seed=${seed}, map=${map.id}, preset=${preset}, victory=${victory}, difficulty=${difficulty}, players=${playerCount}`, { cause: error });
      }
      const standings = calculateTransportStandings(result.state);
      games += 1;
      actions += result.actions;
      for (const event of result.state.events) {
        if (event.type === "acquisition-initiated") {
          if (event.mode === "ordinary") acquisitions.ordinary += 1;
          else if (event.mode === "hostile-card") acquisitions.hostileCard += 1;
          else acquisitions.corporateCard += 1;
          acquisitions[event.target] += 1;
          acquisitions.byDifficulty[difficulty] += 1;
        } else if (event.type === "pending-hostile-actions-resolved" && event.blocked
          && event.actionIds.some((id) => id.startsWith("ordinary:")
            || id.startsWith("hostile-card:")
            || id.startsWith("corporate-card:"))) {
          acquisitions.blockedBatches += 1;
        }
      }
      if (standings.winnerIds.length > 1) ties += 1;
      for (const winnerId of standings.winnerIds) {
        const seat = Number.parseInt(winnerId.replace("computer-", ""), 10) - 1;
        const opponentId = getAiOpponentForSeat(seat).id;
        wins[opponentId] = (wins[opponentId] ?? 0) + 1 / standings.winnerIds.length;
      }
    }
  }
}

console.log(JSON.stringify({
  seedCount,
  games,
  matrix: {
    maps: maps.map(({ id }) => id),
    presets,
    victories,
    difficulties,
    playerCounts,
  },
  ties,
  averageActions: Math.round(actions / games),
  acquisitions,
  fractionalWins: wins,
  elapsedMs: Date.now() - started,
}, null, 2));
