import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const componentSources = [
  "../components/LetterGrid.tsx",
  "../components/LightningGrid.tsx",
  "../components/WaterfallGrid.tsx",
  "../components/InvestmentDynastySetup.tsx",
  "../components/HighRollerGame.tsx",
  "../components/RunDownGame.tsx",
  "../components/FrustrationGame.tsx",
] as const;

test("every physical in-game tile surface uses the shared raised treatment", async () => {
  for (const relativePath of componentSources) {
    const source = await readFile(new URL(relativePath, import.meta.url), "utf8");
    assert.match(source, /tinesty-raised-tile/, relativePath);
    assert.match(source, /tinesty-tile-button/, relativePath);
  }

  const transport = await readFile(new URL("../components/TransportFoundation.tsx", import.meta.url), "utf8");
  assert.match(transport, /tinesty-raised-tile[^"]*route tiles|tinesty-raised-tile[\s\S]{0,240}route tiles/);
});

test("the shared tile treatment distinguishes selection from ordinary depth", async () => {
  const source = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(source, /\.tinesty-raised-tile\s*\{/);
  assert.match(source, /--tinesty-tile-depth:\s*clamp\(7px, 1\.8vw, 12px\)/);
  assert.match(source, /calc\(var\(--tinesty-tile-depth\) \* -1\)/);
  assert.match(source, /\.tinesty-tile-button\[data-selected="true"\]\s*\{/);
  assert.match(source, /outline:\s*4px solid #34d399/);
});

test("the app shell uses one bottom navigation contract on every screen", async () => {
  const source = await readFile(new URL("../components/AppShell.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /ApprovedLibraryShell/);
  assert.doesNotMatch(source, /fixed inset-x-0 top-0/);
  assert.match(source, /fixed inset-x-0 bottom-0/);
  assert.match(source, /PRIMARY_NAVIGATION\.map/);
  assert.match(source, /TinestyMark compact/);
  assert.match(source, /aria-label="Back one screen"/);
  assert.match(source, /ApiStatus variant="dot"/);
});

test("fixed gameplay surfaces reserve the persistent bottom navigation", async () => {
  const globalStyles = await readFile(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.match(globalStyles, /--tinesty-navigation-offset:/);
  assert.match(globalStyles, /\.tinesty-above-navigation\s*\{/);

  for (const relativePath of [
    "../components/LetterGrid.tsx",
    "../components/LightningGrid.tsx",
    "../components/WaterfallGrid.tsx",
  ]) {
    const source = await readFile(new URL(relativePath, import.meta.url), "utf8");
    assert.match(source, /var\(--tinesty-navigation-offset\)/, relativePath);
  }

  const transport = await readFile(new URL("../components/TransportFoundation.tsx", import.meta.url), "utf8");
  assert.match(transport, /tinesty-above-navigation/);
});
