import assert from "node:assert/strict";
import test from "node:test";
import { defaultAiSeatConfigurations } from "./aiRoster.ts";
import {
  commitFrustrationInitialStage,
  createFrustrationGame,
  createFrustrationTiles,
  currentFrustrationPlayer,
  discardFrustrationTile,
  drawFrustrationTile,
  extendFrustrationMeld,
  frustrationCanonicalPositionFingerprint,
  frustrationCurrentHandTileIds,
  findFrustrationInitialStage,
  FRUSTRATION_RULES,
  FRUSTRATION_STAGES,
  frustrationTileConservation,
  placeFrustrationExtraMeld,
  playFrustrationComputerTurn,
  simulateFrustrationCampaign,
  recycleFrustrationStock,
  skipFrustrationInitialPlacement,
  startNextFrustrationRound,
  validateFrustrationInitialStage,
  validateFrustrationMeld,
  validateFrustrationGameState,
  type FrustrationColor,
  type FrustrationGameState,
  type FrustrationRank,
  type FrustrationTile,
} from "./frustration.ts";

function deterministicRandom() {
  let value = 0;
  return () => {
    value = (value + 0.317) % 1;
    return value;
  };
}

function tile(id: string, rank: FrustrationRank, color: FrustrationColor | null = "violet"): FrustrationTile {
  return { id, deck: rank === "JOKER" ? null : 1, color: rank === "JOKER" ? null : color, rank };
}

test("creates 108 unique physical tiles and conserves them through the initial deal", () => {
  const tiles = createFrustrationTiles();
  assert.equal(tiles.length, 108);
  assert.equal(new Set(tiles.map(({ id }) => id)).size, 108);
  for (const playerCount of [2, 3, 4]) {
    const game = createFrustrationGame({ playerCount }, deterministicRandom());
    assert.equal(frustrationTileConservation(game), 108);
    assert.equal(game.players.every(({ hand }) => hand.length === 13), true);
    assert.equal(game.stock.length, 108 - (playerCount * 13) - 1);
  }
});

test("human seats always use distinct Dickens character names", () => {
  const game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  assert.deepEqual(game.players.map(({ name }) => name), ["Nathaniel Winkle", "Augustus Snodgrass"]);
  assert.throws(() => createFrustrationGame({
    playerCount: 2,
    humanPlayerCount: 2,
    humanPlayerNames: ["Player 1", "Oliver Twist"],
  }), /Dickens character/);
});

test("computer seats persist unique opponent identities and independent difficulties", () => {
  const aiPlayers = defaultAiSeatConfigurations(2).map((configuration, index) => ({
    ...configuration,
    difficulty: index === 0 ? "beginner" as const : "expert" as const,
  }));
  const game = createFrustrationGame({ playerCount: 3, humanPlayerCount: 1, aiPlayers }, deterministicRandom());
  assert.deepEqual(game.players.slice(1).map(({ aiOpponentId, aiDifficulty }) => ({
    opponentId: aiOpponentId,
    difficulty: aiDifficulty,
  })), aiPlayers);
  validateFrustrationGameState(JSON.parse(JSON.stringify(game)));
  const duplicate = structuredClone(game);
  duplicate.players[2]!.aiOpponentId = duplicate.players[1]!.aiOpponentId;
  duplicate.players[2]!.name = duplicate.players[1]!.name;
  assert.throws(() => validateFrustrationGameState(duplicate), /turn or team/);
});

test("strictly validates serialized games and rejects duplicate physical tiles", () => {
  const game = createFrustrationGame({ playerCount: 2 }, deterministicRandom());
  const restored = validateFrustrationGameState(JSON.parse(JSON.stringify(game)));
  assert.equal(frustrationTileConservation(restored), 108);
  const duplicate = JSON.parse(JSON.stringify(game)) as FrustrationGameState;
  duplicate.stock[0] = duplicate.stock[1]!;
  assert.throws(() => validateFrustrationGameState(duplicate), /does not conserve/);
});

test("team mode uses opposite-seat partners and requires four players", () => {
  assert.throws(() => createFrustrationGame({ playerCount: 3, teamMode: true }), /exactly four/);
  const game = createFrustrationGame({ playerCount: 4, humanPlayerCount: 4, teamMode: true }, deterministicRandom());
  assert.deepEqual(game.players.map(({ teamId }) => teamId), ["team-1", "team-2", "team-1", "team-2"]);
});

test("stage one treats aces and jokers as natural set values, not substitutions", () => {
  assert.equal(validateFrustrationMeld([
    tile("a1", "A"), tile("a2", "A", "cyan"), tile("a3", "A", "rose"),
  ], "set", 1).length, 3);
  assert.equal(validateFrustrationMeld([
    tile("j1", "JOKER"), tile("j2", "JOKER"), tile("j3", "JOKER"),
  ], "set", 1).length, 3);
  assert.throws(() => validateFrustrationMeld([
    tile("seven-1", "7"), tile("seven-2", "7", "cyan"), tile("j1", "JOKER"),
  ], "set", 1), /same value/);
});

test("later-stage sets automatically derive permanent wild assignments from their anchor", () => {
  const cards = [tile("seven-1", "7"), tile("seven-2", "7", "cyan"), tile("j1", "JOKER")];
  const automatic = validateFrustrationMeld(cards, "set", 2);
  assert.equal(automatic[2]!.representedRank, "7");
  const meld = validateFrustrationMeld(cards, "set", 2, {
    j1: { rank: "7", color: "amber" },
  });
  assert.equal(meld[2]!.representedRank, "7");
  assert.throws(() => validateFrustrationMeld([
    tile("j1", "JOKER"), tile("j2", "JOKER"), tile("ace", "A"),
  ], "set", 2, {
    j1: { rank: "7", color: "amber" },
    j2: { rank: "7", color: "cyan" },
    ace: { rank: "7", color: "rose" },
  }), /natural anchor/);
});

test("runs use one natural color, consecutive represented values, and no duplicate ranks", () => {
  const cards = [
    tile("v4", "4"), tile("v5", "5"), tile("wild", "A"), tile("v7", "7"),
  ];
  const meld = validateFrustrationMeld(cards, "run", 2, {
    wild: { rank: "6", color: "violet" },
  });
  assert.deepEqual(meld.map(({ representedRank }) => representedRank), ["4", "5", "6", "7"]);
  assert.deepEqual(
    validateFrustrationMeld(cards, "run", 2).map(({ representedRank }) => representedRank),
    ["4", "5", "6", "7"],
  );
  assert.throws(() => validateFrustrationMeld(cards, "run", 2, {
    wild: { rank: "5", color: "violet" },
  }), /repeat/);
  assert.throws(() => validateFrustrationMeld([
    tile("v4", "4"), tile("c5", "5", "cyan"), tile("v6", "6"),
  ], "run", 2), /one color/);
  assert.deepEqual(
    validateFrustrationMeld([
      tile("v5", "5"), tile("v6", "6"), tile("ambiguous-wild", "JOKER"),
    ], "run", 2).map(({ representedRank }) => representedRank),
    ["4", "5", "6"],
  );
});

test("the complete stage is matched simultaneously regardless of group order", () => {
  const hand = [
    tile("v4", "4"), tile("v5", "5"), tile("v6", "6"), tile("v7", "7"),
    tile("k1", "K"), tile("k2", "K", "cyan"), tile("k3", "K", "amber"),
  ];
  const groups = validateFrustrationInitialStage(hand, 2, [
    { kind: "set", tileIds: ["k1", "k2", "k3"] },
    { kind: "run", tileIds: ["v4", "v5", "v6", "v7"] },
  ]);
  assert.equal(groups.length, 2);
  assert.throws(() => validateFrustrationInitialStage(hand, 2, [
    { kind: "set", tileIds: ["k1", "k2", "k3"] },
  ]), /complete stage/);
});

test("deterministic stage search finds a valid layout for every approved stage", () => {
  const setRanks = ["3", "8", "Q"] as const;
  const runColors = ["violet", "cyan", "amber"] as const;
  for (let stage = 1; stage <= 9; stage += 1) {
    const available = createFrustrationTiles();
    const hand: FrustrationTile[] = [];
    FRUSTRATION_STAGES[stage]!.forEach((requirement, index) => {
      if (requirement.kind === "set") {
        const rank = setRanks[index]!;
        const matches = available.filter((candidate) => candidate.rank === rank).slice(0, requirement.minimum);
        hand.push(...matches);
        for (const match of matches) available.splice(available.findIndex(({ id }) => id === match.id), 1);
      } else {
        const color = runColors[index]!;
        const start = index === 0 ? 2 : index === 1 ? 6 : 9;
        const strengths = Array.from({ length: requirement.minimum }, (_, offset) => start + offset);
        for (const strength of strengths) {
          const rank = strength <= 9 ? String(strength) : strength === 10 ? "10" : strength === 11 ? "J" : strength === 12 ? "Q" : "K";
          const matchIndex = available.findIndex((candidate) => candidate.color === color && candidate.rank === rank);
          assert.notEqual(matchIndex, -1);
          hand.push(available.splice(matchIndex, 1)[0]!);
        }
      }
    });
    const found = findFrustrationInitialStage(hand, stage);
    assert.ok(found, `stage ${stage} should be discoverable`);
    assert.equal(validateFrustrationInitialStage(hand, stage, found).length, FRUSTRATION_STAGES[stage]!.length);
  }
});

test("stage search never returns an invalid all-wild run candidate", () => {
  const hand = [
    tile("v2", "2"), tile("v3", "3"), tile("v4", "4"), tile("v5", "5"),
    tile("a1", "A"), tile("a2", "A", "cyan"), tile("j1", "JOKER"), tile("j2", "JOKER"),
  ];
  const found = findFrustrationInitialStage(hand, 3);
  assert.ok(found);
  assert.doesNotThrow(() => validateFrustrationInitialStage(hand, 3, found));
});

test("computer policy completes a legal turn without losing physical tiles", () => {
  const random = deterministicRandom();
  const game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 0 }, random);
  const next = playFrustrationComputerTurn(game, random);
  assert.equal(frustrationTileConservation(next), 108);
  assert.equal(next.status === "round-finished" || next.turnNumber === game.turnNumber + 1, true);
  assert.match(next.message, /discarded|round/i);
});

test("seeded computer campaigns preserve valid state through automatic stalemate settlement", () => {
  for (const playerCount of [2, 3, 4]) {
    for (const initialSeed of [17, 91]) {
      let seed = initialSeed;
      const random = () => {
        seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
        return seed / 2 ** 32;
      };
      let game = createFrustrationGame({ playerCount, humanPlayerCount: 0 }, random);
      let actions = 0;
      while (actions < 80 && game.status !== "game-finished") {
        if (game.status === "round-finished") {
          game = startNextFrustrationRound(game, random);
        }
        game = playFrustrationComputerTurn(game, random);
        assert.equal(frustrationTileConservation(game), 108);
        validateFrustrationGameState(JSON.parse(JSON.stringify(game)));
        actions += 1;
      }
      assert.ok(actions > 0);
    }
  }
});

test("reusable seeded campaigns preserve invariants through a bounded stress run", () => {
  for (const playerCount of [2, 3, 4] as const) {
    const result = simulateFrustrationCampaign({ seed: 500 + playerCount, playerCount, actionLimit: 250 });
    assert.ok(["finished", "limit"].includes(result.stopped));
    assert.ok(result.actions > 0);
    assert.equal(frustrationTileConservation(result.state), 108);
    validateFrustrationGameState(JSON.parse(JSON.stringify(result.state)));
  }
});

test("a turn permits optional pre-draw placement but always requires exactly one draw", () => {
  let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  const custom = [
    tile("three-1", "3"), tile("three-2", "3", "cyan"), tile("three-3", "3", "amber"),
    tile("four-1", "4"), tile("four-2", "4", "cyan"), tile("four-3", "4", "amber"),
    ...player.hand.slice(6),
  ];
  game = {
    ...game,
    players: game.players.map((candidate) => candidate.id === player.id ? { ...candidate, hand: custom } : candidate),
  };
  game = commitFrustrationInitialStage(game, player.id, [
    { kind: "set", tileIds: ["three-1", "three-2", "three-3"] },
    { kind: "set", tileIds: ["four-1", "four-2", "four-3"] },
  ]);
  assert.equal(game.phase, "draw");
  assert.equal(currentFrustrationPlayer(game).completedStageThisRound, true);
  game = drawFrustrationTile(game, player.id, "stock", deterministicRandom());
  assert.equal(game.phase, "play");
  assert.equal(currentFrustrationPlayer(game).hand.length, custom.length - 5);
});

test("one teammate's valid stage placement qualifies and advances both partners", () => {
  let game = createFrustrationGame({ playerCount: 4, humanPlayerCount: 4, teamMode: true }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  const custom = [
    tile("three-1", "3"), tile("three-2", "3", "cyan"), tile("three-3", "3", "amber"),
    tile("four-1", "4"), tile("four-2", "4", "cyan"), tile("four-3", "4", "amber"),
    ...player.hand.slice(6),
  ];
  game = {
    ...game,
    players: game.players.map((candidate) => candidate.id === player.id ? { ...candidate, hand: custom } : candidate),
  };
  game = commitFrustrationInitialStage(game, player.id, [
    { kind: "set", tileIds: ["three-1", "three-2", "three-3"] },
    { kind: "set", tileIds: ["four-1", "four-2", "four-3"] },
  ]);
  const team = game.players.filter(({ teamId }) => teamId === player.teamId);
  assert.equal(team.length, 2);
  assert.equal(team.every(({ qualifiedThisRound, completedStageThisRound }) => qualifiedThisRound && completedStageThisRound), true);
  assert.equal(game.players.filter(({ teamId }) => teamId !== player.teamId).every(({ qualifiedThisRound }) => !qualifiedThisRound), true);
});

test("skipping placement, drawing, and discarding advances one turn", () => {
  let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  game = skipFrustrationInitialPlacement(game, player.id);
  assert.equal(game.phase, "draw");
  game = drawFrustrationTile(game, player.id, "discard");
  assert.equal(game.phase, "play");
  const discarded = currentFrustrationPlayer(game).hand[0]!;
  game = discardFrustrationTile(game, player.id, discarded.id);
  assert.equal(game.phase, "initial");
  assert.equal(game.turnNumber, 2);
  assert.notEqual(currentFrustrationPlayer(game).id, player.id);
});

test("discarding the final tile places it on the discard pile and settles the round", () => {
  let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  const returnedTiles = player.hand.slice(1);
  game = {
    ...game,
    stock: [...game.stock, ...returnedTiles],
    phase: "play",
    players: game.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, hand: [candidate.hand[0]!] }
      : candidate),
  };
  const discardCount = game.discardPile.length;
  const finalTile = currentFrustrationPlayer(game).hand[0]!;
  game = discardFrustrationTile(game, player.id, finalTile.id);
  assert.equal(game.discardPile.length, discardCount + 1);
  assert.equal(game.discardPile.at(-1)?.id, finalTile.id);
  assert.equal(game.status, "round-finished");
  assert.equal(game.phase, "finished");
  assert.equal(game.roundWinnerId, player.id);
  assert.equal(game.players.find(({ id }) => id === player.id)?.hand.length, 0);
  assert.equal(frustrationTileConservation(game), FRUSTRATION_RULES.tileCount);
});

test("legally playing the final tile on a table meld settles the round without discarding", () => {
  let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  const finalTile = player.hand.find((candidate) =>
    game.stock.filter(({ rank }) => rank === candidate.rank).length >= 3,
  )!;
  const returnedTiles = player.hand.filter(({ id }) => id !== finalTile.id);
  const targetTiles = game.stock.filter(({ rank }) => rank === finalTile.rank).slice(0, 3);
  const targetIds = new Set(targetTiles.map(({ id }) => id));
  game = {
    ...game,
    stock: [...game.stock.filter(({ id }) => !targetIds.has(id)), ...returnedTiles],
    phase: "play",
    players: game.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, hand: [finalTile], qualifiedThisRound: true }
      : candidate),
    melds: [{
      id: "finishing-set",
      ownerId: game.players[1]!.id,
      kind: "set",
      stage: 1,
      tiles: targetTiles.map((tile) => ({
        tile,
        representedRank: tile.rank,
        representedColor: tile.color,
      })),
    }],
  };
  const discardCount = game.discardPile.length;
  game = extendFrustrationMeld(game, player.id, "finishing-set", [finalTile.id]);
  assert.equal(game.discardPile.length, discardCount);
  assert.equal(game.status, "round-finished");
  assert.equal(game.phase, "finished");
  assert.equal(game.roundWinnerId, player.id);
  assert.equal(game.players.find(({ id }) => id === player.id)?.hand.length, 0);
  assert.equal(frustrationTileConservation(game), FRUSTRATION_RULES.tileCount);
});

test("stock recycling retains the top discard and shuffles every older discard", () => {
  const game = createFrustrationGame({ playerCount: 2 }, deterministicRandom());
  const state: FrustrationGameState = {
    ...game,
    stock: [],
    discardPile: [tile("old-1", "3"), tile("old-2", "4"), tile("top", "5")],
  };
  const recycled = recycleFrustrationStock(state, deterministicRandom());
  assert.deepEqual(recycled.discardPile.map(({ id }) => id), ["top"]);
  assert.deepEqual(new Set(recycled.stock.map(({ id }) => id)), new Set(["old-1", "old-2"]));
});

test("an empty stock with only the protected discard settles the round as a stalemate", () => {
  let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  game = skipFrustrationInitialPlacement(game, player.id);
  const stock = game.stock;
  game = {
    ...game,
    stock: [],
    players: game.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, hand: [...candidate.hand, ...stock], stage: 2, completedStageThisRound: true, qualifiedThisRound: true }
      : candidate),
  };
  const settled = drawFrustrationTile(game, player.id, "discard", deterministicRandom());
  assert.equal(settled.status, "round-finished");
  assert.equal(settled.roundEndReason, "stalemate");
  assert.equal(settled.roundWinnerId, null);
  assert.equal(settled.winnerId, null);
  assert.equal(settled.players.find(({ id }) => id === player.id)?.stage, 3);
  assert.match(settled.message, /stalemate/i);
  assert.equal(frustrationTileConservation(settled), FRUSTRATION_RULES.tileCount);
  assert.doesNotThrow(() => validateFrustrationGameState(JSON.parse(JSON.stringify(settled))));
});

test("the third occurrence of a canonical draw position settles a stalemate before drawing", () => {
  let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  game = skipFrustrationInitialPlacement(game, player.id);
  const fingerprint = frustrationCanonicalPositionFingerprint(game);
  game = { ...game, positionOccurrences: { [fingerprint]: 2 } };
  const stockCount = game.stock.length;
  const settled = drawFrustrationTile(game, player.id, "stock", deterministicRandom());
  assert.equal(settled.status, "round-finished");
  assert.equal(settled.roundEndReason, "stalemate");
  assert.equal(settled.stock.length, stockCount);
  assert.equal(settled.positionOccurrences[fingerprint], 3);
  assert.equal(frustrationTileConservation(settled), FRUSTRATION_RULES.tileCount);
});

test("qualified players may extend a table run only at its endpoints", () => {
  let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  const six = tile("v6", "6");
  game = {
    ...game,
    phase: "play",
    players: game.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, stage: 2, qualifiedThisRound: true, hand: [six, ...candidate.hand.slice(1)] }
      : candidate),
    melds: [{
      id: "run-1",
      ownerId: game.players[1]!.id,
      kind: "run",
      stage: 2,
      tiles: [tile("v7", "7"), tile("v8", "8"), tile("v9", "9")].map((entry) => ({
        tile: entry,
        representedRank: entry.rank,
        representedColor: entry.color,
      })),
    }],
  };
  game = extendFrustrationMeld(game, player.id, "run-1", [six.id]);
  assert.deepEqual(game.melds[0]!.tiles.map(({ representedRank }) => representedRank), ["6", "7", "8", "9"]);

  const wild = tile("automatic-run-wild", "JOKER");
  game = {
    ...game,
    players: game.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, hand: [wild, ...candidate.hand] }
      : candidate),
  };
  game = extendFrustrationMeld(game, player.id, "run-1", [wild.id]);
  assert.deepEqual(game.melds[0]!.tiles.map(({ representedRank }) => representedRank), ["5", "6", "7", "8", "9"]);

  const middle = tile("v8b", "8");
  const invalid = {
    ...game,
    players: game.players.map((candidate) => candidate.id === player.id
      ? { ...candidate, hand: [middle, ...candidate.hand] }
      : candidate),
  };
  assert.throws(() => extendFrustrationMeld(invalid, player.id, "run-1", [middle.id]), /overlap|middle/);
});

test("stale selections are removed after tiles leave the current hand", () => {
  const hand = [tile("current-1", "5"), tile("current-2", "7")];
  assert.deepEqual(
    frustrationCurrentHandTileIds(hand, ["already-placed", "current-2", "current-2"]),
    ["current-2"],
  );
});

test("the next round rotates the starter, redeals all tiles, and retains stages and scores", () => {
  const game = createFrustrationGame({ playerCount: 3 }, deterministicRandom());
  const finished: FrustrationGameState = {
    ...game,
    status: "round-finished",
    phase: "finished",
    players: game.players.map((player, index) => ({ ...player, stage: index + 2, score: (index + 1) * 25 })),
  };
  const next = startNextFrustrationRound(finished, deterministicRandom());
  assert.equal(next.roundNumber, 2);
  assert.equal(next.starterIndex, (finished.starterIndex + 1) % 3);
  assert.deepEqual(next.players.map(({ stage, score }) => [stage, score]), [[2, 25], [3, 50], [4, 75]]);
  assert.equal(next.players.every(({ hand, qualifiedThisRound }) => hand.length === 13 && !qualifiedThisRound), true);
  assert.equal(frustrationTileConservation(next), 108);
});

test("going out scores only remaining hands and advances a completed stage", () => {
  let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  const player = currentFrustrationPlayer(game);
  const scoringSet = [tile("out-7a", "7"), tile("out-7b", "7", "cyan"), tile("out-7c", "7", "amber")];
  game = {
    ...game,
    phase: "play",
    players: game.players.map((candidate, index) => index === game.currentTurnIndex
      ? { ...candidate, hand: scoringSet, qualifiedThisRound: true, completedStageThisRound: true }
      : { ...candidate, hand: [tile("remain-a", "A"), tile("remain-k", "K"), tile("remain-2", "2")] }),
  };
  game = placeFrustrationExtraMeld(game, player.id, {
    kind: "set",
    tileIds: scoringSet.map(({ id }) => id),
  });
  assert.equal(game.status, "round-finished");
  assert.equal(game.players.find(({ id }) => id === player.id)!.score, 0);
  assert.equal(game.players.find(({ id }) => id !== player.id)!.score, 35);
  assert.equal(game.players.find(({ id }) => id === player.id)!.stage, 2);
});

test("stage nine only wins when the player goes out with the strictly lowest score", () => {
  const makeFinal = (winnerScore: number) => {
    let game = createFrustrationGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
    const player = currentFrustrationPlayer(game);
    const scoringSet = [tile("final-7a", "7"), tile("final-7b", "7", "cyan"), tile("final-7c", "7", "amber")];
    game = {
      ...game,
      phase: "play",
      players: game.players.map((candidate, index) => index === game.currentTurnIndex
        ? { ...candidate, stage: 9, score: winnerScore, hand: scoringSet, qualifiedThisRound: true, completedStageThisRound: true }
        : { ...candidate, score: 0, hand: [tile("opponent-a", "A"), tile("opponent-k", "K"), tile("opponent-2", "2")] }),
    };
    return placeFrustrationExtraMeld(game, player.id, {
      kind: "set",
      tileIds: scoringSet.map(({ id }) => id),
    });
  };
  assert.equal(makeFinal(0).status, "game-finished");
  const notLowest = makeFinal(50);
  assert.equal(notLowest.status, "round-finished");
  assert.equal(notLowest.players.find(({ id }) => id === notLowest.roundWinnerId)!.stage, 1);
});
