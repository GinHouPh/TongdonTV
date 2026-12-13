import crypto from "node:crypto";
import type { Pool } from "pg";
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  maskProviderConfig,
  redactAuditMetadata,
} from "@tongdontv/services/identity";

export const DEFAULT_TENANT_ID = "00000000-0000-0000-0000-000000000001";

export interface UserRecord {
  id: string;
  tenantId: string;
  email: string;
  passwordHash: string | null;
  status: "pending" | "active" | "suspended" | "deleted";
  mfaEnabled: boolean;
  createdAt: string;
}

export interface ProfileRecord {
  id: string;
  userId: string;
  displayName: string;
  maturityRating: string;
  isKids: boolean;
  preferredLocale: string;
}

export interface DeviceRecord {
  id: string;
  userId: string;
  fingerprint: string;
  platform: string;
  displayName: string | null;
  lastSeenAt: string;
  revokedAt: string | null;
}

export interface RefreshTokenRecord {
  id: string;
  userId: string;
  familyId: string;
  tokenHash: string;
  deviceId: string | null;
  expiresAt: string;
  revokedAt: string | null;
  replacedById: string | null;
}

export interface RolePermissionRecord {
  resource: string;
  action: string;
  scope: "own" | "all";
}

export interface RoleRecord {
  id: string;
  slug: string;
  description: string | null;
  permissions: RolePermissionRecord[];
}

export interface AuditEventInput {
  tenantId?: string | undefined;
  actorUserId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  correlationId: string;
  outcome: "success" | "denied" | "failure";
  metadata: Record<string, unknown>;
}

export interface AuditEventRecord {
  id: string;
  actorUserId: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string | null;
  correlationId: string;
  outcome: string;
  metadataRedacted: Record<string, unknown>;
  createdAt: string;
}

export interface ProviderConfigRecord {
  id: string;
  adapterKey: string;
  config: Record<string, unknown>;
  isActive: boolean;
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    pages: number;
  };
}

export interface IdentityRepository {
  findUserByEmail(email: string, tenantId?: string): Promise<UserRecord | null>;
  findUserById(userId: string): Promise<UserRecord | null>;
  getUserRoles(userId: string): Promise<string[]>;
  createUserWithDefaultProfile(input: {
    tenantId: string;
    email: string;
    passwordHash: string;
    displayName: string;
    roleSlug?: string;
    mfaEnabled?: boolean;
  }): Promise<{ user: UserRecord; roles: string[] }>;
  seedAdminUser(input: {
    email: string;
    password: string;
    roles: string[];
    totpSecret: string;
  }): Promise<UserRecord>;
  getMfaSecret(userId: string): Promise<string | null>;
  createRefreshToken(input: {
    userId: string;
    familyId: string;
    tokenHash: string;
    deviceId: string | null;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord>;
  findRefreshTokenByHash(tokenHash: string): Promise<RefreshTokenRecord | null>;
  rotateRefreshToken(input: {
    previousId: string;
    newTokenId: string;
    newTokenHash: string;
    userId: string;
    familyId: string;
    deviceId: string | null;
    expiresAt: Date;
  }): Promise<RefreshTokenRecord>;
  revokeRefreshTokenFamily(familyId: string): Promise<void>;
  revokeRefreshTokenByHash(tokenHash: string, userId: string): Promise<void>;
  listProfiles(userId: string): Promise<ProfileRecord[]>;
  createProfile(
    userId: string,
    input: Omit<ProfileRecord, "id" | "userId">,
  ): Promise<ProfileRecord>;
  updateProfile(
    userId: string,
    profileId: string,
    patch: {
      displayName?: string | undefined;
      maturityRating?: string | undefined;
      isKids?: boolean | undefined;
      preferredLocale?: string | undefined;
    },
  ): Promise<ProfileRecord | null>;
  deleteProfile(userId: string, profileId: string): Promise<boolean>;
  listActiveDevices(userId: string): Promise<DeviceRecord[]>;
  upsertDeviceWithLimit(input: {
    userId: string;
    fingerprint: string;
    platform: string;
    displayName: string | null;
    maxDevices: number;
  }): Promise<{ device: DeviceRecord } | { limitReached: true }>;
  revokeDevice(userId: string, deviceId: string): Promise<boolean>;
  searchUsers(params: {
    tenantId: string;
    email?: string | undefined;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<{ id: string; email: string; status: string; createdAt: string }>>;
  getAdminUserDetail(userId: string): Promise<{
    user: { id: string; email: string; status: string; createdAt: string };
    profiles: ProfileRecord[];
    devices: DeviceRecord[];
  } | null>;
  listRoles(): Promise<RoleRecord[]>;
  upsertRole(input: {
    slug: string;
    description: string | null;
    permissions: RolePermissionRecord[];
  }): Promise<{ role: RoleRecord; created: boolean }>;
  appendAuditEvent(input: AuditEventInput): Promise<AuditEventRecord>;
  listAuditEvents(params: {
    tenantId: string;
    actorId?: string | undefined;
    action?: string | undefined;
    from?: string | undefined;
    to?: string | undefined;
    page: number;
    limit: number;
  }): Promise<PaginatedResult<AuditEventRecord>>;
  listProviders(tenantId: string): Promise<ProviderConfigRecord[]>;
  upsertProviderConfig(input: {
    id: string;
    tenantId: string;
    adapterKey: string;
    config: Record<string, unknown>;
    isActive: boolean;
  }): Promise<ProviderConfigRecord>;
}

export class DuplicateEmailError extends Error {
  constructor() {
    super("Email already registered");
    this.name = "DuplicateEmailError";
  }
}

export function createInMemoryIdentityRepository(
  appEncryptionKey = crypto.randomBytes(32).toString("base64"),
): IdentityRepository {
  const users = new Map<string, UserRecord>();
  const profiles = new Map<string, ProfileRecord>();
  const devices = new Map<string, DeviceRecord>();
  const refreshTokens = new Map<string, RefreshTokenRecord>();
  const mfaSecrets = new Map<string, string>();
  const userRoles = new Map<string, Set<string>>();
  const roles = new Map<string, RoleRecord>();
  const auditEvents: AuditEventRecord[] = [];
  const providers = new Map<string, { id: string; adapterKey: string; configEncrypted: string; isActive: boolean }>();

  for (const slug of [
    "viewer",
    "content_editor",
    "reviewer_publisher",
    "support_operator",
    "finance_operator",
    "super_admin",
  ]) {
    roles.set(slug, {
      id: crypto.randomUUID(),
      slug,
      description: `${slug} built-in role`,
      permissions: [],
    });
  }

  return {
    async findUserByEmail(email, tenantId = DEFAULT_TENANT_ID) {
      const normalized = email.trim().toLowerCase();
      for (const user of users.values()) {
        if (user.tenantId === tenantId && user.email === normalized && user.status !== "deleted") {
          return user;
        }
      }
      return null;
    },

    async findUserById(userId) {
      return users.get(userId) ?? null;
    },

    async getUserRoles(userId) {
      return Array.from(userRoles.get(userId) ?? ["viewer"]);
    },

    async createUserWithDefaultProfile(input) {
      const normalized = input.email.trim().toLowerCase();
      for (const existing of users.values()) {
        if (existing.tenantId === input.tenantId && existing.email === normalized && existing.status !== "deleted") {
          throw new DuplicateEmailError();
        }
      }
      const userId = crypto.randomUUID();
      const user: UserRecord = {
        id: userId,
        tenantId: input.tenantId,
        email: normalized,
        passwordHash: input.passwordHash,
        status: "active",
        mfaEnabled: input.mfaEnabled ?? false,
        createdAt: new Date().toISOString(),
      };
      users.set(userId, user);
      const roleSet = new Set([input.roleSlug ?? "viewer"]);
      userRoles.set(userId, roleSet);
      const profileId = crypto.randomUUID();
      profiles.set(profileId, {
        id: profileId,
        userId,
        displayName: input.displayName,
        maturityRating: "adult",
        isKids: false,
        preferredLocale: "en",
      });
      return { user, roles: Array.from(roleSet) };
    },

    async seedAdminUser(input) {
      const normalized = input.email.trim().toLowerCase();
      const userId = crypto.randomUUID();
      const user: UserRecord = {
        id: userId,
        tenantId: DEFAULT_TENANT_ID,
        email: normalized,
        passwordHash: await hashPassword(input.password),
        status: "active",
        mfaEnabled: true,
        createdAt: new Date().toISOString(),
      };
      users.set(userId, user);
      userRoles.set(userId, new Set(input.roles));
      mfaSecrets.set(userId, encryptSecret(input.totpSecret, appEncryptionKey));
      return user;
    },

    async getMfaSecret(userId) {
      const sealed = mfaSecrets.get(userId);
      return sealed ? decryptSecret(sealed, appEncryptionKey) : null;
    },

    async createRefreshToken(input) {
      const rec: RefreshTokenRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        familyId: input.familyId,
        tokenHash: input.tokenHash,
        deviceId: input.deviceId,
        expiresAt: input.expiresAt.toISOString(),
        revokedAt: null,
        replacedById: null,
      };
      refreshTokens.set(rec.id, rec);
      return rec;
    },

    async findRefreshTokenByHash(tokenHash) {
      for (const rec of refreshTokens.values()) {
        if (rec.tokenHash === tokenHash) return rec;
      }
      return null;
    },

    async rotateRefreshToken(input) {
      const prev = refreshTokens.get(input.previousId);
      if (prev) {
        prev.revokedAt = new Date().toISOString();
        prev.replacedById = input.newTokenId;
      }
      const next: RefreshTokenRecord = {
        id: input.newTokenId,
        userId: input.userId,
        familyId: input.familyId,
        tokenHash: input.newTokenHash,
        deviceId: input.deviceId,
        expiresAt: input.expiresAt.toISOString(),
        revokedAt: null,
        replacedById: null,
      };
      refreshTokens.set(next.id, next);
      return next;
    },

    async revokeRefreshTokenFamily(familyId) {
      const now = new Date().toISOString();
      for (const rec of refreshTokens.values()) {
        if (rec.familyId === familyId && rec.revokedAt === null) {
          rec.revokedAt = now;
        }
      }
    },

    async revokeRefreshTokenByHash(tokenHash, userId) {
      const now = new Date().toISOString();
      for (const rec of refreshTokens.values()) {
        if (rec.tokenHash === tokenHash && rec.userId === userId && rec.revokedAt === null) {
          rec.revokedAt = now;
        }
      }
    },

    async listProfiles(userId) {
      return Array.from(profiles.values()).filter((p) => p.userId === userId);
    },

    async createProfile(userId, input) {
      const profile: ProfileRecord = {
        id: crypto.randomUUID(),
        userId,
        ...input,
      };
      profiles.set(profile.id, profile);
      return profile;
    },

    async updateProfile(userId, profileId, patch) {
      const existing = profiles.get(profileId);
      if (!existing || existing.userId !== userId) return null;
      const updated: ProfileRecord = {
        ...existing,
        ...(patch.displayName !== undefined ? { displayName: patch.displayName } : {}),
        ...(patch.maturityRating !== undefined ? { maturityRating: patch.maturityRating } : {}),
        ...(patch.isKids !== undefined ? { isKids: patch.isKids } : {}),
        ...(patch.preferredLocale !== undefined ? { preferredLocale: patch.preferredLocale } : {}),
      };
      profiles.set(profileId, updated);
      return updated;
    },

    async deleteProfile(userId, profileId) {
      const existing = profiles.get(profileId);
      if (!existing || existing.userId !== userId) return false;
      profiles.delete(profileId);
      return true;
    },

    async listActiveDevices(userId) {
      return Array.from(devices.values()).filter(
        (d) => d.userId === userId && d.revokedAt === null,
      );
    },

    async upsertDeviceWithLimit(input) {
      const userDevices = Array.from(devices.values()).filter((d) => d.userId === input.userId);
      const existing = userDevices.find((d) => d.fingerprint === input.fingerprint);
      const activeCount = userDevices.filter((d) => d.revokedAt === null).length;

      if (existing) {
        if (existing.revokedAt !== null && activeCount >= input.maxDevices) {
          return { limitReached: true };
        }
        existing.revokedAt = null;
        existing.platform = input.platform;
        existing.displayName = input.displayName;
        existing.lastSeenAt = new Date().toISOString();
        return { device: existing };
      }

      if (activeCount >= input.maxDevices) {
        return { limitReached: true };
      }

      const device: DeviceRecord = {
        id: crypto.randomUUID(),
        userId: input.userId,
        fingerprint: input.fingerprint,
        platform: input.platform,
        displayName: input.displayName,
        lastSeenAt: new Date().toISOString(),
        revokedAt: null,
      };
      devices.set(device.id, device);
      return { device };
    },

    async revokeDevice(userId, deviceId) {
      const existing = devices.get(deviceId);
      if (!existing || existing.userId !== userId || existing.revokedAt !== null) {
        return false;
      }
      existing.revokedAt = new Date().toISOString();
      return true;
    },

    async searchUsers(params) {
      const filtered = Array.from(users.values())
        .filter((u) => u.tenantId === params.tenantId && u.status !== "deleted")
        .filter((u) => !params.email || u.email.includes(params.email.toLowerCase()))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const total = filtered.length;
      const offset = (params.page - 1) * params.limit;
      const pageItems = filtered.slice(offset, offset + params.limit).map((u) => ({
        id: u.id,
        email: u.email,
        status: u.status,
        createdAt: u.createdAt,
      }));
      return {
        data: pageItems,
        pagination: {
          total,
          page: params.page,
          limit: params.limit,
          pages: total === 0 ? 0 : Math.ceil(total / params.limit),
        },
      };
    },

    async listRoles() {
      return Array.from(roles.values());
    },

    async upsertRole(input) {
      const existing = roles.get(input.slug);
      const role: RoleRecord = {
        id: existing?.id ?? crypto.randomUUID(),
        slug: input.slug,
        description: input.description,
        permissions: input.permissions,
      };
      roles.set(input.slug, role);
      return { role, created: !existing };
    },

    async appendAuditEvent(input) {
      const ev: AuditEventRecord = {
        id: crypto.randomUUID(),
        actorUserId: input.actorUserId,
        actorRole: input.actorRole,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        correlationId: input.correlationId,
        outcome: input.outcome,
        metadataRedacted: redactAuditMetadata(input.metadata),
        createdAt: new Date().toISOString(),
      };
      auditEvents.unshift(ev);
      return ev;
    },

    async listAuditEvents(params) {
      const filtered = auditEvents.filter((ev) => {
        if (params.actorId && ev.actorUserId !== params.actorId) return false;
        if (params.action && ev.action !== params.action) return false;
        if (params.from && ev.createdAt < params.from) return false;
        if (params.to && ev.createdAt > params.to) return false;
        return true;
      });
      const total = filtered.length;
      const offset = (params.page - 1) * params.limit;
      return {
        data: filtered.slice(offset, offset + params.limit),
        pagination: {
          total,
          page: params.page,
          limit: params.limit,
          pages: total === 0 ? 0 : Math.ceil(total / params.limit),
        },
      };
    },

    async listProviders() {
      const result: ProviderConfigRecord[] = [];
      for (const p of providers.values()) {
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(decryptSecret(p.configEncrypted, appEncryptionKey)) as Record<
            string,
            unknown
          >;
        } catch {
          parsed = {};
        }
        result.push({
          id: p.id,
          adapterKey: p.adapterKey,
          config: maskProviderConfig(parsed),
          isActive: p.isActive,
        });
      }
      return result;
    },

    async getAdminUserDetail(userId) {
      const user = users.get(userId);
      if (!user || user.status === "deleted") return null;
      return {
        user: {
          id: user.id,
          email: user.email,
          status: user.status,
          createdAt: user.createdAt,
        },
        profiles: Array.from(profiles.values()).filter((p) => p.userId === userId),
        devices: Array.from(devices.values()).filter(
          (d) => d.userId === userId && d.revokedAt === null,
        ),
      };
    },

    async upsertProviderConfig(input) {
      const sealed = encryptSecret(JSON.stringify(input.config), appEncryptionKey);
      providers.set(input.id, {
        id: input.id,
        adapterKey: input.adapterKey,
        configEncrypted: sealed,
        isActive: input.isActive,
      });
      return {
        id: input.id,
        adapterKey: input.adapterKey,
        config: maskProviderConfig(input.config),
        isActive: input.isActive,
      };
    },
  };
}

export function createPostgresIdentityRepository(
  pool: Pool,
  appEncryptionKey: string,
): IdentityRepository {
  async function ensureRoleId(slug: string, client: { query: Pool["query"] }): Promise<string> {
    const existing = await client.query<{ id: string }>(
      "SELECT id FROM roles WHERE slug = $1",
      [slug],
    );
    if (existing.rows[0]?.id) {
      return existing.rows[0].id;
    }
    const inserted = await client.query<{ id: string }>(
      "INSERT INTO roles (slug, description) VALUES ($1, $2) ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug RETURNING id",
      [slug, `${slug} role`],
    );
    return inserted.rows[0]!.id;
  }

  return {
    async findUserByEmail(email, tenantId = DEFAULT_TENANT_ID) {
      const res = await pool.query<{
        id: string;
        tenant_id: string;
        email: string;
        password_hash: string | null;
        status: "pending" | "active" | "suspended";
        mfa_enabled: boolean;
        created_at: Date;
      }>(
        `SELECT id, tenant_id, email, password_hash, status, mfa_enabled, created_at
         FROM users
         WHERE tenant_id = $1 AND lower(email) = lower($2) AND deleted_at IS NULL
         LIMIT 1`,
        [tenantId, email.trim()],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        id: row.id,
        tenantId: row.tenant_id,
        email: row.email,
        passwordHash: row.password_hash,
        status: row.status,
        mfaEnabled: row.mfa_enabled,
        createdAt: row.created_at.toISOString(),
      };
    },

    async findUserById(userId) {
      const res = await pool.query<{
        id: string;
        tenant_id: string;
        email: string;
        password_hash: string | null;
        status: "pending" | "active" | "suspended";
        mfa_enabled: boolean;
        created_at: Date;
      }>(
        `SELECT id, tenant_id, email, password_hash, status, mfa_enabled, created_at
         FROM users WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
        [userId],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        id: row.id,
        tenantId: row.tenant_id,
        email: row.email,
        passwordHash: row.password_hash,
        status: row.status,
        mfaEnabled: row.mfa_enabled,
        createdAt: row.created_at.toISOString(),
      };
    },

    async getUserRoles(userId) {
      const res = await pool.query<{ slug: string }>(
        `SELECT r.slug
         FROM user_roles ur
         JOIN roles r ON r.id = ur.role_id
         WHERE ur.user_id = $1`,
        [userId],
      );
      return res.rows.length > 0 ? res.rows.map((r) => r.slug) : ["viewer"];
    },

    async createUserWithDefaultProfile(input) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const normalized = input.email.trim().toLowerCase();
        const userRes = await client.query<{
          id: string;
          tenant_id: string;
          email: string;
          password_hash: string | null;
          status: "pending" | "active" | "suspended";
          mfa_enabled: boolean;
          created_at: Date;
        }>(
          `INSERT INTO users (tenant_id, email, password_hash, status, mfa_enabled)
           VALUES ($1, $2, $3, 'active', $4)
           RETURNING id, tenant_id, email, password_hash, status, mfa_enabled, created_at`,
          [input.tenantId, normalized, input.passwordHash, input.mfaEnabled ?? false],
        );
        const row = userRes.rows[0]!;
        const roleSlug = input.roleSlug ?? "viewer";
        const roleId = await ensureRoleId(roleSlug, client);
        await client.query(
          "INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
          [row.id, roleId],
        );
        await client.query(
          `INSERT INTO profiles (user_id, display_name, maturity_rating, is_kids, preferred_locale)
           VALUES ($1, $2, 'adult', false, 'en')`,
          [row.id, input.displayName],
        );
        await client.query("COMMIT");
        return {
          user: {
            id: row.id,
            tenantId: row.tenant_id,
            email: row.email,
            passwordHash: row.password_hash,
            status: row.status,
            mfaEnabled: row.mfa_enabled,
            createdAt: row.created_at.toISOString(),
          },
          roles: [roleSlug],
        };
      } catch (err) {
        await client.query("ROLLBACK");
        if (
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          (err as { code?: string }).code === "23505"
        ) {
          throw new DuplicateEmailError();
        }
        throw err;
      } finally {
        client.release();
      }
    },

    async seedAdminUser(input) {
      const passwordHash = await hashPassword(input.password);
      const encryptedSecret = encryptSecret(input.totpSecret, appEncryptionKey);
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const normalized = input.email.trim().toLowerCase();
        const userRes = await client.query<{
          id: string;
          tenant_id: string;
          email: string;
          password_hash: string | null;
          status: "pending" | "active" | "suspended";
          mfa_enabled: boolean;
          created_at: Date;
        }>(
          `INSERT INTO users (tenant_id, email, password_hash, status, mfa_enabled)
           VALUES ($1, $2, $3, 'active', true)
           RETURNING id, tenant_id, email, password_hash, status, mfa_enabled, created_at`,
          [DEFAULT_TENANT_ID, normalized, passwordHash],
        );
        const row = userRes.rows[0]!;
        for (const roleSlug of input.roles) {
          const roleId = await ensureRoleId(roleSlug, client);
          await client.query(
            "INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            [row.id, roleId],
          );
        }
        await client.query(
          `INSERT INTO mfa_factors (user_id, type, secret_encrypted, recovery_codes_hash, verified_at)
           VALUES ($1, 'totp', $2, '[]'::jsonb, now())`,
          [row.id, encryptedSecret],
        );
        await client.query("COMMIT");
        return {
          id: row.id,
          tenantId: row.tenant_id,
          email: row.email,
          passwordHash: row.password_hash,
          status: row.status,
          mfaEnabled: row.mfa_enabled,
          createdAt: row.created_at.toISOString(),
        };
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },

    async getMfaSecret(userId) {
      const res = await pool.query<{ secret_encrypted: string }>(
        `SELECT secret_encrypted
         FROM mfa_factors
         WHERE user_id = $1 AND type = 'totp' AND verified_at IS NOT NULL
         ORDER BY created_at DESC LIMIT 1`,
        [userId],
      );
      const sealed = res.rows[0]?.secret_encrypted;
      return sealed ? decryptSecret(sealed, appEncryptionKey) : null;
    },

    async createRefreshToken(input) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        family_id: string;
        token_hash: string;
        device_id: string | null;
        expires_at: Date;
        revoked_at: Date | null;
        replaced_by_id: string | null;
      }>(
        `INSERT INTO refresh_tokens (user_id, family_id, token_hash, device_id, expires_at)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, user_id, family_id, token_hash, device_id, expires_at, revoked_at, replaced_by_id`,
        [input.userId, input.familyId, input.tokenHash, input.deviceId, input.expiresAt],
      );
      const row = res.rows[0]!;
      return {
        id: row.id,
        userId: row.user_id,
        familyId: row.family_id,
        tokenHash: row.token_hash,
        deviceId: row.device_id,
        expiresAt: row.expires_at.toISOString(),
        revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
        replacedById: row.replaced_by_id,
      };
    },

    async findRefreshTokenByHash(tokenHash) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        family_id: string;
        token_hash: string;
        device_id: string | null;
        expires_at: Date;
        revoked_at: Date | null;
        replaced_by_id: string | null;
      }>(
        `SELECT id, user_id, family_id, token_hash, device_id, expires_at, revoked_at, replaced_by_id
         FROM refresh_tokens WHERE token_hash = $1 LIMIT 1`,
        [tokenHash],
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        id: row.id,
        userId: row.user_id,
        familyId: row.family_id,
        tokenHash: row.token_hash,
        deviceId: row.device_id,
        expiresAt: row.expires_at.toISOString(),
        revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
        replacedById: row.replaced_by_id,
      };
    },

    async rotateRefreshToken(input) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const nextRes = await client.query<{
          id: string;
          user_id: string;
          family_id: string;
          token_hash: string;
          device_id: string | null;
          expires_at: Date;
          revoked_at: Date | null;
          replaced_by_id: string | null;
        }>(
          `INSERT INTO refresh_tokens (id, user_id, family_id, token_hash, device_id, expires_at)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id, user_id, family_id, token_hash, device_id, expires_at, revoked_at, replaced_by_id`,
          [
            input.newTokenId,
            input.userId,
            input.familyId,
            input.newTokenHash,
            input.deviceId,
            input.expiresAt,
          ],
        );
        await client.query(
          `UPDATE refresh_tokens
           SET revoked_at = now(), replaced_by_id = $2
           WHERE id = $1 AND revoked_at IS NULL`,
          [input.previousId, input.newTokenId],
        );
        await client.query("COMMIT");
        const row = nextRes.rows[0]!;
        return {
          id: row.id,
          userId: row.user_id,
          familyId: row.family_id,
          tokenHash: row.token_hash,
          deviceId: row.device_id,
          expiresAt: row.expires_at.toISOString(),
          revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
          replacedById: row.replaced_by_id,
        };
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },

    async revokeRefreshTokenFamily(familyId) {
      await pool.query(
        "UPDATE refresh_tokens SET revoked_at = now() WHERE family_id = $1 AND revoked_at IS NULL",
        [familyId],
      );
    },

    async revokeRefreshTokenByHash(tokenHash, userId) {
      await pool.query(
        "UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND user_id = $2 AND revoked_at IS NULL",
        [tokenHash, userId],
      );
    },

    async listProfiles(userId) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        display_name: string;
        maturity_rating: string;
        is_kids: boolean;
        preferred_locale: string;
      }>(
        `SELECT id, user_id, display_name, maturity_rating, is_kids, preferred_locale
         FROM profiles WHERE user_id = $1 ORDER BY created_at ASC`,
        [userId],
      );
      return res.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        displayName: r.display_name,
        maturityRating: r.maturity_rating,
        isKids: r.is_kids,
        preferredLocale: r.preferred_locale,
      }));
    },

    async createProfile(userId, input) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        display_name: string;
        maturity_rating: string;
        is_kids: boolean;
        preferred_locale: string;
      }>(
        `INSERT INTO profiles (user_id, display_name, maturity_rating, is_kids, preferred_locale)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, user_id, display_name, maturity_rating, is_kids, preferred_locale`,
        [userId, input.displayName, input.maturityRating, input.isKids, input.preferredLocale],
      );
      const r = res.rows[0]!;
      return {
        id: r.id,
        userId: r.user_id,
        displayName: r.display_name,
        maturityRating: r.maturity_rating,
        isKids: r.is_kids,
        preferredLocale: r.preferred_locale,
      };
    },

    async updateProfile(userId, profileId, patch) {
      const fields: string[] = [];
      const values: unknown[] = [];
      let idx = 1;
      if (patch.displayName !== undefined) {
        fields.push(`display_name = $${idx++}`);
        values.push(patch.displayName);
      }
      if (patch.maturityRating !== undefined) {
        fields.push(`maturity_rating = $${idx++}`);
        values.push(patch.maturityRating);
      }
      if (patch.isKids !== undefined) {
        fields.push(`is_kids = $${idx++}`);
        values.push(patch.isKids);
      }
      if (patch.preferredLocale !== undefined) {
        fields.push(`preferred_locale = $${idx++}`);
        values.push(patch.preferredLocale);
      }
      if (fields.length === 0) return null;
      fields.push("updated_at = now()");
      values.push(profileId, userId);

      const res = await pool.query<{
        id: string;
        user_id: string;
        display_name: string;
        maturity_rating: string;
        is_kids: boolean;
        preferred_locale: string;
      }>(
        `UPDATE profiles SET ${fields.join(", ")}
         WHERE id = $${idx++} AND user_id = $${idx}
         RETURNING id, user_id, display_name, maturity_rating, is_kids, preferred_locale`,
        values,
      );
      const r = res.rows[0];
      if (!r) return null;
      return {
        id: r.id,
        userId: r.user_id,
        displayName: r.display_name,
        maturityRating: r.maturity_rating,
        isKids: r.is_kids,
        preferredLocale: r.preferred_locale,
      };
    },

    async deleteProfile(userId, profileId) {
      const res = await pool.query("DELETE FROM profiles WHERE id = $1 AND user_id = $2", [
        profileId,
        userId,
      ]);
      return (res.rowCount ?? 0) > 0;
    },

    async listActiveDevices(userId) {
      const res = await pool.query<{
        id: string;
        user_id: string;
        device_fingerprint: string;
        platform: string;
        display_name: string | null;
        last_seen_at: Date;
        revoked_at: Date | null;
      }>(
        `SELECT id, user_id, device_fingerprint, platform, display_name, last_seen_at, revoked_at
         FROM devices WHERE user_id = $1 AND revoked_at IS NULL ORDER BY last_seen_at DESC`,
        [userId],
      );
      return res.rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        fingerprint: r.device_fingerprint,
        platform: r.platform,
        displayName: r.display_name,
        lastSeenAt: r.last_seen_at.toISOString(),
        revokedAt: null,
      }));
    },

    async upsertDeviceWithLimit(input) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        await client.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [input.userId]);
        const existingRes = await client.query<{ id: string; revoked_at: Date | null }>(
          "SELECT id, revoked_at FROM devices WHERE user_id = $1 AND device_fingerprint = $2 LIMIT 1",
          [input.userId, input.fingerprint],
        );
        const countRes = await client.query<{ count: string }>(
          "SELECT count(*)::text AS count FROM devices WHERE user_id = $1 AND revoked_at IS NULL",
          [input.userId],
        );
        const activeCount = Number(countRes.rows[0]?.count ?? "0");
        const existing = existingRes.rows[0];

        if (existing) {
          if (existing.revoked_at !== null && activeCount >= input.maxDevices) {
            await client.query("ROLLBACK");
            return { limitReached: true };
          }
          const updated = await client.query<{
            id: string;
            user_id: string;
            device_fingerprint: string;
            platform: string;
            display_name: string | null;
            last_seen_at: Date;
          }>(
            `UPDATE devices
             SET revoked_at = NULL, platform = $2, display_name = $3, last_seen_at = now()
             WHERE id = $1
             RETURNING id, user_id, device_fingerprint, platform, display_name, last_seen_at`,
            [existing.id, input.platform, input.displayName],
          );
          await client.query("COMMIT");
          const r = updated.rows[0]!;
          return {
            device: {
              id: r.id,
              userId: r.user_id,
              fingerprint: r.device_fingerprint,
              platform: r.platform,
              displayName: r.display_name,
              lastSeenAt: r.last_seen_at.toISOString(),
              revokedAt: null,
            },
          };
        }

        if (activeCount >= input.maxDevices) {
          await client.query("ROLLBACK");
          return { limitReached: true };
        }

        const inserted = await client.query<{
          id: string;
          user_id: string;
          device_fingerprint: string;
          platform: string;
          display_name: string | null;
          last_seen_at: Date;
        }>(
          `INSERT INTO devices (user_id, device_fingerprint, platform, display_name)
           VALUES ($1, $2, $3, $4)
           RETURNING id, user_id, device_fingerprint, platform, display_name, last_seen_at`,
          [input.userId, input.fingerprint, input.platform, input.displayName],
        );
        await client.query("COMMIT");
        const r = inserted.rows[0]!;
        return {
          device: {
            id: r.id,
            userId: r.user_id,
            fingerprint: r.device_fingerprint,
            platform: r.platform,
            displayName: r.display_name,
            lastSeenAt: r.last_seen_at.toISOString(),
            revokedAt: null,
          },
        };
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },

    async revokeDevice(userId, deviceId) {
      const res = await pool.query(
        "UPDATE devices SET revoked_at = now() WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL",
        [deviceId, userId],
      );
      return (res.rowCount ?? 0) > 0;
    },

    async searchUsers(params) {
      const conds = ["tenant_id = $1", "deleted_at IS NULL"];
      const args: unknown[] = [params.tenantId];
      if (params.email) {
        args.push(`%${params.email.toLowerCase()}%`);
        conds.push(`lower(email) LIKE $${args.length}`);
      }
      const whereClause = conds.join(" AND ");
      const countRes = await pool.query<{ count: string }>(
        `SELECT count(*)::text AS count FROM users WHERE ${whereClause}`,
        args,
      );
      const total = Number(countRes.rows[0]?.count ?? "0");
      const offset = (params.page - 1) * params.limit;
      const listRes = await pool.query<{
        id: string;
        email: string;
        status: string;
        created_at: Date;
      }>(
        `SELECT id, email, status, created_at FROM users
         WHERE ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${args.length + 1} OFFSET $${args.length + 2}`,
        [...args, params.limit, offset],
      );
      return {
        data: listRes.rows.map((r) => ({
          id: r.id,
          email: r.email,
          status: r.status,
          createdAt: r.created_at.toISOString(),
        })),
        pagination: {
          total,
          page: params.page,
          limit: params.limit,
          pages: total === 0 ? 0 : Math.ceil(total / params.limit),
        },
      };
    },

    async listRoles() {
      const roleRows = await pool.query<{ id: string; slug: string; description: string | null }>(
        "SELECT id, slug, description FROM roles ORDER BY slug ASC",
      );
      const permRows = await pool.query<{
        role_id: string;
        resource: string;
        action: string;
        scope: "own" | "all";
      }>(
        `SELECT rp.role_id, p.resource, p.action, p.scope
         FROM role_permissions rp
         JOIN permissions p ON p.id = rp.permission_id`,
      );
      const byRole = new Map<string, RolePermissionRecord[]>();
      for (const p of permRows.rows) {
        const list = byRole.get(p.role_id) ?? [];
        list.push({ resource: p.resource, action: p.action, scope: p.scope });
        byRole.set(p.role_id, list);
      }
      return roleRows.rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        description: r.description,
        permissions: byRole.get(r.id) ?? [],
      }));
    },

    async upsertRole(input) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const existing = await client.query<{ id: string }>(
          "SELECT id FROM roles WHERE slug = $1",
          [input.slug],
        );
        const created = !existing.rows[0];
        const roleRes = await client.query<{ id: string; slug: string; description: string | null }>(
          `INSERT INTO roles (slug, description)
           VALUES ($1, $2)
           ON CONFLICT (slug) DO UPDATE SET description = COALESCE(EXCLUDED.description, roles.description)
           RETURNING id, slug, description`,
          [input.slug, input.description],
        );
        const roleRow = roleRes.rows[0]!;
        await client.query("DELETE FROM role_permissions WHERE role_id = $1", [roleRow.id]);
        for (const perm of input.permissions) {
          const permRes = await client.query<{ id: string }>(
            `INSERT INTO permissions (resource, action, scope)
             VALUES ($1, $2, $3)
             ON CONFLICT (resource, action, scope) DO UPDATE SET resource = EXCLUDED.resource
             RETURNING id`,
            [perm.resource, perm.action, perm.scope],
          );
          await client.query(
            "INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING",
            [roleRow.id, permRes.rows[0]!.id],
          );
        }
        await client.query("COMMIT");
        return {
          created,
          role: {
            id: roleRow.id,
            slug: roleRow.slug,
            description: roleRow.description,
            permissions: input.permissions,
          },
        };
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    },

    async appendAuditEvent(input) {
      const redacted = redactAuditMetadata(input.metadata);
      const res = await pool.query<{
        id: string;
        actor_user_id: string | null;
        actor_role: string;
        action: string;
        target_type: string;
        target_id: string | null;
        correlation_id: string;
        outcome: string;
        metadata_redacted: Record<string, unknown>;
        created_at: Date;
      }>(
        `INSERT INTO audit_events (
           tenant_id, actor_user_id, actor_role, action, target_type, target_id,
           correlation_id, outcome, metadata_redacted
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7::uuid, $8, $9::jsonb)
         RETURNING id, actor_user_id, actor_role, action, target_type, target_id,
                   correlation_id, outcome, metadata_redacted, created_at`,
        [
          input.tenantId ?? DEFAULT_TENANT_ID,
          input.actorUserId,
          input.actorRole,
          input.action,
          input.targetType,
          input.targetId,
          input.correlationId,
          input.outcome,
          JSON.stringify(redacted),
        ],
      );
      const r = res.rows[0]!;
      return {
        id: r.id,
        actorUserId: r.actor_user_id,
        actorRole: r.actor_role,
        action: r.action,
        targetType: r.target_type,
        targetId: r.target_id,
        correlationId: r.correlation_id,
        outcome: r.outcome,
        metadataRedacted: r.metadata_redacted,
        createdAt: r.created_at.toISOString(),
      };
    },

    async listAuditEvents(params) {
      const conds = ["tenant_id = $1"];
      const args: unknown[] = [params.tenantId];
      if (params.actorId) {
        args.push(params.actorId);
        conds.push(`actor_user_id = $${args.length}`);
      }
      if (params.action) {
        args.push(params.action);
        conds.push(`action = $${args.length}`);
      }
      if (params.from) {
        args.push(params.from);
        conds.push(`created_at >= $${args.length}::timestamptz`);
      }
      if (params.to) {
        args.push(params.to);
        conds.push(`created_at <= $${args.length}::timestamptz`);
      }
      const whereClause = conds.join(" AND ");
      const countRes = await pool.query<{ count: string }>(
        `SELECT count(*)::text AS count FROM audit_events WHERE ${whereClause}`,
        args,
      );
      const total = Number(countRes.rows[0]?.count ?? "0");
      const offset = (params.page - 1) * params.limit;
      const rowsRes = await pool.query<{
        id: string;
        actor_user_id: string | null;
        actor_role: string;
        action: string;
        target_type: string;
        target_id: string | null;
        correlation_id: string;
        outcome: string;
        metadata_redacted: Record<string, unknown>;
        created_at: Date;
      }>(
        `SELECT id, actor_user_id, actor_role, action, target_type, target_id,
                correlation_id, outcome, metadata_redacted, created_at
         FROM audit_events
         WHERE ${whereClause}
         ORDER BY created_at DESC
         LIMIT $${args.length + 1} OFFSET $${args.length + 2}`,
        [...args, params.limit, offset],
      );
      return {
        data: rowsRes.rows.map((r) => ({
          id: r.id,
          actorUserId: r.actor_user_id,
          actorRole: r.actor_role,
          action: r.action,
          targetType: r.target_type,
          targetId: r.target_id,
          correlationId: r.correlation_id,
          outcome: r.outcome,
          metadataRedacted: r.metadata_redacted,
          createdAt: r.created_at.toISOString(),
        })),
        pagination: {
          total,
          page: params.page,
          limit: params.limit,
          pages: total === 0 ? 0 : Math.ceil(total / params.limit),
        },
      };
    },

    async listProviders(tenantId) {
      const res = await pool.query<{
        id: string;
        adapter_key: string;
        config_encrypted: string;
        is_active: boolean;
      }>(
        `SELECT id, adapter_key, config_encrypted, is_active
         FROM streaming_providers
         WHERE tenant_id = $1
         ORDER BY priority ASC, adapter_key ASC`,
        [tenantId],
      );
      return res.rows.map((r) => {
        let parsed: Record<string, unknown> = {};
        try {
          parsed = JSON.parse(decryptSecret(r.config_encrypted, appEncryptionKey)) as Record<
            string,
            unknown
          >;
        } catch {
          parsed = {};
        }
        return {
          id: r.id,
          adapterKey: r.adapter_key,
          config: maskProviderConfig(parsed),
          isActive: r.is_active,
        };
      });
    },

    async getAdminUserDetail(userId) {
      const userRes = await pool.query<{
        id: string;
        email: string;
        status: string;
        created_at: Date;
      }>(
        `SELECT id, email, status, created_at FROM users WHERE id = $1 AND deleted_at IS NULL LIMIT 1`,
        [userId],
      );
      const u = userRes.rows[0];
      if (!u) return null;
      const [profilesRes, devicesRes] = await Promise.all([
        pool.query<{
          id: string;
          user_id: string;
          display_name: string;
          maturity_rating: string;
          is_kids: boolean;
          preferred_locale: string;
        }>(
          `SELECT id, user_id, display_name, maturity_rating, is_kids, preferred_locale
           FROM profiles WHERE user_id = $1 ORDER BY created_at ASC`,
          [userId],
        ),
        pool.query<{
          id: string;
          user_id: string;
          device_fingerprint: string;
          platform: string;
          display_name: string | null;
          last_seen_at: Date;
          revoked_at: Date | null;
        }>(
          `SELECT id, user_id, device_fingerprint, platform, display_name, last_seen_at, revoked_at
           FROM devices WHERE user_id = $1 AND revoked_at IS NULL ORDER BY last_seen_at DESC`,
          [userId],
        ),
      ]);
      return {
        user: {
          id: u.id,
          email: u.email,
          status: u.status,
          createdAt: u.created_at.toISOString(),
        },
        profiles: profilesRes.rows.map((p) => ({
          id: p.id,
          userId: p.user_id,
          displayName: p.display_name,
          maturityRating: p.maturity_rating,
          isKids: p.is_kids,
          preferredLocale: p.preferred_locale,
        })),
        devices: devicesRes.rows.map((d) => ({
          id: d.id,
          userId: d.user_id,
          fingerprint: d.device_fingerprint,
          platform: d.platform,
          displayName: d.display_name,
          lastSeenAt: d.last_seen_at.toISOString(),
          revokedAt: d.revoked_at ? d.revoked_at.toISOString() : null,
        })),
      };
    },

    async upsertProviderConfig(input) {
      const sealed = encryptSecret(JSON.stringify(input.config), appEncryptionKey);
      const res = await pool.query<{ id: string; adapter_key: string; is_active: boolean }>(
        `INSERT INTO streaming_providers (id, tenant_id, adapter_key, display_name, config_encrypted, is_active)
         VALUES ($1, $2, $3, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET adapter_key = EXCLUDED.adapter_key, config_encrypted = EXCLUDED.config_encrypted, is_active = EXCLUDED.is_active
         RETURNING id, adapter_key, is_active`,
        [input.id, input.tenantId, input.adapterKey, sealed, input.isActive],
      );
      const r = res.rows[0]!;
      return {
        id: r.id,
        adapterKey: r.adapter_key,
        config: maskProviderConfig(input.config),
        isActive: r.is_active,
      };
    },
  };
}
