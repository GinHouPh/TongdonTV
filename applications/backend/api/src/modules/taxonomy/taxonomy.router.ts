import crypto from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { createPostgresClient, type PostgresClient } from "@tongdontv/services/core";
import { verifyAccessToken } from "@tongdontv/services/identity";
import type { BackendModule } from "../../core/module_registry.js";
import { resolveJwtPublicKey } from "../../core/jwt_keys.js";
import { TaxonomyController } from "./taxonomy.controller.js";
import {
  createPostgresTaxonomyRepository,
  InMemoryTaxonomyRepository,
  type TaxonomyRepository,
} from "./taxonomy.repository.js";
import { TaxonomyService } from "./taxonomy.service.js";

export const prefix = "/";

export interface TaxonomyRouterOptions {
  repository?: TaxonomyRepository | undefined;
  jwtPublicKeyPem?: string | undefined;
}

export function createInMemoryTaxonomyRepository(options: {
  rolesByUserId?: Map<string, string[]>;
} = {}): InMemoryTaxonomyRepository {
  return new InMemoryTaxonomyRepository(options);
}

export function createTaxonomyRouter(options: TaxonomyRouterOptions = {}): FastifyPluginAsync {
  return async (app) => {
    let ownedPgClient: PostgresClient | null = null;
    let serviceInstance: TaxonomyService | null = null;
    const publicKeyPem = resolveJwtPublicKey(options.jwtPublicKeyPem);

    const getService = (): TaxonomyService => {
      if (serviceInstance) return serviceInstance;
      let repo = options.repository;
      if (!repo) {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) throw new Error("DATABASE_URL is required for taxonomy module");
        ownedPgClient = createPostgresClient({ connectionString: databaseUrl });
        repo = createPostgresTaxonomyRepository(ownedPgClient.pool);
      }
      serviceInstance = new TaxonomyService(repo);
      return serviceInstance;
    };

    app.addHook("onClose", async () => {
      if (ownedPgClient) {
        await ownedPgClient.close();
        ownedPgClient = null;
      }
    });

    const controller = new TaxonomyController(getService, (token) => {
      const claims = verifyAccessToken(token, { publicKeyPem });
      return { ...claims, sub: claims.sub || crypto.randomUUID() };
    });

    app.get("/admin/persons", controller.listPersons);
    app.post("/admin/persons", controller.createPerson);
    app.post("/admin/persons/bulk-delete", controller.bulkDeletePersons);
    app.get("/admin/persons/:id", controller.getPerson);
    app.patch("/admin/persons/:id", controller.updatePerson);
    app.delete("/admin/persons/:id", controller.deletePerson);

    app.get("/admin/categories", controller.listCategories);
    app.post("/admin/categories", controller.createCategory);
    app.post("/admin/categories/bulk-delete", controller.bulkDeleteCategories);
    app.get("/admin/categories/:id", controller.getCategory);
    app.patch("/admin/categories/:id", controller.updateCategory);
    app.delete("/admin/categories/:id", controller.deleteCategory);

    app.get("/admin/tags", controller.listTags);
    app.post("/admin/tags", controller.createTag);
    app.post("/admin/tags/bulk-delete", controller.bulkDeleteTags);
    app.get("/admin/tags/:id", controller.getTag);
    app.patch("/admin/tags/:id", controller.updateTag);
    app.delete("/admin/tags/:id", controller.deleteTag);

    app.get("/admin/genres", controller.listGenres);
    app.post("/admin/genres", controller.createGenre);
    app.post("/admin/genres/bulk-delete", controller.bulkDeleteGenres);
    app.get("/admin/genres/:id", controller.getGenre);
    app.patch("/admin/genres/:id", controller.updateGenre);
    app.delete("/admin/genres/:id", controller.deleteGenre);
  };
}

export function createTaxonomyModule(options: TaxonomyRouterOptions = {}): BackendModule {
  return { name: "taxonomy", prefix, register: createTaxonomyRouter(options) };
}

const taxonomyRouter: FastifyPluginAsync = createTaxonomyRouter();
export default taxonomyRouter;
