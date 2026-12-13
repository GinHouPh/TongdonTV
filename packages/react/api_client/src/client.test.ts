import { describe, expect, it, vi } from "vitest";
import { ApiClientError, TongdonApiClient } from "./index.js";

describe("TongdonApiClient (OpenAPI typed client)", () => {
  it("registers, logs in, lists profiles, and handles 409 ERR_AUTH_DEVICE_LIMIT", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: "u-1", email: "viewer@tongdontv.local", status: "active" },
            tokens: { accessToken: "at-1", refreshToken: "rt-1", expiresIn: 900 },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "p-1",
                displayName: "Main",
                maturityRating: "adult",
                isKids: false,
                preferredLocale: "en",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "ERR_AUTH_DEVICE_LIMIT",
              message: "Device limit reached.",
              correlationId: "00000000-0000-4000-8000-000000000010",
            },
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ),
      );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });

    const reg = await client.register({
      email: "viewer@tongdontv.local",
      password: "VeryStrongPassword!123",
      displayName: "Main",
    });
    expect(reg.tokens.accessToken).toBe("at-1");
    client.setAccessToken(reg.tokens.accessToken);

    const profiles = await client.listProfiles();
    expect(profiles.data[0]?.displayName).toBe("Main");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://127.0.0.1:4000/api/v1/profiles",
      expect.objectContaining({
        headers: expect.objectContaining({ authorization: "Bearer at-1" }),
      }),
    );

    await expect(
      client.registerDevice({ fingerprint: "fp-6", platform: "web", displayName: "Extra" }),
    ).rejects.toMatchObject({
      status: 409,
      code: "ERR_AUTH_DEVICE_LIMIT",
    } satisfies Partial<ApiClientError>);
  });

  it("calls CR-006 Admin operational methods and propagates 409 conflict on title update", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ total: 2, byStatus: { draft: 1, published: 1 } }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "tr-1",
              titleId: "t-1",
              countryCode: "US",
              accessType: "svod",
              validFrom: "2026-12-13T00:00:00Z",
              validUntil: null,
              isAllowed: true,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                id: "job-1",
                assetId: "a-1",
                titleId: "t-1",
                titleName: "Horizon",
                kind: "video_source",
                storageKey: "uploads/t-1/src.mp4",
                status: "failed",
                attempts: 1,
                errorSummary: "ffmpeg exited 1",
              },
            ],
            pagination: { total: 1, page: 1, limit: 20, pages: 1 },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "job-1",
              assetId: "a-1",
              titleId: "t-1",
              titleName: "Horizon",
              kind: "video_source",
              storageKey: "uploads/t-1/src.mp4",
              status: "queued",
              attempts: 2,
              errorSummary: null,
            },
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: "u-1", email: "cust@tongdontv.local", status: "active" },
            profiles: [],
            devices: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            subscriptions: [],
            entitlements: [],
            transactions: [],
            refunds: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ activeSubscriptions: 3, totalTransactions: 5, totalRefunds: 1 }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ id: "p-1", adapterKey: "mediamtx", config: { signingSecret: "••••" }, isActive: true }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "ERR_CONFLICT",
              message: "Title version mismatch",
              correlationId: "corr-9",
            },
          }),
          { status: 409, headers: { "content-type": "application/json" } },
        ),
      );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });
    client.setAccessToken("admin-at");

    const titleSum = await client.adminGetTitleSummary();
    expect(titleSum.total).toBe(2);

    const right = await client.adminUpsertTerritoryRight("t-1", {
      countryCode: "US",
      accessType: "svod",
      isAllowed: true,
    });
    expect(right.data.countryCode).toBe("US");

    const jobs = await client.adminListMediaJobs({ status: "failed" });
    expect(jobs.data[0]?.id).toBe("job-1");

    const retried = await client.adminRetryMediaJob("job-1");
    expect(retried.data.status).toBe("queued");

    const detail = await client.adminGetUserDetail("u-1");
    expect(detail.user.email).toBe("cust@tongdontv.local");

    const billing = await client.adminGetUserBilling("u-1");
    expect(billing.transactions).toEqual([]);

    const commSum = await client.adminGetCommerceSummary();
    expect(commSum.activeSubscriptions).toBe(3);

    const providers = await client.adminListProviders();
    expect(providers.data[0]?.adapterKey).toBe("mediamtx");

    await expect(
      client.adminUpdateTitle("t-1", {
        slug: "horizon",
        type: "movie",
        title: "Horizon v2",
        maturityRating: "pg13",
        version: 1,
      }),
    ).rejects.toMatchObject({ status: 409, code: "ERR_CONFLICT" } satisfies Partial<ApiClientError>);
  });
});
