import { expect, test } from "@playwright/test";

test("routes root directly to /dashboard and proxies healthy backend readiness", async ({ page, request }) => {
  const res = await request.get("/api/readiness");
  expect(res.status()).toBe(200);
  const body = (await res.json()) as { state: string; checks: { postgres: string; redis: string } };
  expect(body.state).toBe("ready");
  expect(body.checks.postgres).toBe("up");
  expect(body.checks.redis).toBe("up");

  await page.goto("/");
  await expect(page).toHaveURL(/\/dashboard$/);
});
