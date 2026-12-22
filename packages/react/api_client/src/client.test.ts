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

  it("calls CR-007 Admin Modules 14, 1, and 2 methods cleanly", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const jsonOk = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });

    fetchMock
      .mockResolvedValueOnce(
        jsonOk({
          data: [
            {
              id: "adm-1",
              email: "super@tongdontv.local",
              status: "active",
              mfaEnabled: true,
              roles: ["super_admin"],
              createdAt: "2026-12-13T00:00:00Z",
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk(
          {
            data: {
              id: "adm-2",
              email: "sec@tongdontv.local",
              status: "active",
              mfaEnabled: true,
              roles: ["support_operator"],
              createdAt: "2026-12-13T00:00:00Z",
            },
            oneTimeMfaSecret: "JBSWY3DPEHPK3PXP",
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonOk({
          policy: {
            mfaRequiredForAdmins: true,
            sessionIdleTimeoutMinutes: 30,
            maxFailedLoginAttempts: 5,
            lockoutDurationMinutes: 15,
            ipAllowlist: ["10.0.0.0/8"],
            updatedAt: "2026-12-13T00:00:00Z",
          },
          summary: { deniedEvents24h: 1, failedLogins24h: 0, activeAdminSessions: 2 },
          recentEvents: [],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          range: "30d",
          revenueMinor: 5000,
          refundedMinor: 500,
          refundCount: 1,
          transactionCount: 4,
          activeSubscriptions: 2,
          trialingSubscriptions: 1,
          canceledSubscriptions: 0,
          subscriptionsByPlan: [{ planCode: "std", planName: "Standard", count: 2 }],
          revenueTrend: [{ date: "2026-12-13", revenueMinor: 5000, transactions: 4 }],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          range: "7d",
          activeSessions: 3,
          totalSessions: 10,
          completedWatches: 6,
          averagePositionSeconds: 420,
          sessionsByPlatform: { web: 7, tv: 3 },
          topTitles: [{ titleId: "t-1", title: "Nebula", sessions: 5 }],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          data: [
            {
              id: "col-1",
              slug: "trending",
              title: "Trending",
              kind: "editorial",
              sortOrder: 1,
              isActive: true,
              titleIds: ["t-1"],
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          data: [
            {
              id: "asset-1",
              titleId: "t-1",
              kind: "video_source",
              storageKey: "uploads/t-1/video.mp4",
              processingStatus: "ready",
              checksum: "sha256:abc",
              durationSeconds: 1200,
            },
          ],
        }),
      );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });
    client.setAccessToken("super-at");

    const admins = await client.adminListAdmins();
    expect(admins.data[0]?.email).toBe("super@tongdontv.local");

    const created = await client.adminCreateAdmin({
      email: "sec@tongdontv.local",
      password: "OperatorPass!12345",
      roles: ["support_operator"],
    });
    expect(created.oneTimeMfaSecret).toBe("JBSWY3DPEHPK3PXP");

    const sec = await client.adminGetSecurityPolicy();
    expect(sec.policy.sessionIdleTimeoutMinutes).toBe(30);

    const biz = await client.adminGetBusinessAnalytics("30d");
    expect(biz.revenueMinor).toBe(5000);

    const stream = await client.adminGetStreamingAnalytics("7d");
    expect(stream.activeSessions).toBe(3);

    const cols = await client.adminListCollections();
    expect(cols.data[0]?.slug).toBe("trending");

    const assets = await client.adminListTitleAssets("t-1");
    expect(assets.data[0]?.processingStatus).toBe("ready");
  });

  it("calls CR-017 SDUI experience, page, history, rollback, navigation, and appearance methods", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const jsonOk = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });
    fetchMock
      .mockResolvedValueOnce(
        jsonOk({
          id: "exp-1",
          pageSlug: "movies",
          platform: "web",
          status: "published",
          version: 1,
          hero: null,
          sections: [
            {
              id: "sec-1",
              type: "collection_rail",
              title: "Top Movies",
              cardStyle: "landscape_16_9",
              items: [],
            },
          ],
          rails: [],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          id: "exp-1",
          pageSlug: "movies",
          platform: "web",
          status: "draft",
          version: 2,
          hero: null,
          sections: [],
          rails: [],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          data: [
            {
              pageSlug: "movies",
              platform: "web",
              status: "published",
              version: 1,
              sectionCount: 1,
              publishedAt: "2026-12-14T10:00:00Z",
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          data: [
            {
              id: "exp-1",
              pageSlug: "movies",
              platform: "web",
              status: "published",
              version: 1,
              publishedAt: "2026-12-14T10:00:00Z",
              createdAt: "2026-12-14T10:00:00Z",
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          id: "exp-3",
          pageSlug: "movies",
          platform: "web",
          status: "published",
          version: 3,
          hero: null,
          sections: [],
          rails: [],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          id: "nav-1",
          platform: "web",
          status: "published",
          version: 1,
          items: [
            {
              id: "n-1",
              label: "Movies",
              targetPageSlug: "movies",
              sortOrder: 0,
              isActive: true,
              platforms: ["web"],
            },
          ],
        }),
      )
      .mockResolvedValueOnce(
        jsonOk({
          id: "app-1",
          platform: "all",
          status: "published",
          version: 1,
          theme: {
            presetName: "Crimson Dark",
            accentColor: "#D90429",
            surfaceMode: "dark",
            bannerText: "Festivals live",
          },
          popups: [],
        }),
      );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });
    client.setAccessToken("editor-at");

    const pubPage = await client.getExperiencePage("movies", { platform: "web" });
    expect(pubPage.pageSlug).toBe("movies");

    const draft = await client.adminGetExperience({ platform: "web", pageSlug: "movies" });
    expect(draft.version).toBe(2);

    const pages = await client.adminListExperiencePages("web");
    expect(pages.data[0]?.pageSlug).toBe("movies");

    const history = await client.adminGetExperienceHistory({ platform: "web", pageSlug: "movies" });
    expect(history.data[0]?.id).toBe("exp-1");

    const rolled = await client.adminRollbackExperience("exp-1");
    expect(rolled.version).toBe(3);

    const nav = await client.adminUpdateExperienceNavigation({
      platform: "web",
      publish: true,
      items: [
        {
          id: "n-1",
          label: "Movies",
          targetPageSlug: "movies",
          sortOrder: 0,
          isActive: true,
          platforms: ["web"],
        },
      ],
    });
    expect(nav.items[0]?.targetPageSlug).toBe("movies");

    const appearance = await client.adminUpdateExperienceAppearance({
      platform: "all",
      publish: true,
      theme: {
        presetName: "Crimson Dark",
        accentColor: "#D90429",
        surfaceMode: "dark",
        bannerText: "Festivals live",
      },
      popups: [],
    });
    expect(appearance.theme.accentColor).toBe("#D90429");
  });

  it("calls getExperienceBootstrap and sends CR-018 header & footer configs", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const jsonOk = (body: unknown, status = 200) =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "content-type": "application/json" },
      });

    fetchMock.mockResolvedValueOnce(
      jsonOk({
        platform: "web",
        pageSlug: "home",
        page: { hero: null, sections: [], rails: [] },
        navigation: {
          platform: "web",
          status: "published",
          version: 1,
          items: [],
          header: {
            logoShape: "square",
            logoText: "TongdonTV",
            styleVariant: "solid",
            actions: [],
          },
        },
        appearance: {
          platform: "web",
          status: "published",
          version: 1,
          theme: {
            presetName: "Editorial Crimson Dark",
            accentColor: "#D90429",
            surfaceMode: "dark",
            bannerText: "",
          },
          popups: [],
          footer: {
            companyName: "TongdonTV",
            companyDescription: "OTT Studio",
            copyrightText: "© 2026",
            columns: [],
          },
        },
      }),
    );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });

    const boot = await client.getExperienceBootstrap({ platform: "web", pageSlug: "home" });
    expect(boot.navigation.header?.logoShape).toBe("square");
    expect(boot.appearance.footer?.companyName).toBe("TongdonTV");
  });

  it("calls adminCreateExperiencePage and adminDeleteExperiencePage for CR-019", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            id: "exp-created-1",
            pageSlug: "anime-hub",
            platform: "web",
            status: "draft",
            version: 1,
            pageMeta: { pageName: "Anime Hub", thumbnailUrl: "https://cdn.example/anime.jpg" },
            hero: null,
            sections: [],
            rails: [],
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 204 }));

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });
    client.setAccessToken("admin-at");

    const created = await client.adminCreateExperiencePage({
      pageName: "Anime Hub",
      pageSlug: "anime-hub",
      platform: "web",
      thumbnailUrl: "https://cdn.example/anime.jpg",
    });
    expect(created.pageSlug).toBe("anime-hub");
    expect(created.pageMeta?.pageName).toBe("Anime Hub");

    await client.adminDeleteExperiencePage("anime-hub", "web");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("calls CR-031 metadata import search and import methods", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [
              {
                source: "tmdb",
                externalId: "603",
                mediaType: "movie",
                title: "The Matrix",
                year: 1999,
                posterUrl: "https://image.tmdb.org/t/p/w500/matrix.jpg",
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              id: "t-imported-1",
              slug: "the-matrix",
              type: "movie",
              parentTitleId: null,
              title: "The Matrix",
              synopsis: "A hacker learns the truth.",
              maturityRating: "r",
              genres: ["Action"],
              castCrew: [{ name: "Keanu Reeves", role: "Neo" }],
              relatedTitleIds: [],
              editorialStatus: "draft",
              publishAt: null,
              version: 1,
              importedFrom: { source: "tmdb", externalId: "603", imdbId: "tt0133093" },
            },
          }),
          { status: 201, headers: { "content-type": "application/json" } },
        ),
      );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });
    client.setAccessToken("admin-at");

    const search = await client.adminSearchMetadataImport({ source: "tmdb", query: "The Matrix" });
    expect(search.data[0]?.externalId).toBe("603");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:4000/api/v1/admin/titles/import/search",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ source: "tmdb", query: "The Matrix" }),
      }),
    );

    const imported = await client.adminImportMetadataTitle({
      source: "tmdb",
      externalId: "603",
      mediaType: "movie",
    });
    expect(imported.data.slug).toBe("the-matrix");
    expect(imported.data.importedFrom?.imdbId).toBe("tt0133093");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://127.0.0.1:4000/api/v1/admin/titles/import",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ source: "tmdb", externalId: "603", mediaType: "movie" }),
      }),
    );
  });

  it("calls CR-032 delete, bulk-delete and CSV import methods", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ data: [{ id: "t-1", status: "deleted" }] }), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [{ index: 0, slug: "csv-one", status: "created", titleId: "t-9" }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });
    client.setAccessToken("admin-at");

    await client.adminDeleteTitle("t-1");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://127.0.0.1:4000/api/v1/admin/titles/t-1",
      expect.objectContaining({ method: "DELETE" }),
    );

    const bulk = await client.adminBulkDeleteTitles({ ids: ["t-1"] });
    expect(bulk.data[0]?.status).toBe("deleted");
    const csv = await client.adminImportTitlesCsv({
      rows: [{ slug: "csv-one", type: "movie", title: "CSV One", maturityRating: "pg13" }],
    });
    expect(csv.data[0]?.status).toBe("created");
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      "http://127.0.0.1:4000/api/v1/admin/titles/import/csv",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          rows: [{ slug: "csv-one", type: "movie", title: "CSV One", maturityRating: "pg13" }],
        }),
      }),
    );
  });

  it("calls CR-041 Live TV admin schedule read and replace methods", async () => {
    const channelId = "11111111-1111-4111-8111-111111111111";
    const schedule = {
      data: {
        channelId,
        slug: "tongdon-news",
        name: "Tongdon News",
        channelNumber: "2",
        streamUrl: "https://stream.tongdontv.local/live/tongdon-news.m3u8",
        category: "News",
        genres: ["News"],
        artworkUrl: null,
        programmes: [
          {
            id: "p-1",
            title: "Morning Bulletin",
            description: "Headlines",
            episode: null,
            start: "2026-12-22T08:00:00.000Z",
            end: "2026-12-22T09:00:00.000Z",
            isMovie: false,
          },
        ],
      },
    };
    const fetchMock = vi.fn<typeof fetch>();
    fetchMock
      .mockResolvedValueOnce(
        new Response(JSON.stringify(schedule), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(schedule), {
          status: 200,
          headers: { "content-type": "application/json" },
        }),
      );

    const client = new TongdonApiClient({
      baseUrl: "http://127.0.0.1:4000",
      fetchImpl: fetchMock,
    });
    client.setAccessToken("admin-at");

    const loaded = await client.adminGetLiveTvSchedule(channelId);
    expect(loaded.data.slug).toBe("tongdon-news");
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      `http://127.0.0.1:4000/api/v1/admin/live-tv/schedule?channelId=${channelId}`,
      expect.objectContaining({ method: "GET" }),
    );

    const replaceInput = {
      channelId,
      programmes: [
        {
          title: "Morning Bulletin",
          description: "Headlines",
          episode: null,
          start: "2026-12-22T08:00:00.000Z",
          end: "2026-12-22T09:00:00.000Z",
          isMovie: false,
        },
      ],
    };
    const saved = await client.adminReplaceLiveTvSchedule(replaceInput);
    expect(saved.data.programmes[0]?.title).toBe("Morning Bulletin");
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://127.0.0.1:4000/api/v1/admin/live-tv/schedule",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify(replaceInput),
      }),
    );
  });
});
