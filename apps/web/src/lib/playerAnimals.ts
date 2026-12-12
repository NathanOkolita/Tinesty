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

export function generateLocalPlayerName(
  existingNames: readonly string[] = [],
  random: () => number = Math.random,
): string {
  const used = new Set(existingNames.map((name) => name.trim().toLocaleLowerCase()));
  const available = PLAYER_ANIMAL_NAMES.filter((animal) => !used.has(animal.toLocaleLowerCase()));
  if (available.length > 0) return available[randomIndex(available.length, random)]!;

  const animal = PLAYER_ANIMAL_NAMES[randomIndex(PLAYER_ANIMAL_NAMES.length, random)]!;
  let suffix = 2;
  while (used.has(`${animal} ${suffix}`.toLocaleLowerCase())) suffix += 1;
  return `${animal} ${suffix}`;
}
