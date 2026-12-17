import { expect, test, type Page } from "@playwright/test";

const BROWSER_GAME_SAVES = "tinesty:browser-game-saves:v1";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    window.sessionStorage.setItem("tinesty:splash-seen", "true");
    window.localStorage.setItem("tinesty:reduced-motion:v1", "on");
    window.localStorage.setItem("tinesty:ai-animation-speed:v1", "instant");
    window.localStorage.setItem("tinesty:investment-dynasty:guided-intro-seen:v1", "true");
  });
});

async function chooseTwoHumans(page: Page) {
  await page.getByRole("group", { name: "Human players" }).getByRole("button", { name: "2", exact: true }).click();
}

async function chooseOneHuman(page: Page) {
  await page.getByRole("group", { name: "Human players" }).getByRole("button", { name: "1", exact: true }).click();
}

async function acknowledgeHandoffIfPresent(page: Page) {
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) {
    await dialog.getByRole("button", { name: /^I'm / }).click();
  }
}

async function skipTransportTutorialIfPresent(page: Page) {
  const skip = page.getByRole("button", { name: "Skip tutorial", exact: true });
  if (await skip.isVisible().catch(() => false)) await skip.click();
}

async function waitForSavedGame(page: Page, gameId: string) {
  await page.waitForFunction(({ key, expectedGameId }) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return false;
    try {
      const saves = JSON.parse(raw) as Array<{ gameId?: unknown; status?: unknown }>;
      return saves.some((save) => save.gameId === expectedGameId && save.status === "active");
    } catch {
      return false;
    }
  }, { key: BROWSER_GAME_SAVES, expectedGameId: gameId });
}

async function leaveAndAccept(page: Page, buttonName: "Leave game" | "Leave setup" | "Leave playtest" | "Leave") {
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: buttonName, exact: true }).click();
}

async function revealInvestmentLeaveButton(page: Page) {
  const leave = page.getByRole("button", { name: "Leave game", exact: true });
  if (!await leave.isVisible().catch(() => false)) {
    await page.getByText("Game details", { exact: true }).click();
  }
  await expect(leave).toBeVisible();
}

async function expectLocalMatch(page: Page, gameName: string, progress: RegExp) {
  await page.goto("/matches.html");
  const match = page.getByRole("link", { name: new RegExp(gameName) });
  await expect(match).toBeVisible();
  await expect(match).toContainText(progress);
  await expect(match).toContainText("Resume");
}

test("Busted starts, leaves safely, and resumes its committed session", async ({ page }) => {
  await page.goto("/games/high-roller.html");
  await chooseTwoHumans(page);
  await page.getByRole("button", { name: "Create offline game" }).click();
  await expect(page.getByRole("button", { name: "Leave game", exact: true })).toBeVisible();
  await waitForSavedGame(page, "high-roller");

  await leaveAndAccept(page, "Leave game");
  await expectLocalMatch(page, "Busted", /Turn 1 · normal/i);
  await page.goto("/games/high-roller.html");
  const resume = page.getByRole("button", { name: /^Resume turn / });
  await expect(resume).toBeVisible();
  await resume.click();
  await expect(page.getByRole("button", { name: "Leave game", exact: true })).toBeVisible();
});

test("Investment Tinesty starts, protects a pass-around turn, leaves, and resumes", async ({ page }) => {
  await page.goto("/games/investment-dynasty.html");
  await chooseTwoHumans(page);
  await page.getByRole("button", { name: "Create offline setup" }).click();
  await acknowledgeHandoffIfPresent(page);
  await revealInvestmentLeaveButton(page);
  await waitForSavedGame(page, "investment-dynasty");

  await leaveAndAccept(page, "Leave game");
  await expectLocalMatch(page, "Investment Tinesty", /Turn 1/i);
  await page.goto("/games/investment-dynasty.html");
  const resume = page.getByRole("button", { name: /^Resume turn / });
  await expect(resume).toBeVisible();
  await resume.click();
  await acknowledgeHandoffIfPresent(page);
  await revealInvestmentLeaveButton(page);
});

test("Run Down starts private setup, leaves without loss, and resumes", async ({ page }) => {
  await page.goto("/games/run-down.html");
  await chooseTwoHumans(page);
  await page.getByRole("button", { name: "Start local game" }).click();
  await acknowledgeHandoffIfPresent(page);
  await expect(page.getByRole("button", { name: "Leave setup", exact: true })).toBeVisible();
  await waitForSavedGame(page, "run-down");

  await leaveAndAccept(page, "Leave setup");
  await expectLocalMatch(page, "Run Down", /Turn 1/i);
  await page.goto("/games/run-down.html");
  const resume = page.getByRole("button", { name: /^Resume turn / });
  await expect(resume).toBeVisible();
  await resume.click();
  await acknowledgeHandoffIfPresent(page);
  await expect(page.getByRole("button", { name: "Leave setup", exact: true })).toBeVisible();
});

test("Frustration starts, protects the active hand, leaves, and resumes", async ({ page }) => {
  await page.goto("/games/frustration.html");
  await chooseTwoHumans(page);
  await page.getByRole("button", { name: "Start local game" }).click();
  await acknowledgeHandoffIfPresent(page);
  await expect(page.getByRole("button", { name: "Leave game", exact: true })).toBeVisible();
  await waitForSavedGame(page, "frustration");

  await leaveAndAccept(page, "Leave game");
  await expectLocalMatch(page, "Frustration", /Round 1 · Turn 1/i);
  await page.goto("/games/frustration.html");
  const resume = page.getByRole("button", { name: /^Resume round / });
  await expect(resume).toBeVisible();
  await resume.click();
  await acknowledgeHandoffIfPresent(page);
  await expect(page.getByRole("button", { name: "Leave game", exact: true })).toBeVisible();
});

test("Transport Tinesty starts an approved map session, returns to setup, and resumes", async ({ page }) => {
  await page.goto("/games/transport-tinesty.html");
  await chooseTwoHumans(page);
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await skipTransportTutorialIfPresent(page);
  await acknowledgeHandoffIfPresent(page);
  await expect(page.getByText("Starting village 1 of 2", { exact: true }).first()).toBeVisible();
  const viewport = page.getByRole("region", { name: "Transport board viewport" });
  await expect(viewport).toBeVisible();
  await page.getByRole("button", { name: "Zoom Transport board in", exact: true }).click();
  await expect(viewport.getByText("150%", { exact: true })).toBeVisible();
  await viewport.getByRole("button", { name: "Fit board", exact: true }).click();
  await expect(viewport.getByText("100%", { exact: true })).toBeVisible();
  await waitForSavedGame(page, "transport-tinesty");

  await leaveAndAccept(page, "Leave");
  await expectLocalMatch(page, "Transport Tinesty", /Village 1 of 2/i);
  await page.goto("/games/transport-tinesty.html");
  const resume = page.getByRole("button", { name: /^Resume village 1 of 2$/ });
  await expect(resume).toBeVisible();
  await resume.click();
  await acknowledgeHandoffIfPresent(page);
  await expect(page.getByText("Starting village 1 of 2", { exact: true }).first()).toBeVisible();
});

test("Transport Merchant setup reaches its private material bank", async ({ page }) => {
  await page.goto("/games/transport-tinesty.html");
  await chooseTwoHumans(page);
  await expect(page.getByText("Current standings use the selected scoring rule.", { exact: false })).toBeVisible();
  await expect(page.getByText("Automated map audit: every town is reachable", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: /merchant current preview/i }).click();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await skipTransportTutorialIfPresent(page);
  await acknowledgeHandoffIfPresent(page);
  const phaseOneMap = page.locator('[aria-label$="Phase 1 map"]');
  await phaseOneMap.locator("button:not([disabled])").first().click();
  await acknowledgeHandoffIfPresent(page);
  await expect(phaseOneMap.getByRole("button", { name: /selected by player [12], (solid|forward stripes) pattern/ })).toBeVisible();
  await phaseOneMap.locator("button:not([disabled])").first().click();
  await acknowledgeHandoffIfPresent(page);
  await expect(phaseOneMap.getByRole("button", { name: /selected by player 1, solid pattern/ })).toBeVisible();
  await expect(phaseOneMap.getByRole("button", { name: /selected by player 2, forward stripes pattern/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Center", exact: true })).toBeVisible();
  await page.getByLabel("Board view", { exact: true }).selectOption("resources");
  await expect(page.getByText("W wood · S stone · I iron · F food", { exact: true })).toBeVisible();
  await page.getByLabel("Board view", { exact: true }).selectOption("ownership");

  await page.getByText("More actions", { exact: true }).click();
  await page.getByText("Materials (0/24)", { exact: true }).click();
  await page.getByRole("button", { name: "Buy one wood", exact: true }).click();
  await expect(page.getByText("wood · 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /^Place road at/ }).first().click();
  await page.getByRole("button", { name: /^Inspect road owned by/ }).click();
  await expect(page.getByRole("region", { name: "Selected route details" })).toContainText(/→ unfinished · 1 road tile · unfinished/);
  await page.getByRole("button", { name: "Close route details", exact: true }).click();
  await page.getByRole("button", { name: "Buy one stone", exact: true }).click();
  await page.getByRole("button", { name: "Buy one stone", exact: true }).click();
  await page.getByRole("button", { name: "Buy one iron", exact: true }).click();
  await page.getByRole("button", { name: "Buy one iron", exact: true }).click();
  await page.getByRole("button", { name: "Rail", exact: true }).click();
  await page.getByRole("button", { name: /^Place rail at/ }).first().click();
  await page.getByRole("button", { name: /^Inspect rail owned by/ }).click();
  await expect(page.getByRole("region", { name: "Selected route details" })).toContainText(/→ unfinished · 1 rail tile · unfinished/);
  await page.getByRole("button", { name: "Close route details", exact: true }).click();
  await page.getByText("Game details", { exact: true }).click();
  await expect(page.getByText(/→ unfinished · 1 road tile · unfinished/)).toBeVisible();
  await page.getByRole("button", { name: "End turn", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Review .* turn/ })).toBeVisible();
  await expect(page.getByText("Projected next-turn net income", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Return to board", exact: true }).click();
});

test("Transport Merchant draws one private irreversible action card", async ({ page }) => {
  await page.goto("/games/transport-tinesty.html");
  await chooseTwoHumans(page);
  await page.getByRole("button", { name: /merchant current preview/i }).click();
  await page.getByRole("button", { name: "Start game", exact: true }).click();
  await skipTransportTutorialIfPresent(page);
  await acknowledgeHandoffIfPresent(page);
  const phaseOneMap = page.locator('[aria-label$="Phase 1 map"]');
  await phaseOneMap.locator("button:not([disabled])").first().click();
  await acknowledgeHandoffIfPresent(page);
  await phaseOneMap.locator("button:not([disabled])").first().click();
  await acknowledgeHandoffIfPresent(page);

  await page.getByText("More actions", { exact: true }).click();
  await page.getByText("Private action cards (0/3)", { exact: true }).click();
  const draw = page.getByRole("button", { name: "Draw action card · 45 remaining", exact: true });
  await draw.click();
  await expect(page.getByText(/drawn turn 1 · available next turn/i)).toBeVisible();
  await expect(page.getByRole("button", { name: "Draw action card · 44 remaining", exact: true })).toBeDisabled();
});

const singleHumanGames = [
  {
    name: "Busted",
    path: "/games/high-roller.html",
    start: "Create offline game",
    ready: "Leave game",
  },
  {
    name: "Investment Tinesty",
    path: "/games/investment-dynasty.html",
    start: "Create offline setup",
    ready: "Leave game",
  },
  {
    name: "Run Down",
    path: "/games/run-down.html",
    start: "Start local game",
    ready: "Leave setup",
  },
  {
    name: "Frustration",
    path: "/games/frustration.html",
    start: "Start local game",
    ready: "Leave game",
  },
] as const;

for (const game of singleHumanGames) {
  test(`${game.name} starts immediately for one human`, async ({ page }) => {
    await page.goto(game.path);
    await chooseOneHuman(page);
    await page.getByRole("button", { name: game.start, exact: true }).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    if (game.name === "Investment Tinesty") {
      await revealInvestmentLeaveButton(page);
    } else {
      await expect(page.getByRole("button", { name: game.ready, exact: true })).toBeVisible();
    }
  });
}

test("Run Down Play now advances the visible computer action", async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem("tinesty:ai-animation-speed:v1", "1");
    Math.random = () => 0.99;
  });
  await page.goto("/games/run-down.html");
  await chooseOneHuman(page);
  await page.getByRole("button", { name: "Start local game", exact: true }).click();

  const setup = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Choose three face-up tiles" }),
  });
  const setupTiles = setup.getByRole("button").filter({ hasNotText: "Confirm these three" });
  await setupTiles.nth(0).click();
  await setupTiles.nth(1).click();
  await setupTiles.nth(2).click();
  await setup.getByRole("button", { name: "Confirm these three" }).click();

  const playNow = page.getByRole("button", { name: "Play now", exact: true });
  await expect(playNow).toBeVisible();
  await playNow.click();
  await expect(page.getByText("Turn history (1)", { exact: true })).toBeVisible();
});

test("Back returns from every local game to the library without reopening splash", async ({ page }) => {
  const games = [
    { name: "Word Slide", path: "/game" },
    { name: "Busted", path: "/games/high-roller" },
    { name: "Investment Tinesty", path: "/games/investment-dynasty" },
    { name: "Run Down", path: "/games/run-down" },
    { name: "Frustration", path: "/games/frustration" },
    { name: "Transport Tinesty", path: "/games/transport-tinesty" },
  ] as const;

  await page.goto("/");
  for (const game of games) {
    await page.getByRole("link", { name: new RegExp(game.name) }).first().click();
    await expect(page).toHaveURL(new RegExp(`${game.path}/?$`));
    await expect(page.getByRole("button", { name: "Back one screen" })).toBeVisible();
    await expect(page.locator(".splash-screen")).toHaveCount(0);

    await page.getByRole("button", { name: "Back one screen" }).click();
    await expect(page.getByRole("region", { name: "Games" })).toBeVisible();
    await expect(page.locator(".splash-screen")).toHaveCount(0);
  }
});

test("Back returns from Word Slide submodes to Standard without reopening splash", async ({ page }) => {
  for (const mode of [
    { name: "Lightning", path: "/game/lightning" },
    { name: "Waterfall", path: "/game/waterfall" },
  ] as const) {
    await page.goto("/game.html");
    await page.getByRole("link", { name: mode.name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${mode.path}/?(?:\\?[^#]*)?$`));
    await expect(page.locator(".splash-screen")).toHaveCount(0);

    await page.getByRole("button", { name: "Back one screen" }).click();
    await expect(page).toHaveURL(/\/game(?:\.html|\/?)$/);
    await expect(page.getByRole("group", { name: "Challenge level" })).toBeVisible();
    await expect(page.locator(".splash-screen")).toHaveCount(0);
  }
});

test("local saves remain isolated to the profile that created them", async ({ page }) => {
  await page.goto("/games/high-roller.html");
  await chooseOneHuman(page);
  await page.getByRole("button", { name: "Create offline game" }).click();
  await waitForSavedGame(page, "high-roller");
  await leaveAndAccept(page, "Leave game");

  await page.goto("/settings.html");
  const activeProfileButton = page.locator("button").filter({
    has: page.getByText("Active player", { exact: true }),
  });
  const originalProfileName = (await activeProfileButton.locator("strong").textContent())?.trim();
  expect(originalProfileName).toBeTruthy();

  await page.getByRole("button", { name: "Add generated player" }).click();
  await expect(page.getByText("A generated local player was created.", { exact: true })).toBeVisible();
  await page.goto("/matches.html");
  await expect(page.getByText("No games are waiting to be resumed.", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Busted/ })).toHaveCount(0);

  await page.goto("/settings.html");
  await page.locator("button").filter({ hasText: originalProfileName! }).first().click();
  await expect(page.getByText(`${originalProfileName} is active.`, { exact: true })).toBeVisible();
  await page.goto("/matches.html");
  await expect(page.getByRole("link", { name: /Busted/ })).toBeVisible();
});

test("an invalid saved game is preserved and reports explicit recovery", async ({ page }) => {
  await page.goto("/games/high-roller.html");
  await chooseOneHuman(page);
  await page.getByRole("button", { name: "Create offline game" }).click();
  await waitForSavedGame(page, "high-roller");
  await leaveAndAccept(page, "Leave game");

  const corruptedRaw = await page.evaluate((key) => {
    const saves = JSON.parse(window.localStorage.getItem(key)!) as Array<{
      gameId: string;
      state: unknown;
    }>;
    const busted = saves.find((save) => save.gameId === "high-roller");
    if (!busted) throw new Error("Busted save was not found");
    busted.state = { invalid: true };
    const raw = JSON.stringify(saves);
    window.localStorage.setItem(key, raw);
    return raw;
  }, BROWSER_GAME_SAVES);

  await page.goto("/games/high-roller.html");
  await expect(page.getByText(
    "This saved game needs recovery. It was preserved and will not be overwritten.",
    { exact: true },
  )).toBeVisible();
  await expect.poll(() => page.evaluate((key) => window.localStorage.getItem(key), BROWSER_GAME_SAVES))
    .toBe(corruptedRaw);
});
