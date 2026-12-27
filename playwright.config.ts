import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 4174);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  timeout: 15_000,
  reporter: "line",
  use: { baseURL: `http://localhost:${port}` },
  webServer: {
    command: `PORT=${port} bun scripts/serve.ts`,
    url: `http://localhost:${port}/demo/`,
    reuseExistingServer: true,
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile-chrome", use: { ...devices["Pixel 7"] } },
    { name: "mobile-safari", use: { ...devices["iPhone 15"] } },
  ],
});
