import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "admin-1", roles, mfaVerified: true }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("CR-007 Module 14 E2E: /settings/admins operator invite/reset and /settings/security policy save", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        mfaRequired: true,
        mfaChallengeToken: "chal-m14",
      }),
    }),
  );
  await page.route("**/api/v1/auth/mfa/verify", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        tokens: { accessToken: makeFakeJwt(["super_admin"]), refreshToken: "rt-m14", expiresIn: 900 },
      }),
    }),
  );
  await page.route("**/api/v1/admin/admins", (route) => {
    if (route.request().method() === "POST") {
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: "adm-new",
            email: "auditor@tongdontv.local",
            status: "active",
            mfaEnabled: true,
            roles: ["support_operator"],
            createdAt: "2026-12-13T00:00:00Z",
          },
          oneTimeMfaSecret: "ONETIMETOTPSECRET1234",
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "admin-1",
            email: "super@tongdontv.local",
            status: "active",
            mfaEnabled: true,
            roles: ["super_admin"],
            createdAt: "2026-12-13T00:00:00Z",
          },
        ],
      }),
    });
  });
  await page.route("**/api/v1/admin/security/policy", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        policy: {
          mfaRequiredForAdmins: true,
          sessionIdleTimeoutMinutes: 45,
          maxFailedLoginAttempts: 5,
          lockoutDurationMinutes: 15,
          ipAllowlist: ["10.0.0.0/8"],
          updatedAt: "2026-12-13T00:00:00Z",
        },
        summary: { deniedEvents24h: 2, failedLogins24h: 1, activeAdminSessions: 1 },
        recentEvents: [],
      }),
    }),
  );

  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Continue to MFA" }).click();
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Verify MFA & Sign in" }).click();

  await page.getByRole("link", { name: "Admin Users" }).click();
  await expect(page.getByRole("heading", { name: "Admin Users & MFA Provisioning" })).toBeVisible();
  await page.getByLabel("New operator email").fill("auditor@tongdontv.local");
  await page.getByLabel("Initial password (min 12 chars)").fill("AuditorPass!12345");
  await page.getByRole("button", { name: "Invite Operator" }).click();
  await expect(page.getByText(/ONETIMETOTPSECRET1234/)).toBeVisible();

  await page.getByRole("link", { name: "Security Policies" }).click();
  await expect(page.getByRole("heading", { name: "Security & Access Policies" })).toBeVisible();
  await page.getByLabel("Session idle timeout (minutes)").fill("45");
  await page.getByRole("button", { name: "Save Security Policy" }).click();
  await expect(page.getByText(/Security policy saved/i)).toBeVisible();
});
