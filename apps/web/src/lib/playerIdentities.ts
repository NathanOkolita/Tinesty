import catalogSource from "../data/dickens-character-catalog.json" with { type: "json" };
import avatarManifestSource from "../data/player-avatar-manifest.json" with { type: "json" };

type CatalogCharacterSource = Readonly<{
  name: string;
  biography: string;
  reservedForAI: boolean;
  aiOpponentId?: string;
}>;

type CatalogBookSource = Readonly<{
  book: string;
  publication: string;
  characters: readonly CatalogCharacterSource[];
}>;

export type PlayerGender = "female" | "male";

export type DickensCharacter = Readonly<{
  name: string;
  biography: string;
  book: string;
  publication: string;
  gender: PlayerGender;
}>;

// The supplied Dickens catalog predates gender metadata. Keep the classification
// explicit instead of guessing from names or biography pronouns at runtime.
const DICKENS_FEMALE_CHARACTER_NAMES = new Set([
  "Martha Bardell", "Emily Wardle", "Arabella Allen",
  "Nancy", "Rose Maylie", "Mrs. Corney",
  "Kate Nickleby", "Mrs. Nickleby", "Fanny Squeers", "Madeline Bray",
  "Nell Trent", "Sally Brass", "The Marchioness", "Betsy Quilp", "Mrs. Jarley", "Barbara", "Mrs. Garland",
  "Mary Rudge", "Dolly Varden", "Emma Haredale", "Miggs",
  "Ruth Pinch", "Mary Graham", "Charity Pecksniff", "Mercy Pecksniff", "Sairey Gamp", "Betsey Prig",
  "Martha Cratchit", "Belinda Cratchit", "Mrs. Cratchit", "Mrs. Fezziwig", "Belle", "Fan", "Mrs. Dilber",
  "Florence Dombey", "Susan Nipper", "Edith Granger", "Lucretia Tox", "Polly Toodle", "Alice Marwood", "Harriet Carker",
  "Betsey Trotwood", "Clara Peggotty", "Little Em'ly", "Emma Micawber", "Agnes Wickfield", "Dora Spenlow",
  "Esther Summerson", "Ada Clare", "Lady Dedlock", "Caddy Jellyby",
  "Louisa Gradgrind", "Sissy Jupe", "Rachael", "Mrs. Sparsit", "Mrs. Pegler",
  "Amy Dorrit", "Fanny Dorrit", "Flora Finching", "Pet Meagles", "Affery Flintwinch",
  "Lucie Manette", "Thérèse Defarge", "Miss Pross", "The Vengeance",
  "Biddy", "Estella", "Miss Havisham", "Molly",
  "Bella Wilfer", "Lizzie Hexam", "Henrietta Boffin", "Jenny Wren", "Sophronia Lammle",
  "Rosa Bud", "Helena Landless", "Miss Twinkleton",
]);

export function dickensCharacterGender(name: string): PlayerGender {
  return DICKENS_FEMALE_CHARACTER_NAMES.has(name.trim().replace(/\s+/g, " ")) ? "female" : "male";
}

const catalog = catalogSource as Readonly<{
  schemaVersion: number;
  books: readonly CatalogBookSource[];
}>;

export const DICKENS_PLAYER_CHARACTERS: readonly DickensCharacter[] = catalog.books.flatMap((book) =>
  book.characters
    .filter((character) => !character.reservedForAI)
    .map((character) => ({
      name: character.name,
      biography: character.biography,
      book: book.book,
      publication: book.publication,
      gender: dickensCharacterGender(character.name),
    })),
);

export const DICKENS_RESERVED_AI_NAMES = catalog.books.flatMap((book) =>
  book.characters.filter((character) => character.reservedForAI).map((character) => character.name),
);

type AvatarManifestEntry = Readonly<{ id: string; gender: PlayerGender; fullBody: string }>;
const avatarManifest = avatarManifestSource.avatars as readonly AvatarManifestEntry[];

export const PLAYER_AVATAR_IDS = avatarManifest.map(({ id }) => id) as readonly string[];
export type PlayerAvatarId = string;

export function playerAvatarGender(avatarId: string): PlayerGender | null {
  return avatarManifest.find(({ id }) => id === avatarId)?.gender ?? null;
}

export function playerAvatarIdsForGender(gender: PlayerGender): readonly PlayerAvatarId[] {
  return avatarManifest.filter((avatar) => avatar.gender === gender).map(({ id }) => id);
}

export function playerAvatarFullBodyPath(avatarId: string): string | null {
  const entry = avatarManifest.find(({ id }) => id === avatarId);
  return entry ? `/avatars/${entry.fullBody}` : null;
}

export function dickensCharacterForName(displayName: string): DickensCharacter | null {
  const normalized = displayName.trim().replace(/\s+/g, " ");
  return DICKENS_PLAYER_CHARACTERS.find(({ name }) => name === normalized) ?? null;
}

export const PLAYER_AVATAR_BACKGROUNDS = [
  { id: "violet", color: "#6d28d9" },
  { id: "indigo", color: "#4338ca" },
  { id: "blue", color: "#0369a1" },
  { id: "teal", color: "#0f766e" },
  { id: "green", color: "#15803d" },
  { id: "amber", color: "#b45309" },
  { id: "orange", color: "#c2410c" },
  { id: "rose", color: "#be123c" },
  { id: "plum", color: "#86198f" },
  { id: "slate", color: "#475569" },
] as const;

export type PlayerAvatarBackgroundId = (typeof PLAYER_AVATAR_BACKGROUNDS)[number]["id"];

export type HumanPlayerIdentity = Readonly<{
  displayName: string;
  avatarId: PlayerAvatarId;
  avatarBackground: PlayerAvatarBackgroundId;
}>;

function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)));
}

function stableIndex(value: string, length: number): number {
  let hash = 0x811c9dc5;
  for (const character of value) hash = Math.imul(hash ^ character.charCodeAt(0), 0x01000193);
  return (hash >>> 0) % length;
}

export function isDickensPlayerName(value: string): boolean {
  const normalized = value.trim().replace(/\s+/g, " ");
  return DICKENS_PLAYER_CHARACTERS.some(({ name }) => name === normalized);
}

export function isPlayerAvatarId(value: string): value is PlayerAvatarId {
  return PLAYER_AVATAR_IDS.includes(value);
}

export function isPlayerAvatarBackground(value: string): value is PlayerAvatarBackgroundId {
  return PLAYER_AVATAR_BACKGROUNDS.some(({ id }) => id === value);
}

export function playerAvatarBackgroundColor(id: PlayerAvatarBackgroundId): string {
  return PLAYER_AVATAR_BACKGROUNDS.find((background) => background.id === id)?.color
    ?? PLAYER_AVATAR_BACKGROUNDS[0].color;
}

export function validateHumanPlayerIdentity(identity: HumanPlayerIdentity): HumanPlayerIdentity {
  const displayName = identity.displayName.trim().replace(/\s+/g, " ");
  if (!isDickensPlayerName(displayName)) throw new Error("Choose a Dickens character available to players.");
  if (!isPlayerAvatarId(identity.avatarId)) throw new Error("Choose a valid Tinesty player portrait.");
  if (!isPlayerAvatarBackground(identity.avatarBackground)) throw new Error("Choose a valid portrait background.");
  return { ...identity, displayName };
}

export function identityForDickensName(displayName: string): HumanPlayerIdentity | null {
  const normalized = displayName.trim().replace(/\s+/g, " ");
  if (!isDickensPlayerName(normalized)) return null;
  const avatarIds = playerAvatarIdsForGender(dickensCharacterGender(normalized));
  return {
    displayName: normalized,
    avatarId: avatarIds[stableIndex(normalized, avatarIds.length)]!,
    avatarBackground: PLAYER_AVATAR_BACKGROUNDS[stableIndex(`${normalized}:background`, PLAYER_AVATAR_BACKGROUNDS.length)]!.id,
  };
}

export function generatePlayerIdentities(
  count: number,
  random: () => number = Math.random,
  excludedNames: readonly string[] = [],
): HumanPlayerIdentity[] {
  if (!Number.isInteger(count) || count < 1 || count > DICKENS_PLAYER_CHARACTERS.length - excludedNames.length) {
    throw new Error("The requested number of Dickens player identities is unavailable.");
  }
  const excluded = new Set(excludedNames);
  const available = DICKENS_PLAYER_CHARACTERS.filter(({ name }) => !excluded.has(name));
  const result: HumanPlayerIdentity[] = [];
  while (result.length < count) {
    const character = available.splice(randomIndex(available.length, random), 1)[0]!;
    const avatarIds = playerAvatarIdsForGender(character.gender);
    result.push({
      displayName: character.name,
      avatarId: avatarIds[randomIndex(avatarIds.length, random)]!,
      avatarBackground: PLAYER_AVATAR_BACKGROUNDS[randomIndex(PLAYER_AVATAR_BACKGROUNDS.length, random)]!.id,
    });
  }
  return result;
}

export function generatePlayerNames(count: number, random: () => number = Math.random): string[] {
  return generatePlayerIdentities(count, random).map(({ displayName }) => displayName);
}

export function generateLocalPlayerIdentity(
  existingNames: readonly string[] = [],
  random: () => number = Math.random,
): HumanPlayerIdentity {
  return generatePlayerIdentities(1, random, existingNames)[0]!;
}

export function playerIdentityFromName(value: string): HumanPlayerIdentity | null {
  return identityForDickensName(value);
}

export function identitiesForPlayerNames(
  names: readonly string[],
  savedProfiles: readonly HumanPlayerIdentity[] = [],
): HumanPlayerIdentity[] {
  return names.map((name) => {
    const saved = savedProfiles.find(({ displayName }) => displayName === name);
    return validateHumanPlayerIdentity(saved ?? identityForDickensName(name) ?? {
      displayName: name,
      avatarId: "",
      avatarBackground: "violet",
    });
  });
}
