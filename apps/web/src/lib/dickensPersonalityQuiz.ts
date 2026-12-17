import {
  DICKENS_PLAYER_CHARACTERS,
  identityForDickensName,
  type DickensCharacter,
  type HumanPlayerIdentity,
  type PlayerGender,
} from "./playerIdentities.ts";

type PersonalityTrait = "compassion" | "boldness" | "imagination" | "ambition" | "sociability";

export type DickensPersonalityOption = Readonly<{
  label: string;
  value: -2 | -1 | 1 | 2;
}>;

export type DickensPersonalityQuestion = Readonly<{
  id: string;
  prompt: string;
  trait: PersonalityTrait;
  options: readonly DickensPersonalityOption[];
}>;

export const DICKENS_PERSONALITY_QUESTIONS: readonly DickensPersonalityQuestion[] = [
  { id: "friend-needs-help", trait: "compassion", prompt: "A friend is having a difficult day. What comes most naturally?", options: [
    { label: "Sit with them and really listen", value: 2 }, { label: "Offer practical help", value: 1 },
    { label: "Give them space to solve it", value: -1 }, { label: "Help only if they ask directly", value: -2 },
  ] },
  { id: "shared-reward", trait: "compassion", prompt: "Your group earns one special reward. What should happen?", options: [
    { label: "Share it so everyone benefits", value: 2 }, { label: "Give it to whoever needs it most", value: 1 },
    { label: "Give it to the top contributor", value: -1 }, { label: "Keep what I earned", value: -2 },
  ] },
  { id: "new-challenge", trait: "boldness", prompt: "An unfamiliar challenge appears with little preparation time. You…", options: [
    { label: "Jump in and learn while doing", value: 2 }, { label: "Take it on after a quick plan", value: 1 },
    { label: "Watch someone else try first", value: -1 }, { label: "Choose the safer familiar option", value: -2 },
  ] },
  { id: "disagreement", trait: "boldness", prompt: "You strongly disagree with the group. What do you do?", options: [
    { label: "State my view clearly and lead", value: 2 }, { label: "Speak up, then seek common ground", value: 1 },
    { label: "Raise it privately afterward", value: -1 }, { label: "Let the group decide without me", value: -2 },
  ] },
  { id: "free-afternoon", trait: "imagination", prompt: "You unexpectedly get a free afternoon. Which sounds best?", options: [
    { label: "Create, write, draw, or invent something", value: 2 }, { label: "Explore somewhere new", value: 1 },
    { label: "Finish a useful project", value: -1 }, { label: "Follow a comfortable routine", value: -2 },
  ] },
  { id: "puzzle", trait: "imagination", prompt: "A puzzle has no obvious answer. Your first instinct is to…", options: [
    { label: "Try an unusual approach", value: 2 }, { label: "Look for a new pattern", value: 1 },
    { label: "Apply a proven method", value: -1 }, { label: "Find exact instructions", value: -2 },
  ] },
  { id: "long-goal", trait: "ambition", prompt: "When you choose a long-term goal, you usually…", options: [
    { label: "Aim for something transformative", value: 2 }, { label: "Set a demanding milestone", value: 1 },
    { label: "Prefer steady, comfortable progress", value: -1 }, { label: "Avoid goals that add pressure", value: -2 },
  ] },
  { id: "competition", trait: "ambition", prompt: "In a friendly competition, what motivates you most?", options: [
    { label: "Winning through my best performance", value: 2 }, { label: "Improving on my previous result", value: 1 },
    { label: "Enjoying the activity together", value: -1 }, { label: "Keeping the experience relaxed", value: -2 },
  ] },
  { id: "gathering", trait: "sociability", prompt: "At a gathering where you know few people, you tend to…", options: [
    { label: "Start conversations around the room", value: 2 }, { label: "Join a small welcoming group", value: 1 },
    { label: "Stay mostly with one familiar person", value: -1 }, { label: "Prefer observing quietly", value: -2 },
  ] },
  { id: "team-role", trait: "sociability", prompt: "Which role feels best on a team?", options: [
    { label: "Connector who keeps everyone involved", value: 2 }, { label: "Active collaborator", value: 1 },
    { label: "Independent specialist", value: -1 }, { label: "Quiet contributor behind the scenes", value: -2 },
  ] },
] as const;

type CharacterProfile = Readonly<{
  name: string;
  gender: PlayerGender;
  traits: Readonly<Record<PersonalityTrait, number>>;
  summary: string;
}>;

const CHARACTER_PROFILES: readonly CharacterProfile[] = [
  { name: "Oliver Twist", gender: "male", traits: { compassion: 3, boldness: 0, imagination: 1, ambition: -1, sociability: 0 }, summary: "hopeful, resilient, and warm-hearted" },
  { name: "Rose Maylie", gender: "female", traits: { compassion: 4, boldness: -1, imagination: 0, ambition: -2, sociability: 2 }, summary: "generous, gracious, and quietly supportive" },
  { name: "Nicholas Nickleby", gender: "male", traits: { compassion: 2, boldness: 4, imagination: 0, ambition: 2, sociability: 2 }, summary: "protective, courageous, and decisive" },
  { name: "David Copperfield", gender: "male", traits: { compassion: 2, boldness: 2, imagination: 4, ambition: 2, sociability: 1 }, summary: "creative, adaptable, and persistent" },
  { name: "John Jarndyce", gender: "male", traits: { compassion: 4, boldness: -2, imagination: 0, ambition: -2, sociability: -1 }, summary: "generous, thoughtful, and peace-seeking" },
  { name: "Amy Dorrit", gender: "female", traits: { compassion: 4, boldness: -2, imagination: 0, ambition: 0, sociability: -3 }, summary: "patient, observant, and deeply caring" },
  { name: "Sydney Carton", gender: "male", traits: { compassion: 2, boldness: 4, imagination: 2, ambition: 0, sociability: -2 }, summary: "independent, daring, and capable of great loyalty" },
  { name: "Pip", gender: "male", traits: { compassion: 0, boldness: 1, imagination: 2, ambition: 4, sociability: 1 }, summary: "aspiring, curious, and eager to grow" },
  { name: "Joe Gargery", gender: "male", traits: { compassion: 4, boldness: -2, imagination: -2, ambition: -3, sociability: 0 }, summary: "loyal, practical, and contented" },
  { name: "Bella Wilfer", gender: "female", traits: { compassion: 1, boldness: 2, imagination: 2, ambition: 4, sociability: 4 }, summary: "spirited, sociable, and determined" },
  { name: "Eugene Wrayburn", gender: "male", traits: { compassion: 0, boldness: 2, imagination: 2, ambition: 0, sociability: 3 }, summary: "witty, independent, and socially confident" },
  { name: "Kate Nickleby", gender: "female", traits: { compassion: 3, boldness: 1, imagination: 0, ambition: 1, sociability: 0 }, summary: "steady, compassionate, and quietly brave" },
] as const;

export type DickensPersonalityResult = Readonly<{
  character: DickensCharacter;
  identity: HumanPlayerIdentity;
  summary: string;
  scores: Readonly<Record<PersonalityTrait, number>>;
}>;

export function matchDickensPersonality(
  answers: readonly number[],
  gender: PlayerGender,
  excludedNames: readonly string[] = [],
): DickensPersonalityResult {
  if (answers.length !== DICKENS_PERSONALITY_QUESTIONS.length
    || answers.some((answer) => !Number.isInteger(answer) || answer < 0 || answer > 3)) {
    throw new Error("Answer all 10 personality questions before matching a character.");
  }
  const scores: Record<PersonalityTrait, number> = {
    compassion: 0, boldness: 0, imagination: 0, ambition: 0, sociability: 0,
  };
  DICKENS_PERSONALITY_QUESTIONS.forEach((question, index) => {
    scores[question.trait] += question.options[answers[index]!]!.value;
  });
  const excluded = new Set(excludedNames);
  const ranked = CHARACTER_PROFILES
    .filter((profile) => profile.gender === gender && !excluded.has(profile.name))
    .map((profile) => ({
      profile,
      distance: (Object.keys(scores) as PersonalityTrait[]).reduce(
        (total, trait) => total + (scores[trait] - profile.traits[trait]) ** 2,
        0,
      ),
    }))
    .sort((left, right) => left.distance - right.distance || left.profile.name.localeCompare(right.profile.name));
  const profile = ranked[0]?.profile ?? (() => {
    const fallback = DICKENS_PLAYER_CHARACTERS.find((character) => character.gender === gender && !excluded.has(character.name));
    return fallback ? { name: fallback.name, gender: fallback.gender, traits: scores, summary: "a distinctive Dickens character with a personality all your own" } : null;
  })();
  if (!profile) throw new Error("No unused personality-match characters are available.");
  const character = DICKENS_PLAYER_CHARACTERS.find(({ name }) => name === profile.name);
  const identity = identityForDickensName(profile.name);
  if (!character || !identity) throw new Error("The personality-match character catalog is invalid.");
  return { character, identity, summary: profile.summary, scores };
}
