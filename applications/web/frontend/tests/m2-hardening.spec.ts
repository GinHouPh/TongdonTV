import { expect, test } from "@playwright/test";

test("TASK-025 PLAT-WEB Hardening: CSP/security headers, SEO/noindex, cross-tab sign-out & stream retry recovery", async ({
  context,
  page,
}) => {
  const setupRoutes = async (targetPage: typeof page) => {
    await targetPage.route("**/api/v1/auth/login", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
          mfaRequired: false,
          tokens: { accessToken: "at-m2", refreshToken: "rt-m2", expiresIn: 900 },
        }),
      }),
    );
    await targetPage.route("**/api/v1/experience/home*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          hero: null,
          rails: [
            {
              id: "rail-1",
              title: "Premieres",
              items: [
                {
                  id: "t-1",
                  slug: "stellar-drift",
                  type: "movie",
                  title: "Stellar Drift",
                  synopsis: "Hardened playback film",
                  maturityRating: "pg13",
                },
              ],
            },
          ],
        }),
      }),
    );
    await targetPage.route("**/api/v1/catalog/titles?*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              id: "t-1",
              slug: "stellar-drift",
              type: "movie",
              title: "Stellar Drift",
              synopsis: "Hardened playback film",
              maturityRating: "pg13",
            },
          ],
          pagination: { total: 1, page: 1, limit: 20, pages: 1 },
        }),
      }),
    );
    await targetPage.route("**/api/v1/me/continue-watching*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ data: [] }),
      }),
    );
    await targetPage.route("**/api/v1/catalog/titles/stellar-drift*", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: "t-1",
            slug: "stellar-drift",
            type: "movie",
            title: "Stellar Drift",
            synopsis: "Hardened playback film",
            maturityRating: "pg13",
            territoryAvailable: true,
          },
        }),
      }),
    );
    await targetPage.route("**/api/v1/profiles", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [{ id: "p-1", displayName: "Main", maturityRating: "adult", isKids: false, preferredLocale: "en" }],
        }),
      }),
    );
    await targetPage.route("**/api/v1/devices", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [{ id: "dev-1", fingerprint: "e2e-web", platform: "web", displayName: "Chromium", lastSeenAt: "2026-12-14T00:00:00Z" }],
        }),
      }),
    );

    let authAttempt = 0;
    await targetPage.route("**/api/v1/playback/authorize", (route) => {
      authAttempt += 1;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          sessionId: `sess-${authAttempt}`,
          protocol: "hls",
          streamUrl: `http://127.0.0.1:4000/stream/t-1/attempt-${authAttempt}.m3u8?token=redacted-${authAttempt}`,
          expiresAt: "2026-12-14T12:00:00Z",
          heartbeatIntervalSec: 30,
          captions: [],
        }),
      });
    });
  };

  await setupRoutes(page);

  // 1. Security & Cache headers + SEO/noindex metadata
  const accountRes = await page.goto("/account");
  expect(accountRes).not.toBeNull();
  const headers = accountRes!.headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["cache-control"]).toContain("no-store");
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toBeAttached();

  await page.goto("/title/stellar-drift");
  await expect(page.locator('link[rel="canonical"][href*="/title/stellar-drift"]')).toBeAttached();

  // 2. Sign in Tab 1 -> open Tab 2 on /browse -> sign out in Tab 1 clears Tab 2 session cleanly
  await page.goto("/auth/login");
  await page.getByLabel("Email").fill("viewer@tongdontv.local");
  await page.getByLabel("Password").fill("ViewerPassword!123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/Signed in as viewer@tongdontv\.local/i)).toBeVisible();

  const tab2 = await context.newPage();
  await setupRoutes(tab2);
  await tab2.goto("/auth/login");
  await tab2.getByLabel("Email").fill("viewer@tongdontv.local");
  await tab2.getByLabel("Password").fill("ViewerPassword!123");
  await tab2.getByRole("button", { name: "Sign in" }).click();
  await tab2.getByRole("link", { name: "Browse" }).click();
  await expect(tab2.getByRole("button", { name: /Sign out \(viewer@tongdontv\.local\)/i })).toBeVisible();

  await page.getByRole("link", { name: "Browse" }).click();
  await page.getByRole("button", { name: /Sign out \(viewer@tongdontv\.local\)/i }).click();
  await expect(tab2.getByRole("link", { name: "Sign in" })).toBeVisible({ timeout: 5_000 });
  await tab2.close();

  // 3. Re-sign in and navigate via client links to preserve in-memory session, then verify playback error recovery
  await page.goto("/auth/login");
  await page.getByLabel("Email").fill("viewer@tongdontv.local");
  await page.getByLabel("Password").fill("ViewerPassword!123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/Signed in as viewer@tongdontv\.local/i)).toBeVisible();
  await page.getByRole("link", { name: "Browse" }).click();
  await page.getByRole("link", { name: "Stellar Drift" }).first().click();
  await page.getByRole("link", { name: "Watch Now" }).click();

  const video = page.getByLabel("TongdonTV Video Player");
  await expect(video).toHaveAttribute("src", /attempt-\d+\.m3u8/);
  const initialSrc = await video.getAttribute("src");
  await video.evaluate((el) => {
    el.dispatchEvent(new Event("error"));
  });

  await expect(page.getByRole("button", { name: "Retry Playback" })).toBeVisible();
  expect(await page.locator("main").innerText()).not.toContain("redacted-");
  await page.getByRole("button", { name: "Retry Playback" }).click();
  await expect(video).not.toHaveAttribute("src", initialSrc!);
  await expect(video).toHaveAttribute("src", /attempt-\d+\.m3u8/);
});
