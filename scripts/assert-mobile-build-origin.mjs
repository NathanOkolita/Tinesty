import { access, readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const expectedMarker = "tinesty-authoritative-mobile-source-v1";
const markerPath = resolve(repositoryRoot, ".tinesty-authoritative-repository");

const fail = (reason) => {
  throw new Error(`Refusing mobile sync: ${reason}. Expected the authoritative Tinesty repository.`);
};

const marker = (await readFile(markerPath, "utf8").catch(() => "")).trim();
if (marker !== expectedMarker) fail("repository marker is missing or invalid");

const packageJson = JSON.parse(await readFile(resolve(repositoryRoot, "package.json"), "utf8"));
if (packageJson.name !== "tinesty") fail("root package identity is not tinesty");

const requiredFiles = [
  "docs/MASTER_SPECIFICATION.md",
  "docs/design/GAME_LIBRARY.md",
  "docs/design/NAVIGATION.md",
  "apps/web/src/components/AppShell.tsx",
  "apps/web/src/lib/gameLibraryDesign.ts",
  "apps/web/public/tinesty-build-origin.txt",
];
await Promise.all(requiredFiles.map(async (relativePath) => {
  try {
    await access(resolve(repositoryRoot, relativePath));
  } catch {
    fail(`required authority file ${relativePath} is missing`);
  }
}));

const [shell, library, bundledMarker] = await Promise.all([
  readFile(resolve(repositoryRoot, "apps/web/src/components/AppShell.tsx"), "utf8"),
  readFile(resolve(repositoryRoot, "apps/web/src/lib/gameLibraryDesign.ts"), "utf8"),
  readFile(resolve(repositoryRoot, "apps/web/public/tinesty-build-origin.txt"), "utf8"),
]);
if (
  !shell.includes("PRIMARY_NAVIGATION") ||
  !shell.includes("fixed inset-x-0 bottom-0") ||
  !shell.includes("TinestyMark compact") ||
  !shell.includes('aria-label="Back one screen"') ||
  shell.includes("ApprovedLibraryShell") ||
  shell.includes("fixed inset-x-0 top-0")
) {
  fail("approved platform navigation shell is absent");
}
if (!library.includes("two-column-six-game-v1")) fail("approved game-library contract is absent");
if (bundledMarker.trim() !== expectedMarker) fail("bundled build-origin marker is invalid");

console.log(`Verified authoritative Tinesty mobile source: ${repositoryRoot}`);
