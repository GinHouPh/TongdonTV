import { expect, test } from "@playwright/test";

test("CR-009 Admin 3-level Dock/Sidebar/Sub-Sidebar/Header geometry and navigation", async ({
  page,
}) => {
  await page.route("**/api/admin/health", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ status: "ok", service: "admin", upstream: { status: "ready" } }),
    });
  });

  await page.route("**/api/v1/admin/**", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ data: [], pagination: { total: 0, page: 1, limit: 20, pages: 1 } }),
    });
  });

  await page.route("**/api/v1/auth/login", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        mfaRequired: true,
        mfaChallengeToken: "chal-cr009",
        user: { id: "sa-1", email: "super@tongdontv.local", status: "active" },
      }),
    });
  });

  const fakeJwt = [
    Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url"),
    Buffer.from(
      JSON.stringify({ sub: "sa-1", roles: ["super_admin"], mfaVerified: true }),
    ).toString("base64url"),
    "sig",
  ].join(".");

  await page.route("**/api/v1/auth/mfa/verify", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        user: { id: "sa-1", email: "super@tongdontv.local", status: "active" },
        tokens: { accessToken: fakeJwt, refreshToken: "rt-1", expiresInSeconds: 900 },
      }),
    });
  });

  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Continue to MFA" }).click();
  await page.getByLabel("Authenticator code").fill("123456");
  await page.getByRole("button", { name: "Verify MFA & Sign in" }).click();
  await page.getByRole("link", { name: "Open Dashboard" }).click();

  const sidebar = page.getByRole("complementary", { name: "Level 2 module sidebar" });
  const header = page.getByRole("banner");
  const dock = page.getByRole("navigation", { name: "Level 1 modules dock" });
  const subSidebar = page.getByRole("complementary", { name: "Level 3 sub-sidebar" });

  await expect(sidebar).toBeVisible();
  await expect(header).toBeVisible();
  await expect(dock).toBeVisible();
  await expect(subSidebar).toBeVisible();

  // Geometry checks: Sub-Sidebar sits directly after Main Sidebar (same size, same height),
  // Header starts after both Sidebars, and Dock sits inside the right pane with zero Sidebar overlap
  const sidebarBox = await sidebar.boundingBox();
  const subSidebarBox = await subSidebar.boundingBox();
  const headerBox = await header.boundingBox();
  const dockBox = await dock.boundingBox();
  expect(sidebarBox).not.toBeNull();
  expect(subSidebarBox).not.toBeNull();
  expect(headerBox).not.toBeNull();
  expect(dockBox).not.toBeNull();
  expect(subSidebarBox!.x).toBeGreaterThanOrEqual(sidebarBox!.x + sidebarBox!.width - 2);
  expect(Math.abs(subSidebarBox!.width - sidebarBox!.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(subSidebarBox!.height - sidebarBox!.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(subSidebarBox!.y - sidebarBox!.y)).toBeLessThanOrEqual(2);
  expect(headerBox!.x).toBeGreaterThanOrEqual(subSidebarBox!.x + subSidebarBox!.width - 2);
  expect(dockBox!.x).toBeGreaterThanOrEqual(subSidebarBox!.x + subSidebarBox!.width - 2);
  expect(dockBox!.y).toBeGreaterThan(600);

  // Logo collapses Sidebar
  const beforeWidth = sidebarBox!.width;
  await sidebar.getByRole("button", { name: /Collapse sidebar/i }).click();
  const afterBox = await sidebar.boundingBox();
  expect(afterBox!.width).toBeLessThan(beforeWidth);

  // Close & reopen Sub-Sidebar
  await subSidebar.getByRole("button", { name: "Close sub-sidebar" }).click();
  await expect(subSidebar).toBeHidden();
  await header.getByRole("button", { name: "Show sub-sidebar" }).click();
  await expect(subSidebar).toBeVisible();

  // Switch Dock L1 -> Live Streaming (planned roadmap)
  await dock.getByRole("button", { name: "Live Streaming" }).click();
  await expect(sidebar.getByRole("link", { name: "Live Dashboard" })).toBeVisible();
});
