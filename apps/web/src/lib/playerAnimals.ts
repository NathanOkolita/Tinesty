/**
 * Transitional import surface for untouched callers and recovery code.
 * Human identity is Dickens-based; no animal identity behavior remains.
 */
export {
  DICKENS_PLAYER_CHARACTERS,
  PLAYER_AVATAR_IDS as PLAYER_ANIMAL_NAMES,
  generateLocalPlayerIdentity,
  generatePlayerIdentities,
  generatePlayerNames,
  identityForDickensName,
  playerIdentityFromName,
  type HumanPlayerIdentity,
  type PlayerAvatarId as PlayerAnimalName,
} from "./playerIdentities.ts";
