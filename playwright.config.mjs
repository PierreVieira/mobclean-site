import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 4 : 3,
  reporter: process.env.CI ? "github" : "line",
  use: { baseURL: "http://localhost:8787", locale: "en-US", permissions: [] },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    // Only in CI: Playwright's Firefox doesn't start on every Mac.
    ...(process.env.CI ? [{ name: "firefox", use: { ...devices["Desktop Firefox"] } }] : []),
  ],
  webServer: { command: "npm run dev", url: "http://localhost:8787", reuseExistingServer: !process.env.CI },
});
