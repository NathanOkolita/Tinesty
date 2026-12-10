import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";

const args = Object.fromEntries(process.argv.slice(2).map((value, index, all) => value.startsWith("--") ? [value.slice(2), all[index + 1]] : null).filter(Boolean));
if (!args.wordnet) throw new Error("Usage: node scripts/dictionary/build-definitions.mjs --wordnet /path/to/WordNet-3.0/dict");

const allowed = new Set((await readFile("apps/web/public/dictionary/words.txt", "utf8")).trim().split(/\r?\n/));
const definitions = {};

for (const part of ["noun", "verb", "adj", "adv"]) {
  const glosses = new Map();
  for (const line of (await readFile(join(args.wordnet, `data.${part}`), "utf8")).split(/\r?\n/)) {
    if (!/^\d{8} /.test(line)) continue;
    const separator = line.indexOf("|");
    if (separator < 0) continue;
    const gloss = line.slice(separator + 1).trim().replace(/\s+/g, " ");
    if (gloss) glosses.set(line.slice(0, 8), gloss);
  }
  for (const line of (await readFile(join(args.wordnet, `index.${part}`), "utf8")).split(/\r?\n/)) {
    if (line.startsWith(" ") || !line) continue;
    const fields = line.trim().split(/\s+/);
    const word = fields[0]?.replaceAll("_", "-").toLowerCase();
    if (!word || !allowed.has(word) || definitions[word]) continue;
    const pointerCount = Number(fields[3]);
    const firstOffset = fields[6 + pointerCount];
    const gloss = firstOffset ? glosses.get(firstOffset) : undefined;
    if (gloss) definitions[word] = gloss;
  }
}

const destination = "apps/web/public/dictionary/definitions.json";
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, JSON.stringify(definitions));
console.log(`Wrote ${Object.keys(definitions).length.toLocaleString()} WordNet definitions.`);
