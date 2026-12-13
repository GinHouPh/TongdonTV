import { expect, test } from "@playwright/test";
import { generateTotpCode } from "@tongdontv/services/identity";
import { startLiveStack, type LiveStackHandle } from "./helpers/live-stack.js";

let stack: LiveStackHandle | undefined;

test.beforeAll(async () => {
  stack = await startLiveStack({ enableAdmin: true });
});

test.afterAll(async () => {
  await stack?.stop();
});

test("CR-006 Live Stack Admin Panel E2E: MFA login -> Dashboard -> Content Studio -> Media Queue -> Experience -> Finance -> RBAC -> Providers -> Audit Logs", async ({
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

  // 1. Real MFA Login on Admin Console (:3101 -> Fastify :4000 -> PG/Redis)
  await page.goto(`${s.adminBaseUrl}/login`);
  await page.getByLabel("Operator email").fill(s.adminOperator.email);
  await page.getByLabel("Password").fill(s.adminOperator.password);
  await page.getByRole("button", { name: "Continue to MFA" }).click();

  await expect(page.getByLabel("Authenticator code")).toBeVisible();
  const totpCode = generateTotpCode(s.adminOperator.totpSecret);
  await page.getByLabel("Authenticator code").fill(totpCode);
  await page.getByRole("button", { name: "Verify MFA & Sign in" }).click();

  await expect(page.getByText(`MFA verified for ${s.adminOperator.email}`)).toBeVisible();

  // 2. Dashboard: live Postgres metrics + operational modules
  await page.getByRole("link", { name: "Open Dashboard" }).click();
  await expect(page.getByRole("heading", { name: "Admin Dashboard" })).toBeVisible();
  await expect(page.getByText(`Operator: ${s.adminOperator.email}`)).toBeVisible();
  await expect(page.getByText("Operational Summary", { exact: true })).toBeVisible();
  await expect(page.getByText("Total Titles")).toBeVisible();

  // 3. Content Studio (/content): Create draft -> Edit metadata -> Territory US -> Upload assets -> Publish
  await page.getByRole("link", { name: "Content Studio", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Content Studio" })).toBeVisible();

  await page.getByLabel("Title name", { exact: true }).fill("Live Admin Premiere");
  await page.getByLabel("URL slug", { exact: true }).fill("live-admin-premiere");
  await page.getByLabel("Maturity rating", { exact: true }).fill("pg13");
  await page.getByLabel("Synopsis", { exact: true }).fill("Zero-mock live Postgres movie");
  await page.getByRole("button", { name: "Create Draft Title" }).click();
  await expect(page.getByText(/Created draft title Live Admin Premiere/i)).toBeVisible();

  // Edit metadata (version 1 -> version 2)
  await page.getByRole("button", { name: "Edit Live Admin Premiere" }).click();
  await page.getByLabel("Edit title name").fill("Live Admin Premiere Cut");
  await page.getByRole("button", { name: "Save Title Changes" }).click();
  await expect(page.getByText(/Updated title Live Admin Premiere Cut \(v2\)/i)).toBeVisible();

  // Territory rights US SVOD
  await page.getByRole("button", { name: "Territory Rights Live Admin Premiere Cut" }).click();
  await page.getByLabel("Territory country code").fill("US");
  await page.getByRole("button", { name: "Save Territory Right" }).click();
  await expect(page.getByText(/Territory US \(svod\) saved/i)).toBeVisible();

  // Queue video_source + poster uploads against live Fastify + PG
  await page.getByLabel("Upload asset kind").selectOption("video_source");
  await page.getByRole("button", { name: "Queue Upload Live Admin Premiere Cut" }).click();
  await expect(page.getByText(/Upload queued \(video_source\) for Live Admin Premiere Cut/i)).toBeVisible();

  await page.getByLabel("Upload asset kind").selectOption("poster");
  await page.getByRole("button", { name: "Queue Upload Live Admin Premiere Cut" }).click();
  await expect(page.getByText(/Upload queued \(poster\) for Live Admin Premiere Cut/i)).toBeVisible();

  // Mark transcoded assets ready for WF-001 publish gate, then submit -> approve -> publish
  const publishedTitleId = await s.markTitleAssetsReady("live-admin-premiere");
  await page.getByRole("button", { name: "Submit Review Live Admin Premiere Cut" }).click();
  await expect(page.getByText(/moved to review/i)).toBeVisible();
  await page.getByRole("button", { name: "Approve Live Admin Premiere Cut" }).click();
  await expect(page.getByText(/moved to approved/i)).toBeVisible();
  await page.getByRole("button", { name: "Publish Live Admin Premiere Cut" }).click();
  await expect(page.getByText(/moved to published/i)).toBeVisible();

  // 4. Media Queue (/jobs): see seeded failed job and trigger safe retry
  await page.getByRole("link", { name: "Media Queue", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Media Processing Queue" })).toBeVisible();
  await expect(page.getByText(s.seededAdminData.failedJobError)).toBeVisible();
  await page.getByRole("button", { name: `Retry job ${s.seededAdminData.failedJobId}` }).click();
  await expect(
    page.getByText(new RegExp(`Job ${s.seededAdminData.failedJobId} queued for retry`, "i")),
  ).toBeVisible();

  // 5. Experience Rails (/experience): place published title and inspect 10-foot TV safe area
  await page.getByRole("link", { name: "Experience Rails", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Experience Rail Builder" })).toBeVisible();
  await page.getByLabel("Featured rail title").fill("Live Editorial Spotlights");
  await page.getByLabel("Placed Title IDs (comma-separated UUIDs)").fill(publishedTitleId);
  await page.getByRole("button", { name: /Save & Publish Experience/i }).click();
  await expect(page.getByText("Experience configuration published.")).toBeVisible();

  await page.getByLabel("Target platform").selectOption("tv");
  await expect(page.getByTestId("device-preview-tv")).toBeVisible();
  await expect(page.getByText("Live Editorial Spotlights")).toBeVisible();

  // 6. Finance & Support (/finance): inspect seeded customer detail + prefill & issue audited refund
  await page.getByRole("link", { name: "Finance & Support", exact: true }).click();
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

  // 7. RBAC & Roles (/settings/rbac): edit existing role via PATCH
  await page.getByRole("link", { name: "RBAC & Roles", exact: true }).click();
  await expect(page.getByRole("heading", { name: "RBAC Roles & Permissions" })).toBeVisible();
  await page.getByRole("button", { name: "Edit role support_operator" }).click();
  await page.getByLabel("Description").fill("Customer and device support operators (CR-006 verified)");
  await page.getByRole("button", { name: "Update role" }).click();
  await expect(page.getByText(/Role support_operator updated/i)).toBeVisible();

  // 8. Providers & Secrets (/settings/providers): load live DB provider, rotate secret, verify DR-005 masking
  await page.getByRole("link", { name: "Providers & Secrets", exact: true }).click();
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

  // 9. Audit Logs (/audit): verify immutable DB audit records were recorded
  await page.getByRole("link", { name: "Audit Logs", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Immutable Audit Logs" })).toBeVisible();
  await expect(
    page.getByText(/admin\.provider\.update|finance\.refund\.create|cms\.title\.create/i).first(),
  ).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
