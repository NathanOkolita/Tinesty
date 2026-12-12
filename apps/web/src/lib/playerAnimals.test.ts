import assert from "node:assert/strict";
import test from "node:test";
import {
  generateLocalPlayerName,
  generatePlayerAnimals,
  generatePlayerNames,
  changeGeneratedPlayerName,
  changePlayerAvatar,
  playerIdentityFromName,
  PLAYER_ANIMAL_NAMES,
} from "./playerAnimals.ts";

test("generates distinct curated avatars for every human seat", () => {
  const avatars = generatePlayerAnimals(8, () => 0);
  assert.equal(avatars.length, 8);
  assert.equal(new Set(avatars).size, 8);
  assert.deepEqual(avatars, PLAYER_ANIMAL_NAMES.slice(0, 8));
});

test("generates a local player name without accepting typed input", () => {
  assert.equal(generateLocalPlayerName(["Brave Badger", "Calm Bear"], () => 0), "Brave Bison");
});

test("generates adjective plus animal names with selectable avatars", () => {
  const names = generatePlayerNames(3, () => 0);
  assert.deepEqual(names, ["Brave Badger", "Brave Bear", "Brave Bison"]);
  assert.deepEqual(playerIdentityFromName(names[1]!), { displayName: "Brave Bear", avatarId: "Bear" });
  assert.equal(changeGeneratedPlayerName("Brave Badger", names, () => 0), "Bright Badger");
  assert.equal(changePlayerAvatar("Bright Badger", "Otter"), "Bright Otter");
});

test("rejects local profiles beyond the unique avatar roster", () => {
  const existing = PLAYER_ANIMAL_NAMES.map((animal) => `Brave ${animal}`);
  assert.throws(() => generateLocalPlayerName(existing, () => 0), /up to 22/);
});

test("rejects avatar requests beyond the curated roster", () => {
  assert.throws(() => generatePlayerAnimals(PLAYER_ANIMAL_NAMES.length + 1), /avatar count/);
});
