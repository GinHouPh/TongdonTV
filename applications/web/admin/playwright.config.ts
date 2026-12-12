import { defineConfig, devices } from "@playwright/test";

const ADMIN_PORT = 3301;
const API_PORT = 4000;

export default defineConfig({
  testDir: "./tests",
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false,
  reporter: "list",
  timeout: 30_000,
  use: {
    ...devices["Desktop Chrome"],
    baseURL: `http://127.0.0.1:${ADMIN_PORT}`,
    trace: "off",
  },
  webServer: [
    {
      command: "node tests/stub-api.mjs",
      url: `http://127.0.0.1:${API_PORT}/health/ready`,
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${ADMIN_PORT}`,
      url: `http://127.0.0.1:${ADMIN_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
