import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { Filter } from "bad-words";

const args = Object.fromEntries(process.argv.slice(2).map((value, index, all) => value.startsWith("--") ? [value.slice(2), all[index + 1]] : null).filter(Boolean));
if (!args.scowl || !args.wordnet) {
  throw new Error("Usage: node scripts/dictionary/build.mjs --scowl /path/to/scowl50.txt --wordnet /path/to/WordNet-3.0/dict");
}

const twoLetterWords = new Set(["ad", "am", "an", "as", "at", "ax", "be", "by", "do", "go", "he", "hi", "if", "in", "is", "it", "me", "my", "no", "of", "oh", "ok", "on", "or", "ox", "so", "to", "up", "us", "we"]);
const reviewedAdditions = new Set(["juke", "zag"]);
const reviewedExclusions = new Set(["ephraim", "enola"]);
const explicitWords = new Set(new Filter().list.map((word) => word.toLowerCase()));
const words = new Set(twoLetterWords);

const add = (raw) => {
  const word = raw.trim().toLowerCase();
  if (!/^[a-z]+$/.test(word) || word.length < 3 || word.length > 11) return;
  if (explicitWords.has(word) || reviewedExclusions.has(word)) return;
  words.add(word);
};

for (const word of (await readFile(args.scowl, "utf8")).split(/\r?\n/)) add(word);

// WordNet is secondary: verbs, adjectives, and adverbs add semantically
// documented words while its proper-name-heavy noun index is deliberately omitted.
for (const file of ["index.verb", "index.adj", "index.adv"]) {
  for (const line of (await readFile(join(args.wordnet, file), "utf8")).split(/\r?\n/)) {
    if (line.startsWith("  ")) continue;
    add(line.split(" ", 1)[0] ?? "");
  }
}
for (const word of reviewedAdditions) add(word);

const output = `${[...words].sort().join("\n")}\n`;
for (const destination of [
  "apps/api/internal/game/words.txt",
  "apps/web/public/dictionary/words.txt",
]) {
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, output);
}
console.log(`Wrote ${words.size.toLocaleString()} words to the shared client/API dictionary.`);
