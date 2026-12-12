import { expect, test } from "@playwright/test";
import { computeStripeSignatureHeader } from "@tongdontv/services/commerce";
import { startLiveStack, type LiveStackHandle } from "./helpers/live-stack.js";

let stack: LiveStackHandle | undefined;

test.beforeAll(async () => {
  stack = await startLiveStack();
});

test.afterAll(async () => {
  await stack?.stop();
});

test("S-003 Cross-Client MVP E2E: CMS publish -> Consumer Web register/checkout webhook -> authorized playback + negative DR-001/DR-003/DR-004/DR-005 checks", async ({
  page,
  request,
}) => {
  const apiUrl = stack!.apiBaseUrl;
  const adminToken = stack!.adminAccessToken;
  const financeToken = stack!.financeAccessToken;
  const webhookSecret = stack!.webhookSecret;

  // 1. Admin creates title draft + issues asset upload URLs + completes packaging + sets US territory + publishes
  const createTitleRes = await request.post(`${apiUrl}/api/v1/admin/titles`, {
    headers: { authorization: `Bearer ${adminToken}` },
    data: {
      slug: "s003-live-odyssey",
      type: "movie",
      title: "S003 Live Odyssey",
      synopsis: "Live end-to-end PG16/Redis/Next.js premiere",
      maturityRating: "pg13",
    },
  });
  expect(createTitleRes.status()).toBe(201);
  const titleId = (await createTitleRes.json()).data.id as string;

  const vidRes = await request.post(`${apiUrl}/api/v1/admin/assets/upload-url`, {
    headers: { authorization: `Bearer ${adminToken}` },
    data: {
      titleId,
      kind: "video_source",
      filename: "odyssey.mp4",
      contentType: "video/mp4",
      byteSize: 4096,
      checksum: "sha256:s003-vid",
    },
  });
  expect(vidRes.status()).toBe(201);
  const videoAssetId = (await vidRes.json()).assetId as string;

  const posterRes = await request.post(`${apiUrl}/api/v1/admin/assets/upload-url`, {
    headers: { authorization: `Bearer ${adminToken}` },
    data: {
      titleId,
      kind: "poster",
      filename: "odyssey.jpg",
      contentType: "image/jpeg",
      byteSize: 1024,
      checksum: "sha256:s003-poster",
    },
  });
  expect(posterRes.status()).toBe(201);

  await stack!.markAssetReady(videoAssetId);

  await request.post(`${apiUrl}/api/v1/admin/titles/${titleId}/territories`, {
    headers: { authorization: `Bearer ${adminToken}` },
    data: { countryCode: "US", accessType: "svod", isAllowed: true },
  });

  const revRes = await request.post(`${apiUrl}/api/v1/admin/titles/${titleId}/transition`, {
    headers: { authorization: `Bearer ${adminToken}` },
    data: { targetStatus: "review" },
  });
  expect(revRes.status()).toBe(200);

  const pubRes = await request.post(`${apiUrl}/api/v1/admin/titles/${titleId}/transition`, {
    headers: { authorization: `Bearer ${adminToken}` },
    data: { targetStatus: "published" },
  });
  expect(pubRes.status()).toBe(200);

  await request.put(`${apiUrl}/api/v1/admin/experience`, {
    headers: { authorization: `Bearer ${adminToken}` },
    data: {
      platform: "web",
      publish: true,
      layoutJson: {
        hero: { titleId },
        rails: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            title: "S003 Premieres",
            titleIds: [titleId],
          },
        ],
      },
    },
  });

  // 2. Consumer Web registers account -> signs in -> registers web device -> denied before subscribing
  await page.goto("/auth/register");
  await page.getByLabel("Display name").fill("S003 Viewer");
  await page.getByLabel("Email").fill("s003-viewer@tongdontv.local");
  await page.getByLabel("Password").fill("StrongConsumerPass!123");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/Account created for/i)).toBeVisible();

  await page.getByRole("link", { name: "Sign in" }).click();
  await expect(page.getByText(/Active account:/i)).toBeVisible();

  await page.getByRole("link", { name: "Account & Devices" }).click();
  await page.getByLabel("Device name").fill("Live Chromium");
  await page.getByRole("button", { name: "Register this device" }).click();
  await expect(page.getByText("Live Chromium")).toBeVisible();
  await page.goBack();

  await page.getByRole("link", { name: "Browse" }).click();
  await expect(page.getByRole("heading", { name: "S003 Premieres" })).toBeVisible();
  await page.getByRole("link", { name: /S003 Live Odyssey/i }).first().click();
  await page.getByRole("link", { name: "Watch Now" }).click();
  await expect(page.getByText(/Active subscription or purchase required/i)).toBeVisible();

  // 3. Consumer opens Plans -> Checkout stays pending until verified Stripe webhook reconciles
  await page.getByRole("link", { name: "Plans", exact: true }).click();
  await page.getByRole("button", { name: "Subscribe MVP Standard" }).click();
  await expect(page.getByText(/Pending payment webhook confirmation/i)).toBeVisible();

  const viewerId = await stack!.findUserIdByEmail("s003-viewer@tongdontv.local");
  const webhookPayload = JSON.stringify({
    id: "evt_s003_live_001",
    type: "checkout.session.completed",
    data: {
      userId: viewerId,
      planId: stack!.defaultPlanId,
      purchaseType: "subscription",
      amountMinor: 1299,
      currency: "USD",
      providerSubscriptionId: "sub_s003_001",
    },
  });

  // Bad signature rejected (401)
  const badWebhook = await request.post(`${apiUrl}/api/v1/webhooks/payments/stripe`, {
    headers: { "content-type": "application/json", "stripe-signature": "t=1700000000,v1=bad" },
    data: webhookPayload,
  });
  expect(badWebhook.status()).toBe(401);

  // Valid signature activates entitlement + idempotent duplicate check (DR-003)
  const sig = computeStripeSignatureHeader({ rawBody: webhookPayload, secret: webhookSecret });
  const okWebhook1 = await request.post(`${apiUrl}/api/v1/webhooks/payments/stripe`, {
    headers: { "content-type": "application/json", "stripe-signature": sig },
    data: webhookPayload,
  });
  expect(okWebhook1.status()).toBe(200);
  expect((await okWebhook1.json()).idempotentDuplicate).toBe(false);

  const okWebhook2 = await request.post(`${apiUrl}/api/v1/webhooks/payments/stripe`, {
    headers: { "content-type": "application/json", "stripe-signature": sig },
    data: webhookPayload,
  });
  expect(okWebhook2.status()).toBe(200);
  expect((await okWebhook2.json()).idempotentDuplicate).toBe(true);

  await page.getByRole("button", { name: "Refresh Entitlement Status" }).click();
  await expect(page.getByText(/Subscription active/i)).toBeVisible();

  // 4. Now watch succeeds in Chromium against live API playback authorization
  await page.getByRole("link", { name: "Browse" }).click();
  await page.getByRole("link", { name: /S003 Live Odyssey/i }).first().click();
  await page.getByRole("link", { name: "Watch Now" }).click();
  await expect(page.getByLabel("TongdonTV Video Player")).toBeVisible();
  await page.getByRole("button", { name: "Stop Playback" }).click();
  await expect(page.getByText(/lease released/i)).toBeVisible();

  // 5. Geo-blocked playback attempt via API returns 403 & finance operator issues audited refund
  const consumerTokens = await stack!.loginConsumer("s003-viewer@tongdontv.local", "StrongConsumerPass!123");
  const profilesRes = await request.get(`${apiUrl}/api/v1/profiles`, {
    headers: { authorization: `Bearer ${consumerTokens.accessToken}` },
  });
  const profileId = (await profilesRes.json()).data[0].id as string;
  const devicesRes = await request.get(`${apiUrl}/api/v1/devices`, {
    headers: { authorization: `Bearer ${consumerTokens.accessToken}` },
  });
  const deviceId = (await devicesRes.json()).data[0].id as string;

  const geoDenied = await request.post(`${apiUrl}/api/v1/playback/authorize`, {
    headers: { authorization: `Bearer ${consumerTokens.accessToken}`, "x-country-code": "JP" },
    data: { titleId, profileId, deviceId, preferredProtocol: "hls" },
  });
  expect(geoDenied.status()).toBe(403);

  const txId = await stack!.findTransactionIdByEvent("evt_s003_live_001");
  const refundRes = await request.post(`${apiUrl}/api/v1/admin/refunds`, {
    headers: { authorization: `Bearer ${financeToken}` },
    data: { paymentTransactionId: txId, amountMinor: 1299, reason: "S-003 Demo Refund" },
  });
  expect(refundRes.status()).toBe(201);
});
