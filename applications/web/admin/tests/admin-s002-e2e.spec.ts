import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: "admin-1", roles, mfaVerified: true })).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("S-002 Demo: Admin MFA -> Content Studio -> Upload/Publish/Preview -> Experience -> Finance", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        mfaRequired: true,
        mfaChallengeToken: "chal-s002",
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
          refreshToken: "rt-s002",
          expiresIn: 900,
        },
      }),
    }),
  );
  await page.route("**/api/v1/admin/titles*", (route) => {
    if (route.request().method() === "POST") {
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: "11111111-1111-4111-8111-111111111111",
            slug: "s002-feature",
            type: "movie",
            title: "S002 Feature",
            synopsis: "End-to-end demo",
            maturityRating: "pg13",
            editorialStatus: "draft",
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
            id: "11111111-1111-4111-8111-111111111111",
            slug: "s002-feature",
            type: "movie",
            title: "S002 Feature",
            synopsis: "End-to-end demo",
            maturityRating: "pg13",
          },
        ],
        pagination: { total: 1, page: 1, limit: 20, pages: 1 },
      }),
    });
  });
  await page.route("**/api/v1/admin/titles/*/preview-playback", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        streamUrl: "http://localhost:8888/packaged/s002/master.m3u8?token=ok",
        expiresAt: "2026-12-12T19:00:00Z",
      }),
    }),
  );
  await page.route("**/api/v1/admin/experience", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ hero: null, rails: [] }),
    }),
  );
  await page.route("**/api/v1/admin/users*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [{ id: "cust-1", email: "viewer@tongdontv.local", status: "active" }],
        pagination: { total: 1, page: 1, limit: 20, pages: 1 },
      }),
    }),
  );

  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Continue to MFA" }).click();
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Verify MFA & Sign in" }).click();
  await expect(page.getByRole("status")).toContainText("MFA verified");

  await page.getByRole("link", { name: "Content Studio" }).click();
  await expect(page.getByRole("heading", { name: "Content Studio" })).toBeVisible();
  await expect(page.getByText("S002 Feature", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Preview S002 Feature" }).click();
  await expect(page.getByLabel("Admin preview player")).toBeVisible();

  await page.getByRole("navigation", { name: "Level 1 modules dock" }).getByRole("button", { name: "App Experience" }).click();
  await page.getByRole("link", { name: "Experience Rails" }).click();
  await expect(page.getByRole("heading", { name: "Experience Rail Builder" })).toBeVisible();

  await page.getByRole("navigation", { name: "Level 1 modules dock" }).getByRole("button", { name: "Finance" }).click();
  await page.getByRole("link", { name: "Finance & Support" }).click();
  await expect(page.getByRole("heading", { name: "Finance & Support" })).toBeVisible();
  await expect(page.getByText("viewer@tongdontv.local")).toBeVisible();
});
