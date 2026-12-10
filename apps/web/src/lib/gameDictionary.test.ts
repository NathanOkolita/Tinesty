import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Filter } from "bad-words";

const clientDictionary = new URL("../../public/dictionary/words.txt", import.meta.url);
const apiDictionary = new URL("../../../api/internal/game/words.txt", import.meta.url);

test("client and API use identical dictionary bytes", async () => {
  const [client, api] = await Promise.all([
    readFile(clientDictionary, "utf8"),
    readFile(apiDictionary, "utf8"),
  ]);
  assert.equal(client, api);
});

test("shared dictionary accepts reviewed standard words and rejects proper names", async () => {
  const words = new Set((await readFile(clientDictionary, "utf8")).split(/\r?\n/));
  for (const word of ["toner", "moat", "salute", "thrill", "sine", "juke", "zag"]) {
    assert.equal(words.has(word), true, `expected ${word} to be accepted`);
  }
  for (const word of ["ephraim", "enola"]) {
    assert.equal(words.has(word), false, `expected ${word} to be rejected`);
  }
});

test("shared dictionary excludes the maintained explicit-word list", async () => {
  const words = new Set((await readFile(clientDictionary, "utf8")).split(/\r?\n/));
  for (const word of new Filter().list) assert.equal(words.has(word.toLowerCase()), false);
});
