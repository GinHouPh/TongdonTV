import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  use: { ...devices["Desktop Chrome"], baseURL: "http://127.0.0.1:3101" },
  webServer: {
    command: "pnpm dev",
    url: "http://127.0.0.1:3101",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
