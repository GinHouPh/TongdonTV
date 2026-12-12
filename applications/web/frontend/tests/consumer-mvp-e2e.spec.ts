import { expect, test } from "@playwright/test";

test("Consumer Web UF-001 flow: browse -> title detail -> plans pending checkout -> authorized watch player", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
        mfaRequired: false,
        tokens: { accessToken: "at-e2e", refreshToken: "rt-e2e", expiresIn: 900 },
      }),
    }),
  );
  await page.route("**/api/v1/profiles", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [{ id: "p-1", displayName: "Main", maturityRating: "adult", isKids: false, preferredLocale: "en" }],
      }),
    }),
  );
  await page.route("**/api/v1/devices", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [{ id: "dev-1", fingerprint: "e2e-web", platform: "web", displayName: "Chromium", lastSeenAt: "2026-12-12T18:00:00Z" }],
      }),
    }),
  );
  await page.route("**/api/v1/experience/home*", (route) =>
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
              { id: "t-1", slug: "stellar-drift", type: "movie", title: "Stellar Drift", synopsis: "Sci-fi hit", maturityRating: "pg13" },
            ],
          },
        ],
      }),
    }),
  );
  await page.route("**/api/v1/catalog/titles/stellar-drift*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          id: "t-1",
          slug: "stellar-drift",
          type: "movie",
          title: "Stellar Drift",
          synopsis: "Sci-fi hit",
          maturityRating: "pg13",
          territoryAvailable: true,
        },
      }),
    }),
  );
  await page.route("**/api/v1/catalog/titles?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [{ id: "t-1", slug: "stellar-drift", type: "movie", title: "Stellar Drift", synopsis: "Sci-fi hit", maturityRating: "pg13" }],
        pagination: { total: 1, page: 1, limit: 20, pages: 1 },
      }),
    }),
  );
  await page.route("**/api/v1/me/continue-watching*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [] }),
    }),
  );
  await page.route("**/api/v1/plans*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "plan-1",
            code: "standard_monthly",
            name: "Standard Monthly",
            billingInterval: "monthly",
            priceMinor: 1299,
            currency: "USD",
            maxConcurrentStreams: 2,
            maxDevices: 5,
          },
        ],
      }),
    }),
  );
  await page.route("**/api/v1/checkout/session", (route) =>
    route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({
        checkoutSessionId: "cs_e2e_1",
        redirectUrl: "https://sandbox.stripe.local/pay/cs_e2e_1",
        provider: "stripe",
      }),
    }),
  );
  await page.route("**/api/v1/me/entitlements", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [] }),
    }),
  );
  await page.route("**/api/v1/playback/authorize", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        sessionId: "sess-e2e-1",
        protocol: "hls",
        streamUrl: "http://localhost:8888/packaged/t-1/master.m3u8?token=e2e",
        expiresAt: "2026-12-12T19:00:00Z",
        heartbeatIntervalSec: 30,
        captions: [],
      }),
    }),
  );

  await page.goto("/auth/login");
  await page.getByLabel("Email").fill("viewer@tongdontv.local");
  await page.getByLabel("Password").fill("VeryStrongPassword!123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText(/Signed in as/i)).toBeVisible();

  await page.getByRole("link", { name: "Browse" }).click();
  await expect(page.getByRole("heading", { name: "Premieres" })).toBeVisible();
  await page.getByRole("link", { name: /Stellar Drift/i }).first().click();
  await expect(page).toHaveURL(/\/title\/stellar-drift/);
  await expect(page.getByText("Sci-fi hit")).toBeVisible();
  await page.getByRole("link", { name: "Watch Now" }).click();
  await expect(page.getByLabel("TongdonTV Video Player")).toBeVisible();

  await page.getByRole("link", { name: "Plans" }).click();
  await page.getByRole("button", { name: "Subscribe Standard Monthly" }).click();
  await expect(page.getByText(/Pending payment webhook confirmation/i)).toBeVisible();
});
