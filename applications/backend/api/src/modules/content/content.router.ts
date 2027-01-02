import crypto from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { createPostgresClient, type PostgresClient } from "@tongdontv/services/core";
import { verifyAccessToken } from "@tongdontv/services/identity";
import type { MediaStorageClient, PublishBlockerAsset } from "@tongdontv/services/content";
import type { BackendModule } from "../../core/module_registry.js";
import { resolveJwtPublicKey } from "../../core/jwt_keys.js";
import { ContentController } from "./content.controller.js";
import {
  createPostgresContentRepository,
  InMemoryContentRepository,
  type ContentRepository,
} from "./content.repository.js";
import { ContentService } from "./content.service.js";
import type { MetadataImportFetch } from "./metadata-import.client.js";

export const prefix = "/";

export interface ContentRouterOptions {
  repository?: ContentRepository | undefined;
  jwtPublicKeyPem?: string | undefined;
  metadataImportFetch?: MetadataImportFetch | undefined;
  mediaStorage?: MediaStorageClient | undefined;
}

function resolvePublicKeyPem(explicit?: string): string {
  return resolveJwtPublicKey(explicit);
}

export function createInMemoryContentRepository(
  options: {
    rolesByUserId?: Map<string, string[]>;
    initialAssets?: Map<string, PublishBlockerAsset[]>;
  } = {},
): InMemoryContentRepository {
  return new InMemoryContentRepository(options);
}

export function createContentRouter(options: ContentRouterOptions = {}): FastifyPluginAsync {
  return async (app) => {
    let ownedPgClient: PostgresClient | null = null;
    let serviceInstance: ContentService | null = null;
    const publicKeyPem = resolvePublicKeyPem(options.jwtPublicKeyPem);

    const getService = (): ContentService => {
      if (serviceInstance) return serviceInstance;
      let repo = options.repository;
      if (!repo) {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) {
          throw new Error("DATABASE_URL is required for content module");
        }
        ownedPgClient = createPostgresClient({ connectionString: databaseUrl });
        repo = createPostgresContentRepository(ownedPgClient.pool);
      }
      serviceInstance = new ContentService(repo, {
        metadataImportFetch: options.metadataImportFetch ?? undefined,
        mediaStorage: options.mediaStorage ?? undefined,
      });
      return serviceInstance;
    };

    app.addHook("onClose", async () => {
      if (ownedPgClient) {
        await ownedPgClient.close();
        ownedPgClient = null;
      }
    });

    const controller = new ContentController(getService, (token) => {
      const claims = verifyAccessToken(token, { publicKeyPem });
      return { ...claims, sub: claims.sub || crypto.randomUUID() };
    });

    app.get("/experience/home", controller.getHomeExperience);
    app.get("/experience/pages/:slug", controller.getExperiencePage);
    app.get("/experience/bootstrap", controller.getExperienceBootstrap);
    app.get("/catalog/titles", controller.listCatalogTitles);
    app.get("/catalog/search", controller.searchCatalog);
    app.get("/catalog/titles/:slug", controller.getCatalogTitle);
    app.get("/live-tv/schedule", controller.getLiveTvSchedule);

    app.post("/admin/titles/import/search", controller.adminSearchMetadataImport);
    app.post("/admin/titles/import", controller.adminImportMetadataTitle);
    app.post("/admin/titles/import/bulk", controller.adminBulkImportMetadataTitles);
    app.post("/admin/titles/import/csv", controller.adminImportTitlesCsv);
    app.post("/admin/titles/bulk-delete", controller.adminBulkDeleteTitles);
    app.post("/admin/titles/bulk-transition", controller.adminBulkTransitionTitles);
    app.post("/admin/titles/bulk-territories", controller.adminBulkUpsertTerritoryRights);
    app.get("/admin/titles", controller.adminListTitles);
    app.get("/admin/titles/summary", controller.adminGetTitleSummary);
    app.get("/admin/titles/:id", controller.adminGetTitle);
    app.get("/admin/titles/:id/hierarchy", controller.adminGetTitleHierarchy);
    app.post("/admin/titles", controller.adminCreateTitle);
    app.delete("/admin/titles/:id", controller.adminDeleteTitle);
    app.patch("/admin/titles/:id", controller.adminUpdateTitle);
    app.post("/admin/titles/:id/transition", controller.transitionTitle);
    app.post("/admin/titles/:id/territories", controller.upsertTerritoryRight);
    app.get("/admin/experience", controller.adminGetExperience);
    app.put("/admin/experience", controller.adminUpdateExperience);
    app.get("/admin/experience/pages", controller.adminListExperiencePages);
    app.post("/admin/experience/pages", controller.adminCreateExperiencePage);
    app.delete("/admin/experience/pages/:slug", controller.adminDeleteExperiencePage);
    app.get("/admin/experience/history", controller.adminGetExperienceHistory);
    app.post("/admin/experience/rollback", controller.adminRollbackExperience);
    app.get("/admin/experience/navigation", controller.adminGetExperienceNavigation);
    app.put("/admin/experience/navigation", controller.adminUpdateExperienceNavigation);
    app.get("/admin/experience/export", controller.adminExportExperienceLayouts);
    app.post("/admin/experience/import", controller.adminImportExperienceLayouts);
    app.get("/admin/experience/appearance", controller.adminGetExperienceAppearance);
    app.put("/admin/experience/appearance", controller.adminUpdateExperienceAppearance);
    app.get("/admin/collections", controller.adminListCollections);
    app.post("/admin/collections", controller.adminCreateCollection);
    app.patch("/admin/collections/:id", controller.adminUpdateCollection);
    app.delete("/admin/collections/:id", controller.adminDeleteCollection);
    app.get("/admin/live-tv/schedule", controller.adminGetLiveTvSchedule);
    app.put("/admin/live-tv/schedule", controller.adminReplaceLiveTvSchedule);
  };
}

export function createContentModule(options: ContentRouterOptions = {}): BackendModule {
  return {
    name: "content",
    prefix,
    register: createContentRouter(options),
  };
}

const contentRouter: FastifyPluginAsync = createContentRouter();
export default contentRouter;
