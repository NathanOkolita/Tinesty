import assert from "node:assert/strict";
import test from "node:test";
import { DICKENS_PLAYER_CHARACTERS, DICKENS_RESERVED_AI_NAMES, PLAYER_AVATAR_IDS, dickensCharacterGender, generateLocalPlayerIdentity, generatePlayerIdentities, identityForDickensName, playerAvatarGender, validateHumanPlayerIdentity } from "./playerIdentities.ts";

test("catalog exposes 228 player names while reserving the 12 AI identities", () => {
  assert.equal(DICKENS_PLAYER_CHARACTERS.length, 228);
  assert.equal(DICKENS_RESERVED_AI_NAMES.length, 12);
  assert.equal(new Set(DICKENS_PLAYER_CHARACTERS.map(({ name }) => name)).size, 228);
  assert.equal(DICKENS_RESERVED_AI_NAMES.includes("Herbert Pocket"), true);
  assert.equal(identityForDickensName("Herbert Pocket"), null);
});

test("player names, portraits, and backgrounds are independent", () => {
  const identity = validateHumanPlayerIdentity({ displayName: "Oliver Twist", avatarId: PLAYER_AVATAR_IDS[12]!, avatarBackground: "teal" });
  assert.deepEqual(identity, { displayName: "Oliver Twist", avatarId: "victorian_male_13", avatarBackground: "teal" });
});

test("generated seats have unique Dickens names while portraits may repeat", () => {
  const identities = generatePlayerIdentities(4, () => 0);
  assert.equal(new Set(identities.map(({ displayName }) => displayName)).size, 4);
  assert.equal(new Set(identities.map(({ avatarId }) => avatarId)).size, 1);
  assert.notEqual(generateLocalPlayerIdentity([identities[0]!.displayName], () => 0).displayName, identities[0]!.displayName);
  for (const identity of identities) {
    assert.equal(playerAvatarGender(identity.avatarId), dickensCharacterGender(identity.displayName));
  }
});

test("deterministic portraits match female and male Dickens names", () => {
  assert.equal(dickensCharacterGender("Rose Maylie"), "female");
  assert.match(identityForDickensName("Rose Maylie")!.avatarId, /_female_/);
  assert.equal(dickensCharacterGender("Oliver Twist"), "male");
  assert.match(identityForDickensName("Oliver Twist")!.avatarId, /_male_/);
  for (const character of DICKENS_PLAYER_CHARACTERS) {
    assert.equal(playerAvatarGender(identityForDickensName(character.name)!.avatarId), character.gender, character.name);
  }
});

test("invalid or AI-reserved player identities fail closed", () => {
  assert.throws(() => validateHumanPlayerIdentity({ displayName: "Herbert Pocket", avatarId: PLAYER_AVATAR_IDS[0]!, avatarBackground: "violet" }), /Dickens character/);
  assert.throws(() => validateHumanPlayerIdentity({ displayName: "Oliver Twist", avatarId: "missing", avatarBackground: "violet" }), /portrait/);
});
