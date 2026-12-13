import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "admin-1", roles, mfaVerified: true }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("CR-007 Module 1 E2E: /dashboard renders Business & Streaming Analytics with range switcher", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        mfaRequired: true,
        mfaChallengeToken: "chal-m1",
      }),
    }),
  );
  await page.route("**/api/v1/auth/mfa/verify", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        tokens: { accessToken: makeFakeJwt(["super_admin"]), refreshToken: "rt-m1", expiresIn: 900 },
      }),
    }),
  );
  await page.route("**/api/v1/admin/analytics/business*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        range: route.request().url().includes("7d") ? "7d" : "30d",
        revenueMinor: 9900,
        refundedMinor: 0,
        refundCount: 0,
        transactionCount: 5,
        activeSubscriptions: 12,
        trialingSubscriptions: 2,
        canceledSubscriptions: 1,
        subscriptionsByPlan: [{ planCode: "pro", planName: "Pro Plan", count: 12 }],
        revenueTrend: [{ date: "2026-12-13", revenueMinor: 9900, transactions: 5 }],
      }),
    }),
  );
  await page.route("**/api/v1/admin/analytics/streaming*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        range: "30d",
        activeSessions: 4,
        totalSessions: 44,
        completedWatches: 20,
        averagePositionSeconds: 512,
        sessionsByPlatform: { web: 30, tv: 14 },
        topTitles: [{ titleId: "t-1", title: "Live Feature", sessions: 22 }],
      }),
    }),
  );

  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Continue to MFA" }).click();
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Verify MFA & Sign in" }).click();

  await page.getByRole("link", { name: "Open Dashboard" }).click();
  await expect(page.getByText("Business Analytics", { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("Streaming Analytics", { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/Pro Plan/i)).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText(/Live Feature/i)).toBeVisible({ timeout: 10_000 });

  await page.getByLabel("Analytics range").selectOption("7d");
  await expect(page).toHaveURL(/range=7d/);
});
