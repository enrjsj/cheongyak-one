import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    trace: "retain-on-failure",
  },
  projects: [
    ...(process.env.IPHONE_TEST ? [
      { name: "iphone-webkit", testMatch: /(resilience|accessibility|filter-panel)\.spec\.ts/, use: { ...devices["iPhone 13"], browserName: "webkit" as const } },
    ] : []),
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    ...(process.env.CROSS_BROWSER ? [
      { name: "firefox", testMatch: /(resilience|accessibility|filter-panel)\.spec\.ts/, use: { ...devices["Desktop Firefox"] } },
      { name: "webkit", testMatch: /(resilience|accessibility|filter-panel)\.spec\.ts/, use: { ...devices["Desktop Safari"] } },
    ] : []),
  ],
  webServer: [{
    command: "npm run dev -- --host 127.0.0.1 --port 4173",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
  }, {
    command: "npm run dev -- --host 127.0.0.1 --port 4174 --strictPort",
    env: { VITE_MEMBERS_PUBLIC: "false" },
    url: "http://127.0.0.1:4174",
    reuseExistingServer: !process.env.CI,
  }],
});
