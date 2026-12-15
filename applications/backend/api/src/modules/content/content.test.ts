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
});
