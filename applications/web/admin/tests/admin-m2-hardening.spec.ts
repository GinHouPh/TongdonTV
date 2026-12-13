import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "admin-1", roles, mfaVerified: true }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("M2 PLAT-ADMIN: bookmarkable filters, 10-foot TV preview, masked providers, and tablet/desktop responsiveness", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        mfaRequired: true,
        mfaChallengeToken: "chal-m2",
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
          refreshToken: "rt-m2",
          expiresIn: 900,
        },
      }),
    }),
  );
  await page.route("**/api/v1/admin/titles*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            slug: "nebula-run",
            type: "movie",
            title: "Nebula Run",
            synopsis: "M2 demo",
            maturityRating: "pg13",
          },
        ],
        pagination: { total: 1, page: 1, limit: 20, pages: 1 },
      }),
    }),
  );
  await page.route("**/api/v1/admin/experience", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        hero: { title: "10-Foot Premiere" },
        rails: [
          {
            id: "rail-tv",
            title: "TV Highlights",
            items: [
              {
                id: "11111111-1111-4111-8111-111111111111",
                slug: "nebula-run",
                type: "movie",
                title: "Nebula Run",
                maturityRating: "pg13",
              },
            ],
          },
        ],
      }),
    }),
  );

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Continue to MFA" }).click();
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Verify MFA & Sign in" }).click();

  await page.getByRole("link", { name: "Content Studio" }).click();
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeAttached();
  await expect(page.getByText("Nebula Run", { exact: true })).toBeVisible();

  await page.getByLabel("Search titles").fill("nebula");
  await expect(page).toHaveURL(/q=nebula/);

  const overflowTablet = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflowTablet).toBe(false);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("navigation", { name: "Level 1 modules dock" }).getByRole("button", { name: "App Experience" }).click();
  await page.getByRole("link", { name: "Experience Rails" }).click();
  await page.getByLabel("Target platform").selectOption("tv");
  await expect(page).toHaveURL(/platform=tv/);
  await expect(page.getByTestId("device-preview-tv")).toBeVisible();

  await page.getByRole("navigation", { name: "Level 1 modules dock" }).getByRole("button", { name: "Streaming Infra" }).click();
  await page.getByRole("link", { name: "Providers & Secrets" }).click();
  await expect(page.getByRole("heading", { name: "Providers & Secrets" })).toBeVisible();
  await expect(page.getByText("••••").first()).toBeVisible();
});
