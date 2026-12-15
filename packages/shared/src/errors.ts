/**
 * Codes every project shares. A project adds its own beside them and never renames one:
 *
 *   export const ERROR_CODES = { ...BASE_ERROR_CODES, BOOKING_NOT_CANCELLABLE: 'BOOKING_NOT_CANCELLABLE' } as const;
 *
 * Clients branch on `errors[].code`, never on the message.
 */
export const BASE_ERROR_CODES = {
  /** A field failed validation (`field`, `meta.rule`). */
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  BAD_REQUEST: 'BAD_REQUEST',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  /** Sign-in needs the authenticator code next. */
  MFA_REQUIRED: 'MFA_REQUIRED',
  /** The authenticator code is wrong, expired or already used. */
  MFA_INVALID: 'MFA_INVALID',
  FORBIDDEN: 'FORBIDDEN',
  /** A route only a person may call (own profile, approving, managing keys). */
  API_KEY_NOT_ALLOWED: 'API_KEY_NOT_ALLOWED',
  NOT_FOUND: 'NOT_FOUND',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  CONFLICT: 'CONFLICT',
  INVALID_TRANSITION: 'INVALID_TRANSITION',
  RATE_LIMITED: 'RATE_LIMITED',
  /** The same Idempotency-Key was sent with a different request body. */
  IDEMPOTENCY_KEY_REUSED: 'IDEMPOTENCY_KEY_REUSED',
  /** A one-time code is wrong. */
  OTP_INVALID: 'OTP_INVALID',
  /** A one-time code expired or was tried too many times; ask for a new one. */
  OTP_EXPIRED: 'OTP_EXPIRED',
  /** An upload over the size cap (`meta.maxBytes`). */
  FILE_TOO_LARGE: 'FILE_TOO_LARGE',
  /** An upload whose content is not one of the accepted types. */
  FILE_TYPE_NOT_ALLOWED: 'FILE_TYPE_NOT_ALLOWED',
  /** An address the server refuses to call (private network, not https). */
  URL_NOT_ALLOWED: 'URL_NOT_ALLOWED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const;

export type BaseErrorCode = (typeof BASE_ERROR_CODES)[keyof typeof BASE_ERROR_CODES];

export interface ApiErrorItem<C extends string = string> {
  code: C;
  field?: string;
  message: string;
  meta?: Record<string, unknown>;
}

/** The one error body every API returns, built only by the global exception filter. */
export interface ApiErrorBody<C extends string = string> {
  statusCode: number;
  error: string;
  message: string;
  errors: ApiErrorItem<C>[];
  timestamp: string;
  path: string;
  requestId: string;
}

export function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  return typeof v.statusCode === 'number' && Array.isArray(v.errors);
}

/** The first error with this code, or undefined. */
export function findError<C extends string>(
  body: ApiErrorBody<C>,
  code: C,
): ApiErrorItem<C> | undefined {
  return body.errors.find((e) => e.code === code);
}

/** Field errors as `{ field: message }`, for showing each one under its form input. */
export function fieldErrors(body: ApiErrorBody): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of body.errors) {
    if (e.field && !(e.field in out)) out[e.field] = e.message;
  }
  return out;
}
