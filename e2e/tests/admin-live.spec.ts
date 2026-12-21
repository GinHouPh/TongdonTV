import { expect, test } from "@playwright/test";
import { startLiveStack, type LiveStackHandle } from "./helpers/live-stack.js";

let stack: LiveStackHandle | undefined;

test.beforeAll(async () => {
  stack = await startLiveStack({ enableAdmin: true });
});

test.afterAll(async () => {
  await stack?.stop();
});

test("CR-006, CR-007 & CR-013 Live Stack Admin Panel E2E (Order 14 -> 1 -> 2): Password login -> Unified Shell -> Admins/Security -> Dashboard Analytics -> Content Studio Depth -> Media Queue -> Experience -> Finance -> RBAC -> Providers -> Audit Logs", async ({
  page,
}) => {
  const s = stack!;
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  // 1. Real CR-013 Password Login on Admin Console (:3101 -> Fastify :4000 -> PG/Redis)
  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto(`${s.adminBaseUrl}/login`);
  await page.getByLabel("Operator email").fill(s.adminOperator.email);
  await page.getByLabel("Password").fill(s.adminOperator.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });

  // 2. Module 14 (Administration): Dock -> Administration -> Sidebar -> /settings/admins & /settings/security
  const header = page.getByRole("banner");
  await expect(header.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible();
  await expect(page.locator(".admin-page-heading")).toHaveCount(0);
  await expect(header.getByRole("button", { name: /Sub-Menu|Show sub-sidebar/i })).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Sign out" })).toHaveAttribute("data-hint", "Sign out");

  const dock = page.getByRole("navigation", { name: "Level 1 modules dock" });
  const sidebar = page.getByRole("complementary", { name: "Level 2 module sidebar" });
  const subSidebar = page.getByRole("complementary", { name: "Level 3 sub-sidebar" });
  await expect(dock).toBeVisible();
  await expect(sidebar).toBeVisible();
  await expect(subSidebar).toBeVisible();

  // CR-013 geometry: unified Sidebar/Sub-Sidebar (0px separation) + screen-centered Dock across collapse states
  const sidebarBox = await sidebar.boundingBox();
  const subSidebarBox = await subSidebar.boundingBox();
  const headerBox = await header.boundingBox();
  const dockBox = await dock.boundingBox();
  expect(sidebarBox).not.toBeNull();
  expect(subSidebarBox).not.toBeNull();
  expect(headerBox).not.toBeNull();
  expect(dockBox).not.toBeNull();
  expect(headerBox!.height).toBeLessThanOrEqual(66);
  expect(Math.abs(subSidebarBox!.x - (sidebarBox!.x + sidebarBox!.width))).toBeLessThanOrEqual(1);
  expect(Math.abs(dockBox!.x + dockBox!.width / 2 - 1366 / 2)).toBeLessThanOrEqual(4);

  await expect(sidebar).toHaveCSS("border-top-left-radius", "28px");

  // CR-023 live 15-swatch ThemeSwatchPicker in Header
  await header.getByRole("button", { name: "Theme swatches" }).click();
  const swatchRegion = page.getByRole("region", { name: "Studio theme selector" });
  await expect(swatchRegion).toBeVisible();
  await swatchRegion.getByRole("button", { name: "Emerald Spotlight" }).click();
  await expect(page.locator("html")).toHaveAttribute("style", /--theme-accent:\s*#10b981/i);
  await swatchRegion.getByRole("button", { name: "Crimson Velvet" }).click();
  await expect(page.locator("html")).toHaveAttribute("style", /--theme-accent:\s*#e11d48/i);
  await swatchRegion.getByRole("button", { name: /Close/i }).click();

  await sidebar.getByRole("button", { name: /Collapse sidebar/i }).click();
  await expect
    .poll(async () => (await sidebar.boundingBox())!.width, { timeout: 3_000 })
    .toBeLessThanOrEqual(68);
  expect((await sidebar.boundingBox())!.width).toBeLessThan(sidebarBox!.width);
  const dockAfterCollapse = await dock.boundingBox();
  expect(Math.abs(dockAfterCollapse!.x + dockAfterCollapse!.width / 2 - 1366 / 2)).toBeLessThanOrEqual(4);
  await sidebar.getByRole("button", { name: /Expand sidebar/i }).click();

  await dock.getByRole("button", { name: "Administration" }).click();
  await sidebar.getByRole("link", { name: "Admin Users", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Admin Users & MFA Provisioning" })).toBeVisible();
  await page.getByLabel("New operator email").fill("live-op2@tongdontv.local");
  await page.getByLabel("Initial password (min 12 chars)").fill("LiveOperatorPass!123");
  await page.getByLabel("Assigned roles (comma-separated)").fill("support_operator, content_editor");
  await page.getByRole("button", { name: "Invite Operator" }).click();
  await expect(page.getByText(/Provisioned operator live-op2@tongdontv\.local/i)).toBeVisible();
  await expect(page.getByTestId("one-time-mfa-secret")).toBeVisible();

  await page.getByRole("button", { name: "Suspend live-op2@tongdontv.local" }).click();
  await expect(page.getByText(/status set to suspended/i)).toBeVisible();
  await page.getByRole("button", { name: "Reset MFA live-op2@tongdontv.local" }).click();
  await expect(page.getByText(/MFA reset and active sessions revoked/i)).toBeVisible();

  await page.getByRole("link", { name: "Security Policies", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Security & Access Policies" })).toBeVisible();
  await page.getByLabel("Session idle timeout (minutes)").fill("45");
  await page.getByLabel("IP allowlist (comma or newline separated CIDR)").fill("10.0.0.0/8, 127.0.0.1/32");
  await page.getByRole("button", { name: "Save Security Policy" }).click();
  await expect(page.getByText("Security policy saved.")).toBeVisible();

  // 3. Module 1 (Dashboard): Dock -> Dashboard -> Sidebar -> Business & Streaming Analytics
  await dock.getByRole("button", { name: "Dashboard" }).click();
  await sidebar.getByRole("link", { name: "Dashboard", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible();
  await expect(page.getByText(`Operator: ${s.adminOperator.email}`, { exact: true })).toBeVisible();
  await expect(page.getByText("Operational Summary", { exact: true })).toBeVisible();
  await expect(page.getByText("Business Analytics", { exact: true })).toBeVisible();
  await expect(page.getByText("Streaming Analytics", { exact: true })).toBeVisible();
  await expect(page.getByText(/MVP Standard/i).first()).toBeVisible();
  await expect(page.getByText(/Seeded Media Pipeline Sample/i).first()).toBeVisible();

  await page.getByLabel("Analytics range").selectOption("7d");
  await expect(page).toHaveURL(/range=7d/);
  await page.getByRole("button", { name: "Export Business Analytics CSV" }).click();
  await expect(page.getByText(/metric,value/i)).toBeVisible();

  // 4. Module 2 (Content Studio): Dock -> Content Studio -> StreamIt Toolbar/Filter Drawer/DataTable -> /content/[id]
  await dock.getByRole("button", { name: "Content Studio" }).click();
  await sidebar.getByRole("link", { name: "Content Studio", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Content Studio" })).toBeVisible();
  await expect(page.getByTestId("content-toolbar")).toBeVisible();

  // CR-023 ViewModeToggle: List -> Thumbnail (3:4 portrait CoverCard) -> Square Grid (16:10) -> List
  const viewTablist = page.getByRole("tablist", { name: "View mode" });
  await viewTablist.getByRole("tab", { name: "Thumbnail" }).click();
  await expect(page.getByTestId("content-cover-grid")).toHaveClass(/studio-grid-portrait/);
  await viewTablist.getByRole("tab", { name: "Square Grid" }).click();
  await expect(page.getByTestId("content-cover-grid")).toHaveClass(/studio-grid-landscape/);
  await viewTablist.getByRole("tab", { name: "List" }).click();
  await expect(page.getByTestId("content-catalog-table")).toBeVisible();

  // Verify Advanced Filter slide-over drawer opens and closes cleanly
  await page.getByRole("button", { name: /Advanced Filter/i }).click();
  const filterDrawer = page.getByRole("dialog", { name: "Advanced Content Filters" });
  await expect(filterDrawer).toBeVisible();
  await expect(filterDrawer.getByLabel("Filter by type")).toBeVisible();
  await filterDrawer.getByRole("button", { name: "Done" }).click();
  await expect(filterDrawer).toBeHidden();

  await page.getByLabel("New title type").selectOption("series");
  await page.getByLabel("Title name", { exact: true }).fill("Live Admin Premiere");
  await page.getByLabel("URL slug", { exact: true }).fill("live-admin-premiere");
  await page.getByLabel("Maturity rating", { exact: true }).fill("pg13");
  await page.getByLabel("Synopsis", { exact: true }).fill("Zero-mock live Postgres series");
  await page.getByLabel("Genres (comma-separated)").fill("sci-fi, thriller");
  await page.getByLabel("Cast & Crew (Name:Role per line)").fill("Maya Lin:Director");
  await page.getByRole("button", { name: "Create Draft Title" }).click();
  await expect(page.getByText(/Created draft title Live Admin Premiere/i)).toBeVisible();

  // Navigate to dedicated per-media edit page (/content/[id])
  await page.getByRole("link", { name: "Edit Live Admin Premiere" }).click();
  await expect(page).toHaveURL(/\/content\/[0-9a-f-]+/i, { timeout: 10_000 });

  // Tab 1: Edit metadata (version 1 -> version 2)
  await page.getByLabel("Edit title name").fill("Live Admin Premiere Cut");
  await page.getByRole("button", { name: "Save Title Changes" }).click();
  await expect(page.getByText(/Updated title Live Admin Premiere Cut \(v2\)/i)).toBeVisible();

  // Tab 3: Territory rights US SVOD
  await page.getByRole("tab", { name: /Territory Rights/i }).click();
  await page.getByLabel("Territory country code").fill("US");
  await page.getByRole("button", { name: "Save Territory Right" }).click();
  await expect(page.getByText(/Territory US \(svod\) saved/i)).toBeVisible();

  // Tab 2: Queue video_source + poster uploads & inspect Media Assets Manager
  await page.getByRole("tab", { name: /Media Assets/i }).click();
  await page.getByLabel("Upload asset kind").selectOption("video_source");
  await page.getByRole("button", { name: /Queue Upload/i }).click();
  await expect(page.getByText(/Upload queued \(video_source\) for Live Admin Premiere Cut/i)).toBeVisible();

  await page.getByLabel("Upload asset kind").selectOption("poster");
  await page.getByRole("button", { name: /Queue Upload/i }).click();
  await expect(page.getByText(/Upload queued \(poster\) for Live Admin Premiere Cut/i)).toBeVisible();

  // Mark transcoded assets ready for WF-001 publish gate, refresh & verify ready asset
  const publishedTitleId = await s.markTitleAssetsReady("live-admin-premiere");
  await page.getByRole("button", { name: "Refresh Assets" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: /video_source/i })).toBeVisible();

  // Tab 4: Editorial workflow (WF-001) submit -> approve -> publish
  await page.getByRole("tab", { name: /Publishing/i }).click();
  await page.getByRole("button", { name: "Submit Review" }).click();
  await expect(page.getByText(/moved to review/i)).toBeVisible();
  await page.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText(/moved to approved/i)).toBeVisible();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByText(/moved to published/i)).toBeVisible();

  // Return to Content Studio & verify updated DataTable row + create child Episode & Collection
  await page.getByRole("link", { name: /Back to Content Studio/i }).click();
  await expect(page).toHaveURL(/\/content$/, { timeout: 10_000 });
  await expect(page.getByRole("link", { name: "Edit Live Admin Premiere Cut" })).toBeVisible();

  await page.getByLabel("New title type").selectOption("episode");
  await page.getByLabel("Parent title ID (optional)").fill(publishedTitleId);
  await page.getByLabel("Title name", { exact: true }).fill("Live Admin Episode 1");
  await page.getByLabel("URL slug", { exact: true }).fill("live-admin-ep1");
  await page.getByLabel("Related Title IDs (comma-separated UUIDs)").fill(publishedTitleId);
  await page.getByRole("button", { name: "Create Draft Title" }).click();
  await expect(page.getByText(/Created draft title Live Admin Episode 1/i)).toBeVisible();

  // CR-036: standalone Categories & Collections page removed. Assign the
  // published title to a collection on its edit page instead (the live
  // stack seeds no collections, so assert the empty-state affordance).
  await expect(page.getByRole("link", { name: "Categories & Collections" })).toHaveCount(0);
  await page.getByRole("link", { name: "Edit Live Admin Premiere Cut" }).click();
  await expect(page.getByRole("button", { name: /Collections(\s|$)/ })).toBeVisible();
  await page.getByRole("button", { name: /Collections(\s|$)/ }).click();
  await expect(page.getByText("No collections found.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Categories(\s|$)/ })).toBeVisible();

  // 4b. Media Queue (/jobs): Dock -> Streaming Infra -> Sidebar -> Media Queue
  await dock.getByRole("button", { name: "Streaming Infra" }).click();
  await sidebar.getByRole("link", { name: "Media Queue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Media Processing Queue" })).toBeVisible();
  await expect(page.getByText(s.seededAdminData.failedJobError)).toBeVisible();
  await page.getByRole("button", { name: `Retry job ${s.seededAdminData.failedJobId}` }).click();
  await expect(
    page.getByText(new RegExp(`Job ${s.seededAdminData.failedJobId} queued for retry`, "i")),
  ).toBeVisible();

  // 5. CR-019 & CR-018 App Experience Studio: Pages Directory -> + New Page -> /experience/studio -> Header/Menus -> Footer & Bootstrap:
  await dock.getByRole("button", { name: "App Experience" }).click();
  await sidebar.getByRole("link", { name: "Page Builder", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Pages", exact: true })).toBeVisible();

  // Fulfill synthetic CDN thumbnail requests so external test URLs don't trigger offline DNS errors
  await page.route("https://cdn.example/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        "base64",
      ),
    }),
  );

  // Create custom page via New Page modal -> opens /experience/studio cleanly on PG16
  await page.getByRole("button", { name: "+ New Page" }).first().click();
  await expect(page.getByRole("dialog", { name: "Create New Page" })).toBeVisible();
  await page.getByLabel("Page Name").fill("Anime Hub");
  await expect(page.getByLabel("Page Slug")).toHaveValue("anime-hub");
  await page.getByLabel("Thumbnail URL").fill("https://cdn.example/anime-cover.jpg");
  await page.getByLabel("Description").fill("Curated live anime showcases");
  await page.getByRole("button", { name: "Create & Open Studio" }).click();

  await expect(page).toHaveURL(/\/experience\/studio.*pageSlug=anime-hub/);
  await expect(page.getByTestId("exp-widget-toolbox")).toBeVisible();
  await expect(page.getByTestId("exp-section-canvas")).toBeVisible();
  await expect(page.getByTestId("exp-properties-inspector")).toBeVisible();

  // Verify Pages Directory search, Grid/List toggle, and Edit button returning into Studio
  await page.getByRole("link", { name: /Back to Pages/i }).click();
  await expect(page).toHaveURL(/\/experience$/);
  await expect(page.getByTestId("exp-pages-grid").getByText("Anime Hub")).toBeVisible();
  await page.getByRole("button", { name: "List View" }).click();
  await expect(page.getByTestId("exp-pages-table").getByText("Anime Hub")).toBeVisible();
  await page.getByRole("button", { name: "Grid View" }).click();
  await page.getByLabel("Search pages").fill("Anime Hub");
  await page.getByRole("link", { name: "Edit Anime Hub" }).click();
  await expect(page).toHaveURL(/\/experience\/studio.*pageSlug=anime-hub/);

  // Publish Mix (/home) & /movies SDUI layouts + rollback on PG16
  await page
    .getByRole("navigation", { name: "Core client pages" })
    .getByRole("button", { name: "Mix" })
    .click();
  await page.getByLabel("Target platform").selectOption("all");
  await page.getByLabel("Featured rail title").fill("Live Editorial Spotlights");
  await page.getByLabel("Placed Title IDs (comma-separated UUIDs)").fill(publishedTitleId);
  await page.getByRole("button", { name: /Save & Publish Experience/i }).click();
  await expect(page.getByText(/Experience configuration published/i)).toBeVisible();

  await page.getByLabel("Target platform").selectOption("web");
  await page
    .getByRole("navigation", { name: "Core client pages" })
    .getByRole("button", { name: "Movies" })
    .click();
  await expect(page.getByLabel("Target page slug")).toHaveValue("movies");
  await page.getByRole("button", { name: "Add Main Hero Banner" }).click();
  await page.getByRole("button", { name: "Add Top 10 Ranked Slider" }).click();
  await page.getByRole("button", { name: "Save Draft" }).click();
  await expect(page.getByText(/Experience draft saved/i)).toBeVisible();

  await page.getByRole("button", { name: "Add Continue Watching (Auto)" }).click();
  await page.getByRole("button", { name: /Save & Publish Experience/i }).click();
  await expect(page.getByText(/Experience configuration published \(movies/i)).toBeVisible();
  await page.getByRole("button", { name: "Restore v1" }).click();
  await expect(page.getByText(/Rolled back & published/i)).toBeVisible();

  const publicMoviesRes = await page.request.get(
    `${s.apiBaseUrl}/api/v1/experience/pages/movies?platform=web`,
    { headers: { "x-country-code": "US" } },
  );
  expect(publicMoviesRes.status()).toBe(200);
  const publicMoviesBody = await publicMoviesRes.json();
  expect(publicMoviesBody.pageSlug).toBe("movies");
  expect(publicMoviesBody.sections.length).toBeGreaterThanOrEqual(2);

  await page
    .getByRole("navigation", { name: "Core client pages" })
    .getByRole("button", { name: "Mix" })
    .click();
  await page.getByLabel("Target platform").selectOption("tv");
  await page.getByRole("button", { name: "Open TV preview" }).click();
  await expect(page.getByTestId("device-preview-tv")).toBeVisible();
  await expect(page.getByTestId("device-preview-tv").getByText("Live Editorial Spotlights")).toBeVisible();

  // Delete custom page from Pages directory and verify DB persistence
  await page.getByRole("link", { name: /Back to Pages/i }).click();
  await page.getByLabel("Search pages").fill("");
  await page.getByRole("button", { name: "Delete Anime Hub" }).click();
  await page.getByRole("button", { name: "Confirm Delete" }).click();
  await expect(page.getByText(/Deleted page "Anime Hub" cleanly/i)).toBeVisible();

  // 5b. WordPress-Style Header & Hierarchical Menu Studio (/experience/pages)
  await sidebar.getByRole("link", { name: "Header & Menus", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Header & Menus" })).toBeVisible();
  await expect(page.getByTestId("wp-pages-browser")).toBeVisible();
  await expect(page.getByTestId("client-header-preview")).toBeVisible();
  await page.getByTestId("wp-pages-browser").getByLabel(/Mix/i).check();
  await page.getByTestId("wp-pages-browser").getByLabel(/Movies/i).check();
  await page.getByRole("button", { name: "Add Selected to Menu" }).click();
  await page.getByRole("button", { name: "Make Sub-Item" }).last().click();
  await page.getByLabel("Logo shape").selectOption("square");
  await page.getByRole("button", { name: "Publish Navigation" }).click();
  await expect(page.getByText(/Navigation menu published/i)).toBeVisible();

  // 5c. Footer & Appearance Studio (/experience/appearance)
  await sidebar.getByRole("link", { name: "Footer & Appearance", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Footer & Appearance" })).toBeVisible();
  await expect(page.getByTestId("client-footer-preview")).toBeVisible();
  await page.getByLabel("Company / Brand Name").fill("TongdonTV Live Media");
  await page.getByRole("button", { name: "Add Footer Column" }).click();
  await page.getByLabel("Announcement banner text").fill("Live CR-018 App Experience Launch");
  await page.getByRole("button", { name: "Add Popup Modal" }).click();
  await page.getByRole("button", { name: "Publish Appearance" }).click();
  await expect(page.getByText(/Appearance & popups published/i)).toBeVisible();

  // 5d. Unified Client Shell Bootstrap endpoint on live PG16 + Redis7
  const bootstrapRes = await page.request.get(
    `${s.apiBaseUrl}/api/v1/experience/bootstrap?platform=web&pageSlug=movies`,
    { headers: { "x-country-code": "US" } },
  );
  expect(bootstrapRes.status()).toBe(200);
  const bootstrapBody = await bootstrapRes.json();
  expect(bootstrapBody.navigation.header.logoShape).toBe("square");
  expect(bootstrapBody.navigation.items.some((item: { parentId?: string | null }) => Boolean(item.parentId))).toBe(true);
  expect(bootstrapBody.appearance.footer.companyName).toBe("TongdonTV Live Media");
  expect(bootstrapBody.page.pageSlug).toBe("movies");
  expect(bootstrapBody.page.sections.length).toBeGreaterThanOrEqual(2);

  // 6. Finance & Support (/finance): Dock -> Finance -> Sidebar -> Finance & Support
  await dock.getByRole("button", { name: "Finance" }).click();
  await sidebar.getByRole("link", { name: "Finance & Support", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Finance & Support" })).toBeVisible();
  await page.getByLabel("Filter by customer email").fill(s.seededAdminData.customerEmail);
  await page.getByRole("button", { name: "Search Customers" }).click();

  await page.getByRole("button", { name: `Inspect customer ${s.seededAdminData.customerId}` }).click();
  await expect(page.getByText(`Support Context: ${s.seededAdminData.customerEmail}`)).toBeVisible();
  await expect(page.getByText(/Profiles \(1\):/i)).toBeVisible();
  await expect(page.getByText(/Devices \(1\):/i)).toBeVisible();

  await page.getByRole("button", { name: `Prefill refund ${s.seededAdminData.transactionId}` }).click();
  await page.getByLabel("Refund reason").fill("Live E2E audited customer refund");
  await page.getByRole("button", { name: "Issue Audited Refund" }).click();
  await expect(page.getByText(/Refund .+ issued/i)).toBeVisible();

  // 7. RBAC & Roles (/settings/rbac): Dock -> Administration -> Sidebar -> RBAC & Roles
  await dock.getByRole("button", { name: "Administration" }).click();
  await sidebar.getByRole("link", { name: "RBAC & Roles", exact: true }).click();
  await expect(page.getByRole("heading", { name: "RBAC Roles & Permissions" })).toBeVisible();
  await page.getByRole("button", { name: "Edit role support_operator" }).click();
  await page.getByLabel("Description").fill("Customer and device support operators (CR-006 verified)");
  await page.getByRole("button", { name: "Update role" }).click();
  await expect(page.getByText(/Role support_operator updated/i)).toBeVisible();

  // 8. Providers & Secrets (/settings/providers): Dock -> Streaming Infra -> Sidebar -> Providers & Secrets
  await dock.getByRole("button", { name: "Streaming Infra" }).click();
  await sidebar.getByRole("link", { name: "Providers & Secrets", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Providers & Secrets" })).toBeVisible();
  await page.getByRole("button", { name: "Load Live Providers" }).click();
  await expect(page.getByText(/Loaded 1 live provider configuration/i)).toBeVisible();

  await page.getByRole("button", { name: /Configure mediamtx/i }).click();
  const rotatedSecret = "live-rotated-webhook-secret-do-not-leak";
  await page.getByLabel("Base URL / Endpoint").fill("http://127.0.0.1:8889");
  await page.getByLabel("New signing secret (optional rotation)").fill(rotatedSecret);
  await page.getByRole("button", { name: "Save Provider Config" }).click();
  await expect(page.getByText(/Provider configuration saved for mediamtx/i)).toBeVisible();
  await expect(page.getByText("••••").first()).toBeVisible();
  await expect(page.getByText(rotatedSecret)).toHaveCount(0);

  // 9. Audit Logs (/audit): Dock -> Administration -> Sidebar -> Audit Logs
  await dock.getByRole("button", { name: "Administration" }).click();
  await sidebar.getByRole("link", { name: "Audit Logs", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Immutable Audit Logs" })).toBeVisible();
  await expect(
    page.getByText(/admin\.provider\.update|finance\.refund\.create|cms\.title\.create/i).first(),
  ).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);

  // CR-023 swatch preference reload persistence (after authenticated E2E journey, since DR-005 auth is in-memory)
  await header.getByRole("button", { name: "Theme swatches" }).click();
  await page
    .getByRole("region", { name: "Studio theme selector" })
    .getByRole("button", { name: "Emerald Spotlight" })
    .click();
  await expect(page.locator("html")).toHaveAttribute("style", /--theme-accent:\s*#10b981/i);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("style", /--theme-accent:\s*#10b981/i);
});
