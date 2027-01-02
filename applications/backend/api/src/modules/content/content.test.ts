import { describe, expect, it } from "vitest";
import { signAccessToken, generateEphemeralEd25519Keys } from "@tongdontv/services/identity";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { createMediaModule, createInMemoryMediaRepository } from "../media/media.router.js";
import { createContentModule, createInMemoryContentRepository } from "./content.router.js";

describe("content & media CMS module (WF-001, DR-002)", () => {
  it("denies skipping draft -> published, blocks publish without media/territory, and hides unpublished items from home experience", async () => {
    const keys = generateEphemeralEd25519Keys();
    const repo = createInMemoryContentRepository({
      rolesByUserId: new Map([
        ["11111111-1111-4111-8111-111111111111", ["content_editor", "reviewer_publisher"]],
        ["33333333-3333-4333-8333-333333333333", ["content_editor"]],
      ]),
    });
    const mediaRepo = createInMemoryMediaRepository({
      rolesByUserId: new Map([
        ["33333333-3333-4333-8333-333333333333", ["content_editor"]],
      ]),
    });

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
        REDIS_URL: "redis://localhost:16379",
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        createContentModule({
          repository: repo,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
        createMediaModule({
          repository: mediaRepo,
          jwtPublicKeyPem: keys.publicKeyPem,
        }),
      ],
    });

    const adminToken = signAccessToken(
      {
        sub: "11111111-1111-4111-8111-111111111111",
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );
    const editorOnlyToken = signAccessToken(
      {
        sub: "33333333-3333-4333-8333-333333333333",
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );

    const createdRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/titles",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        slug: "stellar-drift",
        type: "movie",
        title: "Stellar Drift",
        synopsis: "Deep space thriller",
        maturityRating: "pg13",
      },
    });
    expect(createdRes.statusCode).toBe(201);
    const createdBody = createdRes.json();
    const titleId = createdBody.data.id as string;

    // DR-002: placing draft title into homepage experience must not expose it publicly
    const expRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        platform: "all",
        publish: true,
        layoutJson: {
          hero: { titleId },
          rails: [{ id: "22222222-2222-4222-8222-222222222222", title: "Featured", titleIds: [titleId] }],
        },
      },
    });
    expect(expRes.statusCode).toBe(200);

    const homeBeforePublish = await app.inject({ method: "GET", url: "/api/v1/experience/home" });
    expect(homeBeforePublish.statusCode).toBe(200);
    expect(homeBeforePublish.json().rails[0].items).toEqual([]);

    // WF-001: cannot jump from draft directly to published
    const skipRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${titleId}/transition`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { targetStatus: "published" },
    });
    expect(skipRes.statusCode).toBe(400);

    // Move draft -> review, then attempt publish without media/territory -> blocked
    const reviewRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${titleId}/transition`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { targetStatus: "review" },
    });
    expect(reviewRes.statusCode).toBe(200);

    const blockedPublishRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${titleId}/transition`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { targetStatus: "published" },
    });
    expect(blockedPublishRes.statusCode).toBe(400);
    expect(blockedPublishRes.json().error.code).toBe("ERR_PUBLISH_BLOCKED");

    // content_editor cannot publish (DR-004 role separation)
    const editorPublishRes = await app.inject({
      method: "POST",
      url: `/api/v1/admin/titles/${titleId}/transition`,
      headers: { authorization: `Bearer ${editorOnlyToken}` },
      payload: { targetStatus: "published" },
    });
    expect(editorPublishRes.statusCode).toBe(403);

    // Optimistic version conflict on PATCH -> 409
    const staleUpdateRes = await app.inject({
      method: "PATCH",
      url: `/api/v1/admin/titles/${titleId}`,
      headers: { authorization: `Bearer ${editorOnlyToken}` },
      payload: {
        slug: "stellar-drift",
        type: "movie",
        title: "Updated",
        maturityRating: "pg13",
        version: 99,
      },
    });
    expect(staleUpdateRes.statusCode).toBe(409);

    // Media upload URL issuance
    mediaRepo.addKnownTitle(titleId);
    const uploadUrlRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/assets/upload-url",
      headers: { authorization: `Bearer ${editorOnlyToken}` },
      payload: {
        titleId,
        kind: "video_source",
        filename: "stellar.mp4",
        contentType: "video/mp4",
        byteSize: 1024000,
        checksum: "sha256:abc123",
      },
    });
    expect(uploadUrlRes.statusCode).toBe(201);
    expect(uploadUrlRes.json().uploadUrl).toContain("X-Amz-Signature=");

    await app.close();
  });

  it("supports CR-017 SDUI multi-page layouts, collection-bound sections, DR-002 filtering, version history/rollback, navigation, and appearance", async () => {
    const keys = generateEphemeralEd25519Keys();
    const editorUserId = "11111111-1111-4111-8111-111111111111";
    const viewerUserId = "99999999-9999-4999-8999-999999999999";
    const repo = createInMemoryContentRepository({
      rolesByUserId: new Map([
        [editorUserId, ["content_editor", "reviewer_publisher"]],
        [viewerUserId, ["viewer"]],
      ]),
    });
    const mediaRepo = createInMemoryMediaRepository({
      rolesByUserId: new Map([[editorUserId, ["content_editor"]]]),
    });

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
        REDIS_URL: "redis://localhost:16379",
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [
        createContentModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem }),
        createMediaModule({ repository: mediaRepo, jwtPublicKeyPem: keys.publicKeyPem }),
      ],
    });

    const editorToken = signAccessToken(
      {
        sub: editorUserId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );
    const viewerToken = signAccessToken(
      {
        sub: viewerUserId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["viewer"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );

    // Seed two titles: one published + US-allowed, one still draft (DR-002)
    const pubTitle = await repo.createTitle({
      slug: "crimson-horizon",
      type: "movie",
      parentTitleId: null,
      title: "Crimson Horizon",
      synopsis: "Published thriller",
      maturityRating: "pg13",
      genres: ["Thriller"],
      castCrew: [],
      relatedTitleIds: [],
    });
    repo.seedAsset(pubTitle.id, {
      id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      kind: "video_source",
      processingStatus: "ready",
    });
    await repo.upsertTerritoryRight({
      titleId: pubTitle.id,
      countryCode: "US",
      accessType: "svod",
      validFrom: new Date(Date.now() - 60_000),
      validUntil: null,
      isAllowed: true,
    });
    await repo.updateTitleStatus({ id: pubTitle.id, targetStatus: "published", publishAt: null });

    const draftTitle = await repo.createTitle({
      slug: "secret-draft",
      type: "movie",
      parentTitleId: null,
      title: "Secret Draft",
      synopsis: "Should stay hidden",
      maturityRating: "pg",
      genres: ["Drama"],
      castCrew: [],
      relatedTitleIds: [],
    });

    // Create a collection containing both titles
    const colRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/collections",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        slug: "featured-movies",
        title: "Featured Movies",
        kind: "curated",
        sortOrder: 1,
        isActive: true,
        titleIds: [pubTitle.id, draftTitle.id],
      },
    });
    expect(colRes.statusCode).toBe(201);
    const collectionId = colRes.json().data.id as string;

    // 1. Save DRAFT for pageSlug="movies" -> public page endpoint must return 404
    const draftPageRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "web",
        pageSlug: "movies",
        publish: false,
        layoutJson: {
          hero: { titleId: pubTitle.id },
          sections: [
            {
              id: "sec-hero",
              type: "hero_banner",
              title: "Movies Hero",
              titleIds: [pubTitle.id],
            },
            {
              id: "sec-col",
              type: "collection_rail",
              title: "Curated Rail",
              cardStyle: "landscape_16_9",
              collectionId,
            },
          ],
        },
      },
    });
    expect(draftPageRes.statusCode).toBe(200);
    expect(draftPageRes.json().pageSlug).toBe("movies");
    expect(draftPageRes.json().status).toBe("draft");
    expect(draftPageRes.json().version).toBe(1);

    const hiddenPageRes = await app.inject({
      method: "GET",
      url: "/api/v1/experience/pages/movies?platform=web",
      headers: { "x-country-code": "US" },
    });
    expect(hiddenPageRes.statusCode).toBe(404);

    // 2. Publish pageSlug="movies" and publish a v2 update, then rollback to v1
    const pubV1Res = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "web",
        pageSlug: "movies",
        publish: true,
        layoutJson: {
          hero: { titleId: pubTitle.id },
          sections: [
            {
              id: "sec-col",
              type: "collection_rail",
              title: "Curated Rail",
              cardStyle: "landscape_16_9",
              collectionId,
            },
            {
              id: "sec-promo",
              type: "promo_banner",
              title: "Weekend Promo",
              headline: "Stream in 4K",
              subheadline: "Included in Pro",
              ctaLabel: "Explore",
              ctaHref: "/plans",
            },
          ],
        },
      },
    });
    expect(pubV1Res.statusCode).toBe(200);
    expect(pubV1Res.json().status).toBe("published");
    expect(pubV1Res.json().version).toBe(2);
    const v2Id = pubV1Res.json().id as string;

    // Consumer endpoint resolves collection items + enforces DR-002 (draft title filtered out)
    const usPageRes = await app.inject({
      method: "GET",
      url: "/api/v1/experience/pages/movies?platform=web",
      headers: { "x-country-code": "US" },
    });
    expect(usPageRes.statusCode).toBe(200);
    const usBody = usPageRes.json();
    expect(usBody.pageSlug).toBe("movies");
    expect(usBody.sections).toHaveLength(2);
    expect(usBody.sections[0].items.map((i: { slug: string }) => i.slug)).toEqual(["crimson-horizon"]);
    expect(usBody.rails[0].items.map((i: { slug: string }) => i.slug)).toEqual(["crimson-horizon"]);

    // Non-US country sees empty section items
    const jpPageRes = await app.inject({
      method: "GET",
      url: "/api/v1/experience/pages/movies?platform=web",
      headers: { "x-country-code": "JP" },
    });
    expect(jpPageRes.statusCode).toBe(200);
    expect(jpPageRes.json().sections[0].items).toEqual([]);

    // Publish v3 with different title, verify pages list, history & rollback to v2
    const pubV3Res = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "web",
        pageSlug: "movies",
        publish: true,
        layoutJson: {
          hero: null,
          sections: [
            {
              id: "sec-only-promo",
              type: "promo_banner",
              title: "V3 Only Promo",
              headline: "V3 Headline",
            },
          ],
        },
      },
    });
    expect(pubV3Res.statusCode).toBe(200);
    expect(pubV3Res.json().version).toBe(3);

    const pagesRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/experience/pages?platform=web",
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(pagesRes.statusCode).toBe(200);
    expect(pagesRes.json().data.some((p: { pageSlug: string }) => p.pageSlug === "movies")).toBe(true);

    const historyRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/experience/history?platform=web&pageSlug=movies",
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(historyRes.statusCode).toBe(200);
    expect(historyRes.json().data.map((v: { version: number }) => v.version)).toEqual([3, 2, 1]);

    const rollbackRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/experience/rollback",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: { versionId: v2Id },
    });
    expect(rollbackRes.statusCode).toBe(200);
    expect(rollbackRes.json().version).toBe(4);
    expect(rollbackRes.json().status).toBe("published");
    expect(rollbackRes.json().sections).toHaveLength(2);

    // 3. Navigation CRUD + RBAC check
    const forbiddenNav = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience/navigation",
      headers: { authorization: `Bearer ${viewerToken}` },
      payload: { platform: "web", items: [], publish: true },
    });
    expect(forbiddenNav.statusCode).toBe(403);

    const navPut = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience/navigation",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "web",
        publish: true,
        items: [
          {
            id: "nav-home",
            label: "Home",
            targetPageSlug: "home",
            sortOrder: 0,
            isActive: true,
            platforms: ["web", "tv"],
          },
          {
            id: "nav-movies",
            label: "Movies",
            targetPageSlug: "movies",
            sortOrder: 1,
            isActive: true,
            platforms: ["web", "mobile"],
          },
        ],
      },
    });
    expect(navPut.statusCode).toBe(200);
    expect(navPut.json().status).toBe("published");
    expect(navPut.json().version).toBe(1);
    expect(navPut.json().items).toHaveLength(2);

    const navGet = await app.inject({
      method: "GET",
      url: "/api/v1/admin/experience/navigation?platform=web",
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(navGet.statusCode).toBe(200);
    expect(navGet.json().items.map((i: { targetPageSlug: string }) => i.targetPageSlug)).toEqual([
      "home",
      "movies",
    ]);

    // 4. Appearance CRUD
    const appPut = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience/appearance",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "all",
        publish: true,
        theme: {
          presetName: "Editorial Crimson Dark",
          accentColor: "#D90429",
          surfaceMode: "dark",
          bannerText: "Winter Film Festival Now Live",
          bannerHref: "/pages/movies",
        },
        popups: [
          {
            id: "pop-1",
            title: "Festival Pass",
            message: "Unlock 4K premieres.",
            ctaLabel: "Upgrade",
            ctaHref: "/plans",
            validFrom: null,
            validUntil: null,
            isActive: true,
          },
        ],
      },
    });
    expect(appPut.statusCode).toBe(200);
    expect(appPut.json().status).toBe("published");
    expect(appPut.json().theme.presetName).toBe("Editorial Crimson Dark");

    const appGet = await app.inject({
      method: "GET",
      url: "/api/v1/admin/experience/appearance?platform=all",
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(appGet.statusCode).toBe(200);
    expect(appGet.json().popups).toHaveLength(1);

    // DR-004 audit log check
    const actions = repo.auditEvents.map((e) => e.action);
    expect(actions).toContain("cms.experience.rollback");
    expect(actions).toContain("cms.experience.navigation.update");
    expect(actions).toContain("cms.experience.appearance.update");

    // 5. CR-018 Remodel: hierarchical header/nav, footer, 12 OTT widgets, and client bootstrap
    const navHierarchyPut = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience/navigation",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "web",
        publish: true,
        items: [
          {
            id: "nav-mix",
            parentId: null,
            label: "Mix",
            targetPageSlug: "home",
            sortOrder: 0,
            isActive: true,
            platforms: ["web", "desktop", "mobile"],
          },
          {
            id: "nav-movies-root",
            parentId: null,
            label: "Movies",
            targetPageSlug: "movies",
            sortOrder: 1,
            isActive: true,
            platforms: ["web"],
          },
          {
            id: "nav-bollywood",
            parentId: "nav-movies-root",
            label: "Bollywood Hits 1995",
            targetPageSlug: "bollywood-1995",
            sortOrder: 2,
            isActive: true,
            platforms: ["web"],
          },
        ],
        header: {
          logoShape: "rectangle",
          logoText: "TongdonTV",
          logoHref: "/",
          styleVariant: "sticky",
          alignment: "left",
          heightPx: 64,
          actions: [
            { id: "act-search", kind: "search", label: "Search", enabled: true, sortOrder: 0 },
            { id: "act-lib", kind: "library", label: "Library", enabled: true, sortOrder: 1 },
            { id: "act-pl", kind: "playlist", label: "Playlist", enabled: true, sortOrder: 2 },
            { id: "act-acc", kind: "account", label: "Account", enabled: true, sortOrder: 3 },
          ],
        },
      },
    });
    expect(navHierarchyPut.statusCode).toBe(200);
    expect(navHierarchyPut.json().header.logoShape).toBe("rectangle");
    expect(navHierarchyPut.json().items[2].parentId).toBe("nav-movies-root");

    const footerPut = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience/appearance",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "all",
        publish: true,
        theme: {
          presetName: "Editorial Crimson Dark",
          accentColor: "#D90429",
          surfaceMode: "dark",
          bannerText: "Winter Festival",
        },
        popups: [],
        footer: {
          companyName: "TongdonTV Media",
          companyDescription: "Curated cinema & live streams.",
          copyrightText: "© 2026 TongdonTV Media",
          columns: [
            {
              id: "col-company",
              title: "Company",
              links: [{ id: "lnk-about", label: "About Us", href: "/p/about" }],
            },
            {
              id: "col-quick",
              title: "Quick Links",
              links: [{ id: "lnk-movies", label: "Movies", href: "/p/movies" }],
            },
          ],
          socialLinks: [],
        },
      },
    });
    expect(footerPut.statusCode).toBe(200);
    expect(footerPut.json().footer.companyName).toBe("TongdonTV Media");

    const page12Widgets = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "web",
        pageSlug: "home",
        publish: true,
        layoutJson: {
          hero: { titleId: pubTitle.id },
          sections: [
            {
              id: "w-hero",
              type: "main_banner",
              title: "Mix Premiere",
              titleIds: [pubTitle.id, draftTitle.id],
            },
            {
              id: "w-top10",
              type: "top_ten_slider",
              title: "Top 10 IMDB Movies",
              cardStyle: "top_10_ranked",
              showRankNumbers: true,
              showViewAll: true,
              viewAllLabel: "See all 10",
              viewAllHref: "/p/top-10",
              titleIds: [pubTitle.id],
            },
            {
              id: "w-cw",
              type: "continue_watching",
              title: "Continue Watching",
              autoForSignedIn: true,
            },
            {
              id: "w-persons",
              type: "persons_card_rail",
              title: "Featured Cast",
              persons: [{ name: "Maya Lin", role: "Director" }],
            },
          ],
        },
      },
    });
    expect(page12Widgets.statusCode).toBe(200);

    const bootstrapRes = await app.inject({
      method: "GET",
      url: "/api/v1/experience/bootstrap?platform=web&pageSlug=home",
      headers: { "x-country-code": "US" },
    });
    expect(bootstrapRes.statusCode).toBe(200);
    const boot = bootstrapRes.json();
    expect(boot.navigation.header.logoShape).toBe("rectangle");
    expect(boot.navigation.items[2].parentId).toBe("nav-movies-root");
    expect(boot.appearance.footer.companyName).toBe("TongdonTV Media");
    expect(boot.page.sections.map((s: { type: string }) => s.type)).toEqual([
      "main_banner",
      "top_ten_slider",
      "continue_watching",
      "persons_card_rail",
    ]);
    // DR-002 enforced on widget items in bootstrap
    expect(boot.page.sections[0].items.map((i: { slug: string }) => i.slug)).toEqual(["crimson-horizon"]);
    expect(boot.page.sections[1].showRankNumbers).toBe(true);
    expect(boot.page.sections[1].showViewAll).toBe(true);
    expect(boot.page.sections[1].viewAllLabel).toBe("See all 10");
    expect(boot.page.sections[1].viewAllHref).toBe("/p/top-10");
    expect(boot.page.sections[2].autoForSignedIn).toBe(true);
    expect(boot.page.sections[3].persons[0].name).toBe("Maya Lin");

    // CR-019: Create page with metadata + starter hero, prevent duplicate 409, list with metadata & delete
    const createdPageRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/experience/pages",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        pageName: "Kids Zone",
        pageSlug: "kids-zone",
        description: "Family-friendly cartoons & films",
        thumbnailUrl: "https://cdn.example/kids-cover.jpg",
        seoTitle: "Kids Zone | TongdonTV",
        platform: "web",
        starterWidgetType: "main_banner",
        publish: true,
      },
    });
    expect(createdPageRes.statusCode).toBe(201);
    const createdPage = createdPageRes.json();
    expect(createdPage.pageSlug).toBe("kids-zone");
    expect(createdPage.pageMeta?.pageName).toBe("Kids Zone");
    expect(createdPage.pageMeta?.thumbnailUrl).toBe("https://cdn.example/kids-cover.jpg");
    expect(createdPage.sections?.[0]?.type).toBe("main_banner");

    const dupPageRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/experience/pages",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        pageName: "Duplicate Kids",
        pageSlug: "kids-zone",
        platform: "web",
      },
    });
    expect(dupPageRes.statusCode).toBe(409);

    const listedPagesRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/experience/pages",
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(listedPagesRes.statusCode).toBe(200);
    const kidsSummary = listedPagesRes.json().data.find(
      (p: { pageSlug: string }) => p.pageSlug === "kids-zone",
    );
    expect(kidsSummary?.pageName).toBe("Kids Zone");
    expect(kidsSummary?.thumbnailUrl).toBe("https://cdn.example/kids-cover.jpg");

    const delPageRes = await app.inject({
      method: "DELETE",
      url: "/api/v1/admin/experience/pages/kids-zone?platform=web",
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(delPageRes.statusCode).toBe(204);

    const delMissingRes = await app.inject({
      method: "DELETE",
      url: "/api/v1/admin/experience/pages/kids-zone?platform=web",
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(delMissingRes.statusCode).toBe(404);

    await app.close();
  });

  it("supports CR-039 live_tv_guide sections, channel bindings, bootstrap filtering and starter pages", async () => {
    const keys = generateEphemeralEd25519Keys();
    const editorUserId = "11111111-1111-4111-8111-111111111111";
    const repo = createInMemoryContentRepository({
      rolesByUserId: new Map([[editorUserId, ["content_editor", "reviewer_publisher"]]]),
    });

    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
        REDIS_URL: "redis://localhost:16379",
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [createContentModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem })],
    });

    const editorToken = signAccessToken(
      {
        sub: editorUserId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );

    // Seed one published Live TV channel and one draft channel (DR-002).
    const liveTitle = await repo.createTitle({
      slug: "tongdon-news",
      type: "live_tv",
      parentTitleId: null,
      title: "Tongdon News",
      synopsis: "24-hour rolling news channel",
      maturityRating: "pg",
      genres: ["News"],
      castCrew: [],
      relatedTitleIds: [],
    });
    repo.seedAsset(liveTitle.id, {
      id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      kind: "video_source",
      processingStatus: "ready",
    });
    await repo.upsertTerritoryRight({
      titleId: liveTitle.id,
      countryCode: "US",
      accessType: "svod",
      validFrom: new Date(Date.now() - 60_000),
      validUntil: null,
      isAllowed: true,
    });
    await repo.updateTitleStatus({ id: liveTitle.id, targetStatus: "published", publishAt: null });

    const draftLive = await repo.createTitle({
      slug: "coming-soon-live",
      type: "live_tv",
      parentTitleId: null,
      title: "Coming Soon Live",
      synopsis: "Unpublished channel",
      maturityRating: "pg",
      genres: ["News"],
      castCrew: [],
      relatedTitleIds: [],
    });

    const colRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/collections",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        slug: "live-news-channels",
        title: "Live News Channels",
        kind: "curated",
        sortOrder: 1,
        isActive: true,
        titleIds: [liveTitle.id, draftLive.id],
      },
    });
    expect(colRes.statusCode).toBe(201);
    const collectionId = colRes.json().data.id as string;

    const putRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "web",
        pageSlug: "live-tv",
        publish: true,
        layoutJson: {
          hero: null,
          sections: [
            {
              id: "sec-live-guide",
              type: "live_tv_guide",
              title: "News Channels",
              collectionId,
              titleIds: [liveTitle.id],
              genres: ["News"],
              maxItems: 3,
              layoutVariant: "pinned",
              displayMode: "grid",
            },
          ],
        },
      },
    });
    expect(putRes.statusCode).toBe(200);
    expect(putRes.json().status).toBe("published");
    const adminSection = putRes.json().sections[0];
    expect(adminSection.type).toBe("live_tv_guide");
    expect(adminSection.layoutVariant).toBe("pinned");
    expect(adminSection.displayMode).toBe("grid");
    expect(adminSection.maxItems).toBe(3);
    expect(adminSection.genres).toEqual(["News"]);
    expect(adminSection.collectionId).toBe(collectionId);
    expect(adminSection.titleIds).toEqual([liveTitle.id]);
    expect(adminSection.items.map((i: { id: string }) => i.id)).toEqual([
      liveTitle.id,
      draftLive.id,
    ]);

    const bootstrapRes = await app.inject({
      method: "GET",
      url: "/api/v1/experience/bootstrap?platform=web&pageSlug=live-tv",
      headers: { "x-country-code": "US" },
    });
    expect(bootstrapRes.statusCode).toBe(200);
    const bootSection = bootstrapRes.json().page.sections[0];
    expect(bootSection.type).toBe("live_tv_guide");
    expect(bootSection.layoutVariant).toBe("pinned");
    expect(bootSection.displayMode).toBe("grid");
    expect(bootSection.maxItems).toBe(3);
    expect(bootSection.genres).toEqual(["News"]);
    expect(bootSection.collectionId).toBe(collectionId);
    expect(bootSection.items.map((i: { slug: string }) => i.slug)).toEqual(["tongdon-news"]);

    const starterRes = await app.inject({
      method: "POST",
      url: "/api/v1/admin/experience/pages",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        pageName: "Live Hub",
        pageSlug: "live-hub",
        platform: "desktop",
        starterWidgetType: "live_tv_guide",
        publish: true,
      },
    });
    expect(starterRes.statusCode).toBe(201);
    const starterSection = starterRes.json().sections[0];
    expect(starterSection.type).toBe("live_tv_guide");
    expect(starterSection.layoutVariant).toBe("follow_live");
    expect(starterSection.displayMode).toBe("tabs");
    expect(starterSection.items).toEqual([]);

    await app.close();
  });

  it("CR-040 stores and publishes Live TV schedules with DR-002 filtering, admin replace and audit", async () => {
    const keys = generateEphemeralEd25519Keys();
    const editorUserId = "11111111-1111-4111-8111-111111111111";
    const viewerUserId = "22222222-2222-4222-8222-222222222222";
    const repo = createInMemoryContentRepository({
      rolesByUserId: new Map([
        [editorUserId, ["content_editor", "reviewer_publisher"]],
        [viewerUserId, ["viewer"]],
      ]),
    });
    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
        REDIS_URL: "redis://localhost:16379",
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [createContentModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem })],
    });
    const editorToken = signAccessToken(
      {
        sub: editorUserId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );
    const viewerToken = signAccessToken(
      {
        sub: viewerUserId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["viewer"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );

    const iso = (hour: number, minute = 0) =>
      new Date(Date.UTC(2026, 11, 22, hour, minute)).toISOString();
    const addRight = async (titleId: string, countryCode: string) => {
      await repo.upsertTerritoryRight({
        titleId,
        countryCode,
        accessType: "svod",
        validFrom: new Date(Date.now() - 60_000),
        validUntil: null,
        isAllowed: true,
      });
    };
    const channelBase = {
      parentTitleId: null,
      synopsis: null,
      maturityRating: "pg",
      castCrew: [],
      relatedTitleIds: [],
    };

    const news = await repo.createTitle({
      ...channelBase,
      slug: "tongdon-news",
      type: "live_tv",
      title: "Tongdon News",
      genres: ["News"],
      channelNumber: "2",
      streamUrl: "https://stream.example/news.m3u8",
      backdropUrl: "https://img.example/news.jpg",
    });
    await addRight(news.id, "US");
    await repo.updateTitleStatus({ id: news.id, targetStatus: "published", publishAt: null });

    const cinema = await repo.createTitle({
      ...channelBase,
      slug: "tongdon-cinema",
      type: "live_tv",
      title: "Tongdon Cinema",
      genres: ["Movies"],
      channelNumber: "1",
      thumbnailUrl: "https://img.example/cinema.jpg",
    });
    await addRight(cinema.id, "US");
    await addRight(cinema.id, "GB");
    await repo.updateTitleStatus({ id: cinema.id, targetStatus: "published", publishAt: null });

    const emptyLive = await repo.createTitle({
      ...channelBase,
      slug: "tongdon-empty",
      type: "live_tv",
      title: "Tongdon Empty",
      genres: ["News"],
      channelNumber: "3",
    });
    await addRight(emptyLive.id, "US");
    await repo.updateTitleStatus({ id: emptyLive.id, targetStatus: "published", publishAt: null });

    const draftLive = await repo.createTitle({
      ...channelBase,
      slug: "draft-live",
      type: "live_tv",
      title: "Draft Live",
      genres: ["News"],
    });
    await addRight(draftLive.id, "US");

    const gbOnly = await repo.createTitle({
      ...channelBase,
      slug: "gb-live",
      type: "live_tv",
      title: "GB Live",
      genres: ["News"],
      channelNumber: "9",
    });
    await addRight(gbOnly.id, "GB");
    await repo.updateTitleStatus({ id: gbOnly.id, targetStatus: "published", publishAt: null });

    const futureLive = await repo.createTitle({
      ...channelBase,
      slug: "future-live",
      type: "live_tv",
      title: "Future Live",
      genres: ["News"],
    });
    await addRight(futureLive.id, "US");
    await repo.updateTitleStatus({
      id: futureLive.id,
      targetStatus: "published",
      publishAt: new Date(Date.now() + 3_600_000),
    });

    const movie = await repo.createTitle({
      ...channelBase,
      slug: "not-a-channel",
      type: "movie",
      title: "Not A Channel",
      genres: ["Drama"],
    });
    await addRight(movie.id, "US");
    await repo.updateTitleStatus({ id: movie.id, targetStatus: "published", publishAt: null });

    const putSchedule = (channelId: string, programmes: unknown[], token = editorToken) =>
      app.inject({
        method: "PUT",
        url: "/api/v1/admin/live-tv/schedule",
        headers: { authorization: `Bearer ${token}` },
        payload: { channelId, programmes },
      });

    const initialGet = await app.inject({
      method: "GET",
      url: `/api/v1/admin/live-tv/schedule?channelId=${news.id}`,
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(initialGet.statusCode).toBe(200);
    expect(initialGet.json().data).toMatchObject({
      channelId: news.id,
      slug: "tongdon-news",
      name: "Tongdon News",
      channelNumber: "2",
      streamUrl: "https://stream.example/news.m3u8",
      category: "News",
      genres: ["News"],
      artworkUrl: "https://img.example/news.jpg",
    });
    expect(initialGet.json().data.programmes).toEqual([]);

    const putNews = await putSchedule(news.id, [
      { title: "Lunch Films", start: iso(12), end: iso(13), isMovie: true, description: "Midday movie" },
      { title: "World Desk", start: iso(10, 30), end: iso(11, 30), description: "Global stories", episode: "Bulletin 2" },
      { title: "Morning Briefing", start: iso(9), end: iso(10, 30), description: "Morning news", episode: "Bulletin 1" },
      { title: "Late Desk", start: iso(14), end: iso(15) },
    ]);
    expect(putNews.statusCode).toBe(200);
    expect(putNews.json().data.programmes.map((p: { title: string }) => p.title)).toEqual([
      "Morning Briefing",
      "World Desk",
      "Lunch Films",
      "Late Desk",
    ]);
    expect(putNews.json().data.programmes[0]).toMatchObject({
      title: "Morning Briefing",
      description: "Morning news",
      episode: "Bulletin 1",
      start: iso(9),
      end: iso(10, 30),
      isMovie: false,
    });
    expect(putNews.json().data.programmes[3].description).toBe("");

    const putCinema = await putSchedule(cinema.id, [
      { title: "Midnight Relay", start: iso(12), end: iso(14, 30), isMovie: true },
      { title: "Horizon Signal", start: iso(10), end: iso(12), isMovie: true },
      { title: "Early Film", start: iso(9), end: iso(10), isMovie: true },
    ]);
    expect(putCinema.statusCode).toBe(200);
    expect(putCinema.json().data.programmes.map((p: { title: string }) => p.title)).toEqual([
      "Early Film",
      "Horizon Signal",
      "Midnight Relay",
    ]);
    expect((await putSchedule(gbOnly.id, [{ title: "GB Only Show", start: iso(10, 30), end: iso(11) }])).statusCode).toBe(200);
    expect((await putSchedule(draftLive.id, [{ title: "Draft Show", start: iso(10, 30), end: iso(11) }])).statusCode).toBe(200);
    expect((await putSchedule(futureLive.id, [{ title: "Future Show", start: iso(10, 30), end: iso(11) }])).statusCode).toBe(200);

    const windowUrl = "/api/v1/live-tv/schedule?from=2026-12-22T10:00:00.000Z&to=2026-12-22T14:00:00.000Z";
    const publicRes = await app.inject({
      method: "GET",
      url: windowUrl,
      headers: { "x-country-code": "US" },
    });
    expect(publicRes.statusCode).toBe(200);
    const publicBody = publicRes.json();
    expect(publicBody.window).toEqual({ from: iso(10), to: iso(14) });
    expect(publicBody.data.map((c: { id: string }) => c.id)).toEqual([cinema.id, news.id]);
    expect(publicBody.data[0]).toMatchObject({
      slug: "tongdon-cinema",
      name: "Tongdon Cinema",
      channelNumber: "1",
      category: "Movies",
      genres: ["Movies"],
      artworkUrl: "https://img.example/cinema.jpg",
    });
    expect(publicBody.data[0].streamUrl).toBeNull();
    expect(publicBody.data[0].programmes.map((p: { title: string }) => p.title)).toEqual([
      "Horizon Signal",
      "Midnight Relay",
    ]);
    expect(publicBody.data[1].artworkUrl).toBe("https://img.example/news.jpg");
    expect(publicBody.data[1].programmes.map((p: { title: string }) => p.title)).toEqual([
      "Morning Briefing",
      "World Desk",
      "Lunch Films",
    ]);
    expect(publicBody.data[1].programmes[2]).toMatchObject({ isMovie: true, start: iso(12), end: iso(13) });

    const gbRes = await app.inject({
      method: "GET",
      url: windowUrl,
      headers: { "x-country-code": "GB" },
    });
    expect(gbRes.statusCode).toBe(200);
    expect(gbRes.json().data.map((c: { id: string }) => c.id)).toEqual([cinema.id, gbOnly.id]);

    const channelFiltered = await app.inject({
      method: "GET",
      url: `${windowUrl}&channel=tongdon-news`,
      headers: { "x-country-code": "US" },
    });
    expect(channelFiltered.statusCode).toBe(200);
    expect(channelFiltered.json().data.map((c: { id: string }) => c.id)).toEqual([news.id]);

    const defaultWindow = await app.inject({
      method: "GET",
      url: "/api/v1/live-tv/schedule",
      headers: { "x-country-code": "US" },
    });
    expect(defaultWindow.statusCode).toBe(200);
    expect(Array.isArray(defaultWindow.json().data)).toBe(true);
    expect(typeof defaultWindow.json().window.from).toBe("string");
    expect(typeof defaultWindow.json().window.to).toBe("string");

    const badWindow = await app.inject({
      method: "GET",
      url: "/api/v1/live-tv/schedule?from=2026-12-22T14:00:00.000Z&to=2026-12-22T10:00:00.000Z",
    });
    expect(badWindow.statusCode).toBe(400);
    expect(badWindow.json().error.code).toBe("ERR_VALIDATION");

    const badProgramme = await putSchedule(news.id, [
      { title: "Backwards", start: iso(12), end: iso(11) },
    ]);
    expect(badProgramme.statusCode).toBe(400);
    expect(badProgramme.json().error.code).toBe("ERR_VALIDATION");

    const moviePut = await putSchedule(movie.id, [{ title: "Film", start: iso(10), end: iso(11) }]);
    expect(moviePut.statusCode).toBe(400);

    const movieGet = await app.inject({
      method: "GET",
      url: `/api/v1/admin/live-tv/schedule?channelId=${movie.id}`,
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(movieGet.statusCode).toBe(400);

    const missingGet = await app.inject({
      method: "GET",
      url: "/api/v1/admin/live-tv/schedule?channelId=99999999-9999-4999-8999-999999999999",
      headers: { authorization: `Bearer ${editorToken}` },
    });
    expect(missingGet.statusCode).toBe(404);

    const viewerPut = await putSchedule(news.id, [{ title: "Denied", start: iso(10), end: iso(11) }], viewerToken);
    expect(viewerPut.statusCode).toBe(403);

    const anonPut = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/live-tv/schedule",
      payload: { channelId: news.id, programmes: [] },
    });
    expect(anonPut.statusCode).toBe(401);

    const replaceRes = await putSchedule(news.id, [
      { title: "Overnight", start: iso(15), end: iso(16) },
    ]);
    expect(replaceRes.statusCode).toBe(200);
    expect(replaceRes.json().data.programmes.map((p: { title: string }) => p.title)).toEqual(["Overnight"]);

    const afterRes = await app.inject({
      method: "GET",
      url: windowUrl,
      headers: { "x-country-code": "US" },
    });
    expect(afterRes.statusCode).toBe(200);
    expect(afterRes.json().data.map((c: { id: string }) => c.id)).toEqual([cinema.id]);

    const successAudits = repo.auditEvents.filter(
      (event) => event.action === "cms.live_tv.schedule.replace" && event.outcome === "success",
    );
    expect(successAudits.length).toBeGreaterThanOrEqual(5);
    expect(
      successAudits.some(
        (event) => event.targetId === news.id && event.metadataRedacted.programmeCount === 4,
      ),
    ).toBe(true);

    await app.close();
  });

  it("hydrates tvshow_season and tvshow_tab sections from bound parentTitleId in tv-shows bootstrap", async () => {
    const keys = generateEphemeralEd25519Keys();
    const editorUserId = "11111111-1111-4111-8111-111111111111";
    const repo = createInMemoryContentRepository();
    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "3000",
        DATABASE_URL: "postgres://localhost:5432/tongdontv",
        REDIS_URL: "redis://localhost:16379",
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [createContentModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem })],
    });
    const editorToken = signAccessToken(
      {
        sub: editorUserId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );

    const series = await repo.createTitle({
      slug: "crimson-horizon",
      type: "series",
      parentTitleId: null,
      title: "Crimson Horizon",
      synopsis: "Sci-fi drama series",
      maturityRating: "pg13",
      genres: ["Drama"],
      castCrew: [],
      relatedTitleIds: [],
    });
    const season1 = await repo.createTitle({
      slug: "crimson-horizon-s1",
      type: "season",
      parentTitleId: series.id,
      seasonNumber: 1,
      title: "Season 1",
      synopsis: null,
      maturityRating: "pg13",
      genres: ["Drama"],
      castCrew: [],
      relatedTitleIds: [],
    });
    const ep1 = await repo.createTitle({
      slug: "crimson-horizon-s1e1",
      type: "episode",
      parentTitleId: season1.id,
      seasonNumber: 1,
      episodeNumber: 1,
      title: "Pilot",
      synopsis: null,
      maturityRating: "pg13",
      genres: ["Drama"],
      castCrew: [],
      relatedTitleIds: [],
    });
    const draftEp = await repo.createTitle({
      slug: "crimson-horizon-s1e2-draft",
      type: "episode",
      parentTitleId: season1.id,
      seasonNumber: 1,
      episodeNumber: 2,
      title: "Unreleased Episode",
      synopsis: null,
      maturityRating: "pg13",
      genres: ["Drama"],
      castCrew: [],
      relatedTitleIds: [],
    });

    for (const t of [series, season1, ep1, draftEp]) {
      await repo.upsertTerritoryRight({
        titleId: t.id,
        countryCode: "US",
        accessType: "svod",
        isAllowed: true,
        validFrom: new Date(Date.now() - 60_000),
        validUntil: null,
      });
    }
    await repo.updateTitleStatus({ id: series.id, targetStatus: "published", publishAt: null });
    await repo.updateTitleStatus({ id: season1.id, targetStatus: "published", publishAt: null });
    await repo.updateTitleStatus({ id: ep1.id, targetStatus: "published", publishAt: null });

    const putRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${editorToken}` },
      payload: {
        platform: "desktop",
        pageSlug: "tv-shows",
        publish: true,
        layoutJson: {
          hero: null,
          sections: [
            {
              id: "tv-tab-1",
              type: "tvshow_tab",
              title: "Series Hub",
              parentTitleId: series.id,
            },
            {
              id: "tv-season-1",
              type: "tvshow_season",
              title: "Seasons & Episodes",
              parentTitleId: series.id,
            },
          ],
        },
      },
    });
    expect(putRes.statusCode).toBe(200);

    const bootstrapRes = await app.inject({
      method: "GET",
      url: "/api/v1/experience/bootstrap?platform=desktop&pageSlug=tv-shows",
      headers: { "x-country-code": "US" },
    });
    expect(bootstrapRes.statusCode).toBe(200);
    const sections = bootstrapRes.json().page.sections;
    expect(sections).toHaveLength(2);

    expect(sections[0].type).toBe("tvshow_tab");
    expect(sections[0].items.map((i: { id: string }) => i.id)).toEqual([season1.id, ep1.id]);

    expect(sections[1].type).toBe("tvshow_season");
    expect(sections[1].items.map((i: { id: string }) => i.id)).toEqual([ep1.id]);
    expect(sections[1].items[0].seasonNumber).toBe(1);
    expect(sections[1].items[0].episodeNumber).toBe(1);

    await app.close();
  });

  it("CR-052 resolves the freshest page across exact platform and all so newer Admin page-builder pages reach Desktop", async () => {
    const keys = generateEphemeralEd25519Keys();
    const editorUserId = "11111111-1111-4111-8111-111111111111";
    const repo = createInMemoryContentRepository({
      rolesByUserId: new Map([
        [editorUserId, ["content_editor", "reviewer_publisher"]],
      ]),
    });
    const app = await buildApp({
      config: loadConfig({
        NODE_ENV: "test",
        PORT: "4000",
        DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
        REDIS_URL: "redis://localhost:16379",
        LOG_LEVEL: "silent",
      }),
      postgresCheck: async () => true,
      redisCheck: async () => true,
      modulesDir: "__nonexistent_modules_dir__",
      extraModules: [createContentModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem })],
    });
    const editorToken = signAccessToken(
      {
        sub: editorUserId,
        tenantId: "00000000-0000-0000-0000-000000000001",
        roles: ["content_editor", "reviewer_publisher"],
        mfaVerified: true,
      },
      { privateKeyPem: keys.privateKeyPem },
    );
    const savePage = (
      platform: string,
      section: { id: string; type: string; title: string },
      publish: boolean,
    ) =>
      app.inject({
        method: "PUT",
        url: "/api/v1/admin/experience",
        headers: { authorization: `Bearer ${editorToken}` },
        payload: {
          platform,
          pageSlug: "movies",
          publish,
          layoutJson: {
            hero: null,
            sections: [{ ...section, titleIds: [] }],
          },
        },
      });
    const bootstrapDesktopMovies = () =>
      app.inject({
        method: "GET",
        url: "/api/v1/experience/bootstrap?platform=desktop&pageSlug=movies",
        headers: { "x-country-code": "US" },
      });
    const adminDesktopMovies = () =>
      app.inject({
        method: "GET",
        url: "/api/v1/admin/experience?platform=desktop&pageSlug=movies",
        headers: { authorization: `Bearer ${editorToken}` },
      });

    // Older exact desktop placeholder (the stale row reported in the bug).
    const staleDesktop = await savePage(
      "desktop",
      { id: "stale-desktop-rail", type: "collection_rail", title: "Stale Desktop Placeholder" },
      true,
    );
    expect(staleDesktop.statusCode).toBe(200);
    const staleRecord = await repo.getExperienceConfigById(staleDesktop.json().id as string);
    expect(staleRecord).not.toBeNull();
    staleRecord!.publishedAt = new Date(Date.now() - 60_000);
    staleRecord!.createdAt = new Date(Date.now() - 60_000);

    // Newer Admin Page Builder publish targeted at All Platforms.
    const allPublished = await savePage(
      "all",
      { id: "admin-movies-banner", type: "main_banner", title: "Admin Movies Page" },
      true,
    );
    expect(allPublished.statusCode).toBe(200);

    // Desktop bootstrap and Admin Studio both resolve the newer all-platform page.
    const desktopBoot = await bootstrapDesktopMovies();
    expect(desktopBoot.statusCode).toBe(200);
    expect(desktopBoot.json().page.platform).toBe("all");
    expect(desktopBoot.json().page.sections.map((s: { id: string }) => s.id)).toEqual([
      "admin-movies-banner",
    ]);

    const adminRead = await adminDesktopMovies();
    expect(adminRead.statusCode).toBe(200);
    expect(adminRead.json().platform).toBe("all");
    expect(adminRead.json().sections.map((s: { id: string }) => s.id)).toEqual([
      "admin-movies-banner",
    ]);

    // A newer desktop draft is visible in Admin Studio but does not shadow the public all page.
    const desktopDraft = await savePage(
      "desktop",
      { id: "desktop-draft", type: "hero_banner", title: "Desktop Draft" },
      false,
    );
    expect(desktopDraft.statusCode).toBe(200);
    const adminDraftRead = await adminDesktopMovies();
    expect(adminDraftRead.statusCode).toBe(200);
    expect(adminDraftRead.json().platform).toBe("desktop");
    expect(adminDraftRead.json().status).toBe("draft");
    expect(adminDraftRead.json().sections.map((s: { id: string }) => s.id)).toEqual([
      "desktop-draft",
    ]);
    const bootWithDraft = await bootstrapDesktopMovies();
    expect(bootWithDraft.json().page.platform).toBe("all");
    expect(bootWithDraft.json().page.sections.map((s: { id: string }) => s.id)).toEqual([
      "admin-movies-banner",
    ]);

    // An explicit platform-specific publish saved afterwards still overrides all.
    const desktopOverride = await savePage(
      "desktop",
      { id: "desktop-override", type: "collection_rail", title: "Desktop Override" },
      true,
    );
    expect(desktopOverride.statusCode).toBe(200);
    const bootOverride = await bootstrapDesktopMovies();
    expect(bootOverride.statusCode).toBe(200);
    expect(bootOverride.json().page.platform).toBe("desktop");
    expect(bootOverride.json().page.sections.map((s: { id: string }) => s.id)).toEqual([
      "desktop-override",
    ]);

    await app.close();
  });

  it("exports pure experience layouts (stripping content bindings) and imports them in merge/replace modes", async () => {
    const setupApp = async () => {
      const keys = generateEphemeralEd25519Keys();
      const editorUserId = "11111111-1111-4111-8111-111111111111";
      const repo = createInMemoryContentRepository({
        rolesByUserId: new Map([[editorUserId, ["content_editor", "reviewer_publisher"]]]),
      });
      const app = await buildApp({
        config: loadConfig({
          NODE_ENV: "test",
          PORT: "4000",
          DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:15432/tongdontv",
          REDIS_URL: "redis://localhost:16379",
          LOG_LEVEL: "silent",
        }),
        postgresCheck: async () => true,
        redisCheck: async () => true,
        modulesDir: "__nonexistent_modules_dir__",
        extraModules: [createContentModule({ repository: repo, jwtPublicKeyPem: keys.publicKeyPem })],
      });
      const adminToken = signAccessToken(
        {
          sub: editorUserId,
          tenantId: "00000000-0000-0000-0000-000000000001",
          roles: ["content_editor", "reviewer_publisher"],
          mfaVerified: true,
        },
        { privateKeyPem: keys.privateKeyPem },
      );
      return { app, adminToken };
    };

    const { app, adminToken } = await setupApp();

    // Save a page with content bindings + a navigation/header config
    const savePageRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        platform: "web",
        pageSlug: "movies",
        publish: true,
        layoutJson: {
          pageMeta: { pageName: "Movies", description: "Feature films" },
          hero: { headline: "Hero", titleId: "00000000-0000-4000-8000-000000000111" },
          sections: [
            {
              id: "sec-hero",
              type: "main_banner",
              title: "Spotlight",
              collectionId: "00000000-0000-4000-8000-000000000222",
              titleIds: ["00000000-0000-4000-8000-000000000333"],
              headline: "Big Premiere",
            },
          ],
          rails: [],
        },
      },
    });
    expect(savePageRes.statusCode).toBe(200);

    const saveNavRes = await app.inject({
      method: "PUT",
      url: "/api/v1/admin/experience/navigation",
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        platform: "web",
        publish: true,
        items: [
          {
            id: "nav-movies",
            label: "Movies",
            targetPageSlug: "movies",
            sortOrder: 1,
            isActive: true,
            platforms: ["web"],
          },
        ],
        header: {
          logoShape: "rectangle",
          logoText: "TongdonTV",
          styleVariant: "sticky",
          actions: [{ id: "act-search", kind: "search", label: "Search", enabled: true }],
        },
      },
    });
    expect(saveNavRes.statusCode).toBe(200);

    // Export all experience layouts
    const exportRes = await app.inject({
      method: "GET",
      url: "/api/v1/admin/experience/export",
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(exportRes.statusCode).toBe(200);
    const bundle = exportRes.json() as {
      format: string;
      version: number;
      pages: Array<{ pageSlug: string; platform: string; layoutJson: Record<string, unknown> }>;
      navigation: Array<{ platform: string; items: unknown[]; header?: Record<string, unknown> }>;
    };
    expect(bundle.format).toBe("tongdontv.experience.layout");
    expect(bundle.version).toBe(1);
    const exportedMovies = bundle.pages.find((p) => p.pageSlug === "movies" && p.platform === "web");
    expect(exportedMovies).toBeDefined();
    const exportedSections = exportedMovies!.layoutJson.sections as Array<Record<string, unknown>>;
    expect(exportedSections[0]!.headline).toBe("Big Premiere");
    expect(exportedSections[0]!.collectionId).toBeNull();
    expect(exportedSections[0]!.titleIds).toEqual([]);
    expect((exportedMovies!.layoutJson.hero as Record<string, unknown>).titleId).toBeUndefined();
    expect(bundle.navigation.some((n) => n.platform === "web")).toBe(true);

    // Import into a fresh context in replace mode
    const { app: targetApp, adminToken: targetToken } = await setupApp();
    const importRes = await targetApp.inject({
      method: "POST",
      url: "/api/v1/admin/experience/import",
      headers: { authorization: `Bearer ${targetToken}` },
      payload: {
        bundle,
        mode: "replace",
      },
    });
    expect(importRes.statusCode).toBe(200);
    expect(importRes.json().importedPages).toBe(bundle.pages.length);
    expect(importRes.json().importedNavigation).toBe(bundle.navigation.length);

    const verifyPage = await targetApp.inject({
      method: "GET",
      url: "/api/v1/admin/experience?platform=web&pageSlug=movies",
      headers: { authorization: `Bearer ${targetToken}` },
    });
    expect(verifyPage.statusCode).toBe(200);
    expect(verifyPage.json().sections[0].headline).toBe("Big Premiere");

    const verifyNav = await targetApp.inject({
      method: "GET",
      url: "/api/v1/admin/experience/navigation?platform=web",
      headers: { authorization: `Bearer ${targetToken}` },
    });
    expect(verifyNav.statusCode).toBe(200);
    expect(verifyNav.json().items).toHaveLength(1);
    expect(verifyNav.json().header.logoText).toBe("TongdonTV");

    await app.close();
    await targetApp.close();
  });
});
