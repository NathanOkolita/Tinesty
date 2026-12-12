export const PLAYER_ANIMAL_NAMES = [
  "Badger",
  "Bear",
  "Bison",
  "Bobcat",
  "Coyote",
  "Deer",
  "Eagle",
  "Falcon",
  "Fox",
  "Hawk",
  "Lynx",
  "Moose",
  "Otter",
  "Owl",
  "Panther",
  "Rabbit",
  "Raccoon",
  "Raven",
  "Seal",
  "Tiger",
  "Turtle",
  "Wolf",
] as const;

export type PlayerAnimalName = (typeof PLAYER_ANIMAL_NAMES)[number];

export const PLAYER_NAME_ADJECTIVES = [
  "Brave",
  "Bright",
  "Calm",
  "Clever",
  "Curious",
  "Daring",
  "Eager",
  "Friendly",
  "Gentle",
  "Happy",
  "Jolly",
  "Kind",
  "Lively",
  "Lucky",
  "Merry",
  "Nimble",
  "Playful",
  "Proud",
  "Quick",
  "Quiet",
  "Shiny",
  "Swift",
  "Wise",
  "Witty",
] as const;

export type PlayerNameAdjective = (typeof PLAYER_NAME_ADJECTIVES)[number];

export const PLAYER_ANIMAL_AVATARS: Record<PlayerAnimalName, string> = {
  Badger: "🦡",
  Bear: "🐻",
  Bison: "🦬",
  Bobcat: "🐈",
  Coyote: "🐺",
  Deer: "🦌",
  Eagle: "🦅",
  Falcon: "🦅",
  Fox: "🦊",
  Hawk: "🦅",
  Lynx: "🐈",
  Moose: "🫎",
  Otter: "🦦",
  Owl: "🦉",
  Panther: "🐈‍⬛",
  Rabbit: "🐇",
  Raccoon: "🦝",
  Raven: "🐦‍⬛",
  Seal: "🦭",
  Tiger: "🐯",
  Turtle: "🐢",
  Wolf: "🐺",
};

function randomIndex(length: number, random: () => number): number {
  return Math.min(length - 1, Math.max(0, Math.floor(random() * length)));
}

export function generatePlayerAnimals(
  count: number,
  random: () => number = Math.random,
): PlayerAnimalName[] {
  if (!Number.isInteger(count) || count < 1 || count > PLAYER_ANIMAL_NAMES.length) {
    throw new Error(`Player avatar count must be between 1 and ${PLAYER_ANIMAL_NAMES.length}.`);
  }
  const available = [...PLAYER_ANIMAL_NAMES];
  const generated: PlayerAnimalName[] = [];
  while (generated.length < count) {
    const index = randomIndex(available.length, random);
    generated.push(available.splice(index, 1)[0]!);
  }
  return generated;
}

export type GeneratedPlayerIdentity = {
  displayName: string;
  avatarId: PlayerAnimalName;
};

export function playerIdentityFromName(value: string): GeneratedPlayerIdentity | null {
  const normalized = value.trim().replace(/\s+/g, " ");
  const [adjective, animal, ...extra] = normalized.split(" ");
  if (extra.length > 0
    || !(PLAYER_NAME_ADJECTIVES as readonly string[]).includes(adjective ?? "")
    || !(PLAYER_ANIMAL_NAMES as readonly string[]).includes(animal ?? "")) return null;
  return { displayName: `${adjective} ${animal}`, avatarId: animal as PlayerAnimalName };
}

export function generatedPlayerName(
  avatarId: PlayerAnimalName,
  random: () => number = Math.random,
): string {
  return `${PLAYER_NAME_ADJECTIVES[randomIndex(PLAYER_NAME_ADJECTIVES.length, random)]!} ${avatarId}`;
}

export function generatePlayerNames(
  count: number,
  random: () => number = Math.random,
): string[] {
  return generatePlayerAnimals(count, random).map((animal) => generatedPlayerName(animal, random));
}

export function changeGeneratedPlayerName(
  currentName: string,
  existingNames: readonly string[],
  random: () => number = Math.random,
): string {
  const identity = playerIdentityFromName(currentName);
  const avatarId = identity?.avatarId ?? generatePlayerAnimals(1, random)[0]!;
  const used = new Set(existingNames.filter((name) => name !== currentName));
  const available = PLAYER_NAME_ADJECTIVES
    .map((adjective) => `${adjective} ${avatarId}`)
    .filter((name) => name !== currentName && !used.has(name));
  return available.length > 0
    ? available[randomIndex(available.length, random)]!
    : generatedPlayerName(avatarId, random);
}

export function changePlayerAvatar(
  currentName: string,
  avatarId: PlayerAnimalName,
): string {
  const adjective = playerIdentityFromName(currentName)?.displayName.split(" ")[0]
    ?? PLAYER_NAME_ADJECTIVES[0];
  return `${adjective} ${avatarId}`;
}

export function generateLocalPlayerName(
  existingNames: readonly string[] = [],
  random: () => number = Math.random,
): string {
  const identities = existingNames
    .map(playerIdentityFromName)
    .filter((identity): identity is GeneratedPlayerIdentity => identity !== null);
  const usedNames = new Set(identities.map(({ displayName }) => displayName));
  const usedAnimals = new Set(identities.map(({ avatarId }) => avatarId));
  const availableAnimals = PLAYER_ANIMAL_NAMES.filter((animal) => !usedAnimals.has(animal));
  if (availableAnimals.length === 0) {
    throw new Error(`Tinesty supports up to ${PLAYER_ANIMAL_NAMES.length} saved local players.`);
  }
  const animal = availableAnimals[randomIndex(availableAnimals.length, random)]!;
  const availableNames = PLAYER_NAME_ADJECTIVES
    .map((adjective) => `${adjective} ${animal}`)
    .filter((name) => !usedNames.has(name));
  return availableNames[randomIndex(availableNames.length, random)]!;
}
