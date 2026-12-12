export type ErrorCode =
  | "ERR_VALIDATION"
  | "ERR_AUTH_REQUIRED"
  | "ERR_AUTH_INVALID_CREDENTIALS"
  | "ERR_FORBIDDEN"
  | "ERR_NOT_FOUND"
  | "ERR_CONFLICT"
  | "ERR_RATE_LIMITED"
  | "ERR_PROVIDER_UNAVAILABLE"
  | "ERR_INTERNAL";

export interface ErrorEnvelope {
  error: {
    code: ErrorCode | string;
    message: string;
    correlationId: string;
    details?: Record<string, unknown>;
  };
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode | string;
  readonly details?: Record<string, unknown> | undefined;

  constructor(
    statusCode: number,
    code: ErrorCode | string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function formatErrorEnvelope(params: {
  code: ErrorCode | string;
  message: string;
  correlationId: string;
  details?: Record<string, unknown> | undefined;
}): ErrorEnvelope {
  return {
    error: {
      code: params.code,
      message: params.message,
      correlationId: params.correlationId,
      ...(params.details !== undefined ? { details: params.details } : {}),
    },
  };
}
