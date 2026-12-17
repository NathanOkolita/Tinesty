import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: [["line"]],
  use: {
    baseURL: "http://localhost:3100",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "portrait-phone", use: { ...devices["Pixel 7"], browserName: "chromium" } },
    { name: "portrait-tablet", use: { ...devices["iPad Pro 11"], browserName: "chromium" } },
  ],
  webServer: {
    command: "npm run build && python3 -m http.server 3100 --directory out >/dev/null 2>&1",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
    // A clean static export can exceed two minutes on the pinned devcontainer
    // toolchain; the browser tests themselves retain their strict 30s limit.
    timeout: 300_000,
  },
});
