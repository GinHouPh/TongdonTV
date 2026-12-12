import { expect, test } from "@playwright/test";

test("renders the healthy backend, database and cache state", async ({ page }) => {
  await page.route("**/api/readiness", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        state: "ready",
        checks: { postgres: "up", redis: "up" },
        code: null,
        message: "Backend, database and cache are available.",
        checkedAt: "2026-12-12T00:00:00.000Z",
      }),
    }),
  );

  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Operational health" })).toBeVisible();
  await expect(page.getByTestId("readiness-state")).toHaveText("ready");
  await expect(page.getByTestId("dependency-postgres")).toHaveText("up");
  await expect(page.getByTestId("dependency-redis")).toHaveText("up");
  await expect(page.getByTestId("readiness-alert")).toHaveCount(0);
});

test("renders the degraded state with a warning banner", async ({ page }) => {
  await page.route("**/api/readiness", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        state: "degraded",
        checks: { postgres: "unknown", redis: "unknown" },
        code: "ERR_PROVIDER_UNAVAILABLE",
        message: "Backend dependencies are unavailable.",
        checkedAt: "2026-12-12T00:00:00.000Z",
      }),
    }),
  );

  await page.goto("/");

  await expect(page.getByTestId("readiness-state")).toHaveText("degraded");
  await expect(page.getByTestId("readiness-alert")).toContainText(
    "Backend dependencies are unavailable.",
  );
  await expect(page.getByTestId("dependency-postgres")).toHaveText("unknown");
});

test("proxies live readiness from the backend API", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("readiness-state")).toHaveText("ready");
  await expect(page.getByTestId("dependency-postgres")).toHaveText("up");
});
