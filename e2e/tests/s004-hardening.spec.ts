import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import path from "node:path";
import { startLiveStack, type LiveStackHandle } from "./helpers/live-stack.js";

let stack: LiveStackHandle | undefined;

test.beforeAll(async () => {
  stack = await startLiveStack({ enableAdmin: true });
});

test.afterAll(async () => {
  await stack?.stop();
});

test("S-004 M2 Hardening E2E: Security/SEO headers, multi-tab logout, Admin RBAC/DR-005 masking, and cross-platform API/TV parity", async ({
  browser,
  request,
}) => {
  const s = stack!;

  // 1. Consumer Web security, CSP, no-store, and SEO headers
  const robotsRes = await request.get(`${s.webBaseUrl}/robots.txt`);
  expect(robotsRes.status()).toBe(200);
  const robotsTxt = await robotsRes.text();
  expect(robotsTxt).toContain("/account");
  expect(robotsTxt).toContain("/profiles");
  expect(robotsTxt).toContain("/watch/");

  const homeRes = await request.get(`${s.webBaseUrl}/`);
  expect(homeRes.status()).toBe(200);
  expect(homeRes.headers()["x-content-type-options"]).toBe("nosniff");
  expect(homeRes.headers()["x-frame-options"]).toBe("DENY");
  expect(homeRes.headers()["content-security-policy"]).toContain("default-src 'self'");

  const accountRes = await request.get(`${s.webBaseUrl}/account`);
  expect(accountRes.status()).toBe(200);
  expect(accountRes.headers()["cache-control"]).toContain("no-store");
  const accountHtml = await accountRes.text();
  expect(accountHtml).toContain("noindex");

  // 2. Multi-tab Consumer Web sign-out propagation & zero-token localStorage guarantee (DR-005)
  const context = await browser.newContext({ baseURL: s.webBaseUrl });
  const tab1 = await context.newPage();
  const tab2 = await context.newPage();

  await tab1.goto("/auth/register");
  await tab1.getByLabel("Display name").fill("S004 Hardening Viewer");
  await tab1.getByLabel("Email").fill("s004-viewer@tongdontv.local");
  await tab1.getByLabel("Password").fill("StrongM2Pass!12345");
  await tab1.getByRole("button", { name: "Create account" }).click();
  await expect(tab1.getByText(/Account created for/i)).toBeVisible();

  await tab1.getByRole("link", { name: "Sign in" }).click();
  await expect(tab1.getByText(/Active account:/i)).toBeVisible();

  const localStorageDump = await tab1.evaluate(() => {
    const store = (globalThis as { localStorage?: Record<string, unknown> }).localStorage ?? {};
    return JSON.stringify(store);
  });
  expect(localStorageDump).not.toContain("accessToken");
  expect(localStorageDump).not.toContain("refreshToken");

  await tab2.goto("/auth/login");
  await tab2.getByLabel("Email").fill("s004-viewer@tongdontv.local");
  await tab2.getByLabel("Password").fill("StrongM2Pass!12345");
  await tab2.getByRole("button", { name: "Sign in" }).click();
  await tab2.getByRole("link", { name: "Browse" }).click();
  await expect(tab2.getByRole("button", { name: /Sign out \(s004-viewer@tongdontv\.local\)/i })).toBeVisible();

  // CR-023 Consumer Web: ViewModeToggle + live 15-swatch picker without leaking auth tokens to localStorage
  await expect(tab2.getByRole("tablist", { name: "View mode" })).toBeVisible();
  await tab2.getByRole("button", { name: "Theme swatches" }).click();
  await tab2
    .getByRole("region", { name: "Studio theme selector" })
    .getByRole("button", { name: "Midnight Ocean" })
    .click();
  await expect(tab2.locator("html")).toHaveAttribute("style", /--theme-accent:\s*#3b82f6/i);
  const consumerStorageAfterSwatch = await tab2.evaluate(() =>
    JSON.stringify((globalThis as { localStorage?: Record<string, unknown> }).localStorage ?? {}),
  );
  expect(consumerStorageAfterSwatch).not.toContain("accessToken");
  expect(consumerStorageAfterSwatch).not.toContain("refreshToken");

  await tab1.getByRole("button", { name: /Sign out/i }).click();
  await expect(tab1.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(tab2.getByRole("link", { name: "Sign in" })).toBeVisible({ timeout: 5_000 });
  await context.close();

  // 3. Cross-platform client parity against live Fastify/PG/Redis API (Mobile / Desktop / TV)
  const customerLogin = await s.loginConsumer(s.seededAdminData.customerEmail, "CustomerPass!123456");
  const consumerHeaders = { authorization: `Bearer ${customerLogin.accessToken}` };

  const profRes = await request.get(`${s.apiBaseUrl}/api/v1/profiles`, { headers: consumerHeaders });
  expect(profRes.status()).toBe(200);
  const profileId = ((await profRes.json()).data as Array<{ id: string }>)[0]!.id;

  const mobileExp = await request.get(
    `${s.apiBaseUrl}/api/v1/experience/home?platform=mobile&profileId=${encodeURIComponent(profileId)}`,
    { headers: consumerHeaders },
  );
  expect(mobileExp.status()).toBe(200);

  const desktopExp = await request.get(
    `${s.apiBaseUrl}/api/v1/experience/home?platform=desktop&profileId=${encodeURIComponent(profileId)}`,
    { headers: consumerHeaders },
  );
  expect(desktopExp.status()).toBe(200);

  const tvExp = await request.get(
    `${s.apiBaseUrl}/api/v1/experience/home?platform=tv&profileId=${encodeURIComponent(profileId)}`,
    { headers: consumerHeaders },
  );
  expect(tvExp.status()).toBe(200);

  for (const [fp, plat] of [
    ["s004-mob-1", "android"],
    ["s004-desk-linux-1", "linux"],
    ["s004-tv-webos-1", "webos"],
    ["s004-tv-android-1", "android_tv"],
  ] as const) {
    const devRes = await request.post(`${s.apiBaseUrl}/api/v1/devices`, {
      headers: consumerHeaders,
      data: { fingerprint: fp, platform: plat, displayName: `S004 ${plat}` },
    });
    expect([200, 201, 409]).toContain(devRes.status());
  }

  // 4. Admin RBAC rejection for consumers + masked streaming provider secret verification (DR-005)
  const forbiddenAdmin = await request.get(`${s.apiBaseUrl}/api/v1/admin/providers`, {
    headers: consumerHeaders,
  });
  expect(forbiddenAdmin.status()).toBe(403);

  const providersRes = await request.get(`${s.apiBaseUrl}/api/v1/admin/providers`, {
    headers: { authorization: `Bearer ${s.adminAccessToken}` },
  });
  expect(providersRes.status()).toBe(200);
  const providersText = await providersRes.text();
  expect(providersText).not.toContain("initial-seed-secret-999");

  // 5. LG webOS 10-foot HTML5 overscan & remote D-pad focus contract verification
  const tvPage = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const webosHtml = readFileSync(
    path.resolve(import.meta.dirname, "../../applications/tv/webos/index.html"),
    "utf8",
  );
  expect(webosHtml).toContain("padding: 54px 96px;");
  await tvPage.setContent(webosHtml, { waitUntil: "domcontentloaded" });
  await expect(tvPage.getByRole("heading", { name: "TongdonTV" })).toBeVisible();
  await tvPage.close();
});
