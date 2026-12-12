import { expect, test } from "@playwright/test";

test("renders healthy backend, database, and Redis status", async ({ page }) => {
  await page.route("**/api/admin/health", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        status: "ready",
        checks: { postgres: "up", redis: "up" },
      }),
    });
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "System Health" })).toBeVisible();
  await expect(page.getByText("All systems ready", { exact: true })).toBeVisible();
  await expect(page.getByText("PostgreSQL", { exact: true })).toBeVisible();
  await expect(page.getByText("Redis", { exact: true })).toBeVisible();
});

test("renders degraded dependency status", async ({ page }) => {
  await page.route("**/api/admin/health", async (route) => {
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        status: "degraded",
        checks: { postgres: "down", redis: "up" },
      }),
    });
  });

  await page.goto("/");
  await expect(page.getByText("Dependencies unavailable", { exact: true })).toBeVisible();
  await expect(page.getByText("PostgreSQL", { exact: true })).toBeVisible();
  await expect(page.getByText("Redis", { exact: true })).toBeVisible();
});
