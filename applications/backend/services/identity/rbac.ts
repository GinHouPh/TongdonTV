import { redactSensitiveString } from "../core/index.js";

export const ADMIN_ROLES = [
  "content_editor",
  "reviewer_publisher",
  "support_operator",
  "finance_operator",
  "super_admin",
] as const;

export type AdminRole = (typeof ADMIN_ROLES)[number];
export type KnownRole = "guest" | "viewer" | AdminRole;

const SENSITIVE_KEYS = new Set([
  "password",
  "passwordhash",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "secretencrypted",
  "streamurl",
  "signedurl",
  "apikey",
  "privatekey",
  "encryptionkey",
  "webhooksecret",
  "authorization",
  "cookie",
  "code",
]);

/** Returns true if any assigned role is an Admin Console operator role requiring MFA. */
export function hasAdminRole(roles: readonly string[]): boolean {
  return roles.some((role) => (ADMIN_ROLES as readonly string[]).includes(role));
}

/** Checks whether the caller holds at least one of the allowed roles. */
export function hasRequiredRole(
  callerRoles: readonly string[],
  allowedRoles: readonly string[],
): boolean {
  return callerRoles.some((role) => allowedRoles.includes(role));
}

function sanitizeAuditValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[REDACTED]";
  if (typeof value === "string") {
    return redactSensitiveString(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeAuditValue(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = sanitizeAuditValue(val, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Recursively scrubs secrets, tokens, and signed URLs from audit metadata (DR-005). */
export function redactAuditMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  return sanitizeAuditValue(metadata) as Record<string, unknown>;
}

const PROVIDER_SECRET_KEY_HINT = /secret|key|token|password|credential|private/i;

/** Masks sensitive configuration entries before returning provider settings to Admin API (DR-005). */
export function maskProviderConfig(config: Record<string, unknown>): Record<string, unknown> {
  const masked: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(config)) {
    if (PROVIDER_SECRET_KEY_HINT.test(k) && k !== "adapterKey" && k !== "publicMode") {
      masked[k] = "••••";
    } else if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      masked[k] = maskProviderConfig(v as Record<string, unknown>);
    } else {
      masked[k] = v;
    }
  }
  return masked;
}
