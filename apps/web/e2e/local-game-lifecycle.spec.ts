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

async function acknowledgeHandoffIfPresent(page: Page) {
  const dialog = page.getByRole("dialog");
  if (await dialog.isVisible().catch(() => false)) {
    await dialog.getByRole("button", { name: /^I'm / }).click();
  }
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

async function leaveAndAccept(page: Page, buttonName: "Leave game" | "Leave setup") {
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

test("Busted starts, leaves safely, and resumes its committed session", async ({ page }) => {
  await page.goto("/games/high-roller.html");
  await chooseTwoHumans(page);
  await page.getByRole("button", { name: "Create offline game" }).click();
  await expect(page.getByRole("button", { name: "Leave game", exact: true })).toBeVisible();
  await waitForSavedGame(page, "high-roller");

  await leaveAndAccept(page, "Leave game");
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
  const resume = page.getByRole("button", { name: /^Resume round / });
  await expect(resume).toBeVisible();
  await resume.click();
  await acknowledgeHandoffIfPresent(page);
  await expect(page.getByRole("button", { name: "Leave game", exact: true })).toBeVisible();
});
