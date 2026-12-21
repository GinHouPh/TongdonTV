import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "admin-1", roles, mfaVerified: true }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("CR-007 Module 2 E2E: Content Studio audio/hierarchy creation, Assets Manager, and CR-036 per-item Collections", async ({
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
  // CR-036: collections are read from the API and assigned per item on the
  // edit page; the PATCH carries collectionIds flat in the body.
  const collectionId = colId;
  let titlePatchBody: Record<string, unknown> | null = null;
  await page.route("**/api/v1/admin/collections", (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: collectionId,
            slug: "featured-sci-fi",
            title: "Featured Sci-Fi",
            kind: "genre",
            sortOrder: 1,
            isActive: true,
            titleIds: [],
          },
        ],
      }),
    });
  });
  await page.route("**/api/v1/admin/categories", (route) => {
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: [
          {
            id: "cat-1",
            name: "Sci-Fi Classics",
            slug: "sci-fi-classics",
            createdAt: "2026-12-01T00:00:00Z",
            updatedAt: "2026-12-01T00:00:00Z",
          },
        ],
      }),
    });
  });
  await page.route(`**/api/v1/admin/titles/${seriesId}`, (route) => {
    const method = route.request().method();
    if (method === "PATCH") {
      titlePatchBody = JSON.parse(route.request().postData() ?? "{}") as Record<string, unknown>;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: {
            id: seriesId,
            slug: "solar-saga",
            type: "series",
            title: "Solar Saga",
            maturityRating: "pg13",
            genres: ["sci-fi"],
            editorialStatus: "draft",
            version: 2,
            metadata: { collectionIds: [collectionId], categoryId: "cat-1" },
          },
        }),
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: {
          id: seriesId,
          slug: "solar-saga",
          type: "series",
          title: "Solar Saga",
          maturityRating: "pg13",
          genres: ["sci-fi"],
          editorialStatus: "draft",
          version: 1,
        },
      }),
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

  // CR-036: standalone Categories & Collections surface removed — the nav
  // link is gone and taxonomy is assigned per item on the edit page.
  await expect(page.getByRole("link", { name: "Categories & Collections" })).toHaveCount(0);
  await page.getByRole("link", { name: "Edit Solar Saga" }).click();
  await expect(page).toHaveURL(new RegExp(`/content/${seriesId}`), { timeout: 10_000 });

  await page.getByRole("button", { name: /Collections(\s|$)/ }).click();
  await expect(page.getByText("Featured Sci-Fi")).toBeVisible();
  await page.getByLabel(/Featured Sci-Fi/).check();
  await expect(page.getByRole("button", { name: "Remove collection Featured Sci-Fi" })).toBeVisible();

  await page.getByRole("button", { name: /Categories(\s|$)/ }).click();
  await page.getByLabel("Category", { exact: true }).selectOption("cat-1");

  await page.getByRole("button", { name: "Save Title Changes" }).click();
  await expect(page.getByText(/Updated title Solar Saga/i)).toBeVisible();
  expect(titlePatchBody).not.toBeNull();
  const patchBody = titlePatchBody as Record<string, unknown> | null;
  expect(patchBody?.collectionIds).toEqual([collectionId]);
  expect(patchBody?.categoryId).toBe("cat-1");
});
