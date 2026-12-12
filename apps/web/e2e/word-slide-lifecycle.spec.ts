import { expect, test, type Page } from "@playwright/test";

const BROWSER_GAME_SAVES = "tinesty:browser-game-saves:v1";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("tinesty:splash-seen", "true");
    window.localStorage.setItem("tinesty:reduced-motion:v1", "on");
  });
});

async function waitForWordSlideSave(page: Page, saveIdPrefix: string) {
  await page.waitForFunction(({ key, expectedPrefix }) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return false;
    try {
      const saves = JSON.parse(raw) as Array<{
        id?: unknown;
        gameId?: unknown;
        status?: unknown;
      }>;
      return saves.some((save) => typeof save.id === "string"
        && save.id.startsWith(expectedPrefix)
        && save.gameId === "word-slide"
        && save.status === "active");
    } catch {
      return false;
    }
  }, { key: BROWSER_GAME_SAVES, expectedPrefix: saveIdPrefix });
}

async function expectWordSlideMatch(page: Page, gameName: string, progress: RegExp) {
  await page.goto("/matches.html");
  const match = page.getByRole("link").filter({
    has: page.getByText(gameName, { exact: true }),
  });
  await expect(match).toBeVisible();
  await expect(match).toContainText(progress);
  await expect(match).toContainText("Resume");
  await match.click();
}

const modes = [
  {
    name: "Standard timed",
    route: "/game.html",
    saveIdPrefix: "word-slide-standard:",
    matchName: "Word Slide",
    progress: /Medium · Timed/i,
    resumedUrl: /\/game\/?$/,
    pace: "timed",
  },
  {
    name: "Standard casual",
    route: "/game.html",
    saveIdPrefix: "word-slide-standard:",
    matchName: "Word Slide",
    progress: /Medium · Casual/i,
    resumedUrl: /\/game\/?$/,
    pace: "casual",
  },
  {
    name: "Lightning",
    route: "/game/lightning.html",
    saveIdPrefix: "word-slide-lightning:",
    matchName: "Word Slide — Lightning",
    progress: /Stage 1 of 10/i,
    resumedUrl: /\/game\/lightning\/?$/,
    pace: "timed",
  },
  {
    name: "Waterfall",
    route: "/game/waterfall.html",
    saveIdPrefix: "word-slide-waterfall:",
    matchName: "Word Slide — Waterfall",
    progress: /0 unique words/i,
    resumedUrl: /\/game\/waterfall\/?$/,
    pace: "timed",
  },
] as const;

for (const mode of modes) {
  test(`${mode.name} stops, appears in Matches, and resumes`, async ({ page }) => {
    await page.goto(mode.route);
    if (mode.pace === "casual") {
      await page.getByRole("button", { name: "Casual", exact: true }).click();
    }
    const start = page.getByRole("button", { name: "Start game", exact: true });
    await expect(start).toBeEnabled();
    await start.click();
    await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
    await waitForWordSlideSave(page, mode.saveIdPrefix);

    await page.getByRole("button", { name: "Stop", exact: true }).click();
    await expectWordSlideMatch(page, mode.matchName, mode.progress);
    await expect(page).toHaveURL(mode.resumedUrl);

    const resume = page.getByRole("button", { name: "Resume", exact: true }).first();
    await expect(resume).toBeVisible();
    await resume.click();

    const resumeClock = page.getByRole("button", { name: "Resume", exact: true }).first();
    await expect(resumeClock).toBeVisible();
    await resumeClock.click();
    await expect(page.getByRole("button", { name: "Stop", exact: true })).toBeVisible();
  });
}
