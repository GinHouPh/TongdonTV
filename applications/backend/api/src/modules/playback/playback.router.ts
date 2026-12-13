import crypto from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import {
  createPostgresClient,
  createRedisClient,
  type PostgresClient,
  type RedisClient,
} from "@tongdontv/services/core";
import { generateEphemeralEd25519Keys, verifyAccessToken } from "@tongdontv/services/identity";
import { MediaMtxStreamingAdapter, type StreamingProviderAdapter } from "@tongdontv/services/streaming";
import type { BackendModule } from "../../core/module_registry.js";
import { PlaybackController } from "./playback.controller.js";
import {
  createPostgresPlaybackRepository,
  InMemoryPlaybackRepository,
  RedisConcurrencyLeaseStore,
  type ConcurrencyLeaseStore,
  type PlaybackDeviceRecord,
  type PlaybackProfileRecord,
  type PlaybackRepository,
  type PlaybackTitleRecord,
} from "./playback.repository.js";
import { PlaybackService } from "./playback.service.js";

export const prefix = "/";

export interface PlaybackRouterOptions {
  repository?: PlaybackRepository | undefined;
  adapter?: StreamingProviderAdapter | undefined;
  leaseStore?: ConcurrencyLeaseStore | undefined;
  jwtPublicKeyPem?: string | undefined;
  streamingBaseUrl?: string | undefined;
  streamingSigningSecret?: string | undefined;
}

function resolvePublicKeyPem(explicit?: string): string {
  const pub = explicit ?? process.env.JWT_PUBLIC_KEY;
  if (pub) return pub;
  if (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "staging") {
    throw new Error("JWT_PUBLIC_KEY is required in staging/production");
  }
  return generateEphemeralEd25519Keys().publicKeyPem;
}

export function createInMemoryPlaybackRepository(
  options: {
    rolesByUserId?: Map<string, string[]>;
    profiles?: PlaybackProfileRecord[];
    devices?: PlaybackDeviceRecord[];
    titles?: PlaybackTitleRecord[];
    entitlements?: Array<{
      userId: string;
      scopeType: "plan" | "title_tvod";
      scopeId: string;
      maxConcurrentStreams: number;
    }>;
  } = {},
): InMemoryPlaybackRepository {
  return new InMemoryPlaybackRepository(options);
}

export function createPlaybackRouter(options: PlaybackRouterOptions = {}): FastifyPluginAsync {
  return async (app) => {
    let ownedPgClient: PostgresClient | null = null;
    let ownedRedisClient: RedisClient | null = null;
    let serviceInstance: PlaybackService | null = null;
    const publicKeyPem = resolvePublicKeyPem(options.jwtPublicKeyPem);

    const getService = (): PlaybackService => {
      if (serviceInstance) return serviceInstance;
      let repo = options.repository;
      if (!repo) {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) {
          throw new Error("DATABASE_URL is required for playback module");
        }
        ownedPgClient = createPostgresClient({ connectionString: databaseUrl });
        repo = createPostgresPlaybackRepository(ownedPgClient.pool);
      }

      let leaseStore = options.leaseStore;
      if (!leaseStore && process.env.REDIS_URL) {
        ownedRedisClient = createRedisClient({ url: process.env.REDIS_URL });
        leaseStore = new RedisConcurrencyLeaseStore(ownedRedisClient);
      }

      const adapter =
        options.adapter ??
        new MediaMtxStreamingAdapter({
          baseUrl: options.streamingBaseUrl ?? process.env.MEDIAMTX_HLS_URL ?? "http://localhost:8888",
          signingSecret:
            options.streamingSigningSecret ??
            process.env.STREAM_SIGNING_SECRET ??
            "dev_stream_signing_secret",
        });

      serviceInstance = new PlaybackService(repo, adapter, leaseStore);
      return serviceInstance;
    };

    app.addHook("onClose", async () => {
      if (ownedRedisClient) {
        await ownedRedisClient.close();
        ownedRedisClient = null;
      }
      if (ownedPgClient) {
        await ownedPgClient.close();
        ownedPgClient = null;
      }
    });

    const controller = new PlaybackController(getService, (token) => {
      const claims = verifyAccessToken(token, { publicKeyPem });
      return { ...claims, sub: claims.sub || crypto.randomUUID() };
    });

    app.post("/playback/authorize", controller.authorize);
    app.post("/playback/heartbeat", controller.heartbeat);
    app.post("/playback/stop", controller.stop);
    app.post("/admin/titles/:id/preview-playback", controller.adminPreview);
    app.get("/admin/analytics/streaming", controller.adminGetStreamingAnalytics);
    app.get("/me/continue-watching", controller.continueWatching);
  };
}

export function createPlaybackModule(options: PlaybackRouterOptions = {}): BackendModule {
  return {
    name: "playback",
    prefix,
    register: createPlaybackRouter(options),
  };
}

const playbackRouter: FastifyPluginAsync = createPlaybackRouter();
export default playbackRouter;
