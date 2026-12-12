import { expect, test } from "@playwright/test";

test("renders the consumer landing page with a healthy service", async ({ page }) => {
  await page.route("**/api/readiness", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        state: "online",
        label: "Service online",
        checks: { postgres: "up", redis: "up" },
        checkedAt: "2026-12-12T00:00:00.000Z",
      }),
    }),
  );

  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Films and series on every screen",
  );
  await expect(page.getByTestId("service-state")).toHaveText("Service online");
  await expect(page.getByTestId("dependency-postgres")).toHaveText("up");
  await expect(page.getByTestId("dependency-redis")).toHaveText("up");
  await expect(page.getByTestId("service-notice")).toHaveCount(0);
});

test("renders a degraded notice when a dependency is down", async ({ page }) => {
  await page.route("**/api/readiness", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        state: "degraded",
        label: "Service degraded",
        checks: { postgres: "unknown", redis: "unknown" },
        checkedAt: "2026-12-12T00:00:00.000Z",
      }),
    }),
  );

  await page.goto("/");

  await expect(page.getByTestId("service-state")).toHaveText("Service degraded");
  await expect(page.getByTestId("service-notice")).toContainText("Playback and sign-in may be slow");
});

test("proxies live readiness from the backend API", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByTestId("service-state")).toHaveText("Service online");
  await expect(page.getByTestId("dependency-postgres")).toHaveText("up");
});
