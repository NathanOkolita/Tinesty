import assert from "node:assert/strict";
import test from "node:test";
import { AI_OPPONENTS } from "./aiRoster.ts";
import { AI_DIFFICULTIES, evaluateAiDifficulties, evaluateAiPersonalities, evaluateBustedPersonalities } from "./aiEvaluation.ts";

test("mixed AI evaluation rotates every difficulty through equal sample counts", () => {
  const result = evaluateAiDifficulties({ seeds: 2, frustrationActionLimit: 100 });
  assert.equal(result.metadata.gamesPerEngine, 6);
  assert.equal(result.metadata.frustrationFinishedGames + result.metadata.frustrationBoundedGames, 6);
  for (const difficulty of AI_DIFFICULTIES) {
    assert.equal(result.runDown[difficulty].samples, 6);
    assert.equal(result.frustration[difficulty].samples, 6);
    assert.equal(result.busted[difficulty].samples, 6);
    assert.equal(result.investmentTinesty[difficulty].samples, 6);
    assert.equal(result.transportTinesty[difficulty].samples, 6);
    assert.ok(result.runDown[difficulty].averagePlace != null);
    assert.ok(result.frustration[difficulty].averageCompletedStages != null);
    assert.ok(result.busted[difficulty].averagePlace != null);
    assert.ok(result.busted[difficulty].averageScore != null);
    assert.ok(result.investmentTinesty[difficulty].averagePlace != null);
    assert.ok(result.investmentTinesty[difficulty].averageScore != null);
    assert.ok(result.transportTinesty[difficulty].averagePlace != null);
    assert.ok(result.transportTinesty[difficulty].averageScore != null);
  }
  assert.equal(AI_DIFFICULTIES.reduce((total, difficulty) => total + result.runDown[difficulty].wins, 0), 6);
  assert.equal(AI_DIFFICULTIES.reduce((total, difficulty) => total + result.busted[difficulty].wins, 0), 6);
});

test("isolated Busted campaign gives every personality equal rotated-seat evidence", () => {
  const result = evaluateBustedPersonalities({ seeds: 2 });
  assert.deepEqual(result.metadata, { seeds: 2, games: 24, samplesPerOpponent: 6 });
  for (const { id } of AI_OPPONENTS) {
    assert.equal(result.opponents[id].samples, 6);
    assert.ok(result.opponents[id].averagePlace != null);
    assert.ok(result.opponents[id].averageScore != null);
  }
  assert.equal(AI_OPPONENTS.reduce((total, { id }) => total + result.opponents[id].wins, 0), 24);
});

test("personality evaluation rotates every opponent through equal seat samples", () => {
  const result = evaluateAiPersonalities({ seeds: 1, frustrationActionLimit: 100 });
  assert.equal(result.metadata.gamesPerEngine, 12);
  assert.equal(result.metadata.samplesPerOpponent, 3);
  for (const { id } of AI_OPPONENTS) {
    assert.equal(result.runDown[id].samples, 3);
    assert.equal(result.frustration[id].samples, 3);
    assert.equal(result.busted[id].samples, 3);
    assert.equal(result.investmentTinesty[id].samples, 3);
    assert.equal(result.transportTinesty[id].samples, 3);
    assert.ok(result.runDown[id].averagePlace != null);
    assert.ok(result.busted[id].averageScore != null);
    assert.ok(result.investmentTinesty[id].averageScore != null);
    assert.ok(result.transportTinesty[id].averageScore != null);
  }
  for (const engine of [
    result.runDown,
    result.frustration,
    result.busted,
    result.investmentTinesty,
    result.transportTinesty,
  ]) {
    const outcomeFingerprints = new Set(AI_OPPONENTS.map(({ id }) => JSON.stringify(engine[id])));
    assert.ok(outcomeFingerprints.size >= 3, "personality policies should produce varied rotated-seat outcomes");
  }
});
