import crypto from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import { createPostgresClient, type PostgresClient } from "@tongdontv/services/core";
import type { BackendModule } from "../../core/module_registry.js";
import { resolveJwtKeyPair } from "../../core/jwt_keys.js";
import { IdentityController } from "./identity.controller.js";
import { createPostgresIdentityRepository, type IdentityRepository } from "./identity.repository.js";
import { IdentityService } from "./identity.service.js";

export const prefix = "/";

export interface IdentityRouterOptions {
  repository?: IdentityRepository | undefined;
  jwtPrivateKeyPem?: string | undefined;
  jwtPublicKeyPem?: string | undefined;
  jwtKeyId?: string | undefined;
  appEncryptionKey?: string | undefined;
  maxDevicesDefault?: number | undefined;
  mfaRequired?: boolean | undefined;
}

function resolveRuntimeSecrets(options: IdentityRouterOptions): {
  privateKeyPem: string;
  publicKeyPem: string;
  appEncryptionKey: string;
} {
  const nodeEnv = process.env.NODE_ENV ?? "development";
  const envPriv = options.jwtPrivateKeyPem ?? process.env.JWT_PRIVATE_KEY;
  const envPub = options.jwtPublicKeyPem ?? process.env.JWT_PUBLIC_KEY;
  const envEnc = options.appEncryptionKey ?? process.env.APP_ENCRYPTION_KEY;

  if ((nodeEnv === "production" || nodeEnv === "staging") && (!envPriv || !envPub || !envEnc)) {
    throw new Error(
      "JWT_PRIVATE_KEY, JWT_PUBLIC_KEY, and APP_ENCRYPTION_KEY are required in staging/production",
    );
  }

  // Shared process-wide pair: identity signs with the same keys every other
  // module verifies against (see core/jwt_keys.ts).
  const pair = resolveJwtKeyPair(envPriv, envPub);
  return {
    privateKeyPem: pair.privateKeyPem,
    publicKeyPem: pair.publicKeyPem,
    appEncryptionKey: envEnc ?? crypto.randomBytes(32).toString("base64"),
  };
}

export function createIdentityRouter(options: IdentityRouterOptions = {}): FastifyPluginAsync {
  return async (app) => {
    let ownedPgClient: PostgresClient | null = null;
    let serviceInstance: IdentityService | null = null;

    const getService = (): IdentityService => {
      if (serviceInstance) return serviceInstance;

      const secrets = resolveRuntimeSecrets(options);
      let repo = options.repository;
      if (!repo) {
        const databaseUrl = process.env.DATABASE_URL;
        if (!databaseUrl) {
          throw new Error("DATABASE_URL is required for identity module");
        }
        ownedPgClient = createPostgresClient({ connectionString: databaseUrl });
        repo = createPostgresIdentityRepository(ownedPgClient.pool, secrets.appEncryptionKey);
      }

      serviceInstance = new IdentityService({
        repository: repo,
        jwtPrivateKeyPem: secrets.privateKeyPem,
        jwtPublicKeyPem: secrets.publicKeyPem,
        jwtKeyId: options.jwtKeyId,
        maxDevicesDefault: options.maxDevicesDefault,
        mfaRequired: options.mfaRequired ?? (process.env.ADMIN_MFA_REQUIRED === "true"),
      });
      return serviceInstance;
    };

    app.addHook("onClose", async () => {
      if (ownedPgClient) {
        await ownedPgClient.close();
        ownedPgClient = null;
      }
    });

    const controller = new IdentityController(getService);

    app.post("/auth/register", controller.register);
    app.post("/auth/login", controller.login);
    app.post("/auth/mfa/verify", controller.verifyMfa);
    app.post("/auth/refresh", controller.refresh);
    app.post("/auth/logout", controller.logout);
    app.post("/auth/password-reset", controller.passwordReset);

    app.get("/profiles", controller.listProfiles);
    app.post("/profiles", controller.createProfile);
    app.patch("/profiles/:id", controller.updateProfile);
    app.delete("/profiles/:id", controller.deleteProfile);

    app.get("/devices", controller.listDevices);
    app.post("/devices", controller.registerDevice);
    app.delete("/devices/:id", controller.revokeDevice);

    app.get("/admin/users", controller.listAdminUsers);
    app.get("/admin/users/:id", controller.getAdminUserDetail);
    app.get("/admin/rbac/roles", controller.listRoles);
    app.post("/admin/rbac/roles", controller.createRole);
    app.patch("/admin/rbac/roles", controller.updateRole);
    app.get("/admin/audit-logs", controller.listAuditLogs);
    app.get("/admin/providers", controller.listProviders);
    app.put("/admin/providers/:id", controller.updateProvider);
    app.get("/admin/admins", controller.listAdminOperators);
    app.post("/admin/admins", controller.createAdminOperator);
    app.patch("/admin/admins/:id", controller.updateAdminOperator);
    app.post("/admin/admins/:id/reset-mfa", controller.resetAdminOperatorMfa);
    app.get("/admin/security/policy", controller.getSecurityPolicy);
    app.put("/admin/security/policy", controller.updateSecurityPolicy);
  };
}

export function createIdentityModule(options: IdentityRouterOptions = {}): BackendModule {
  return {
    name: "identity",
    prefix,
    register: createIdentityRouter(options),
  };
}

const identityRouter: FastifyPluginAsync = createIdentityRouter();
export default identityRouter;
