import type { FastifyReply, FastifyRequest } from "fastify";
import type { z } from "zod";
import type { AccessTokenClaims } from "@tongdontv/services/identity";
import { AppError } from "../../core/errors.js";
import {
  AdminOperatorCreateSchema,
  AdminOperatorUpdateSchema,
  AdminUsersQuerySchema,
  AuditLogsQuerySchema,
  DeviceRegistrationSchema,
  LoginBodySchema,
  LogoutBodySchema,
  MfaVerifyBodySchema,
  PasswordResetBodySchema,
  ProfileUpdateSchema,
  ProfileWriteSchema,
  ProviderUpdateSchema,
  RefreshBodySchema,
  RegisterBodySchema,
  RoleWriteSchema,
  SecurityPolicyUpdateSchema,
  UuidParamSchema,
} from "./identity.schema.js";
import type { IdentityService } from "./identity.service.js";

function parseWithSchema<T extends z.ZodTypeAny>(schema: T, payload: unknown): z.infer<T> {
  const result = schema.safeParse(payload);
  if (!result.success) {
    throw new AppError(400, "ERR_VALIDATION", "Request validation failed", {
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
  }
  return result.data;
}

function extractBearerToken(request: FastifyRequest): string {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new AppError(401, "ERR_AUTH_REQUIRED", "Missing bearer access token");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new AppError(401, "ERR_AUTH_REQUIRED", "Missing bearer access token");
  }
  return token;
}

function extractCookieValue(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) {
      return decodeURIComponent(rest.join("="));
    }
  }
  return undefined;
}

function serializeProfile(p: {
  id: string;
  displayName: string;
  maturityRating: string;
  isKids: boolean;
  preferredLocale: string;
}) {
  return {
    id: p.id,
    displayName: p.displayName,
    maturityRating: p.maturityRating,
    isKids: p.isKids,
    preferredLocale: p.preferredLocale,
  };
}

function serializeDevice(d: {
  id: string;
  fingerprint: string;
  platform: string;
  displayName: string | null;
  lastSeenAt: string;
}) {
  return {
    id: d.id,
    fingerprint: d.fingerprint,
    platform: d.platform,
    displayName: d.displayName,
    lastSeenAt: d.lastSeenAt,
  };
}

export class IdentityController {
  private readonly getService: () => IdentityService;

  constructor(getService: () => IdentityService) {
    this.getService = getService;
  }

  authenticate(request: FastifyRequest): AccessTokenClaims {
    const token = extractBearerToken(request);
    return this.getService().verifyBearerToken(token);
  }

  register = async (request: FastifyRequest, reply: FastifyReply) => {
    const body = parseWithSchema(RegisterBodySchema, request.body);
    const result = await this.getService().register(body);
    return reply.status(201).send(result);
  };

  login = async (request: FastifyRequest, reply: FastifyReply) => {
    const body = parseWithSchema(LoginBodySchema, request.body);
    const result = await this.getService().login({
      email: body.email,
      password: body.password,
      device: body.device,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  verifyMfa = async (request: FastifyRequest, reply: FastifyReply) => {
    const body = parseWithSchema(MfaVerifyBodySchema, request.body);
    const result = await this.getService().verifyMfa({
      challengeToken: body.challengeToken,
      code: body.code,
      correlationId: request.id,
    });
    return reply.status(200).send(result);
  };

  refresh = async (request: FastifyRequest, reply: FastifyReply) => {
    const body = parseWithSchema(RefreshBodySchema, request.body ?? {});
    const refreshToken =
      body.refreshToken ?? extractCookieValue(request.headers.cookie, "refreshToken");
    if (!refreshToken) {
      throw new AppError(401, "ERR_AUTH_REQUIRED", "Refresh token is required");
    }
    const result = await this.getService().refresh(refreshToken);
    return reply.status(200).send(result);
  };

  logout = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(LogoutBodySchema, request.body ?? {});
    const refreshToken =
      body.refreshToken ?? extractCookieValue(request.headers.cookie, "refreshToken");
    await this.getService().logout(claims.sub, refreshToken);
    return reply.status(204).send();
  };

  passwordReset = async (request: FastifyRequest, reply: FastifyReply) => {
    parseWithSchema(PasswordResetBodySchema, request.body);
    const result = await this.getService().requestPasswordReset();
    return reply.status(202).send(result);
  };

  listProfiles = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const profiles = await this.getService().listProfiles(claims.sub);
    return reply.status(200).send({ data: profiles.map(serializeProfile) });
  };

  createProfile = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(ProfileWriteSchema, request.body);
    const created = await this.getService().createProfile(claims.sub, body);
    return reply.status(201).send({ data: serializeProfile(created) });
  };

  updateProfile = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(ProfileUpdateSchema, request.body);
    const updated = await this.getService().updateProfile(claims.sub, id, body);
    return reply.status(200).send({ data: serializeProfile(updated) });
  };

  deleteProfile = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    await this.getService().deleteProfile(claims.sub, id);
    return reply.status(204).send();
  };

  listDevices = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const devices = await this.getService().listDevices(claims.sub);
    return reply.status(200).send({ data: devices.map(serializeDevice) });
  };

  registerDevice = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(DeviceRegistrationSchema, request.body);
    const device = await this.getService().registerDevice(claims.sub, body);
    return reply.status(201).send({ data: serializeDevice(device) });
  };

  revokeDevice = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    await this.getService().revokeDevice(claims.sub, id);
    return reply.status(204).send();
  };

  listAdminUsers = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AdminUsersQuerySchema, request.query ?? {});
    const page = await this.getService().listAdminUsers({
      claims,
      email: query.email,
      page: query.page,
      limit: query.limit,
      correlationId: request.id,
    });
    return reply.status(200).send(page);
  };

  getAdminUserDetail = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const detail = await this.getService().getAdminUserDetail({
      claims,
      userId: id,
      correlationId: request.id,
    });
    return reply.status(200).send({
      user: detail.user,
      profiles: detail.profiles.map(serializeProfile),
      devices: detail.devices.map(serializeDevice),
    });
  };

  listRoles = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const roles = await this.getService().listRoles(claims, request.id);
    return reply.status(200).send({ data: roles });
  };

  createRole = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(RoleWriteSchema, request.body);
    const role = await this.getService().createOrUpdateRole({
      claims,
      mode: "create",
      slug: body.slug,
      description: body.description,
      permissions: body.permissions,
      correlationId: request.id,
    });
    return reply.status(201).send({ data: role });
  };

  updateRole = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(RoleWriteSchema, request.body);
    const role = await this.getService().createOrUpdateRole({
      claims,
      mode: "update",
      slug: body.slug,
      description: body.description,
      permissions: body.permissions,
      correlationId: request.id,
    });
    return reply.status(200).send({ data: role });
  };

  listAuditLogs = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const query = parseWithSchema(AuditLogsQuerySchema, request.query ?? {});
    const logs = await this.getService().listAuditLogs({
      claims,
      actorId: query.actorId,
      action: query.action,
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
      correlationId: request.id,
    });
    return reply.status(200).send(logs);
  };

  listProviders = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const providers = await this.getService().listProviders(claims, request.id);
    return reply.status(200).send({ data: providers });
  };

  updateProvider = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(ProviderUpdateSchema, request.body);
    const updated = await this.getService().updateProviderConfig({
      claims,
      providerId: id,
      adapterKey: body.adapterKey,
      config: body.config,
      isActive: body.isActive,
      correlationId: request.id,
    });
    return reply.status(200).send(updated);
  };

  listAdminOperators = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const data = await this.getService().listAdminOperators(claims, request.id);
    return reply.status(200).send({ data });
  };

  createAdminOperator = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(AdminOperatorCreateSchema, request.body);
    const created = await this.getService().createAdminOperator({
      claims,
      email: body.email,
      password: body.password,
      roles: body.roles,
      correlationId: request.id,
    });
    return reply.status(201).send(created);
  };

  updateAdminOperator = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const body = parseWithSchema(AdminOperatorUpdateSchema, request.body);
    const data = await this.getService().updateAdminOperator({
      claims,
      userId: id,
      status: body.status,
      roles: body.roles,
      correlationId: request.id,
    });
    return reply.status(200).send({ data });
  };

  resetAdminOperatorMfa = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const { id } = parseWithSchema(UuidParamSchema, request.params);
    const res = await this.getService().resetAdminOperatorMfa({
      claims,
      userId: id,
      correlationId: request.id,
    });
    return reply.status(200).send(res);
  };

  getSecurityPolicy = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const status = await this.getService().getSecurityPolicy(claims, request.id);
    return reply.status(200).send(status);
  };

  updateSecurityPolicy = async (request: FastifyRequest, reply: FastifyReply) => {
    const claims = this.authenticate(request);
    const body = parseWithSchema(SecurityPolicyUpdateSchema, request.body);
    const status = await this.getService().updateSecurityPolicy({
      claims,
      mfaRequiredForAdmins: body.mfaRequiredForAdmins,
      sessionIdleTimeoutMinutes: body.sessionIdleTimeoutMinutes,
      maxFailedLoginAttempts: body.maxFailedLoginAttempts,
      lockoutDurationMinutes: body.lockoutDurationMinutes,
      ipAllowlist: body.ipAllowlist,
      correlationId: request.id,
    });
    return reply.status(200).send(status);
  };
}
