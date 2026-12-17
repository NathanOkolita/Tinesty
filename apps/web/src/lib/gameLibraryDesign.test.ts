import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { APPROVED_GAME_LIBRARY, APPROVED_GAME_LIBRARY_LAYOUT } from "./gameLibraryDesign.ts";

test("the approved library remains one two-column six-game composition", () => {
  assert.equal(APPROVED_GAME_LIBRARY_LAYOUT, "two-column-six-game-v1");
  assert.deepEqual(APPROVED_GAME_LIBRARY.map(({ id }) => id), [
    "word-slide", "investment-dynasty", "high-roller",
    "transport-tinesty", "run-down", "frustration",
  ]);
  assert.equal(new Set(APPROVED_GAME_LIBRARY.map(({ imageSrc }) => imageSrc)).size, 6);
});

test("the newly approved library artwork remains byte-for-byte unchanged", async () => {
  const approvedAssets = [
    ["busted.png", "8f2a8d3e91c09d2c08ce478ca4d3179dbd0d8807f90ae7149abab56ef641dfc9"],
    ["transport-tinesty.png", "632f6c8eb4f438e361ec36b1a0e55bda7b74dbf490ed00ba66aed23d5d924d7d"],
    ["run-down-v2.png", "6889429fdd4e0cf0ba89ab2db439d1705504b998c3f421c0ecf5e35ab1ebb1c6"],
  ] as const;

  for (const [fileName, expectedDigest] of approvedAssets) {
    const contents = await readFile(new URL(`../../public/game-library/${fileName}`, import.meta.url));
    assert.equal(createHash("sha256").update(contents).digest("hex"), expectedDigest, fileName);
  }
});

test("the Run Down card keeps its edge-heavy artwork centered and fully visible", async () => {
  const source = await readFile(new URL("../components/ApprovedGameLibraryArtwork.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /translate-/);
  assert.match(source, /object-contain/);
});

test("the library puts game help on each card and player context below the games", async () => {
  const source = await readFile(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, />Choose a game</);
  assert.doesNotMatch(source, />Rules</);
  assert.match(source, /aria-label={`Rules and information for \$\{game\.name\}`}/);
  assert.match(source, /href={`\/rules#\$\{game\.id\}`}/);
  assert.ok(source.indexOf("games.map") < source.indexOf("<GameLibraryOverview />"));
});
