import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { generateEphemeralEd25519Keys } from "@tongdontv/services/identity";

/**
 * Single source of truth for JWT keys in this process.
 *
 * Previously every module router rolled its own ephemeral Ed25519 pair when
 * JWT_PRIVATE_KEY/JWT_PUBLIC_KEY were unset, so the identity module signed
 * tokens with a key the other modules could not verify ("Invalid or expired
 * access token"). The dev fallback is now generated once per process and
 * shared by all modules. When env keys are provided they are used as-is.
 *
 * In staging/production the env keys (and APP_ENCRYPTION_KEY where the
 * identity module requires it) are mandatory and this helper throws.
 */
let cachedDevKeys: { privateKeyPem: string; publicKeyPem: string } | null = null;

/**
 * Persisted dev keypair location. Without persistence, every API restart
 * generated a new keypair and invalidated all signed-in sessions
 * ("Invalid or expired access token" mid-edit). Stored under the gitignored
 * node_modules/.cache directory (override with JWT_DEV_KEY_FILE).
 */
function devKeysFilePath(): string {
  return (
    process.env.JWT_DEV_KEY_FILE ??
    path.join(process.cwd(), "node_modules", ".cache", "tongdontv-dev-jwt-keys.json")
  );
}

function devKeys(): { privateKeyPem: string; publicKeyPem: string } {
  if (cachedDevKeys) return cachedDevKeys;
  const file = devKeysFilePath();
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8")) as {
      privateKeyPem?: unknown;
      publicKeyPem?: unknown;
    };
    if (typeof parsed.privateKeyPem === "string" && typeof parsed.publicKeyPem === "string") {
      cachedDevKeys = { privateKeyPem: parsed.privateKeyPem, publicKeyPem: parsed.publicKeyPem };
      return cachedDevKeys;
    }
  } catch {
    // No persisted keypair yet (or unreadable) — generate one below.
  }
  const generated = generateEphemeralEd25519Keys();
  cachedDevKeys = generated;
  try {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(generated), { encoding: "utf8", mode: 0o600 });
  } catch {
    // Read-only filesystem: fall back to the in-process keypair.
  }
  return cachedDevKeys;
}

/** Treats `.env.example` placeholders (`REPLACE_WITH_…`) and empty values as unset. */
function usableEnvKey(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed || trimmed.startsWith("REPLACE_WITH_")) return undefined;
  return trimmed;
}

export function resolveJwtKeyPair(
  explicitPrivate?: string,
  explicitPublic?: string,
): { privateKeyPem: string; publicKeyPem: string } {
  const privateKeyPem = usableEnvKey(explicitPrivate ?? process.env.JWT_PRIVATE_KEY);
  const publicKeyPem = usableEnvKey(explicitPublic ?? process.env.JWT_PUBLIC_KEY);

  if (!privateKeyPem || !publicKeyPem) {
    if (process.env.NODE_ENV === "production" || process.env.NODE_ENV === "staging") {
      throw new Error("JWT_PRIVATE_KEY and JWT_PUBLIC_KEY are required in staging/production");
    }
    const fallback = devKeys();
    return {
      privateKeyPem: privateKeyPem ?? fallback.privateKeyPem,
      publicKeyPem: publicKeyPem ?? fallback.publicKeyPem,
    };
  }

  return { privateKeyPem, publicKeyPem };
}

export function resolveJwtPublicKey(explicitPublic?: string): string {
  return resolveJwtKeyPair(undefined, explicitPublic).publicKeyPem;
}
