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
        mfaRequired: false,
        user: { id: "sa-1", email: "super@tongdontv.local", status: "active" },
        tokens: { accessToken: fakeJwt, refreshToken: "rt-1", expiresIn: 900 },
      }),
    });
  });

  const fakeJwt = [
    Buffer.from(JSON.stringify({ alg: "EdDSA", typ: "JWT" })).toString("base64url"),
    Buffer.from(
      JSON.stringify({ sub: "sa-1", roles: ["super_admin"], mfaVerified: false }),
    ).toString("base64url"),
    "sig",
  ].join(".");

  await page.setViewportSize({ width: 1366, height: 820 });
  await page.goto("/login");
  await page.getByLabel("Operator email").fill("super@tongdontv.local");
  await page.getByLabel("Password").fill("SuperPassword!12345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10_000 });

  const sidebar = page.getByRole("complementary", { name: "Level 2 module sidebar" });
  const header = page.getByRole("banner");
  const dock = page.getByRole("navigation", { name: "Level 1 modules dock" });
  const subSidebar = page.getByRole("complementary", { name: "Level 3 sub-sidebar" });

  await expect(sidebar).toBeVisible();
  await expect(header).toBeVisible();
  await expect(dock).toBeVisible();
  await expect(subSidebar).toBeVisible();

  // Geometry checks (CR-013):
  // 1. Sub-Sidebar sits flush against Main Sidebar (zero separation gap, same height, aligned y),
  // 2. Header starts strictly after both Sidebars,
  // 3. Dock stays centered horizontally on the screen regardless of sidebar collapse / sub-sidebar state.
  const sidebarBox = await sidebar.boundingBox();
  const subSidebarBox = await subSidebar.boundingBox();
  const headerBox = await header.boundingBox();
  const dockBox = await dock.boundingBox();
  expect(sidebarBox).not.toBeNull();
  expect(subSidebarBox).not.toBeNull();
  expect(headerBox).not.toBeNull();
  expect(dockBox).not.toBeNull();
  expect(Math.abs(subSidebarBox!.x - (sidebarBox!.x + sidebarBox!.width))).toBeLessThanOrEqual(1);
  expect(Math.abs(subSidebarBox!.width - sidebarBox!.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(subSidebarBox!.height - sidebarBox!.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(subSidebarBox!.y - sidebarBox!.y)).toBeLessThanOrEqual(2);
  expect(headerBox!.x).toBeGreaterThanOrEqual(subSidebarBox!.x + subSidebarBox!.width - 2);
  expect(Math.abs(dockBox!.x + dockBox!.width / 2 - 1366 / 2)).toBeLessThanOrEqual(4);
  expect(dockBox!.y).toBeGreaterThan(600);
  expect(headerBox!.height).toBeLessThanOrEqual(66);
  await expect(page.locator(".admin-page-heading")).toHaveCount(0);
  await expect(header.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible();
  await expect(header.getByRole("button", { name: /Sub-Menu|Show sub-sidebar/i })).toHaveCount(0);
  await expect(header.getByRole("button", { name: "Sign out" })).toHaveAttribute("data-hint", "Sign out");

  // Rounded outer sidebar layout & zoom hover transforms restored under CR-015
  const chromeStyle = await sidebar.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      radiusTopLeft: style.borderTopLeftRadius,
      radiusBottomLeft: style.borderBottomLeftRadius,
    };
  });
  expect(chromeStyle.radiusTopLeft).toBe("20px");
  expect(chromeStyle.radiusBottomLeft).toBe("20px");

  // Smooth CSS transitions are attached to shell state changes
  const transitionMeta = await sidebar.evaluate((el) => {
    const ws = el.parentElement ? getComputedStyle(el.parentElement) : null;
    const dockEl = document.querySelector(".admin-dock");
    return {
      sidebarDur: getComputedStyle(el).transitionDuration,
      workspaceDur: ws?.transitionDuration ?? "0s",
      dockDur: dockEl ? getComputedStyle(dockEl).transitionDuration : "0s",
    };
  });
  expect(transitionMeta.sidebarDur).not.toBe("0s");
  expect(transitionMeta.workspaceDur).not.toBe("0s");

  // Logo collapses Sidebar -> wait for smooth transition to compact 64px width & verify Dock stays centered
  const beforeWidth = sidebarBox!.width;
  await sidebar.getByRole("button", { name: /Collapse sidebar/i }).click();
  await expect
    .poll(async () => (await sidebar.boundingBox())!.width, { timeout: 3_000 })
    .toBeLessThanOrEqual(68);
  expect((await sidebar.boundingBox())!.width).toBeLessThan(beforeWidth);
  const dockAfterCollapse = await dock.boundingBox();
  expect(Math.abs(dockAfterCollapse!.x + dockAfterCollapse!.width / 2 - 1366 / 2)).toBeLessThanOrEqual(4);

  // Close Sub-Sidebar -> verify Dock STILL stays viewport-centered, then reopen Sub-Sidebar via Sidebar link
  await subSidebar.getByRole("button", { name: "Close sub-sidebar" }).click();
  await expect(subSidebar).toBeHidden();
  const dockAfterCloseSub = await dock.boundingBox();
  expect(Math.abs(dockAfterCloseSub!.x + dockAfterCloseSub!.width / 2 - 1366 / 2)).toBeLessThanOrEqual(4);
  await sidebar.getByRole("link", { name: "Revenue & Churn" }).click();
  await expect(subSidebar).toBeVisible();

  // Switch Dock L1 -> Live Streaming (planned roadmap)
  await dock.getByRole("button", { name: "Live Streaming" }).click();
  await expect(sidebar.getByRole("link", { name: "Live Dashboard" })).toBeVisible();
});
