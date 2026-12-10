export const GAME_DICTIONARY_VERSION = "scowl50-wordnet30-v1";

let cachedWords: Promise<Set<string>> | null = null;

export function loadGameWordSet(): Promise<Set<string>> {
  if (!cachedWords) {
    cachedWords = fetch("/dictionary/words.txt")
      .then((response) => {
        if (!response.ok) throw new Error(`Dictionary request failed: ${response.status}`);
        return response.text();
      })
      .then((text) => new Set(text.split(/\r?\n/).filter(Boolean)));
  }
  return cachedWords;
}
