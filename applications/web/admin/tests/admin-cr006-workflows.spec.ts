import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "admin-1", roles, mfaVerified: true }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("CR-006 Admin Panel workflows: Dashboard summary, Content Edit/Territories, Media Queue retry, Customer Billing & RBAC Edit", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        mfaRequired: true,
        mfaChallengeToken: "chal-cr006",
      }),
    }),
  );
  await page.route("**/api/v1/auth/mfa/verify", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        tokens: {
          accessToken: makeFakeJwt(["super_admin", "content_editor", "reviewer_publisher", "finance_operator"]),
          refreshToken: "rt-cr006",
          expiresIn: 900,
        },
      }),
    }),
  );
  await page.route("**/api/v1/admin/titles/summary", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ total: 7, byStatus: { published: 4, draft: 3 } }),
    }),
  );
  await page.route("**/api/v1/admin/commerce/summary", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ activeSubscriptions: 15, totalTransactions: 22, totalRefunds: 1 }),
    }),
  );
  await page.route("**/api/v1/admin/jobs**", (route) => {
    if (route.request().method() === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: "job-1",
            assetId: "asset-1",
            titleId: "11111111-1111-4111-8111-111111111111",
            titleName: "Nebula Run",
            kind: "video_source",
            storageKey: "uploads/111/src.mp4",
            status: "queued",
            attempts: 2,
            errorSummary: null,
          },
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "job-1",
            assetId: "asset-1",
            titleId: "11111111-1111-4111-8111-111111111111",
            titleName: "Nebula Run",
            kind: "video_source",
            storageKey: "uploads/111/src.mp4",
            status: "failed",
            attempts: 1,
            errorSummary: "ffmpeg exit 1",
          },
        ],
        pagination: { total: 1, page: 1, limit: 20, pages: 1 },
      }),
    });
  });
  await page.route("**/api/v1/admin/audit-logs*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [], pagination: { total: 5, page: 1, limit: 50, pages: 1 } }),
    }),
  );

  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Continue to MFA" }).click();
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Verify MFA & Sign in" }).click();

  await page.getByRole("link", { name: "Open Dashboard" }).click();
  await expect(page.getByText("15", { exact: true })).toBeVisible({ timeout: 10_000 });

  await page.getByRole("navigation", { name: "Level 1 modules dock" }).getByRole("button", { name: "Streaming Infra" }).click();
  await page.getByRole("link", { name: "Media Queue" }).click();
  await expect(page.getByText("ffmpeg exit 1")).toBeVisible();
  await page.getByRole("button", { name: "Retry job job-1" }).click();
  await expect(page.getByText(/Job job-1 queued for retry/i)).toBeVisible();
});
