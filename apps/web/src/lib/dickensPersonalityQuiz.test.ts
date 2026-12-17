import assert from "node:assert/strict";
import test from "node:test";
import { DICKENS_PERSONALITY_QUESTIONS, matchDickensPersonality } from "./dickensPersonalityQuiz.ts";

test("the optional Dickens personality test contains exactly ten complete questions", () => {
  assert.equal(DICKENS_PERSONALITY_QUESTIONS.length, 10);
  assert.equal(new Set(DICKENS_PERSONALITY_QUESTIONS.map(({ id }) => id)).size, 10);
  assert.equal(DICKENS_PERSONALITY_QUESTIONS.every(({ options }) => options.length === 4), true);
});

test("personality matching is deterministic and returns a complete player identity", () => {
  const first = matchDickensPersonality(Array.from({ length: 10 }, () => 0), "female");
  const second = matchDickensPersonality(Array.from({ length: 10 }, () => 0), "female");
  assert.deepEqual(first, second);
  assert.equal(Boolean(first.identity.displayName), true);
  assert.equal(Boolean(first.identity.avatarId), true);
  assert.equal(Boolean(first.identity.avatarBackground), true);
  assert.equal(first.character.name, first.identity.displayName);
  assert.equal(first.character.gender, "female");
  assert.match(first.identity.avatarId, /_female_/);
});

test("personality matching respects the requested male or female character", () => {
  const answers = Array.from({ length: 10 }, () => 1);
  const female = matchDickensPersonality(answers, "female");
  const male = matchDickensPersonality(answers, "male");
  assert.equal(female.character.gender, "female");
  assert.match(female.identity.avatarId, /_female_/);
  assert.equal(male.character.gender, "male");
  assert.match(male.identity.avatarId, /_male_/);
});

test("matching skips character names already used by another local profile", () => {
  const answers = Array.from({ length: 10 }, () => 0);
  const first = matchDickensPersonality(answers, "female");
  const next = matchDickensPersonality(answers, "female", [first.identity.displayName]);
  assert.notEqual(next.identity.displayName, first.identity.displayName);
});

test("incomplete and out-of-range answers fail closed", () => {
  assert.throws(() => matchDickensPersonality([0, 1], "male"), /10 personality questions/);
  assert.throws(() => matchDickensPersonality([0, 0, 0, 0, 0, 0, 0, 0, 0, 4], "male"), /10 personality questions/);
});
