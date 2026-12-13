import crypto from "node:crypto";
import {
  generateOpaqueToken,
  hasAdminRole,
  hasRequiredRole,
  hashPassword,
  hashToken,
  signAccessToken,
  signChallengeToken,
  verifyAccessToken,
  verifyChallengeToken,
  verifyPassword,
  verifyTotpCode,
  type AccessTokenClaims,
} from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import {
  DEFAULT_TENANT_ID,
  DuplicateEmailError,
  type AuditEventRecord,
  type DeviceRecord,
  type IdentityRepository,
  type PaginatedResult,
  type ProfileRecord,
  type ProviderConfigRecord,
  type RolePermissionRecord,
  type RoleRecord,
} from "./identity.repository.js";

const ACCESS_TOKEN_TTL_SECONDS = 900;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface IdentityServiceOptions {
  repository: IdentityRepository;
  jwtPrivateKeyPem: string;
  jwtPublicKeyPem: string;
  jwtKeyId?: string | undefined;
  maxDevicesDefault?: number | undefined;
  mfaRequired?: boolean | undefined;
}

export interface AuthTokensDto {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface PublicUserDto {
  id: string;
  email: string;
  status: string;
}

function normalizeCorrelationUuid(correlationId: string): string {
  return UUID_REGEX.test(correlationId) ? correlationId : crypto.randomUUID();
}

export class IdentityService {
  private readonly repo: IdentityRepository;
  private readonly privateKeyPem: string;
  private readonly publicKeyPem: string;
  private readonly keyId: string;
  private readonly maxDevicesDefault: number;
  private readonly mfaRequired: boolean;

  constructor(options: IdentityServiceOptions) {
    this.repo = options.repository;
    this.privateKeyPem = options.jwtPrivateKeyPem;
    this.publicKeyPem = options.jwtPublicKeyPem;
    this.keyId = options.jwtKeyId ?? "tongdontv-v1";
    this.maxDevicesDefault = options.maxDevicesDefault ?? 5;
    this.mfaRequired = options.mfaRequired ?? false;
  }

  private async issueTokenPair(params: {
    userId: string;
    tenantId: string;
    roles: string[];
    mfaVerified: boolean;
    deviceId: string | null;
    familyId?: string | undefined;
  }): Promise<AuthTokensDto> {
    const accessToken = signAccessToken(
      {
        sub: params.userId,
        tenantId: params.tenantId,
        roles: params.roles,
        mfaVerified: params.mfaVerified,
      },
      {
        privateKeyPem: this.privateKeyPem,
        keyId: this.keyId,
        ttlSeconds: ACCESS_TOKEN_TTL_SECONDS,
      },
    );

    const refreshToken = generateOpaqueToken(32);
    await this.repo.createRefreshToken({
      userId: params.userId,
      familyId: params.familyId ?? crypto.randomUUID(),
      tokenHash: hashToken(refreshToken),
      deviceId: params.deviceId,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  verifyBearerToken(token: string): AccessTokenClaims {
    try {
      return verifyAccessToken(token, { publicKeyPem: this.publicKeyPem });
    } catch {
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Authentication token is invalid or expired");
    }
  }

  async register(input: {
    email: string;
    password: string;
    displayName: string;
  }): Promise<{ user: PublicUserDto; tokens: AuthTokensDto }> {
    const passwordHash = await hashPassword(input.password);
    try {
      const { user, roles } = await this.repo.createUserWithDefaultProfile({
        tenantId: DEFAULT_TENANT_ID,
        email: input.email,
        passwordHash,
        displayName: input.displayName,
        roleSlug: "viewer",
        mfaEnabled: false,
      });
      const tokens = await this.issueTokenPair({
        userId: user.id,
        tenantId: user.tenantId,
        roles,
        mfaVerified: false,
        deviceId: null,
      });
      return {
        user: { id: user.id, email: user.email, status: user.status },
        tokens,
      };
    } catch (err) {
      if (err instanceof DuplicateEmailError) {
        throw new AppError(409, "ERR_CONFLICT", "Account already exists for this email");
      }
      throw err;
    }
  }

  async login(input: {
    email: string;
    password: string;
    device?: { fingerprint: string; platform: string; displayName?: string | undefined } | undefined;
    correlationId: string;
  }): Promise<{
    user: PublicUserDto;
    mfaRequired: boolean;
    mfaChallengeToken?: string;
    tokens?: AuthTokensDto;
  }> {
    const user = await this.repo.findUserByEmail(input.email, DEFAULT_TENANT_ID);
    if (!user || !user.passwordHash || user.status !== "active") {
      throw new AppError(401, "ERR_AUTH_INVALID_CREDENTIALS", "Invalid sign-in credentials.");
    }

    const passwordOk = await verifyPassword(input.password, user.passwordHash);
    if (!passwordOk) {
      throw new AppError(401, "ERR_AUTH_INVALID_CREDENTIALS", "Invalid sign-in credentials.");
    }

    const roles = await this.repo.getUserRoles(user.id);
    let deviceId: string | null = null;
    if (input.device) {
      const upserted = await this.repo.upsertDeviceWithLimit({
        userId: user.id,
        fingerprint: input.device.fingerprint,
        platform: input.device.platform,
        displayName: input.device.displayName ?? null,
        maxDevices: this.maxDevicesDefault,
      });
      if ("limitReached" in upserted) {
        throw new AppError(
          409,
          "ERR_AUTH_DEVICE_LIMIT",
          "Device limit reached. Remove an existing device to continue.",
        );
      }
      deviceId = upserted.device.id;
    }

    const requiresMfa = this.mfaRequired && (user.mfaEnabled || hasAdminRole(roles));
    if (requiresMfa) {
      const mfaSecret = await this.repo.getMfaSecret(user.id);
      if (!mfaSecret) {
        throw new AppError(401, "ERR_AUTH_INVALID_CREDENTIALS", "MFA enrollment is required.");
      }
      const mfaChallengeToken = signChallengeToken(
        {
          sub: user.id,
          tenantId: user.tenantId,
          roles,
          deviceId: deviceId ?? undefined,
        },
        { privateKeyPem: this.privateKeyPem, keyId: this.keyId, ttlSeconds: 300 },
      );
      return {
        user: { id: user.id, email: user.email, status: user.status },
        mfaRequired: true,
        mfaChallengeToken,
      };
    }

    const tokens = await this.issueTokenPair({
      userId: user.id,
      tenantId: user.tenantId,
      roles,
      mfaVerified: false,
      deviceId,
    });
    return {
      user: { id: user.id, email: user.email, status: user.status },
      mfaRequired: false,
      tokens,
    };
  }

  async verifyMfa(input: {
    challengeToken: string;
    code: string;
    correlationId: string;
  }): Promise<{ user: PublicUserDto; tokens: AuthTokensDto }> {
    let challenge;
    try {
      challenge = verifyChallengeToken(input.challengeToken, {
        publicKeyPem: this.publicKeyPem,
      });
    } catch {
      throw new AppError(401, "ERR_AUTH_INVALID_CREDENTIALS", "Invalid or expired MFA challenge.");
    }

    const user = await this.repo.findUserById(challenge.sub);
    if (!user || user.status !== "active") {
      throw new AppError(401, "ERR_AUTH_INVALID_CREDENTIALS", "Invalid sign-in credentials.");
    }

    const secret = await this.repo.getMfaSecret(user.id);
    if (!secret || !verifyTotpCode(secret, input.code)) {
      if (hasAdminRole(challenge.roles)) {
        await this.repo.appendAuditEvent({
          tenantId: user.tenantId,
          actorUserId: user.id,
          actorRole: challenge.roles[0] ?? "admin",
          action: "admin.auth.mfa_verify",
          targetType: "user",
          targetId: user.id,
          correlationId: normalizeCorrelationUuid(input.correlationId),
          outcome: "denied",
          metadata: { reason: "invalid_totp_code" },
        });
      }
      throw new AppError(401, "ERR_AUTH_INVALID_CREDENTIALS", "Invalid MFA verification code.");
    }

    const roles = await this.repo.getUserRoles(user.id);
    const tokens = await this.issueTokenPair({
      userId: user.id,
      tenantId: user.tenantId,
      roles,
      mfaVerified: true,
      deviceId: challenge.deviceId ?? null,
    });

    if (hasAdminRole(roles)) {
      await this.repo.appendAuditEvent({
        tenantId: user.tenantId,
        actorUserId: user.id,
        actorRole: roles[0] ?? "admin",
        action: "admin.auth.mfa_verify",
        targetType: "user",
        targetId: user.id,
        correlationId: normalizeCorrelationUuid(input.correlationId),
        outcome: "success",
        metadata: { mfaVerified: true },
      });
    }

    return {
      user: { id: user.id, email: user.email, status: user.status },
      tokens,
    };
  }

  async refresh(refreshToken: string): Promise<{ user: PublicUserDto; tokens: AuthTokensDto }> {
    const tokenHash = hashToken(refreshToken);
    const record = await this.repo.findRefreshTokenByHash(tokenHash);
    if (!record) {
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Refresh token is invalid");
    }

    // Reuse detection: any already-revoked or already-rotated token invalidates the entire family.
    if (record.revokedAt !== null || record.replacedById !== null) {
      await this.repo.revokeRefreshTokenFamily(record.familyId);
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Refresh token reuse detected; session revoked");
    }

    if (Date.parse(record.expiresAt) <= Date.now()) {
      await this.repo.revokeRefreshTokenFamily(record.familyId);
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Refresh token expired");
    }

    const user = await this.repo.findUserById(record.userId);
    if (!user || user.status !== "active") {
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Account inactive");
    }

    const roles = await this.repo.getUserRoles(user.id);
    const newRefreshToken = generateOpaqueToken(32);
    const newTokenId = crypto.randomUUID();
    await this.repo.rotateRefreshToken({
      previousId: record.id,
      newTokenId,
      newTokenHash: hashToken(newRefreshToken),
      userId: user.id,
      familyId: record.familyId,
      deviceId: record.deviceId,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    });

    const accessToken = signAccessToken(
      {
        sub: user.id,
        tenantId: user.tenantId,
        roles,
        mfaVerified: this.mfaRequired ? (hasAdminRole(roles) ? true : user.mfaEnabled) : false,
      },
      {
        privateKeyPem: this.privateKeyPem,
        keyId: this.keyId,
        ttlSeconds: ACCESS_TOKEN_TTL_SECONDS,
      },
    );

    return {
      user: { id: user.id, email: user.email, status: user.status },
      tokens: {
        accessToken,
        refreshToken: newRefreshToken,
        expiresIn: ACCESS_TOKEN_TTL_SECONDS,
      },
    };
  }

  async logout(userId: string, refreshToken?: string | undefined): Promise<void> {
    if (refreshToken) {
      await this.repo.revokeRefreshTokenByHash(hashToken(refreshToken), userId);
    }
  }

  async requestPasswordReset(): Promise<{ message: string }> {
    return {
      message: "If an account exists for that email, password reset instructions have been sent.",
    };
  }

  async listProfiles(userId: string): Promise<ProfileRecord[]> {
    return this.repo.listProfiles(userId);
  }

  async createProfile(
    userId: string,
    input: { displayName: string; maturityRating: string; isKids: boolean; preferredLocale: string },
  ): Promise<ProfileRecord> {
    return this.repo.createProfile(userId, input);
  }

  async updateProfile(
    userId: string,
    profileId: string,
    patch: {
      displayName?: string | undefined;
      maturityRating?: string | undefined;
      isKids?: boolean | undefined;
      preferredLocale?: string | undefined;
    },
  ): Promise<ProfileRecord> {
    const updated = await this.repo.updateProfile(userId, profileId, patch);
    if (!updated) {
      throw new AppError(404, "ERR_NOT_FOUND", "Profile not found");
    }
    return updated;
  }

  async deleteProfile(userId: string, profileId: string): Promise<void> {
    const deleted = await this.repo.deleteProfile(userId, profileId);
    if (!deleted) {
      throw new AppError(404, "ERR_NOT_FOUND", "Profile not found");
    }
  }

  async listDevices(userId: string): Promise<DeviceRecord[]> {
    return this.repo.listActiveDevices(userId);
  }

  async registerDevice(
    userId: string,
    input: { fingerprint: string; platform: string; displayName?: string | undefined },
  ): Promise<DeviceRecord> {
    const result = await this.repo.upsertDeviceWithLimit({
      userId,
      fingerprint: input.fingerprint,
      platform: input.platform,
      displayName: input.displayName ?? null,
      maxDevices: this.maxDevicesDefault,
    });
    if ("limitReached" in result) {
      throw new AppError(
        409,
        "ERR_AUTH_DEVICE_LIMIT",
        "Device limit reached. Remove an existing device to continue.",
      );
    }
    return result.device;
  }

  async revokeDevice(userId: string, deviceId: string): Promise<void> {
    const revoked = await this.repo.revokeDevice(userId, deviceId);
    if (!revoked) {
      throw new AppError(404, "ERR_NOT_FOUND", "Device not found");
    }
  }

  async assertAdminAuthorized(params: {
    claims: AccessTokenClaims;
    allowedRoles: readonly string[];
    action: string;
    targetType: string;
    targetId?: string | null | undefined;
    correlationId: string;
  }): Promise<void> {
    const mfaMissing = this.mfaRequired && !params.claims.mfaVerified;
    if (!hasAdminRole(params.claims.roles) || mfaMissing) {
      await this.repo.appendAuditEvent({
        tenantId: params.claims.tenantId,
        actorUserId: params.claims.sub,
        actorRole: params.claims.roles[0] ?? "viewer",
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId ?? null,
        correlationId: normalizeCorrelationUuid(params.correlationId),
        outcome: "denied",
        metadata: { reason: mfaMissing ? "mfa_required" : "non_admin_role" },
      });
      throw new AppError(
        mfaMissing ? 401 : 403,
        mfaMissing ? "ERR_AUTH_REQUIRED" : "ERR_FORBIDDEN",
        mfaMissing
          ? "MFA verification is required for administrative routes"
          : "Insufficient permissions for this action",
      );
    }

    if (!hasRequiredRole(params.claims.roles, params.allowedRoles)) {
      await this.repo.appendAuditEvent({
        tenantId: params.claims.tenantId,
        actorUserId: params.claims.sub,
        actorRole: params.claims.roles[0] ?? "admin",
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId ?? null,
        correlationId: normalizeCorrelationUuid(params.correlationId),
        outcome: "denied",
        metadata: { requiredRoles: params.allowedRoles },
      });
      throw new AppError(403, "ERR_FORBIDDEN", "Insufficient role permissions");
    }
  }

  async listAdminUsers(params: {
    claims: AccessTokenClaims;
    email?: string | undefined;
    page: number;
    limit: number;
    correlationId: string;
  }): Promise<PaginatedResult<{ id: string; email: string; status: string; createdAt: string }>> {
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["support_operator", "finance_operator", "super_admin"],
      action: "admin.users.search",
      targetType: "users",
      correlationId: params.correlationId,
    });
    return this.repo.searchUsers({
      tenantId: params.claims.tenantId,
      email: params.email,
      page: params.page,
      limit: params.limit,
    });
  }

  async getAdminUserDetail(params: {
    claims: AccessTokenClaims;
    userId: string;
    correlationId: string;
  }) {
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["support_operator", "finance_operator", "super_admin"],
      action: "admin.users.read",
      targetType: "user",
      targetId: params.userId,
      correlationId: params.correlationId,
    });
    const detail = await this.repo.getAdminUserDetail(params.userId);
    if (!detail) {
      throw new AppError(404, "ERR_NOT_FOUND", "User not found");
    }
    return detail;
  }

  async listRoles(claims: AccessTokenClaims, correlationId: string): Promise<RoleRecord[]> {
    await this.assertAdminAuthorized({
      claims,
      allowedRoles: ["super_admin"],
      action: "admin.rbac.role.list",
      targetType: "role",
      correlationId,
    });
    return this.repo.listRoles();
  }

  async createOrUpdateRole(params: {
    claims: AccessTokenClaims;
    mode: "create" | "update";
    slug: string;
    description?: string | undefined;
    permissions: RolePermissionRecord[];
    correlationId: string;
  }): Promise<RoleRecord> {
    const action = params.mode === "create" ? "admin.rbac.role.create" : "admin.rbac.role.update";
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["super_admin"],
      action,
      targetType: "role",
      targetId: params.slug,
      correlationId: params.correlationId,
    });
    const { role } = await this.repo.upsertRole({
      slug: params.slug,
      description: params.description ?? null,
      permissions: params.permissions,
    });
    await this.repo.appendAuditEvent({
      tenantId: params.claims.tenantId,
      actorUserId: params.claims.sub,
      actorRole: params.claims.roles[0] ?? "super_admin",
      action,
      targetType: "role",
      targetId: role.id,
      correlationId: normalizeCorrelationUuid(params.correlationId),
      outcome: "success",
      metadata: { slug: role.slug, permissionCount: role.permissions.length },
    });
    return role;
  }

  async listAuditLogs(params: {
    claims: AccessTokenClaims;
    actorId?: string | undefined;
    action?: string | undefined;
    from?: string | undefined;
    to?: string | undefined;
    page: number;
    limit: number;
    correlationId: string;
  }): Promise<PaginatedResult<AuditEventRecord>> {
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["super_admin"],
      action: "admin.audit_logs.read",
      targetType: "audit_events",
      correlationId: params.correlationId,
    });
    return this.repo.listAuditEvents({
      tenantId: params.claims.tenantId,
      actorId: params.actorId,
      action: params.action,
      from: params.from,
      to: params.to,
      page: params.page,
      limit: params.limit,
    });
  }

  async listProviders(claims: AccessTokenClaims, correlationId: string): Promise<ProviderConfigRecord[]> {
    await this.assertAdminAuthorized({
      claims,
      allowedRoles: ["super_admin"],
      action: "admin.provider.list",
      targetType: "streaming_provider",
      correlationId,
    });
    return this.repo.listProviders(claims.tenantId);
  }

  async updateProviderConfig(params: {
    claims: AccessTokenClaims;
    providerId: string;
    adapterKey: string;
    config: Record<string, unknown>;
    isActive: boolean;
    correlationId: string;
  }): Promise<ProviderConfigRecord> {
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["super_admin"],
      action: "admin.provider.update",
      targetType: "streaming_provider",
      targetId: params.providerId,
      correlationId: params.correlationId,
    });
    const updated = await this.repo.upsertProviderConfig({
      id: params.providerId,
      tenantId: params.claims.tenantId,
      adapterKey: params.adapterKey,
      config: params.config,
      isActive: params.isActive,
    });
    await this.repo.appendAuditEvent({
      tenantId: params.claims.tenantId,
      actorUserId: params.claims.sub,
      actorRole: params.claims.roles[0] ?? "super_admin",
      action: "admin.provider.update",
      targetType: "streaming_provider",
      targetId: updated.id,
      correlationId: normalizeCorrelationUuid(params.correlationId),
      outcome: "success",
      metadata: { adapterKey: updated.adapterKey, isActive: updated.isActive, config: updated.config },
    });
    return updated;
  }

  private generateBase32Secret(length = 24): string {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    const bytes = crypto.randomBytes(length);
    let out = "";
    for (let i = 0; i < length; i += 1) {
      out += alphabet[(bytes[i] ?? 0) % 32]!;
    }
    return out;
  }

  async listAdminOperators(claims: AccessTokenClaims, correlationId: string) {
    await this.assertAdminAuthorized({
      claims,
      allowedRoles: ["super_admin"],
      action: "admin.operator.list",
      targetType: "user",
      correlationId,
    });
    return this.repo.listAdminOperators(claims.tenantId);
  }

  async createAdminOperator(params: {
    claims: AccessTokenClaims;
    email: string;
    password: string;
    roles: string[];
    correlationId: string;
  }) {
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["super_admin"],
      action: "admin.operator.create",
      targetType: "user",
      correlationId: params.correlationId,
    });
    const passwordHash = await hashPassword(params.password);
    const oneTimeMfaSecret = this.generateBase32Secret();
    try {
      const data = await this.repo.createAdminOperator({
        tenantId: params.claims.tenantId,
        email: params.email,
        passwordHash,
        roles: params.roles,
        totpSecret: oneTimeMfaSecret,
        assignedBy: params.claims.sub,
      });
      await this.repo.appendAuditEvent({
        tenantId: params.claims.tenantId,
        actorUserId: params.claims.sub,
        actorRole: params.claims.roles[0] ?? "super_admin",
        action: "admin.operator.create",
        targetType: "user",
        targetId: data.id,
        correlationId: normalizeCorrelationUuid(params.correlationId),
        outcome: "success",
        metadata: { email: data.email, roles: data.roles },
      });
      return { data, oneTimeMfaSecret };
    } catch (err) {
      if (err instanceof DuplicateEmailError) {
        throw new AppError(409, "ERR_CONFLICT", "Operator email already exists");
      }
      throw err;
    }
  }

  async updateAdminOperator(params: {
    claims: AccessTokenClaims;
    userId: string;
    status?: "active" | "suspended" | undefined;
    roles?: string[] | undefined;
    correlationId: string;
  }) {
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["super_admin"],
      action: "admin.operator.update",
      targetType: "user",
      targetId: params.userId,
      correlationId: params.correlationId,
    });
    if (params.userId === params.claims.sub) {
      if (params.status === "suspended" || (params.roles && !params.roles.includes("super_admin"))) {
        throw new AppError(409, "ERR_CONFLICT", "Cannot suspend or remove super_admin from active self");
      }
    }
    const updated = await this.repo.updateAdminOperator({
      userId: params.userId,
      status: params.status,
      roles: params.roles,
      assignedBy: params.claims.sub,
    });
    if (!updated) {
      throw new AppError(404, "ERR_NOT_FOUND", "Operator not found");
    }
    await this.repo.appendAuditEvent({
      tenantId: params.claims.tenantId,
      actorUserId: params.claims.sub,
      actorRole: params.claims.roles[0] ?? "super_admin",
      action: "admin.operator.update",
      targetType: "user",
      targetId: updated.id,
      correlationId: normalizeCorrelationUuid(params.correlationId),
      outcome: "success",
      metadata: { status: updated.status, roles: updated.roles },
    });
    return updated;
  }

  async resetAdminOperatorMfa(params: {
    claims: AccessTokenClaims;
    userId: string;
    correlationId: string;
  }) {
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["super_admin"],
      action: "admin.operator.reset_mfa",
      targetType: "user",
      targetId: params.userId,
      correlationId: params.correlationId,
    });
    const oneTimeMfaSecret = this.generateBase32Secret();
    const updated = await this.repo.resetAdminOperatorMfa({
      userId: params.userId,
      totpSecret: oneTimeMfaSecret,
    });
    if (!updated) {
      throw new AppError(404, "ERR_NOT_FOUND", "Operator not found");
    }
    await this.repo.appendAuditEvent({
      tenantId: params.claims.tenantId,
      actorUserId: params.claims.sub,
      actorRole: params.claims.roles[0] ?? "super_admin",
      action: "admin.operator.reset_mfa",
      targetType: "user",
      targetId: updated.id,
      correlationId: normalizeCorrelationUuid(params.correlationId),
      outcome: "success",
      metadata: { mfaRotated: true },
    });
    return { data: updated, oneTimeMfaSecret };
  }

  async getSecurityPolicy(claims: AccessTokenClaims, correlationId: string) {
    await this.assertAdminAuthorized({
      claims,
      allowedRoles: ["super_admin"],
      action: "admin.security.policy.read",
      targetType: "security_policy",
      correlationId,
    });
    return this.repo.getSecurityPolicyStatus(claims.tenantId);
  }

  async updateSecurityPolicy(params: {
    claims: AccessTokenClaims;
    mfaRequiredForAdmins: boolean;
    sessionIdleTimeoutMinutes: number;
    maxFailedLoginAttempts: number;
    lockoutDurationMinutes: number;
    ipAllowlist: string[];
    correlationId: string;
  }) {
    await this.assertAdminAuthorized({
      claims: params.claims,
      allowedRoles: ["super_admin"],
      action: "admin.security.policy.update",
      targetType: "security_policy",
      targetId: params.claims.tenantId,
      correlationId: params.correlationId,
    });
    const status = await this.repo.upsertSecurityPolicy({
      tenantId: params.claims.tenantId,
      mfaRequiredForAdmins: params.mfaRequiredForAdmins,
      sessionIdleTimeoutMinutes: params.sessionIdleTimeoutMinutes,
      maxFailedLoginAttempts: params.maxFailedLoginAttempts,
      lockoutDurationMinutes: params.lockoutDurationMinutes,
      ipAllowlist: params.ipAllowlist,
      updatedBy: params.claims.sub,
    });
    await this.repo.appendAuditEvent({
      tenantId: params.claims.tenantId,
      actorUserId: params.claims.sub,
      actorRole: params.claims.roles[0] ?? "super_admin",
      action: "admin.security.policy.update",
      targetType: "security_policy",
      targetId: params.claims.tenantId,
      correlationId: normalizeCorrelationUuid(params.correlationId),
      outcome: "success",
      metadata: {
        mfaRequiredForAdmins: status.policy.mfaRequiredForAdmins,
        sessionIdleTimeoutMinutes: status.policy.sessionIdleTimeoutMinutes,
        maxFailedLoginAttempts: status.policy.maxFailedLoginAttempts,
      },
    });
    return status;
  }
}
