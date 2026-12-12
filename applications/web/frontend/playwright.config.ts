import { defineConfig, devices } from "@playwright/test";

const CONSUMER_PORT = 3300;
// The Consumer Web shell reads the local backend URL from its own config module (port 4000).
const API_PORT = 4000;

export default defineConfig({
  testDir: "./tests",
  testMatch: /.*\.spec\.ts/,
  fullyParallel: false,
  reporter: "list",
  use: {
    baseURL: `http://127.0.0.1:${CONSUMER_PORT}`,
    trace: "off",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node tests/stub-api.mjs",
      url: `http://127.0.0.1:${API_PORT}/health/ready`,
      reuseExistingServer: true,
      timeout: 30_000,
    },
    {
      command: `node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port ${CONSUMER_PORT}`,
      url: `http://127.0.0.1:${CONSUMER_PORT}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
