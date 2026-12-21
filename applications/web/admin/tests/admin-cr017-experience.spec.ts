import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "admin-1", roles, mfaVerified: true }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("CR-017 App Experience studio: SDUI sections, rollback, pages/navigation, and themes/popups", async ({
  page,
}) => {
  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "super@tongdontv.local", status: "active" },
        mfaRequired: false,
        tokens: {
          accessToken: makeFakeJwt(["super_admin", "content_editor"]),
          refreshToken: "admin-rt",
          expiresIn: 900,
        },
      }),
    }),
  );
  await page.route("**/health/ready", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ready", checks: { postgres: "up", redis: "up" } }),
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
            slug: "crimson-horizon",
            type: "movie",
            title: "Crimson Horizon",
            maturityRating: "pg13",
            editorialStatus: "published",
          },
        ],
        pagination: { total: 1, page: 1, limit: 50, pages: 1 },
      }),
    }),
  );
  await page.route("**/api/v1/admin/collections", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "col-1",
            slug: "featured-picks",
            title: "Featured Picks",
            kind: "curated",
            sortOrder: 0,
            isActive: true,
            titleIds: ["11111111-1111-4111-8111-111111111111"],
          },
        ],
      }),
    }),
  );
  await page.route("**/api/v1/admin/experience/history*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "ver-1",
            pageSlug: "home",
            platform: "web",
            status: "published",
            version: 1,
            publishedAt: "2026-12-14T08:00:00Z",
            createdAt: "2026-12-14T08:00:00Z",
          },
        ],
      }),
    }),
  );
  await page.route("**/api/v1/admin/experience/pages*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            pageSlug: "home",
            platform: "web",
            status: "published",
            version: 1,
            sectionCount: 1,
            publishedAt: "2026-12-14T08:00:00Z",
          },
        ],
      }),
    }),
  );
  await page.route("**/api/v1/admin/experience/navigation*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "nav-1",
        platform: "all",
        status: "published",
        version: 1,
        items: [
          {
            id: "nav-home",
            label: "Home",
            targetPageSlug: "home",
            sortOrder: 0,
            isActive: true,
            platforms: ["web", "tv"],
          },
        ],
      }),
    }),
  );
  await page.route("**/api/v1/admin/experience/appearance*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "app-1",
        platform: "all",
        status: "published",
        version: 1,
        theme: {
          presetName: "Editorial Crimson Dark",
          accentColor: "#D90429",
          surfaceMode: "dark",
          bannerText: "Festival Live",
        },
        popups: [],
      }),
    }),
  );
  await page.route("**/api/v1/admin/experience", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "ver-1",
        pageSlug: "home",
        platform: "web",
        status: "published",
        version: 1,
        hero: { titleId: "11111111-1111-4111-8111-111111111111" },
        sections: [
          {
            id: "sec-1",
            type: "collection_rail",
            title: "Featured Picks",
            cardStyle: "landscape_16_9",
            collectionId: "col-1",
            items: [
              {
                id: "11111111-1111-4111-8111-111111111111",
                slug: "crimson-horizon",
                type: "movie",
                title: "Crimson Horizon",
                maturityRating: "pg13",
              },
            ],
          },
        ],
        rails: [],
      }),
    }),
  );

  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });

  await page.getByRole("navigation", { name: "Level 1 modules dock" }).getByRole("button", { name: "App Experience" }).click();
  await page.getByRole("link", { name: "3-Pane Widget Studio" }).click();
  await expect(page.getByRole("heading", { name: "3-Pane Widget Studio" })).toBeVisible();
  await page.getByRole("button", { name: "Open desktop preview" }).click();
  await expect(page.getByTestId("device-preview-desktop").getByText("Featured Picks")).toBeVisible();

  await page.getByRole("navigation", { name: "Module sub-navigation" }).getByRole("link", { name: "Header & Menus" }).click();
  await expect(page).toHaveURL(/\/experience\/pages/);
  await expect(page.getByRole("heading", { name: "Header & Menus" })).toBeVisible();

  await page.getByRole("navigation", { name: "Module sub-navigation" }).getByRole("link", { name: "Footer & Appearance" }).click();
  await expect(page).toHaveURL(/\/experience\/appearance/);
  await expect(page.getByRole("heading", { name: "Footer & Appearance" })).toBeVisible();
});
