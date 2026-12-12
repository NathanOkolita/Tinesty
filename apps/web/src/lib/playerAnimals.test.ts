import assert from "node:assert/strict";
import test from "node:test";
import {
  generateLocalPlayerName,
  generatePlayerAnimals,
  PLAYER_ANIMAL_NAMES,
} from "./playerAnimals.ts";

test("generates distinct curated avatars for every human seat", () => {
  const avatars = generatePlayerAnimals(8, () => 0);
  assert.equal(avatars.length, 8);
  assert.equal(new Set(avatars).size, 8);
  assert.deepEqual(avatars, PLAYER_ANIMAL_NAMES.slice(0, 8));
});

test("generates a local player name without accepting typed input", () => {
  assert.equal(generateLocalPlayerName(["Badger", "Bear"], () => 0), "Bison");
});

test("keeps generated local player names distinct after the animal roster is used", () => {
  const existing = [...PLAYER_ANIMAL_NAMES, "Badger 2"];
  assert.equal(generateLocalPlayerName(existing, () => 0), "Badger 3");
});

test("rejects avatar requests beyond the curated roster", () => {
  assert.throws(() => generatePlayerAnimals(PLAYER_ANIMAL_NAMES.length + 1), /avatar count/);
});
