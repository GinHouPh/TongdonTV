import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";
import { loadConfig } from "../../core/config.js";
import { generateTotpCode } from "@tongdontv/services/identity";
import { createInMemoryIdentityRepository } from "./identity.repository.js";
import { createIdentityModule } from "./identity.router.js";

function createTestKeys() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519", {
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  return {
    privateKeyPem: privateKey,
    publicKeyPem: publicKey,
    encryptionKey: crypto.randomBytes(32).toString("base64"),
  };
}

async function setupTestApp(options: { mfaRequired?: boolean } = {}) {
  const keys = createTestKeys();
  const repo = createInMemoryIdentityRepository();
  const config = loadConfig({
    NODE_ENV: "test",
    PORT: "4000",
    DATABASE_URL: "postgresql://tongdontv:tongdontv_dev@localhost:5432/tongdontv",
    REDIS_URL: "redis://localhost:6379",
    LOG_LEVEL: "silent",
  });

  const mod = createIdentityModule({
    repository: repo,
    jwtPrivateKeyPem: keys.privateKeyPem,
    jwtPublicKeyPem: keys.publicKeyPem,
    appEncryptionKey: keys.encryptionKey,
    maxDevicesDefault: 2,
    ...(options.mfaRequired !== undefined ? { mfaRequired: options.mfaRequired } : {}),
  });

  const app = await buildApp({
    config,
    postgresCheck: async () => true,
    redisCheck: async () => true,
    modulesDir: "__nonexistent_modules_dir__",
    extraModules: [mod],
  });

  return { app, repo, keys };
}

describe("Identity, MFA, Devices, RBAC & Audit API (unit)", () => {
  it("registers a viewer, rotates refresh tokens, and revokes the whole family on reuse", async () => {
    const { app } = await setupTestApp();
    try {
      const reg = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: {
          email: "viewer@tongdontv.local",
          password: "VeryStrongPassword!123",
          displayName: "Main Viewer",
        },
      });
      expect(reg.statusCode).toBe(201);
      const regBody = reg.json() as {
        user: { id: string; email: string; status: string };
        tokens: { accessToken: string; refreshToken: string; expiresIn: number };
      };
      expect(regBody.user.email).toBe("viewer@tongdontv.local");
      expect(regBody.tokens.expiresIn).toBe(900);

      const firstRefresh = await app.inject({
        method: "POST",
        url: "/api/v1/auth/refresh",
        payload: { refreshToken: regBody.tokens.refreshToken },
      });
      expect(firstRefresh.statusCode).toBe(200);
      const rotated = firstRefresh.json() as {
        tokens: { accessToken: string; refreshToken: string };
      };
      expect(rotated.tokens.refreshToken).not.toBe(regBody.tokens.refreshToken);

      // Reuse the already-rotated token -> must revoke entire family!
      const reuse = await app.inject({
        method: "POST",
        url: "/api/v1/auth/refresh",
        payload: { refreshToken: regBody.tokens.refreshToken },
      });
      expect(reuse.statusCode).toBe(401);

      // Even the newer token in the same family must now fail!
      const afterFamilyRevoke = await app.inject({
        method: "POST",
        url: "/api/v1/auth/refresh",
        payload: { refreshToken: rotated.tokens.refreshToken },
      });
      expect(afterFamilyRevoke.statusCode).toBe(401);
    } finally {
      await app.close();
    }
  });

  it("enforces device limit with 409 ERR_AUTH_DEVICE_LIMIT and allows registering after revoke", async () => {
    const { app } = await setupTestApp();
    try {
      const reg = await app.inject({
        method: "POST",
        url: "/api/v1/auth/register",
        payload: {
          email: "devices@tongdontv.local",
          password: "VeryStrongPassword!123",
          displayName: "Devices",
        },
      });
      const { tokens } = reg.json() as { tokens: { accessToken: string } };
      const headers = { authorization: `Bearer ${tokens.accessToken}` };

      const d1 = await app.inject({
        method: "POST",
        url: "/api/v1/devices",
        headers,
        payload: { fingerprint: "fp-1", platform: "web", displayName: "Browser 1" },
      });
      expect(d1.statusCode).toBe(201);
      const d1Id = (d1.json() as { data: { id: string } }).data.id;

      const d2 = await app.inject({
        method: "POST",
        url: "/api/v1/devices",
        headers,
        payload: { fingerprint: "fp-2", platform: "android", displayName: "Phone" },
      });
      expect(d2.statusCode).toBe(201);

      const d3 = await app.inject({
        method: "POST",
        url: "/api/v1/devices",
        headers,
        payload: { fingerprint: "fp-3", platform: "windows", displayName: "Desktop" },
      });
      expect(d3.statusCode).toBe(409);
      expect((d3.json() as { error: { code: string } }).error.code).toBe("ERR_AUTH_DEVICE_LIMIT");

      const rev = await app.inject({
        method: "DELETE",
        url: `/api/v1/devices/${d1Id}`,
        headers,
      });
      expect(rev.statusCode).toBe(204);

      const d3Retry = await app.inject({
        method: "POST",
        url: "/api/v1/devices",
        headers,
        payload: { fingerprint: "fp-3", platform: "windows", displayName: "Desktop" },
      });
      expect(d3Retry.statusCode).toBe(201);
    } finally {
      await app.close();
    }
  });

  it("enforces mandatory admin TOTP MFA when mfaRequired=true, RBAC 403, secret masking, and audit events", async () => {
    const { app, repo } = await setupTestApp({ mfaRequired: true });
    try {
      const mfaSecret = "JBSWY3DPEHPK3PXP";
      await repo.seedAdminUser({
        email: "editor@tongdontv.local",
        password: "AdminPassword!12345",
        roles: ["content_editor"],
        totpSecret: mfaSecret,
      });
      await repo.seedAdminUser({
        email: "super@tongdontv.local",
        password: "SuperPassword!12345",
        roles: ["super_admin"],
        totpSecret: mfaSecret,
      });

      const editorLogin = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: "editor@tongdontv.local", password: "AdminPassword!12345" },
      });
      expect(editorLogin.statusCode).toBe(200);
      const challenge = editorLogin.json() as {
        mfaRequired: boolean;
        mfaChallengeToken?: string;
        tokens?: unknown;
      };
      expect(challenge.mfaRequired).toBe(true);
      expect(challenge.tokens).toBeUndefined();

      const mfaVerify = await app.inject({
        method: "POST",
        url: "/api/v1/auth/mfa/verify",
        payload: {
          challengeToken: challenge.mfaChallengeToken,
          code: generateTotpCode(mfaSecret),
        },
      });
      expect(mfaVerify.statusCode).toBe(200);
      const editorToken = (mfaVerify.json() as { tokens: { accessToken: string } }).tokens.accessToken;

      // Content editor cannot read audit logs or RBAC roles -> 403 + denied audit event
      const denied = await app.inject({
        method: "GET",
        url: "/api/v1/admin/audit-logs",
        headers: { authorization: `Bearer ${editorToken}` },
      });
      expect(denied.statusCode).toBe(403);
      expect((denied.json() as { error: { code: string } }).error.code).toBe("ERR_FORBIDDEN");

      // Super admin verifies MFA and reads masked provider + audit logs
      const superLogin = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: "super@tongdontv.local", password: "SuperPassword!12345" },
      });
      const superChallenge = (superLogin.json() as { mfaChallengeToken: string }).mfaChallengeToken;
      const superVerify = await app.inject({
        method: "POST",
        url: "/api/v1/auth/mfa/verify",
        payload: { challengeToken: superChallenge, code: generateTotpCode(mfaSecret) },
      });
      const superToken = (superVerify.json() as { tokens: { accessToken: string } }).tokens.accessToken;

      const roleCreated = await app.inject({
        method: "POST",
        url: "/api/v1/admin/rbac/roles",
        headers: { authorization: `Bearer ${superToken}` },
        payload: {
          slug: "qa_auditor",
          description: "Read audit logs",
          permissions: [{ resource: "audit_events", action: "read", scope: "all" }],
        },
      });
      expect(roleCreated.statusCode).toBe(201);

      const providerId = "00000000-0000-4000-8000-000000000099";
      const providerUpdated = await app.inject({
        method: "PUT",
        url: `/api/v1/admin/providers/${providerId}`,
        headers: { authorization: `Bearer ${superToken}` },
        payload: {
          adapterKey: "stripe_sandbox",
          config: { webhookSecret: "whsec_test_12345", publicMode: "sandbox" },
          isActive: true,
        },
      });
      expect(providerUpdated.statusCode).toBe(200);
      expect(providerUpdated.body).not.toContain("whsec_test_12345");

      const logs = await app.inject({
        method: "GET",
        url: "/api/v1/admin/audit-logs",
        headers: { authorization: `Bearer ${superToken}` },
      });
      expect(logs.statusCode).toBe(200);
      const logBody = logs.json() as { data: Array<{ action: string; outcome: string }> };
      expect(logBody.data.some((ev) => ev.outcome === "denied")).toBe(true);
      expect(logBody.data.some((ev) => ev.action === "admin.rbac.role.create")).toBe(true);
    } finally {
      await app.close();
    }
  });

  it("CR-013: issues Admin access tokens directly with mfaRequired=false by default while preserving RBAC 403", async () => {
    const { app, repo } = await setupTestApp();
    try {
      await repo.seedAdminUser({
        email: "editor-nomfa@tongdontv.local",
        password: "AdminPassword!12345",
        roles: ["content_editor"],
        totpSecret: "JBSWY3DPEHPK3PXP",
      });
      await repo.seedAdminUser({
        email: "super-nomfa@tongdontv.local",
        password: "SuperPassword!12345",
        roles: ["super_admin"],
        totpSecret: "JBSWY3DPEHPK3PXP",
      });

      const editorLogin = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: "editor-nomfa@tongdontv.local", password: "AdminPassword!12345" },
      });
      expect(editorLogin.statusCode).toBe(200);
      const editorBody = editorLogin.json() as {
        mfaRequired: boolean;
        mfaChallengeToken?: string;
        tokens?: { accessToken: string };
      };
      expect(editorBody.mfaRequired).toBe(false);
      expect(editorBody.mfaChallengeToken).toBeUndefined();
      expect(editorBody.tokens?.accessToken).toEqual(expect.any(String));

      // RBAC still rejects non-super_admin roles even when MFA is disabled
      const denied = await app.inject({
        method: "GET",
        url: "/api/v1/admin/audit-logs",
        headers: { authorization: `Bearer ${editorBody.tokens!.accessToken}` },
      });
      expect(denied.statusCode).toBe(403);
      expect((denied.json() as { error: { code: string } }).error.code).toBe("ERR_FORBIDDEN");

      const superLogin = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email: "super-nomfa@tongdontv.local", password: "SuperPassword!12345" },
      });
      expect(superLogin.statusCode).toBe(200);
      const superBody = superLogin.json() as {
        mfaRequired: boolean;
        tokens?: { accessToken: string };
      };
      expect(superBody.mfaRequired).toBe(false);
      expect(superBody.tokens?.accessToken).toEqual(expect.any(String));

      const roleRes = await app.inject({
        method: "POST",
        url: "/api/v1/admin/rbac/roles",
        headers: { authorization: `Bearer ${superBody.tokens!.accessToken}` },
        payload: {
          slug: "cr013_auditor",
          description: "Read audit logs during MFA bypass",
          permissions: [{ resource: "audit_events", action: "read", scope: "all" }],
        },
      });
      expect(roleRes.statusCode).toBe(201);
    } finally {
      await app.close();
    }
  });
});
