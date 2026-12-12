import crypto from "node:crypto";

export interface AccessTokenClaims {
  sub: string;
  tenantId: string;
  roles: string[];
  mfaVerified: boolean;
  tokenType: "access";
  iat: number;
  exp: number;
}

export interface ChallengeTokenClaims {
  sub: string;
  tenantId: string;
  roles: string[];
  deviceId?: string | undefined;
  tokenType: "mfa_challenge";
  iat: number;
  exp: number;
}

export interface SignAccessTokenInput {
  sub: string;
  tenantId: string;
  roles: string[];
  mfaVerified: boolean;
}

export interface SignTokenOptions {
  privateKeyPem: string;
  keyId?: string | undefined;
  ttlSeconds?: number | undefined;
}

export interface VerifyTokenOptions {
  publicKeyPem: string;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(input: string): Buffer {
  return Buffer.from(input, "base64url");
}

function detectAlg(keyObject: crypto.KeyObject): "EdDSA" | "RS256" {
  if (keyObject.asymmetricKeyType === "ed25519") {
    return "EdDSA";
  }
  if (keyObject.asymmetricKeyType === "rsa") {
    return "RS256";
  }
  throw new Error(`Unsupported JWT key type: ${keyObject.asymmetricKeyType ?? "unknown"}`);
}

function signJwt(payload: Record<string, unknown>, options: SignTokenOptions): string {
  const keyObj = crypto.createPrivateKey(options.privateKeyPem);
  const alg = detectAlg(keyObj);
  const header = {
    alg,
    typ: "JWT",
    ...(options.keyId ? { kid: options.keyId } : {}),
  };
  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature =
    alg === "EdDSA"
      ? crypto.sign(null, Buffer.from(signingInput), keyObj)
      : crypto.sign("RSA-SHA256", Buffer.from(signingInput), keyObj);
  return `${signingInput}.${base64UrlEncode(signature)}`;
}

function verifyJwt<T extends { exp: number; tokenType: string }>(
  token: string,
  expectedType: T["tokenType"],
  options: VerifyTokenOptions,
): T {
  const segments = token.split(".");
  if (segments.length !== 3) {
    throw new Error("Malformed JWT");
  }
  const [encodedHeader, encodedPayload, encodedSignature] = segments;
  if (!encodedHeader || !encodedPayload || !encodedSignature) {
    throw new Error("Malformed JWT segments");
  }

  const header = JSON.parse(base64UrlDecode(encodedHeader).toString("utf8")) as {
    alg?: string;
    typ?: string;
  };
  const keyObj = crypto.createPublicKey(options.publicKeyPem);
  const expectedAlg = detectAlg(keyObj);
  if (header.alg !== expectedAlg || header.typ !== "JWT") {
    throw new Error("JWT header algorithm mismatch");
  }

  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const signature = base64UrlDecode(encodedSignature);
  const valid =
    expectedAlg === "EdDSA"
      ? crypto.verify(null, Buffer.from(signingInput), keyObj, signature)
      : crypto.verify("RSA-SHA256", Buffer.from(signingInput), keyObj, signature);

  if (!valid) {
    throw new Error("Invalid JWT signature");
  }

  const claims = JSON.parse(base64UrlDecode(encodedPayload).toString("utf8")) as T;
  if (claims.tokenType !== expectedType) {
    throw new Error("Invalid JWT token type");
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof claims.exp !== "number" || claims.exp <= nowSec) {
    throw new Error("JWT expired");
  }
  return claims;
}

/** Signs a short-lived (default 15m) access token using EdDSA or RS256. */
export function signAccessToken(
  input: SignAccessTokenInput,
  options: SignTokenOptions,
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const ttl = options.ttlSeconds ?? 900;
  const claims: AccessTokenClaims = {
    sub: input.sub,
    tenantId: input.tenantId,
    roles: input.roles,
    mfaVerified: input.mfaVerified,
    tokenType: "access",
    iat: nowSec,
    exp: nowSec + ttl,
  };
  return signJwt(claims as unknown as Record<string, unknown>, options);
}

/** Verifies an access token and returns its typed claims. */
export function verifyAccessToken(
  token: string,
  options: VerifyTokenOptions,
): AccessTokenClaims {
  return verifyJwt<AccessTokenClaims>(token, "access", options);
}

/** Signs a short-lived MFA challenge token (default 5m) pending TOTP verification. */
export function signChallengeToken(
  input: { sub: string; tenantId: string; roles: string[]; deviceId?: string | undefined },
  options: SignTokenOptions,
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const ttl = options.ttlSeconds ?? 300;
  const claims: ChallengeTokenClaims = {
    sub: input.sub,
    tenantId: input.tenantId,
    roles: input.roles,
    ...(input.deviceId ? { deviceId: input.deviceId } : {}),
    tokenType: "mfa_challenge",
    iat: nowSec,
    exp: nowSec + ttl,
  };
  return signJwt(claims as unknown as Record<string, unknown>, options);
}

/** Verifies an MFA challenge token. */
export function verifyChallengeToken(
  token: string,
  options: VerifyTokenOptions,
): ChallengeTokenClaims {
  return verifyJwt<ChallengeTokenClaims>(token, "mfa_challenge", options);
}

/** Generates an ephemeral Ed25519 keypair for local development/test runs when env PEMs are unset. */
export function generateEphemeralEd25519Keys(): { privateKeyPem: string; publicKeyPem: string } {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519", {
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  return { privateKeyPem: privateKey, publicKeyPem: publicKey };
}
