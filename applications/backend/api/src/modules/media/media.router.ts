import crypto from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { createPostgresClient, type PostgresClient } from "@tongdontv/services/core";
import { verifyAccessToken } from "@tongdontv/services/identity";
import { resolveJwtPublicKey } from "../../core/jwt_keys.js";
import type { BackendModule } from "../../core/module_registry.js";
import { MediaController } from "./media.controller.js";
import {
  createPostgresMediaRepository,
  InMemoryMediaRepository,
  type MediaRepository,
} from "./media.repository.js";
import { MediaService, type TranscodeEnqueuePayload } from "./media.service.js";

export const prefix = "/";

export interface MediaRouterOptions {
  repository?: MediaRepository | undefined;
  jwtPublicKeyPem?: string | undefined;
  s3Endpoint?: string | undefined;
  s3Bucket?: string | undefined;
  s3AccessKeyId?: string | undefined;
  s3SecretAccessKey?: string | undefined;
  onEnqueueTranscode?: ((payload: TranscodeEnqueuePayload) => Promise<void>) | undefined;
}

function resolvePublicKeyPem(explicit?: string): string {
  // Must share the identity module's key resolution (placeholder handling and
  // the single dev fallback keypair) — a private ephemeral key here rejected
  // every real access token ("Invalid or expired access token").
  return resolveJwtPublicKey(explicit);
}

export function createInMemoryMediaRepository(
  options: { titleIds?: string[]; rolesByUserId?: Map<string, string[]> } = {},
): InMemoryMediaRepository {
  return new InMemoryMediaRepository(options);
}

export function createMediaRouter(options: MediaRouterOptions = {}): FastifyPluginAsync {
  return async (app) => {
    let ownedPgClient: PostgresClient | null = null;
    let serviceInstance: MediaService | null = null;
    const publicKeyPem = resolvePublicKeyPem(options.jwtPublicKeyPem);

    const getService = (): MediaService => {
      if (serviceInstance) return serviceInstance;
      let repo = options.repository;
      if (!repo) {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) {
          throw new Error("DATABASE_URL is required for media module");
        }
        ownedPgClient = createPostgresClient({ connectionString: databaseUrl });
        repo = createPostgresMediaRepository(ownedPgClient.pool);
      }

      serviceInstance = new MediaService({
        repository: repo,
        s3Endpoint: options.s3Endpoint,
        s3Bucket: options.s3Bucket,
        s3AccessKeyId: options.s3AccessKeyId,
        s3SecretAccessKey: options.s3SecretAccessKey,
        onEnqueueTranscode: options.onEnqueueTranscode,
      });
      return serviceInstance;
    };

    app.addHook("onClose", async () => {
      if (ownedPgClient) {
        await ownedPgClient.close();
        ownedPgClient = null;
      }
    });

    const controller = new MediaController(getService, (token) => {
      const claims = verifyAccessToken(token, { publicKeyPem });
      return { ...claims, sub: claims.sub || crypto.randomUUID() };
    });

    app.post("/admin/assets/upload-url", controller.createUploadUrl);
    app.get("/admin/titles/:id/assets", controller.listTitleAssets);
    app.get("/admin/jobs", controller.listJobs);
    app.post("/admin/jobs/:id/retry", controller.retryJob);
  };
}

export function createMediaModule(options: MediaRouterOptions = {}): BackendModule {
  return {
    name: "media",
    prefix,
    register: createMediaRouter(options),
  };
}

const mediaRouter: FastifyPluginAsync = createMediaRouter();
export default mediaRouter;
