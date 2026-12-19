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

function devKeys(): { privateKeyPem: string; publicKeyPem: string } {
  if (!cachedDevKeys) {
    cachedDevKeys = generateEphemeralEd25519Keys();
  }
  return cachedDevKeys;
}

export function resolveJwtKeyPair(
  explicitPrivate?: string,
  explicitPublic?: string,
): { privateKeyPem: string; publicKeyPem: string } {
  const privateKeyPem = explicitPrivate ?? process.env.JWT_PRIVATE_KEY;
  const publicKeyPem = explicitPublic ?? process.env.JWT_PUBLIC_KEY;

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
