import assert from "node:assert/strict";
import test from "node:test";
import { defaultAiSeatConfigurations } from "./aiRoster.ts";
import { createAiTurnGate } from "./aiTurnAdvance.ts";
import {
  confirmRunDownFaceUp,
  createRunDownGame,
  createRunDownTiles,
  currentRunDownPlayer,
  isRunDownRankPlayable,
  legalRunDownTileIds,
  pickUpRunDownPile,
  playRunDownTiles,
  runDownComputerActionKey,
  runDownPlayerStage,
  runDownTileConservation,
  simulateRunDownGame,
  validateRunDownGameState,
  type RunDownGameState,
  type RunDownRank,
  type RunDownTile,
} from "./runDown.ts";

function deterministicRandom() {
  let value = 0;
  return () => {
    value = (value + 0.371) % 1;
    return value;
  };
}

function tile(id: string, rank: RunDownRank): RunDownTile {
  return { id, deck: 1, color: "violet", rank };
}

function readyGame(): RunDownGameState {
  let state = createRunDownGame(
    { playerCount: 2, humanPlayerCount: 2, humanPlayerNames: ["Brave Fox", "Calm Owl"] },
    deterministicRandom(),
  );
  for (const player of state.players) {
    state = confirmRunDownFaceUp(state, player.id, player.setupCards.slice(0, 3).map(({ id }) => id));
  }
  return state;
}

function withCurrentPlayer(state: RunDownGameState, playerIndex = 0): RunDownGameState {
  return { ...state, currentTurnIndex: playerIndex, starterIndex: playerIndex };
}

test("creates exactly 104 unique physical tiles", () => {
  const tiles = createRunDownTiles();
  assert.equal(tiles.length, 104);
  assert.equal(new Set(tiles.map(({ id }) => id)).size, 104);
});

test("human seats always use distinct generated avatar names", () => {
  const game = createRunDownGame({ playerCount: 2, humanPlayerCount: 2 }, deterministicRandom());
  assert.deepEqual(game.players.map(({ name }) => name), ["Brave Badger", "Brave Bear"]);
  assert.throws(() => createRunDownGame({
    playerCount: 2,
    humanPlayerCount: 2,
    humanPlayerNames: ["Player 1", "Brave Bear"],
  }), /generated adjective \+ animal names/);
});

test("validates a serialized game at the persistence boundary", () => {
  const game = createRunDownGame({ playerCount: 2, humanPlayerCount: 1 }, deterministicRandom());
  const restored = validateRunDownGameState(JSON.parse(JSON.stringify(game)));
  assert.equal(restored.rulesVersion, game.rulesVersion);
  assert.equal(runDownTileConservation(restored), 104);
});

test("rejects incompatible or non-conserving saved games", () => {
  const game = createRunDownGame({ playerCount: 2, humanPlayerCount: 1 }, deterministicRandom());
  assert.throws(
    () => validateRunDownGameState({ ...game, rulesVersion: "older-rules" }),
    /incompatible or invalid/,
  );
  const duplicate = JSON.parse(JSON.stringify(game)) as RunDownGameState;
  duplicate.drawPile[0] = duplicate.drawPile[1]!;
  assert.throws(() => validateRunDownGameState(duplicate), /does not conserve/);
});

test("deals private setup cards and starts only after every human confirms", () => {
  let state = createRunDownGame(
    { playerCount: 2, humanPlayerCount: 2 },
    deterministicRandom(),
  );
  assert.equal(state.status, "setup");
  assert.ok(state.players.every((player) => player.faceDown.length === 3 && player.setupCards.length === 8));

  const first = state.players[0]!;
  state = confirmRunDownFaceUp(state, first.id, first.setupCards.slice(0, 3).map(({ id }) => id));
  assert.equal(state.status, "setup");
  assert.equal(state.players[0]!.faceUp.length, 3);
  assert.equal(state.players[0]!.hand.length, 5);

  const second = state.players[1]!;
  state = confirmRunDownFaceUp(state, second.id, second.setupCards.slice(0, 3).map(({ id }) => id));
  assert.equal(state.status, "playing");
  assert.equal(runDownTileConservation(state), 104);
});

test("computer players choose their private face-up tiles before play", () => {
  const state = createRunDownGame({ playerCount: 3, humanPlayerCount: 1 }, deterministicRandom());
  assert.ok(state.players.slice(1).every((player) => player.setupConfirmed));
  assert.ok(state.players.slice(1).every((player) => player.faceUp.length === 3 && player.hand.length === 5));
  assert.equal(state.status, "setup");
});

test("computer seats persist unique opponent identities and independent difficulties", () => {
  const aiPlayers = defaultAiSeatConfigurations(2).map((configuration, index) => ({
    ...configuration,
    difficulty: index === 0 ? "beginner" as const : "expert" as const,
  }));
  const game = createRunDownGame({ playerCount: 3, humanPlayerCount: 1, aiPlayers }, deterministicRandom());
  assert.deepEqual(game.players.slice(1).map(({ aiOpponentId, aiDifficulty }) => ({
    opponentId: aiOpponentId,
    difficulty: aiDifficulty,
  })), aiPlayers);
  validateRunDownGameState(JSON.parse(JSON.stringify(game)));
  const duplicate = structuredClone(game);
  duplicate.players[2]!.aiOpponentId = duplicate.players[1]!.aiOpponentId;
  duplicate.players[2]!.name = duplicate.players[1]!.name;
  assert.throws(() => validateRunDownGameState(duplicate), /turn order/);
});

test("difficulty policies can produce different deterministic reserve setup", () => {
  const configured = (difficulty: "beginner" | "intermediate" | "expert") => defaultAiSeatConfigurations(2)
    .map((configuration) => ({ ...configuration, difficulty }));
  const games = (["beginner", "intermediate", "expert"] as const).map((difficulty) => createRunDownGame({
    playerCount: 2,
    humanPlayerCount: 0,
    aiPlayers: configured(difficulty),
  }, deterministicRandom()));
  assert.ok(new Set(games.map((game) => game.players[0]!.faceUp.map(({ id }) => id).join("|"))).size > 1);
  assert.ok(games.every(({ status }) => status === "playing"));
});

test("seeded all-computer simulations terminate across player counts and difficulties", () => {
  for (let seed = 1; seed <= 10; seed += 1) {
    for (const playerCount of [2, 3, 4]) {
      for (const difficulty of ["beginner", "intermediate", "expert"] as const) {
        const result = simulateRunDownGame({ seed, playerCount, difficulty });
        assert.equal(result.finished, true, `seed ${seed}, ${playerCount} ${difficulty} failed to finish`);
        assert.ok(result.actions < 500, `seed ${seed} required ${result.actions} actions`);
        assert.ok(result.winnerId);
      }
    }
  }
});

test("ordinary values must match or beat the pile while 2 and 10 are always legal", () => {
  const pile = [tile("pile-7", "7")];
  assert.equal(isRunDownRankPlayable("6", pile), false);
  assert.equal(isRunDownRankPlayable("7", pile), true);
  assert.equal(isRunDownRankPlayable("Q", pile), true);
  assert.equal(isRunDownRankPlayable("2", pile), true);
  assert.equal(isRunDownRankPlayable("10", pile), true);
  assert.equal(isRunDownRankPlayable("3", [tile("pile-2", "2")]), true);
});

test("a 10 clears the complete pile and gives the same player another action", () => {
  let state = withCurrentPlayer(readyGame());
  const player = currentRunDownPlayer(state);
  player.hand = [tile("ten", "10"), tile("five", "5")];
  state.pile = [tile("old-3", "3"), tile("old-8", "8")];
  state.drawPile = [];

  state = playRunDownTiles(state, player.id, ["ten"]);
  assert.equal(currentRunDownPlayer(state).id, player.id);
  assert.equal(state.pile.length, 0);
  assert.equal(state.cleared.length, 3);
});

test("an extra computer play receives a fresh AI action gate key", () => {
  let state = withCurrentPlayer(readyGame());
  const player = currentRunDownPlayer(state);
  player.kind = "computer";
  player.hand = [tile("reset-2", "2"), tile("five", "5")];
  state.pile = [tile("old-8", "8")];
  state.drawPile = [];
  const gate = createAiTurnGate();
  const firstActionKey = runDownComputerActionKey(state);

  assert.equal(gate.claim(firstActionKey), true);
  state = playRunDownTiles(state, player.id, ["reset-2"]);
  assert.equal(state.turnNumber, 1);
  assert.equal(currentRunDownPlayer(state).id, player.id);
  assert.notEqual(runDownComputerActionKey(state), firstActionKey);
  assert.equal(gate.claim(runDownComputerActionKey(state)), true);
});

test("four consecutive matching values clear even across separate plays", () => {
  let state = withCurrentPlayer(readyGame());
  const player = currentRunDownPlayer(state);
  player.hand = [tile("nine-3", "9"), tile("spare", "K")];
  state.pile = [tile("nine-1", "9"), tile("nine-2", "9")];
  state.drawPile = [];
  const other = state.players[1]!;
  other.hand = [tile("nine-4", "9"), ...other.hand.slice(1)];

  state = playRunDownTiles(state, player.id, ["nine-3"]);
  state = playRunDownTiles(state, other.id, ["nine-4"]);
  assert.equal(state.pile.length, 0);
  assert.equal(state.cleared.slice(-4).every(({ rank }) => rank === "9"), true);
  assert.equal(currentRunDownPlayer(state).id, other.id);
});

test("a player with no legal known tile must pick up the pile", () => {
  let state = withCurrentPlayer(readyGame());
  const player = currentRunDownPlayer(state);
  player.hand = [tile("low-3", "3")];
  state.drawPile = [];
  state.pile = [tile("pile-a", "A")];
  assert.deepEqual(legalRunDownTileIds(state, player.id), []);
  state = pickUpRunDownPile(state, player.id);
  assert.equal(player.id === currentRunDownPlayer(state).id, false);
  assert.equal(state.players[0]!.hand.some(({ id }) => id === "pile-a"), true);
  assert.equal(state.pile.length, 0);
});

test("an illegal blind reveal joins the pile in the player's hand", () => {
  let state = withCurrentPlayer(readyGame());
  const player = currentRunDownPlayer(state);
  player.hand = [];
  player.faceUp = [];
  player.faceDown = [tile("blind-4", "4")];
  state.drawPile = [];
  state.pile = [tile("pile-k", "K")];
  assert.equal(runDownPlayerStage(player, 0), "face-down");
  state = playRunDownTiles(state, player.id, ["blind-4"]);
  assert.deepEqual(state.players[0]!.hand.map(({ id }) => id).sort(), ["blind-4", "pile-k"]);
  assert.equal(state.players[0]!.faceDown.length, 0);
});

test("ordinary hand play replenishes to five before advancing", () => {
  let state = withCurrentPlayer(readyGame());
  const player = currentRunDownPlayer(state);
  player.hand = [tile("play-3", "3"), tile("held-4", "4")];
  state.pile = [];
  state.drawPile = [tile("draw-1", "5"), tile("draw-2", "6"), tile("draw-3", "7"), tile("draw-4", "8")];
  state = playRunDownTiles(state, player.id, ["play-3"]);
  assert.equal(state.players[0]!.hand.length, 5);
  assert.equal(state.drawPile.length, 0);
  assert.notEqual(currentRunDownPlayer(state).id, player.id);
});

test("legally eliminating the final personal tile ends the game with tied places", () => {
  let state = withCurrentPlayer(readyGame());
  const player = currentRunDownPlayer(state);
  player.hand = [tile("winner-10", "10")];
  player.faceUp = [];
  player.faceDown = [];
  state.drawPile = [];
  state.players[1]!.hand = [tile("other-3", "3"), tile("other-4", "4")];
  state.players[1]!.faceUp = [];
  state.players[1]!.faceDown = [];
  state = playRunDownTiles(state, player.id, ["winner-10"]);
  assert.equal(state.status, "finished");
  assert.equal(state.winnerId, player.id);
  assert.deepEqual(state.results.map(({ place, remainingTiles }) => [place, remainingTiles]), [[1, 0], [2, 2]]);
});
