import { z } from "zod";

export const DEVICE_PLATFORMS = [
  "web",
  "android",
  "ios",
  "windows",
  "macos",
  "linux",
  "tizen",
  "webos",
  "android_tv",
  "fire_tv",
  "tvos",
  "roku",
] as const;

export const DeviceRegistrationSchema = z
  .object({
    fingerprint: z.string().min(1).max(255),
    platform: z.enum(DEVICE_PLATFORMS),
    displayName: z.string().max(100).optional(),
  })
  .strict();

export const RegisterBodySchema = z
  .object({
    email: z.string().email().max(255),
    password: z.string().min(12),
    displayName: z.string().min(1).max(64),
  })
  .strict();

export const LoginBodySchema = z
  .object({
    email: z.string().email().max(255),
    password: z.string().min(1),
    device: DeviceRegistrationSchema.optional(),
  })
  .strict();

export const MfaVerifyBodySchema = z
  .object({
    challengeToken: z.string().min(1),
    code: z.string().min(6).max(10),
  })
  .strict();

export const RefreshBodySchema = z
  .object({
    refreshToken: z.string().min(1).optional(),
  })
  .strict();

export const LogoutBodySchema = z
  .object({
    refreshToken: z.string().min(1).optional(),
  })
  .strict();

export const PasswordResetBodySchema = z
  .object({
    email: z.string().email().max(255),
  })
  .strict();

export const ProfileWriteSchema = z
  .object({
    displayName: z.string().min(1).max(64),
    maturityRating: z.string().min(1).max(16),
    isKids: z.boolean(),
    preferredLocale: z.string().min(2).max(16),
  })
  .strict();

export const ProfileUpdateSchema = ProfileWriteSchema.partial().refine(
  (value) => Object.keys(value).length >= 1,
  "At least one profile field is required",
);

export const RolePermissionInputSchema = z
  .object({
    resource: z.string().min(1).max(64),
    action: z.string().min(1).max(64),
    scope: z.enum(["own", "all"]),
  })
  .strict();

export const RoleWriteSchema = z
  .object({
    slug: z.string().min(1).max(64),
    description: z.string().max(255).optional(),
    permissions: z.array(RolePermissionInputSchema),
  })
  .strict();

export const ProviderUpdateSchema = z
  .object({
    adapterKey: z.string().min(1).max(64),
    config: z.record(z.string(), z.unknown()),
    isActive: z.boolean(),
  })
  .strict();

export const UuidParamSchema = z.object({
  id: z.string().uuid(),
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const AdminUsersQuerySchema = PaginationQuerySchema.extend({
  email: z.string().email().optional(),
});

export const AuditLogsQuerySchema = z.object({
  actorId: z.string().uuid().optional(),
  action: z.string().min(1).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const AdminOperatorCreateSchema = z
  .object({
    email: z.string().email().max(255),
    password: z.string().min(12),
    roles: z.array(z.string().min(1).max(64)).min(1),
  })
  .strict();

export const AdminOperatorUpdateSchema = z
  .object({
    status: z.enum(["active", "suspended"]).optional(),
    roles: z.array(z.string().min(1).max(64)).min(1).optional(),
  })
  .strict()
  .refine((v) => v.status !== undefined || v.roles !== undefined, {
    message: "At least status or roles is required",
  });

export const SecurityPolicyUpdateSchema = z
  .object({
    mfaRequiredForAdmins: z.boolean(),
    sessionIdleTimeoutMinutes: z.number().int().min(5).max(1440),
    maxFailedLoginAttempts: z.number().int().min(1).max(20),
    lockoutDurationMinutes: z.number().int().min(1).max(1440),
    ipAllowlist: z.array(z.string().min(1).max(64)),
  })
  .strict();
