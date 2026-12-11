import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  workers: 1,
  retries: 0,
  timeout: 30000,
  expect: { timeout: 8000 },
  use: {
    baseURL: process.env.WEB_URL || "http://127.0.0.1:5188",
    timezoneId: "America/Los_Angeles",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  outputDir: "../../.local/playwright-results",
  reporter: [["list"]],
  projects: [
    { name: "chromium", use: { browserName: "chromium", channel: "chromium" } },
    { name: "firefox", use: { browserName: "firefox" } },
    {
      name: "phone-emulation",
      use: {
        ...devices["Pixel 7"],
        browserName: "chromium",
        channel: "chromium",
      },
    },
  ],
});
