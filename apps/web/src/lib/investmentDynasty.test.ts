import assert from "node:assert/strict";
import test from "node:test";

import { INVESTMENT_DYNASTY_CITY_NAMES } from "./investmentDynastyCities.ts";

import {
  acknowledgeInvestmentDynastyMergerResult,
  advanceInvestmentDynastyComputer,
  analyzeDynastyConnection,
  analyzeDynastyRemoval,
  ALL_INVESTMENT_DYNASTY_COORDINATES,
  buyInvestmentDynastyShare,
  canEndInvestmentDynastyGame,
  canFormAdditionalInvestmentDynasty,
  chooseInvestmentDynastySplitRetained,
  chooseInvestmentDynastyMergerNext,
  createInvestmentDynastyFromSplit,
  createInvestmentDynastySetup,
  drawInvestmentDynastyCoordinate,
  dynastySharePrice,
  endInvestmentDynastyGame,
  ensureUniqueInvestmentDynastyHands,
  exchangeUnplayableInvestmentDynastyTile,
  foundInvestmentDynasty,
  finishInvestmentDynastyPurchases,
  INVESTMENT_DYNASTY_COLORS,
  investmentDynastyComputerActionKey,
  orthogonalNeighbors,
  playInvestmentDynastyTile,
  reconcileInvestmentDynastyBoard,
  isInvestmentDynastyTilePlayable,
  resolveInvestmentDynastyMerger,
  resolveInvestmentDynastyMergerShares,
  restartInvestmentDynasty,
  selectComputerSharePurchase,
  simulateInvestmentDynastyGame,
  startInvestmentDynastyGame,
  validateInvestmentDynastyGameState,
  type Coordinate,
  type DynastySnapshot,
} from "./investmentDynasty.ts";

test("strictly validates Investment Tinesty state at the shared persistence boundary", () => {
  const game = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 3, humanPlayerCount: 2, humanPlayerNames: ["Oliver Twist", "Nancy"] },
    () => 0.42,
  ));
  const serialized = JSON.parse(JSON.stringify(game));
  assert.deepEqual(validateInvestmentDynastyGameState(serialized), game);

  const duplicateHand = JSON.parse(JSON.stringify(game));
  duplicateHand.players[1].hand[0] = duplicateHand.players[0].hand[0];
  assert.throws(() => validateInvestmentDynastyGameState(duplicateHand), /incompatible or invalid/);

  const unknownBoardDynasty = JSON.parse(JSON.stringify(game));
  unknownBoardDynasty.board.A1 = "missing-dynasty";
  assert.throws(() => validateInvestmentDynastyGameState(unknownBoardDynasty), /incompatible or invalid/);
});

test("computer decisions advance through the engine without React orchestration", () => {
  const started = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2, humanPlayerCount: 1, humanPlayerNames: ["Oliver Twist"] },
    () => 0.37,
  ));
  const computer = started.players.find((player) => player.kind === "computer")!;
  const state = { ...started, currentTurnIndex: started.turnOrder.indexOf(computer.id) };
  const step = advanceInvestmentDynastyComputer(state, () => 0.25);
  assert.notEqual(step.action, "ignored");
  assert.notDeepEqual(step.state, state);
  assert.deepEqual(validateInvestmentDynastyGameState(JSON.parse(JSON.stringify(step.state))), step.state);
  assert.ok(investmentDynastyComputerActionKey(state));
  assert.notEqual(investmentDynastyComputerActionKey(step.state), investmentDynastyComputerActionKey(state));
});

test("seeded all-computer Investment Tinesty games reach final settlement", () => {
  for (const playerCount of [2, 3, 4] as const) {
    const result = simulateInvestmentDynastyGame({ seed: 900 + playerCount, playerCount });
    assert.ok(result.state.gameResult);
    assert.ok(result.decisions > 0);
    assert.ok(result.turns > 1);
    assert.deepEqual(validateInvestmentDynastyGameState(JSON.parse(JSON.stringify(result.state))), result.state);
  }
});

test("uses an eight-column by twelve-row board", () => {
  assert.equal(ALL_INVESTMENT_DYNASTY_COORDINATES.length, 96);
  assert.equal(ALL_INVESTMENT_DYNASTY_COORDINATES.includes("H12"), true);
  assert.deepEqual(orthogonalNeighbors("H12"), ["G12", "H11"]);
});

test("uses orthogonal adjacency without diagonal neighbors", () => {
  assert.deepEqual(orthogonalNeighbors("C5"), ["B5", "D5", "C4", "C6"]);
  assert.deepEqual(orthogonalNeighbors("A1"), ["B1", "A2"]);
});

test("includes unique Census-backed names for every qualifying incorporated place", () => {
  assert.equal(INVESTMENT_DYNASTY_CITY_NAMES.length, 343);
  assert.equal(new Set(INVESTMENT_DYNASTY_CITY_NAMES).size, INVESTMENT_DYNASTY_CITY_NAMES.length);
  assert.equal(INVESTMENT_DYNASTY_CITY_NAMES.includes("Austin"), true);
  assert.equal(INVESTMENT_DYNASTY_CITY_NAMES.includes("Springfield IL"), true);
  assert.equal(INVESTMENT_DYNASTY_CITY_NAMES.includes("Springfield MA"), true);
});

test("prices only tiles beyond the first two", () => {
  assert.equal(dynastySharePrice(200, 2), 200);
  assert.equal(dynastySharePrice(200, 40), 4_000);
});

test("creates two-to-four-player setup with unique tiles across every hand", () => {
  const setup = createInvestmentDynastySetup(
    { mode: "offline", playerCount: 4 },
    () => 0,
  );
  assert.equal(setup.players.length, 4);
  assert.equal(setup.players[0]!.kind, "human");
  assert.equal(setup.players[1]!.kind, "computer");
  for (const player of setup.players) {
    assert.equal(new Set(player.hand).size, player.hand.length);
  }
  const allHandTiles = setup.players.flatMap((player) => player.hand);
  assert.equal(new Set(allHandTiles).size, allHandTiles.length);
  assert.deepEqual(setup.players[0]!.hand, ["A1", "A2", "A3", "A4", "A5"]);
  assert.equal(setup.players[0]!.bank, 10_000);
});

test("never deals overlapping hands to pass-around human players", () => {
  let seed = 0x1a2b3c4d;
  const random = () => {
    seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
    return seed / 2 ** 32;
  };
  for (let game = 0; game < 1_000; game++) {
    const setup = createInvestmentDynastySetup({
      mode: "offline",
      playerCount: 4,
      humanPlayerCount: 4,
      humanPlayerNames: ["Oliver Twist", "Nancy", "Fagin", "Rose Maylie"],
    }, random);
    const allTiles = setup.players.flatMap((player) => player.hand);
    assert.equal(new Set(allTiles).size, allTiles.length, `overlap in generated game ${game}`);
  }
});

test("creates a mixed pass-around offline game with multiple humans", () => {
  const setup = createInvestmentDynastySetup(
    {
      mode: "offline",
      playerCount: 4,
      humanPlayerCount: 3,
      humanPlayerNames: ["Jack Dawkins", "Mr. Brownlow", "Fagin"],
    },
    () => 0,
  );
  assert.deepEqual(setup.players.map((player) => player.kind), [
    "human",
    "human",
    "human",
    "computer",
  ]);
  assert.deepEqual(setup.players.map((player) => player.name), [
    "Jack Dawkins",
    "Mr. Brownlow",
    "Fagin",
    "Herbert Pocket",
  ]);
});

test("Investment Tinesty persists unique selected computer opponents and difficulty", () => {
  const setup = createInvestmentDynastySetup({
    mode: "offline",
    playerCount: 4,
    humanPlayerCount: 2,
    humanPlayerNames: ["Jack Dawkins", "Mr. Brownlow"],
    aiPlayers: [
      { opponentId: "betsey-trotwood", difficulty: "beginner" },
      { opponentId: "thomas-gradgrind", difficulty: "expert" },
    ],
  }, () => 0);
  assert.deepEqual(setup.players.slice(2).map(({ name, aiOpponentId, aiDifficulty }) => ({
    name,
    aiOpponentId,
    aiDifficulty,
  })), [
    { name: "Betsey Trotwood", aiOpponentId: "betsey-trotwood", aiDifficulty: "beginner" },
    { name: "Thomas Gradgrind", aiOpponentId: "thomas-gradgrind", aiDifficulty: "expert" },
  ]);
  assert.throws(() => createInvestmentDynastySetup({
    mode: "offline",
    playerCount: 3,
    humanPlayerCount: 1,
    aiPlayers: [
      { opponentId: "betsey-trotwood", difficulty: "beginner" },
      { opponentId: "betsey-trotwood", difficulty: "expert" },
    ],
  }), /different approved opponents/);
});

test("rejects duplicate Dickens names in a pass-around game", () => {
  assert.throws(
    () => createInvestmentDynastySetup({
      mode: "offline",
      playerCount: 2,
      humanPlayerCount: 2,
      humanPlayerNames: ["Oliver Twist", "Oliver Twist"],
    }),
    /different Dickens character name/,
  );
});

test("rejects more offline humans than total seats", () => {
  assert.throws(
    () => createInvestmentDynastySetup({ mode: "offline", playerCount: 2, humanPlayerCount: 3 }),
    /between one human/,
  );
});

test("repairs duplicate coordinates within and across saved hands", () => {
  const started = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0.99,
  ));
  const duplicated = {
    ...started,
    players: started.players.map((player, index) => index === 0
      ? { ...player, hand: ["C10", "C10", "C10", "E8", "H8"] as Coordinate[] }
      : { ...player, hand: ["C10", ...player.hand.slice(1)] as Coordinate[] }),
  };
  const repaired = ensureUniqueInvestmentDynastyHands(duplicated, () => 0.99);
  const allHandTiles = repaired.players.flatMap((player) => player.hand);
  assert.equal(new Set(allHandTiles).size, allHandTiles.length);
  assert.equal(repaired.players[0]!.hand.includes("C10"), true);
  assert.equal(repaired.players[1]!.hand.includes("C10"), false);
});

test("draws from used coordinates only on the twenty-five-percent branch", () => {
  const used = new Set<Coordinate>(["A1"]);
  const duplicateSamples = [0.24, 0];
  const unusedSamples = [0.25, 0];

  assert.equal(
    drawInvestmentDynastyCoordinate(used, () => duplicateSamples.shift() ?? 0),
    "A1",
  );
  assert.equal(
    drawInvestmentDynastyCoordinate(used, () => unusedSamples.shift() ?? 0),
    "A2",
  );
  assert.equal(
    drawInvestmentDynastyCoordinate(used, () => 0, new Set(["A1"])),
    "A2",
  );
});

test("only offers final settlement when safe dynasties leave no space to form another", () => {
  const started = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  ));
  const firstTiles = ALL_INVESTMENT_DYNASTY_COORDINATES.filter((coordinate) => coordinate.startsWith("A"));
  const secondTiles = ALL_INVESTMENT_DYNASTY_COORDINATES.filter((coordinate) => coordinate.startsWith("B"));
  const state = {
    ...started,
    board: Object.fromEntries([
      ...firstTiles.map((coordinate) => [coordinate, "first"]),
      ...secondTiles.map((coordinate) => [coordinate, "second"]),
    ]),
    dynasties: [
      { id: "first", name: "Austin-ONE1", color: "violet" as const, baseSharePrice: 200 as const, tiles: firstTiles, availableShares: 25, active: true },
      { id: "second", name: "Boston-TWO2", color: "blue" as const, baseSharePrice: 200 as const, tiles: secondTiles, availableShares: 25, active: true },
    ],
  };

  assert.equal(canFormAdditionalInvestmentDynasty(state), true);
  assert.equal(canEndInvestmentDynastyGame(state), false);
});

test("allows final settlement before a tile is played and calculates results", () => {
  const started = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  ));
  const dynasties = Array.from({ length: 6 }, (_, index) => {
    const tiles = ALL_INVESTMENT_DYNASTY_COORDINATES.slice(index * 16, index * 16 + 16);
    return {
      id: `dynasty-${index}`,
      name: `City-${index}`,
      color: INVESTMENT_DYNASTY_COLORS[index]!,
      baseSharePrice: 200 as const,
      tiles,
      availableShares: index === 0 ? 21 : 25,
      active: true,
    };
  });
  const playerId = started.turnOrder[0]!;
  const otherPlayerId = started.turnOrder[1]!;
  const ready = {
    ...started,
    board: Object.fromEntries(dynasties.flatMap((dynasty) =>
      dynasty.tiles.map((coordinate) => [coordinate, dynasty.id]),
    )),
    dynasties,
    players: started.players.map((player) => ({
      ...player,
      shares: player.id === playerId
        ? { "dynasty-0": 3 }
        : player.id === otherPlayerId ? { "dynasty-0": 1 } : {},
    })),
    pendingPurchase: { playerId, handIndex: null, remainingShares: 0 },
  };

  const nextTurn = finishInvestmentDynastyPurchases(ready, playerId, () => 0.99);
  assert.equal(nextTurn.currentTurnIndex, 1);

  const atTurnStart = { ...ready, pendingPurchase: null };
  const finished = endInvestmentDynastyGame(atTurnStart, playerId);
  assert.equal(finished.gameResult?.winnerIds[0], playerId);
  assert.equal(finished.gameResult?.outcome, "winner");
  assert.equal(finished.gameResult?.isDraw, false);
  assert.equal(finished.gameResult?.players.find((player) => player.playerId === playerId)?.finalBank, 22_800);
  assert.equal(finished.gameResult?.players.find((player) => player.playerId === otherPlayerId)?.finalBank, 14_800);
});

test("records no winner instead of a draw when every final bank is negative", () => {
  const started = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  ));
  const dynasties = Array.from({ length: 6 }, (_, index) => {
    const tiles = ALL_INVESTMENT_DYNASTY_COORDINATES.slice(index * 16, index * 16 + 16);
    return {
      id: `dynasty-${index}`,
      name: `City-${index}`,
      color: INVESTMENT_DYNASTY_COLORS[index]!,
      baseSharePrice: 200 as const,
      tiles,
      availableShares: 25,
      active: true,
    };
  });
  const playerId = started.turnOrder[0]!;
  const ready = {
    ...started,
    board: Object.fromEntries(dynasties.flatMap((dynasty) =>
      dynasty.tiles.map((coordinate) => [coordinate, dynasty.id]),
    )),
    dynasties,
    players: started.players.map((player) => ({
      ...player,
      bank: -5_000,
      shares: {},
    })),
  };

  const finished = endInvestmentDynastyGame(ready, playerId);
  assert.deepEqual(finished.gameResult?.winnerIds, []);
  assert.equal(finished.gameResult?.outcome, "no-winner");
  assert.equal(finished.gameResult?.isDraw, false);
  assert.ok(finished.gameResult?.players.every((player) => !player.eligibleToWin));
  assert.deepEqual(
    validateInvestmentDynastyGameState(JSON.parse(JSON.stringify(finished))),
    finished,
  );
});

test("records a true draw only when eligible players tie for the highest bank", () => {
  const started = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  ));
  const dynastyTiles = ALL_INVESTMENT_DYNASTY_COORDINATES.slice(0, 40);
  const playerId = started.turnOrder[0]!;
  const ready = {
    ...started,
    board: Object.fromEntries(dynastyTiles.map((coordinate) => [coordinate, "dynasty-0"])),
    dynasties: [{
      id: "dynasty-0",
      name: "Austin-DRAW",
      color: "violet" as const,
      baseSharePrice: 200 as const,
      tiles: dynastyTiles,
      availableShares: 25,
      active: true,
    }],
  };

  const finished = endInvestmentDynastyGame(ready, playerId);
  assert.equal(finished.gameResult?.winnerIds.length, 2);
  assert.equal(finished.gameResult?.outcome, "draw");
  assert.equal(finished.gameResult?.isDraw, true);
});

test("plays the selected hand tile, draws a replacement, and advances the turn", () => {
  const setup = createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  );
  const game = startInvestmentDynastyGame(setup);
  const firstPlayerId = game.turnOrder[0]!;
  const coordinate = game.players.find((player) => player.id === firstPlayerId)!.hand[0]!;
  const next = playInvestmentDynastyTile(game, firstPlayerId, 0, () => 0.99);

  assert.equal(next.board[coordinate], "unaffiliated");
  assert.equal(next.players.find((player) => player.id === firstPlayerId)!.hand.length, 5);
  assert.equal(next.players.find((player) => player.id === firstPlayerId)!.hand[0], "H12");
  const allHandTiles = next.players.flatMap((player) => player.hand);
  assert.equal(new Set(allHandTiles).size, allHandTiles.length);
  assert.equal(next.currentTurnIndex, 1);
  assert.equal(next.turnNumber, 2);
  assert.deepEqual(next.turnHistory[0], {
    turnNumber: 1,
    playerId: firstPlayerId,
    coordinate,
    action: "added",
  });
});

test("playing an occupied coordinate removes its board tile", () => {
  const setup = createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  );
  let game = startInvestmentDynastyGame(setup);
  const firstPlayerId = game.turnOrder[0]!;
  const secondPlayerId = game.turnOrder[1]!;
  const coordinate = game.players.find((player) => player.id === firstPlayerId)!.hand[0]!;

  game = playInvestmentDynastyTile(game, firstPlayerId, 0, () => 0);
  game = {
    ...game,
    players: game.players.map((player) => player.id === secondPlayerId
      ? { ...player, hand: [coordinate, ...player.hand.slice(1)] }
      : player),
  };
  game = playInvestmentDynastyTile(game, secondPlayerId, 0, () => 0);

  assert.equal(game.board[coordinate], undefined);
  assert.equal(game.turnHistory[1]!.action, "removed");
});

test("rejects a tile play from a player who does not have the turn", () => {
  const game = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  ));
  assert.throws(
    () => playInvestmentDynastyTile(game, game.turnOrder[1]!, 0, () => 0),
    /not this player's turn/i,
  );
});

test("pauses for a dynasty founding decision and awards the founder share", () => {
  const setup = createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  );
  const started = startInvestmentDynastyGame(setup);
  const founderId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === founderId);
  const ready = {
    ...started,
    board: { A1: "unaffiliated" },
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, hand: ["A2", ...player.hand.slice(1)] as Coordinate[] }
      : player),
  };

  const pending = playInvestmentDynastyTile(ready, founderId, 0, () => 0);
  assert.deepEqual(pending.pendingFounding?.coordinates, ["A1", "A2"]);
  assert.equal(pending.currentTurnIndex, 0);
  assert.equal(pending.players[playerIndex]!.hand.length, 4);

  const founded = foundInvestmentDynasty(pending, founderId, "violet", 300, () => 0.99);
  const dynasty = founded.dynasties[0]!;
  assert.equal(dynasty.baseSharePrice, 300);
  assert.equal(dynasty.availableShares, 24);
  assert.equal(founded.board.A1, dynasty.id);
  assert.equal(founded.board.A2, dynasty.id);
  assert.equal(founded.players[playerIndex]!.shares[dynasty.id], 1);
  assert.equal(founded.players[playerIndex]!.hand.length, 4);
  assert.equal(founded.currentTurnIndex, 0);
  assert.equal(founded.pendingPurchase?.remainingShares, 3);

  const bought = buyInvestmentDynastyShare(founded, founderId, dynasty.id);
  assert.equal(bought.players[playerIndex]!.bank, 9_700);
  assert.equal(bought.players[playerIndex]!.shares[dynasty.id], 2);
  assert.equal(bought.dynasties[0]!.availableShares, 23);
  assert.equal(bought.pendingPurchase?.remainingShares, 2);
  assert.equal(bought.turnHistory.at(-1)?.purchases?.[dynasty.id], 1);

  const finished = finishInvestmentDynastyPurchases(bought, founderId, () => 0.99);
  assert.equal(finished.players[playerIndex]!.hand.length, 5);
  assert.equal(finished.currentTurnIndex, 1);
});

test("absorbs an entire connected unaffiliated group when any edge touches a dynasty", () => {
  const started = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  ));
  const playerId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === playerId);
  const ready = {
    ...started,
    board: { A1: "unaffiliated", A2: "unaffiliated", A4: "green", B4: "green" },
    dynasties: [{
      id: "green",
      name: "Denver-GRN1",
      color: "emerald" as const,
      baseSharePrice: 200 as const,
      tiles: ["A4", "B4"] as Coordinate[],
      availableShares: 25,
      active: true,
    }],
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, hand: ["A3", ...player.hand.slice(1)] as Coordinate[] }
      : player),
  };

  const expanded = playInvestmentDynastyTile(ready, playerId, 0, () => 0.99);
  assert.equal(expanded.board.A1, "green");
  assert.equal(expanded.board.A2, "green");
  assert.equal(expanded.board.A3, "green");
  assert.deepEqual(expanded.dynasties[0]!.tiles, ["A1", "A2", "A3", "A4", "B4"]);
});

test("repairs a saved unaffiliated tile touching one active dynasty", () => {
  const started = startInvestmentDynastyGame(createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  ));
  const stale = {
    ...started,
    board: { A1: "unaffiliated", A2: "green", B2: "green" },
    dynasties: [{
      id: "green",
      name: "Denver-GRN1",
      color: "emerald" as const,
      baseSharePrice: 200 as const,
      tiles: ["A2", "B2"] as Coordinate[],
      availableShares: 25,
      active: true,
    }],
  };

  const repaired = reconcileInvestmentDynastyBoard(stale);
  assert.equal(repaired.board.A1, "green");
  assert.deepEqual(repaired.dynasties[0]!.tiles, ["A1", "A2", "B2"]);
});

test("does not reuse a dynasty city within the same game", () => {
  const setup = createInvestmentDynastySetup(
    { mode: "offline", playerCount: 2 },
    () => 0,
  );
  const started = startInvestmentDynastyGame(setup);
  const founderId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === founderId);
  const ready = {
    ...started,
    board: { A1: "unaffiliated" },
    dynasties: [{
      id: "old",
      name: "Abilene-OLD1",
      color: "violet" as const,
      baseSharePrice: 200 as const,
      tiles: [] as Coordinate[],
      availableShares: 25,
      active: false,
    }],
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, hand: ["A2", ...player.hand.slice(1)] as Coordinate[] }
      : player),
  };

  const pending = playInvestmentDynastyTile(ready, founderId, 0, () => 0);
  assert.match(pending.pendingFounding?.suggestedName ?? "", /^Akron-/);
});

test("keeps the uniquely largest component after a dynasty split", () => {
  const result = analyzeDynastyRemoval(
    ["A1", "A2", "A3", "A4", "B3"],
    "A2",
    3,
  );
  assert.equal(result.legal, true);
  assert.equal(result.requiredNewDynasties, 0);
  assert.deepEqual(result.originalDynastyCandidates, [["A3", "A4", "B3"]]);
});

test("retains a dissolved dynasty in its original slot with its original base value", () => {
  const setup = createInvestmentDynastySetup({ mode: "offline", playerCount: 2 }, () => 0);
  const started = startInvestmentDynastyGame(setup);
  const playerId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === playerId);
  const ready = {
    ...started,
    board: { A1: "original", A2: "original" },
    dynasties: [{
      id: "original",
      name: "Denver-KEEP",
      color: "violet" as const,
      baseSharePrice: 400 as const,
      tiles: ["A1", "A2"] as Coordinate[],
      availableShares: 19,
      active: true,
    }],
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, hand: ["A1", ...player.hand.slice(1)] as Coordinate[], shares: { original: 6 } }
      : player),
  };

  const dissolved = playInvestmentDynastyTile(ready, playerId, 0, () => 0.99);
  assert.equal(dissolved.dynasties.length, 1);
  assert.equal(dissolved.dynasties[0]!.active, false);
  assert.equal(dissolved.dynasties[0]!.name, "Denver-KEEP");
  assert.equal(dissolved.dynasties[0]!.baseSharePrice, 400);
  assert.equal(dissolved.dynasties[0]!.availableShares, 19);
  assert.equal(dissolved.players[playerIndex]!.shares.original, 6);
  assert.equal(dissolved.pendingPurchase, null);
});

test("restarts a dissolved dynasty in its existing slot and awards its remaining founder share", () => {
  const setup = createInvestmentDynastySetup({ mode: "offline", playerCount: 2 }, () => 0);
  const started = startInvestmentDynastyGame(setup);
  const playerId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === playerId);
  const pending = {
    ...started,
    board: { B1: "unaffiliated", B2: "unaffiliated" },
    dynasties: [{
      id: "original",
      name: "Denver-KEEP",
      color: "violet" as const,
      baseSharePrice: 400 as const,
      tiles: [] as Coordinate[],
      availableShares: 19,
      active: false,
    }],
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, shares: { original: 6 } }
      : player),
    pendingFounding: {
      founderId: playerId,
      coordinates: ["B1", "B2"] as Coordinate[],
      suggestedName: "Boston-NEW1",
    },
  };

  const restarted = restartInvestmentDynasty(pending, playerId, "original");
  assert.equal(restarted.dynasties.length, 1);
  assert.equal(restarted.dynasties[0]!.active, true);
  assert.equal(restarted.dynasties[0]!.name, "Denver-KEEP");
  assert.equal(restarted.dynasties[0]!.baseSharePrice, 400);
  assert.equal(restarted.dynasties[0]!.availableShares, 18);
  assert.deepEqual(restarted.dynasties[0]!.tiles, ["B1", "B2"]);
  assert.equal(restarted.players[playerIndex]!.shares.original, 7);
  assert.equal(restarted.board.B1, "original");
  assert.equal(restarted.pendingPurchase?.remainingShares, 3);
});

test("computer share selection favors an active dynasty it already owns", () => {
  const setup = createInvestmentDynastySetup({ mode: "offline", playerCount: 2 }, () => 0);
  const started = startInvestmentDynastyGame(setup);
  const computer = started.players.find((player) => player.kind === "computer")!;
  const state = {
    ...started,
    players: started.players.map((player) => player.id === computer.id
      ? { ...player, shares: { owned: 1 } }
      : player),
    dynasties: [
      { id: "owned", name: "Denver-OWND", color: "violet" as const, baseSharePrice: 200 as const, tiles: ["A1", "A2"] as Coordinate[], availableShares: 24, active: true },
      { id: "other", name: "Boston-OTHR", color: "blue" as const, baseSharePrice: 200 as const, tiles: ["C1", "C2", "C3"] as Coordinate[], availableShares: 25, active: true },
    ],
  };

  assert.equal(selectComputerSharePurchase(state, computer.id), "owned");
});

test("Investment Tinesty difficulty changes only legal share-purchase strategy", () => {
  const setup = createInvestmentDynastySetup({
    mode: "offline",
    playerCount: 2,
    humanPlayerCount: 1,
    aiPlayers: [{ opponentId: "betsey-trotwood", difficulty: "beginner" }],
  }, () => 0);
  const started = startInvestmentDynastyGame(setup);
  const computer = started.players.find((player) => player.kind === "computer")!;
  const dynasties = [
    { id: "cheap", name: "Denver-CHEP", color: "violet" as const, baseSharePrice: 200 as const, tiles: ["A1", "A2"] as Coordinate[], availableShares: 25, active: true },
    { id: "control", name: "Boston-CTRL", color: "blue" as const, baseSharePrice: 400 as const, tiles: ["C1", "C2", "C3"] as Coordinate[], availableShares: 22, active: true },
  ];
  const beginnerState = {
    ...started,
    dynasties,
    players: started.players.map((player) => player.id === computer.id
      ? { ...player, shares: { control: 3 } }
      : player),
  };
  assert.equal(selectComputerSharePurchase(beginnerState, computer.id), "cheap");
  const expertState = {
    ...beginnerState,
    players: beginnerState.players.map((player) => player.id === computer.id
      ? { ...player, aiDifficulty: "expert" as const }
      : player),
  };
  assert.equal(selectComputerSharePurchase(expertState, computer.id), "control");
});

test("requires a player choice for tied split groups and blocks a seventh dynasty", () => {
  const tiles: Coordinate[] = ["A1", "A2", "A3", "A4", "A5"];
  const allowed = analyzeDynastyRemoval(tiles, "A3", 5);
  assert.equal(allowed.legal, true);
  assert.equal(allowed.requiredNewDynasties, 1);
  assert.deepEqual(allowed.originalDynastyCandidates, [["A1", "A2"], ["A4", "A5"]]);

  const blocked = analyzeDynastyRemoval(tiles, "A3", 6);
  assert.equal(blocked.legal, false);
  assert.match(blocked.reason ?? "", /more than six/i);
});

test("resolves a tied dynasty split by keeping the chosen section and founding the other", () => {
  const setup = createInvestmentDynastySetup({ mode: "offline", playerCount: 2 }, () => 0);
  const started = startInvestmentDynastyGame(setup);
  const playerId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === playerId);
  const ready = {
    ...started,
    board: { A1: "original", A2: "original", A3: "original", A4: "original", A5: "original" },
    dynasties: [{
      id: "original",
      name: "Denver-KEEP",
      color: "violet" as const,
      baseSharePrice: 300 as const,
      tiles: ["A1", "A2", "A3", "A4", "A5"] as Coordinate[],
      availableShares: 20,
      active: true,
    }],
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, hand: ["A3", ...player.hand.slice(1)] as Coordinate[] }
      : player),
  };

  const split = playInvestmentDynastyTile(ready, playerId, 0, () => 0);
  assert.equal(split.pendingSplit?.originalCandidates.length, 2);
  assert.equal(split.board.A3, "original");

  const retained = chooseInvestmentDynastySplitRetained(split, "A1");
  assert.deepEqual(retained.dynasties[0]!.tiles, ["A1", "A2"]);
  assert.equal(retained.board.A3, undefined);
  assert.equal(retained.board.A4, "unaffiliated");

  const resolved = createInvestmentDynastyFromSplit(retained, playerId, "blue", 200, () => 0.99);
  assert.equal(resolved.dynasties.length, 2);
  assert.deepEqual(resolved.dynasties[0]!.tiles, ["A1", "A2"]);
  assert.deepEqual(resolved.dynasties[1]!.tiles, ["A4", "A5"]);
  assert.equal(resolved.board.A4, resolved.dynasties[1]!.id);
  assert.equal(resolved.players[playerIndex]!.shares[resolved.dynasties[1]!.id], 1);
  assert.equal(resolved.pendingSplit, null);
  assert.equal(resolved.pendingPurchase?.remainingShares, 3);
});

test("blocks a placement that connects two safe dynasties", () => {
  const coordinates = [
    "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "B1", "B2",
    "E1", "E2", "E3", "E4", "E5", "E6", "E7", "E8", "E9", "E10", "D1", "D2",
  ] as Coordinate[];
  const dynasties: DynastySnapshot[] = [
    { id: "left", baseSharePrice: 200, tiles: coordinates.slice(0, 12) },
    { id: "right", baseSharePrice: 300, tiles: coordinates.slice(12) },
  ];

  assert.equal(analyzeDynastyConnection("C1", dynasties).legal, false);
});

test("exchanges one unplayable tile for a playable tile without ending the turn", () => {
  const setup = createInvestmentDynastySetup({ mode: "offline", playerCount: 2 }, () => 0);
  const started = startInvestmentDynastyGame(setup);
  const playerId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === playerId);
  const leftTiles = ["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "B1", "B2"] as Coordinate[];
  const rightTiles = ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "D1", "D2"] as Coordinate[];
  const ready = {
    ...started,
    board: Object.fromEntries([
      ...leftTiles.map((coordinate) => [coordinate, "left"]),
      ...rightTiles.map((coordinate) => [coordinate, "right"]),
    ]),
    dynasties: [
      { id: "left", name: "Denver-LEFT", color: "violet" as const, baseSharePrice: 200 as const, tiles: leftTiles, availableShares: 25, active: true },
      { id: "right", name: "Boston-RGHT", color: "blue" as const, baseSharePrice: 200 as const, tiles: rightTiles, availableShares: 25, active: true },
    ],
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, hand: ["B3", ...player.hand.slice(1)] as Coordinate[] }
      : player),
  };

  assert.equal(isInvestmentDynastyTilePlayable(ready, playerId, 0), false);
  const exchanged = exchangeUnplayableInvestmentDynastyTile(ready, playerId, 0, () => 0.99);
  assert.equal(exchanged.currentTurnIndex, ready.currentTurnIndex);
  assert.equal(exchanged.turnNumber, ready.turnNumber);
  assert.equal(exchanged.exchangedThisTurn, true);
  assert.notEqual(exchanged.players[playerIndex]!.hand[0], "B3");
  assert.equal(isInvestmentDynastyTilePlayable(exchanged, playerId, 0), true);
  assert.throws(
    () => exchangeUnplayableInvestmentDynastyTile(exchanged, playerId, 1, () => 0.5),
    /one tile may be exchanged/i,
  );
});

test("merges tied dynasties into the initiator's chosen survivor and awards bonuses", () => {
  const setup = createInvestmentDynastySetup({ mode: "offline", playerCount: 2 }, () => 0);
  const started = startInvestmentDynastyGame(setup);
  const playerId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === playerId);
  const ready = {
    ...started,
    board: { A1: "left", A2: "left", C1: "right", C2: "right" },
    dynasties: [
      { id: "left", name: "Denver-LEFT", color: "violet" as const, baseSharePrice: 200 as const, tiles: ["A1", "A2"] as Coordinate[], availableShares: 24, active: true },
      { id: "right", name: "Boston-RGHT", color: "blue" as const, baseSharePrice: 200 as const, tiles: ["C1", "C2"] as Coordinate[], availableShares: 23, active: true },
    ],
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, hand: ["B1", ...player.hand.slice(1)] as Coordinate[], shares: { right: 2 } }
      : player),
  };

  const pending = playInvestmentDynastyTile(ready, playerId, 0, () => 0);
  assert.deepEqual(pending.pendingMerger?.survivorCandidates.sort(), ["left", "right"]);
  const awaitingShares = resolveInvestmentDynastyMerger(pending, "left", () => 0);
  assert.equal(awaitingShares.pendingMerger?.currentAbsorbedId, "right");
  assert.equal(awaitingShares.players[playerIndex]!.bank, 11_400);
  const merged = resolveInvestmentDynastyMergerShares(
    awaitingShares,
    playerId,
    2,
    0,
    0,
    () => 0,
  );
  assert.equal(merged.dynasties.length, 2);
  assert.deepEqual(merged.dynasties[0]!.tiles, ["A1", "A2", "B1", "C1", "C2"]);
  assert.equal(merged.dynasties[1]!.active, false);
  assert.equal(merged.dynasties[1]!.baseSharePrice, 200);
  assert.equal(merged.players[playerIndex]!.bank, 11_400);
  assert.equal(merged.pendingPurchase?.remainingShares, 3);
  assert.equal(merged.mergerResult?.survivorId, "left");
  assert.deepEqual(merged.mergerResult?.absorbed[0]?.awards, [
    {
      playerId,
      role: "majority",
      shareCount: 2,
      amount: 1_000,
    },
    {
      playerId,
      role: "minority",
      shareCount: 2,
      amount: 400,
    },
  ]);
  assert.deepEqual(merged.mergerResult?.absorbed[0]?.allocations, [{
    playerId,
    keptShares: 2,
    soldShares: 0,
    saleProceeds: 0,
    exchangedShares: 0,
    receivedSurvivorShares: 0,
  }]);
  assert.equal(acknowledgeInvestmentDynastyMergerResult(merged).mergerResult, null);
});

test("processes a three-way merger in the initiator's chosen absorption order", () => {
  const setup = createInvestmentDynastySetup({ mode: "offline", playerCount: 2 }, () => 0);
  const started = startInvestmentDynastyGame(setup);
  const playerId = started.turnOrder[0]!;
  const playerIndex = started.players.findIndex((player) => player.id === playerId);
  const ready = {
    ...started,
    board: {
      B3: "left", B4: "left",
      D3: "right", D4: "right",
      C1: "top", C2: "top",
    },
    dynasties: [
      { id: "left", name: "Denver-LEFT", color: "violet" as const, baseSharePrice: 200 as const, tiles: ["B3", "B4"] as Coordinate[], availableShares: 25, active: true },
      { id: "right", name: "Boston-RGHT", color: "blue" as const, baseSharePrice: 200 as const, tiles: ["D3", "D4"] as Coordinate[], availableShares: 25, active: true },
      { id: "top", name: "Austin-TOP1", color: "emerald" as const, baseSharePrice: 200 as const, tiles: ["C1", "C2"] as Coordinate[], availableShares: 25, active: true },
    ],
    players: started.players.map((player, index) => index === playerIndex
      ? { ...player, hand: ["C3", ...player.hand.slice(1)] as Coordinate[] }
      : player),
  };

  const pending = playInvestmentDynastyTile(ready, playerId, 0, () => 0);
  const survivorChosen = resolveInvestmentDynastyMerger(pending, "left", () => 0);
  assert.deepEqual(survivorChosen.pendingMerger?.remainingAbsorbedIds.sort(), ["right", "top"]);
  const topAbsorbed = chooseInvestmentDynastyMergerNext(survivorChosen, "top", () => 0);
  assert.equal(topAbsorbed.pendingMerger?.currentAbsorbedId, null);
  assert.deepEqual(topAbsorbed.pendingMerger?.remainingAbsorbedIds, ["right"]);
  const completed = chooseInvestmentDynastyMergerNext(topAbsorbed, "right", () => 0.99);
  assert.equal(completed.pendingMerger, null);
  assert.deepEqual(completed.mergerResult?.absorbed.map((result) => result.dynastyId), ["top", "right"]);
  assert.deepEqual(completed.dynasties.find((dynasty) => dynasty.id === "left")!.tiles, [
    "B3", "B4", "C1", "C2", "C3", "D3", "D4",
  ]);
  assert.equal(completed.dynasties.find((dynasty) => dynasty.id === "right")!.active, false);
  assert.equal(completed.dynasties.find((dynasty) => dynasty.id === "top")!.active, false);
  assert.equal(completed.pendingPurchase?.remainingShares, 3);
});
