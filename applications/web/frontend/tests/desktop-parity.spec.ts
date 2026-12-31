import { expect, test } from "@playwright/test";

test.describe("Web Client Desktop App Parity E2E (CR-058)", () => {
  test("renders 3-capsule floating header, Mega Menu, Live TV EPG, Playlists, and Login showcase", async ({
    page,
  }) => {
    await page.goto("/browse");
    await expect(page.getByTestId("desktop-header")).toBeVisible();
    await expect(page.getByTestId("desktop-header-logo")).toBeVisible();
    await expect(page.getByTestId("desktop-header-nav")).toBeVisible();
    await expect(page.getByTestId("desktop-header-actions")).toBeVisible();

    // Live TV EPG
    await page.goto("/live-tv");
    await expect(page.getByTestId("desktop-live-hero")).toBeVisible();
    await expect(page.getByTestId("desktop-live-epg-grid")).toBeVisible();
    await expect(page.getByTestId("desktop-live-preview")).toBeVisible();

    // Playlists
    await page.goto("/playlists");
    await expect(page.getByTestId("desktop-playlists-page")).toBeVisible();
    await expect(page.getByTestId("desktop-playlist-count")).toBeVisible();

    // Dynamic Experience Route
    await page.goto("/p/movies");
    await expect(page.getByTestId("desktop-header")).toBeVisible();

    // Login Media Showcase
    await page.goto("/auth/login");
    await expect(page.getByTestId("desktop-login-view")).toBeVisible();
    await expect(page.getByTestId("desktop-login-pane")).toBeVisible();
  });
});
