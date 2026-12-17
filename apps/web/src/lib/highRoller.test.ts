import assert from "node:assert/strict";
import test from "node:test";

import {
  advanceHighRollerComputer,
  bankHighRollerTurn,
  canBankHighRollerTurn,
  bestHighRollerSelection,
  chooseHighRollerCarry,
  createHighRollerGame,
  highRollerAiRiskPolicy,
  highRollerComputerActionKey,
  HIGH_ROLLER_RULES,
  keepHighRollerTiles,
  revealAllHighRollerTiles,
  scoreHighRollerSelection,
  simulateHighRollerGame,
  toggleHighRollerTile,
  validateHighRollerGameState,
} from "./highRoller.ts";

test("Busted personality policy keeps distinct styles inside playable bounds", () => {
  const cautious = highRollerAiRiskPolicy("intermediate", "betsey-trotwood");
  const aggressive = highRollerAiRiskPolicy("intermediate", "ralph-nickleby");
  assert.ok(cautious.bankThreshold < aggressive.bankThreshold);
  assert.ok(cautious.bankThreshold >= HIGH_ROLLER_RULES.entryScore + 10);
  assert.ok(aggressive.bankThreshold <= 90);
  assert.ok(aggressive.carryMinimum >= 2);
});

test("creates two-to-eight-player games with the selected exact target", () => {
  const game = createHighRollerGame({
    mode: "offline",
    length: "extended",
    playerCount: 8,
    humanPlayerCount: 3,
    humanPlayerNames: ["Oliver Twist", "Nancy", "Fagin"],
  }, () => 0);
  assert.equal(game.players.length, 8);
  assert.equal(game.players.filter((player) => player.kind === "human").length, 3);
  assert.equal(game.targetScore, HIGH_ROLLER_RULES.targets.extended);
});

test("computer seats persist unique selected opponents and difficulties", () => {
  const game = createHighRollerGame({
    mode: "offline",
    length: "fast",
    playerCount: 3,
    humanPlayerCount: 1,
    aiPlayers: [
      { opponentId: "betsey-trotwood", difficulty: "beginner" },
      { opponentId: "thomas-gradgrind", difficulty: "expert" },
    ],
  }, () => 0);
  const computers = game.players.filter(({ kind }) => kind === "computer");
  assert.deepEqual(computers.map(({ name, aiOpponentId, aiDifficulty }) => ({ name, aiOpponentId, aiDifficulty })), [
    { name: "Betsey Trotwood", aiOpponentId: "betsey-trotwood", aiDifficulty: "beginner" },
    { name: "Thomas Gradgrind", aiOpponentId: "thomas-gradgrind", aiDifficulty: "expert" },
  ]);
  assert.throws(() => createHighRollerGame({
    mode: "offline",
    length: "fast",
    playerCount: 3,
    humanPlayerCount: 1,
    aiPlayers: [
      { opponentId: "betsey-trotwood", difficulty: "beginner" },
      { opponentId: "betsey-trotwood", difficulty: "expert" },
    ],
  }), /different approved opponents/);
});

test("strictly validates serialized Busted games and rejects duplicate tile positions", () => {
  const game = createHighRollerGame({ mode: "offline", length: "normal", playerCount: 2 }, () => 0);
  assert.deepEqual(validateHighRollerGameState(JSON.parse(JSON.stringify(game))), game);
  const duplicate = JSON.parse(JSON.stringify(game));
  duplicate.tiles[0].id = duplicate.tiles[1].id;
  assert.throws(() => validateHighRollerGameState(duplicate), /duplicate tile positions/);
  assert.throws(() => validateHighRollerGameState({ ...game, rulesVersion: "old" }), /incompatible or invalid/);
});

test("safely migrates a draft-2 Busted save with no active carry", () => {
  const current = createHighRollerGame({ mode: "offline", length: "fast", playerCount: 2 }, () => 0);
  const draftTwo = {
    ...current,
    rulesVersion: "high-roller-draft-2",
    players: current.players.map(({ aiOpponentId: _opponent, aiDifficulty: _difficulty, ...player }) => player),
  } as Record<string, unknown>;
  delete draftTwo.carryRollRequired;

  const migrated = validateHighRollerGameState(draftTwo);
  assert.equal(migrated.rulesVersion, HIGH_ROLLER_RULES.version);
  assert.equal(migrated.carryRollRequired, false);
  assert.deepEqual(migrated.players.map(({ name, aiOpponentId, aiDifficulty }) => ({ name, aiOpponentId, aiDifficulty })), [
    { name: current.players[0]!.name, aiOpponentId: null, aiDifficulty: null },
    { name: "Herbert Pocket", aiOpponentId: "herbert-pocket", aiDifficulty: "intermediate" },
  ]);
});

test("does not guess whether an in-progress draft-2 carry has been rolled", () => {
  const current = createHighRollerGame({ mode: "offline", length: "fast", playerCount: 2 }, () => 0);
  const draftTwo = {
    ...current,
    rulesVersion: "high-roller-draft-2",
    turnScore: 60,
    players: current.players.map(({ aiOpponentId: _opponent, aiDifficulty: _difficulty, ...player }) => player),
  } as Record<string, unknown>;
  delete draftTwo.carryRollRequired;
  assert.throws(() => validateHighRollerGameState(draftTwo), /incompatible or invalid/);
});

test("scores singles and ordinary sets with reduced values", () => {
  assert.equal(scoreHighRollerSelection([1]), 10);
  assert.equal(scoreHighRollerSelection([5, 5]), 10);
  assert.equal(scoreHighRollerSelection([1, 1, 1]), 100);
  assert.equal(scoreHighRollerSelection([6, 6, 6]), 60);
  assert.equal(scoreHighRollerSelection([2]), null);
  assert.equal(scoreHighRollerSelection([1, 2]), null);
});

test("scores all six-tile special combinations", () => {
  assert.equal(scoreHighRollerSelection([1, 2, 3, 4, 5, 6]), 150);
  assert.equal(scoreHighRollerSelection([1, 1, 2, 2, 3, 3]), 150);
  assert.equal(scoreHighRollerSelection([2, 2, 2, 4, 4, 4]), 250);
  assert.equal(scoreHighRollerSelection([3, 3, 3, 3, 6, 6]), 150);
});

test("finds the highest valid subset without keeping non-scoring tiles", () => {
  const result = bestHighRollerSelection([1, 2, 3, 4, 5, 6].map((value, id) => ({
    id,
    value: value as 1 | 2 | 3 | 4 | 5 | 6,
    kept: false,
    selected: false,
  })), 20);
  assert.deepEqual(result, { tileIds: [0, 4], score: 15 });
});

test("requires a single 60-point session before a player gets on the board", () => {
  const game = createHighRollerGame({ mode: "offline", length: "normal", playerCount: 2 }, () => 0);
  const playerId = game.turnOrder[0]!;
  const belowThreshold = { ...game, turnScore: 55 };
  assert.equal(canBankHighRollerTurn(belowThreshold, playerId), false);
  assert.match(bankHighRollerTurn(belowThreshold, playerId).message ?? "", /at least 60/);

  const atThreshold = { ...game, turnScore: 60 };
  assert.equal(canBankHighRollerTurn(atThreshold, playerId), true);
  const banked = bankHighRollerTurn(atThreshold, playerId);
  assert.equal(banked.players.find((player) => player.id === playerId)?.score, 60);
});

test("allows an on-board player to bank a smaller session before the last tile is rolled", () => {
  const game = createHighRollerGame({ mode: "offline", length: "normal", playerCount: 2 }, () => 0);
  const playerId = game.turnOrder[0]!;
  const state = {
    ...game,
    players: game.players.map((player) => player.id === playerId ? { ...player, score: 60 } : player),
    turnScore: 5,
    tiles: game.tiles.map((tile, index) => index < 5 ? { ...tile, kept: true, value: 5 as const } : tile),
  };
  assert.equal(canBankHighRollerTurn(state, playerId), true);
  assert.equal(bankHighRollerTurn(state, playerId).players.find((player) => player.id === playerId)?.score, 65);
});

test("does not offer carry-over to the next player until they are on the board", () => {
  const game = createHighRollerGame({ mode: "offline", length: "normal", playerCount: 2 }, () => 0);
  const playerId = game.turnOrder[0]!;
  const state = {
    ...game,
    turnScore: 60,
    tiles: game.tiles.map((tile, index) => index < 3 ? { ...tile, kept: true, value: 1 as const } : tile),
  };
  const banked = bankHighRollerTurn(state, playerId);
  assert.equal(banked.carryOffer, null);
});

test("offers carry-over when the next player has already banked their entry score", () => {
  const game = createHighRollerGame({ mode: "offline", length: "normal", playerCount: 2 }, () => 0);
  const playerId = game.turnOrder[0]!;
  const nextPlayerId = game.turnOrder[1]!;
  const state = {
    ...game,
    players: game.players.map((player) => player.id === nextPlayerId ? { ...player, score: 60 } : player),
    turnScore: 60,
    tiles: game.tiles.map((tile, index) => index < 3 ? { ...tile, kept: true, value: 1 as const } : tile),
  };
  const banked = bankHighRollerTurn(state, playerId);
  assert.equal(banked.carryOffer?.score, 60);
});

test("requires a continuing player to roll before banking carried points", () => {
  const game = createHighRollerGame({ mode: "offline", length: "normal", playerCount: 2 }, () => 0);
  const firstPlayerId = game.turnOrder[0]!;
  const continuingPlayerId = game.turnOrder[1]!;
  const completedTurn = {
    ...game,
    players: game.players.map((player) => player.id === continuingPlayerId ? { ...player, score: 60 } : player),
    turnScore: 60,
    tiles: game.tiles.map((tile, index) => index < 3 ? { ...tile, kept: true, value: 1 as const } : tile),
  };
  const offered = bankHighRollerTurn(completedTurn, firstPlayerId);
  const continued = chooseHighRollerCarry(offered, continuingPlayerId, true);

  assert.equal(continued.carryRollRequired, true);
  assert.equal(canBankHighRollerTurn(continued, continuingPlayerId), false);
  assert.match(bankHighRollerTurn(continued, continuingPlayerId).message ?? "", /roll at least one die/i);

  let rolled = revealAllHighRollerTiles(continued, continuingPlayerId, () => 0);
  assert.equal(rolled.carryRollRequired, false);
  for (const tile of rolled.tiles.filter((candidate) => !candidate.kept)) {
    rolled = toggleHighRollerTile(rolled, continuingPlayerId, tile.id);
  }
  const kept = keepHighRollerTiles(rolled, continuingPlayerId);
  assert.equal(canBankHighRollerTurn(kept, continuingPlayerId), true);
});

test("computer players deliberately bust when every scoring choice exceeds the exact target", () => {
  const game = createHighRollerGame({ mode: "offline", length: "fast", playerCount: 2 }, () => 0);
  const computerId = game.turnOrder[0]!;
  const state = {
    ...game,
    players: game.players.map((player) => ({
      ...player,
      kind: "computer" as const,
      score: player.id === computerId ? 495 : player.score,
    })),
    turnScore: 0,
    tiles: game.tiles.map((tile, index) => ({
      ...tile,
      value: index === 0 ? 1 as const : 2 as const,
    })),
  };
  const kept = advanceHighRollerComputer(state);
  assert.equal(kept.action, "keep");
  assert.equal(kept.state.turnNumber, 2);
  assert.match(kept.state.message ?? "", /busted/);
});

test("Busted difficulty changes computer risk without changing legal play", () => {
  const makeState = (difficulty: "beginner" | "expert") => {
    const game = createHighRollerGame({
      mode: "offline",
      length: "fast",
      playerCount: 2,
      humanPlayerCount: 1,
      aiPlayers: [{ opponentId: "betsey-trotwood", difficulty }],
    }, () => 0);
    const computerId = game.turnOrder[0]!;
    assert.equal(game.players.find(({ id }) => id === computerId)?.kind, "computer");
    return {
      ...game,
      players: game.players.map((player) => player.id === computerId ? { ...player, score: 60 } : player),
      turnScore: 80,
      tiles: game.tiles.map((tile, index) => index < 3
        ? { ...tile, kept: true, value: 1 as const }
        : tile),
    };
  };
  assert.equal(advanceHighRollerComputer(makeState("beginner"), () => 0).action, "reveal");
  assert.equal(advanceHighRollerComputer(makeState("expert"), () => 0).action, "bank");
});

test("each Busted computer micro-action receives a fresh presentation key", () => {
  const game = createHighRollerGame({ mode: "offline", length: "fast", playerCount: 2 }, () => 0);
  const computerId = game.players.find(({ kind }) => kind === "computer")!.id;
  const ready = { ...game, currentTurnIndex: game.turnOrder.indexOf(computerId) };
  const before = highRollerComputerActionKey(ready);
  const after = advanceHighRollerComputer(ready, () => 0).state;
  assert.ok(before);
  assert.notEqual(highRollerComputerActionKey(after), before);
});

test("seeded all-computer games reach an exact winner across lengths and player counts", () => {
  for (const length of ["fast", "normal", "extended"] as const) {
    for (const playerCount of [2, 4, 8]) {
      const result = simulateHighRollerGame({ seed: 700 + playerCount, length, playerCount });
      assert.equal(result.state.status, "finished");
      assert.equal(result.state.players.find(({ id }) => id === result.state.winnerId)?.score, result.state.targetScore);
      assert.ok(result.decisions > 0);
      assert.ok(result.banks > 0);
    }
  }
});
