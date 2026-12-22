import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests: a real browser against the running stack (frontend + backend + MySQL with the
 * dev seed + fake LLM). Start the stack first, see e2e/README.md.
 */
export default defineConfig({
  testDir: "./e2e/tests",
  // The tests share one database (orders change stock): run them one after another
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Video needs Playwright's own ffmpeg, which a preinstalled Chromium may not have
    video: process.env.PW_CHROMIUM_PATH ? "off" : "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // Use a Chromium that is already installed (e.g. a container image) instead of the downloaded one
        launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
      },
    },
  ],
});
