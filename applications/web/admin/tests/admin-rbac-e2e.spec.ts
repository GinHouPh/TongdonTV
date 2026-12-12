import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(JSON.stringify({ sub: "admin-1", roles, mfaVerified: true })).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("admin MFA login unlocks RBAC and Audit Logs in Chromium", async ({ page }) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        mfaRequired: true,
        mfaChallengeToken: "chal-1",
      }),
    }),
  );
  await page.route("**/api/v1/auth/mfa/verify", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        tokens: { accessToken: makeFakeJwt(["super_admin"]), refreshToken: "rt-1", expiresIn: 900 },
      }),
    }),
  );
  await page.route("**/api/v1/admin/rbac/roles", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "role-1",
            slug: "super_admin",
            description: "Full admin",
            permissions: [{ resource: "*", action: "*", scope: "all" }],
          },
        ],
      }),
    }),
  );
  await page.route("**/api/v1/admin/audit-logs*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "ev-1",
            actorRole: "super_admin",
            action: "admin.auth.mfa_verify",
            targetType: "user",
            correlationId: "00000000-0000-4000-8000-000000000001",
            outcome: "success",
            createdAt: "2026-12-12T12:00:00Z",
          },
        ],
        pagination: { total: 1, page: 1, limit: 50, pages: 1 },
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

  await page.getByRole("link", { name: "RBAC Settings" }).click();
  await expect(page.getByRole("heading", { name: "RBAC Roles & Permissions" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "super_admin" })).toBeVisible();

  await page.getByRole("link", { name: "Audit Logs" }).click();
  await expect(page.getByRole("cell", { name: "admin.auth.mfa_verify" })).toBeVisible();
});
