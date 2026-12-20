import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "admin-1", roles, mfaVerified: true }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("CR-007 Module 2 E2E: Content Studio audio/hierarchy creation, Assets Manager, and Collections CRUD", async ({
  page,
}) => {
  const seriesId = "11111111-1111-4111-8111-111111111111";
  const colId = "33333333-3333-4333-8333-333333333333";

  await page.route("**/api/v1/auth/login", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "admin-1", email: "editor@tongdontv.local", status: "active" },
        mfaRequired: false,
        tokens: {
          accessToken: makeFakeJwt(["content_editor", "reviewer_publisher"]),
          refreshToken: "rt-m2",
          expiresIn: 900,
        },
      }),
    }),
  );
  await page.route("**/api/v1/admin/titles?*", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: seriesId,
            slug: "solar-saga",
            type: "series",
            title: "Solar Saga",
            maturityRating: "pg13",
            genres: ["sci-fi"],
            editorialStatus: "draft",
            version: 1,
          },
        ],
        pagination: { total: 1, page: 1, limit: 50, pages: 1 },
      }),
    }),
  );
  await page.route(`**/api/v1/admin/titles/${seriesId}/assets`, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "a-1",
            titleId: seriesId,
            kind: "video_source",
            storageKey: "uploads/solar/master.mp4",
            processingStatus: "ready",
            durationSeconds: 1200,
          },
        ],
      }),
    }),
  );
  await page.route("**/api/v1/admin/collections", (route) => {
    if (route.request().method() === "POST") {
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: colId,
            slug: "featured-sci-fi",
            title: "Featured Sci-Fi",
            kind: "genre",
            sortOrder: 1,
            isActive: true,
            titleIds: [seriesId],
          },
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [] }),
    });
  });

  await page.goto("/login");
  await page.getByLabel("Operator email").fill("editor@tongdontv.local");
  await page.getByLabel("Password").fill("EditorPass!12345");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });
  await page.getByRole("navigation", { name: "Level 1 modules dock" }).getByRole("button", { name: "Content Studio" }).click();
  await expect(page).toHaveURL(/\/content/, { timeout: 10_000 });
  await expect(page.getByText("Solar Saga", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: "Edit Solar Saga" }).click();
  await expect(page).toHaveURL(new RegExp(`/content/${seriesId}`), { timeout: 10_000 });
  await page.getByRole("tab", { name: /Media Assets/i }).click();
  await expect(page.getByText(/uploads\/solar\/master\.mp4/)).toBeVisible();

  await page.getByRole("link", { name: /Back to Content Studio/i }).click();
  await expect(page).toHaveURL(/\/content$/, { timeout: 10_000 });

  // Collections moved off the library page to its own routed page.
  await page.getByRole("link", { name: "Categories & Collections" }).click();
  await expect(page).toHaveURL(/\/content\/collections$/, { timeout: 10_000 });

  await page.getByRole("button", { name: "Load Categories & Collections" }).click();
  await page.getByLabel("Collection title", { exact: true }).fill("Featured Sci-Fi");
  await page.getByLabel("Collection slug").fill("featured-sci-fi");
  await page.getByRole("button", { name: "Save Collection" }).click();
  await expect(page.getByText("Featured Sci-Fi", { exact: true })).toBeVisible();
});
