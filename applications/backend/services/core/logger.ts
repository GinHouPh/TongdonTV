import pino, { type DestinationStream, type Logger, type LoggerOptions } from "pino";

export type LogDestination = DestinationStream;

export const REDACT_PATHS: string[] = [
  "authorization",
  "cookie",
  "password",
  "token",
  "accessToken",
  "refreshToken",
  "secret",
  "streamUrl",
  "signedUrl",
  "databaseUrl",
  "redisUrl",
  "connectionString",
  "apiKey",
  "privateKey",
  "encryptionKey",
  "*.authorization",
  "*.cookie",
  "*.password",
  "*.token",
  "*.accessToken",
  "*.refreshToken",
  "*.secret",
  "*.streamUrl",
  "*.signedUrl",
  "*.databaseUrl",
  "*.redisUrl",
  "*.connectionString",
  "*.apiKey",
  "*.privateKey",
  "*.encryptionKey",
  "req.headers.authorization",
  "req.headers.cookie",
  'req.headers["x-api-key"]',
  'req.headers["set-cookie"]',
  'res.headers["set-cookie"]',
  "*.*.authorization",
  "*.*.cookie",
  "*.*.password",
  "*.*.token",
  "*.*.accessToken",
  "*.*.refreshToken",
  "*.*.secret",
  "*.*.streamUrl",
  "*.*.signedUrl",
  "*.*.databaseUrl",
  "*.*.redisUrl",
  "*.*.connectionString",
];

const URL_CREDENTIALS_REGEX =
  /\b((?:postgres(?:ql)?|rediss?|https?|amqps?):\/\/)([^:/@\s]+:[^@\s]+|:[^@\s]+)@/gi;
const BEARER_REGEX = /\b(Bearer)\s+[A-Za-z0-9\-._~+/]+=*/gi;
const QUERY_SECRET_REGEX =
  /([?&](?:token|signature|sig|secret|key|password|access_token|refresh_token)=)[^&\s]+/gi;

/** Scrubs URL credentials, Bearer tokens, and signed query parameters from strings (DR-005). */
export function redactSensitiveString(input: string): string {
  return input
    .replace(URL_CREDENTIALS_REGEX, "$1[REDACTED]@")
    .replace(BEARER_REGEX, "$1 [REDACTED]")
    .replace(QUERY_SECRET_REGEX, "$1[REDACTED]");
}

function serializeSanitizedError(err: Error, depth = 0): Record<string, unknown> {
  const serialized = pino.stdSerializers.err(err) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(serialized)) {
    out[k] = sanitizeValue(v, depth + 1);
  }
  const cause = (err as Error & { cause?: unknown }).cause;
  if (cause !== undefined && out.cause === undefined) {
    out.cause = sanitizeValue(cause, depth + 1);
  }
  return out;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return value;
  if (typeof value === "string") {
    return redactSensitiveString(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    if (value instanceof Error) {
      return serializeSanitizedError(value, depth);
    }
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeValue(v, depth + 1);
    }
    return out;
  }
  return value;
}

export interface CreateLoggerOptions {
  level?: string | undefined;
  destination?: DestinationStream | undefined;
}

export function createRedactedLoggerOptions(options: CreateLoggerOptions = {}): LoggerOptions {
  return {
    level: options.level ?? process.env.LOG_LEVEL ?? "info",
    redact: {
      paths: REDACT_PATHS,
      censor: "[REDACTED]",
    },
    serializers: {
      err(err: unknown) {
        if (err instanceof Error) {
          return serializeSanitizedError(err);
        }
        return sanitizeValue(err);
      },
    },
    hooks: {
      logMethod(inputArgs, method) {
        const sanitized = inputArgs.map((arg) => sanitizeValue(arg));
        return method.apply(this, sanitized as Parameters<typeof method>);
      },
    },
  };
}

export function createRedactedLogger(options: CreateLoggerOptions = {}): Logger {
  const loggerOptions = createRedactedLoggerOptions(options);
  return options.destination ? pino(loggerOptions, options.destination) : pino(loggerOptions);
}
