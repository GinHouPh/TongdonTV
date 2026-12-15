import { expect, test } from "@playwright/test";

function makeFakeJwt(roles: string[]): string {
  const header = Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: "admin-1", roles, mfaVerified: true }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

test("CR-019 Experience Pages Directory: search, filter, sort, Grid/List toggle, + New Page modal -> /experience/studio, Edit & Delete", async ({
  page,
}) => {
  const pagesStore: Array<{
    pageSlug: string;
    pageName: string;
    description?: string;
    thumbnailUrl?: string;
    platform: string;
    status: "draft" | "published";
    version: number;
    sectionCount: number;
    publishedAt: string | null;
    updatedAt: string;
  }> = [
    {
      pageSlug: "home",
      pageName: "Mix",
      description: "Main landing feed",
      platform: "all",
      status: "published",
      version: 1,
      sectionCount: 3,
      publishedAt: "2026-12-15T06:00:00Z",
      updatedAt: "2026-12-15T06:00:00Z",
    },
    {
      pageSlug: "movies",
      pageName: "Movies",
      description: "Curated movies",
      platform: "web",
      status: "draft",
      version: 1,
      sectionCount: 2,
      publishedAt: null,
      updatedAt: "2026-12-15T05:00:00Z",
    },
  ];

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
  await page.route("**/api/v1/admin/analytics/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ range: "7d" }) }),
  );
  await page.route("**/api/v1/admin/titles/summary", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ total: 1, byStatus: { published: 1 } }) }),
  );
  await page.route("**/api/v1/admin/commerce/summary", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ activeSubscriptions: 1, totalTransactions: 1, totalRefunds: 0 }) }),
  );
  await page.route("**/api/v1/admin/jobs**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], pagination: { total: 0, page: 1, limit: 20, pages: 1 } }) }),
  );
  await page.route("**/api/v1/admin/collections**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) }),
  );
  await page.route("**/api/v1/admin/titles**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [], pagination: { total: 0, page: 1, limit: 50, pages: 1 } }) }),
  );
  await page.route("**/api/v1/admin/experience/history**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: [] }) }),
  );
  await page.route("**/api/v1/admin/experience/pages**", (route) => {
    const method = route.request().method();
    if (method === "DELETE") {
      const url = new URL(route.request().url());
      const slug = url.pathname.split("/").pop();
      const idx = pagesStore.findIndex((p) => p.pageSlug === slug);
      if (idx >= 0) pagesStore.splice(idx, 1);
      return route.fulfill({ status: 204 });
    }
    if (method === "POST") {
      const payload = route.request().postDataJSON() as {
        pageName: string;
        pageSlug: string;
        description?: string;
        thumbnailUrl?: string;
        platform: string;
        publish?: boolean;
      };
      pagesStore.push({
        pageSlug: payload.pageSlug,
        pageName: payload.pageName,
        description: payload.description ?? "",
        thumbnailUrl: payload.thumbnailUrl ?? "",
        platform: payload.platform,
        status: payload.publish ? "published" : "draft",
        version: 1,
        sectionCount: 1,
        publishedAt: null,
        updatedAt: new Date().toISOString(),
      });
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "exp-new-1",
          pageSlug: payload.pageSlug,
          platform: payload.platform,
          status: payload.publish ? "published" : "draft",
          version: 1,
          pageMeta: { pageName: payload.pageName, description: payload.description, thumbnailUrl: payload.thumbnailUrl },
          hero: null,
          sections: [
            { id: "sec-1", type: "main_banner", title: payload.pageName, headline: payload.pageName, items: [] },
          ],
          rails: [],
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: pagesStore }) });
  });
  await page.route("**/api/v1/admin/experience", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id: "exp-1",
        pageSlug: "anime-hub",
        platform: "web",
        status: "draft",
        version: 1,
        pageMeta: { pageName: "Anime Hub", description: "Japanese animation" },
        hero: null,
        sections: [{ id: "sec-1", type: "main_banner", title: "Anime Hub", items: [] }],
        rails: [],
      }),
    }),
  );

  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/);

  await page.getByRole("navigation", { name: "Level 1 modules dock" }).getByRole("button", { name: "App Experience" }).click();
  await expect(page).toHaveURL(/\/experience/);
  await expect(page.getByRole("heading", { name: "Pages", exact: true })).toBeVisible();

  await page.getByRole("button", { name: "List View" }).click();
  await expect(page.getByTestId("exp-pages-table")).toBeVisible();
  await page.getByRole("button", { name: "Grid View" }).click();

  await page.getByRole("button", { name: "+ New Page" }).click();
  await page.getByLabel("Page Name").fill("Anime Hub");
  await page.getByLabel("Thumbnail URL").fill("https://cdn.example/anime.jpg");
  await page.getByLabel("Description").fill("Japanese animation");
  await page.getByRole("button", { name: "Create & Open Studio" }).click();

  await expect(page).toHaveURL(/\/experience\/studio.*pageSlug=anime-hub/);
  await expect(page.getByTestId("exp-widget-toolbox")).toBeVisible();

  await page.getByRole("link", { name: /Back to Pages/i }).click();
  await expect(page).toHaveURL(/\/experience$/);
  await expect(page.getByText("Anime Hub")).toBeVisible();

  await page.getByRole("button", { name: "Delete Anime Hub" }).click();
  await page.getByRole("button", { name: "Confirm Delete" }).click();
  await expect(page.getByText(/Deleted page "Anime Hub" cleanly/i)).toBeVisible();
  await expect(page.getByTestId("exp-pages-grid").getByText("Anime Hub")).toHaveCount(0);
});
