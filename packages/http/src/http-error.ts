import { fieldErrors, isApiErrorBody, type ApiErrorItem } from '@rawasi/shared';

/** Codes the client itself produces, beside the server's. */
export const CLIENT_ERROR_CODES = {
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  ABORTED: 'ABORTED',
  /** The server answered with something that is not our error shape (a proxy page, a 502). */
  UNEXPECTED_RESPONSE: 'UNEXPECTED_RESPONSE',
} as const;

/**
 * Every failed request, whatever went wrong. Screens branch on `code` (never `message`) and
 * show `fieldErrors` under their inputs.
 */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly errors: ApiErrorItem[];
  readonly fieldErrors: Record<string, string>;
  readonly requestId?: string;

  constructor(init: {
    status: number;
    code: string;
    message: string;
    errors?: ApiErrorItem[];
    requestId?: string;
  }) {
    super(init.message);
    this.name = 'HttpError';
    this.status = init.status;
    this.code = init.code;
    this.errors = init.errors ?? [{ code: init.code, message: init.message }];
    this.fieldErrors = fieldErrors({
      statusCode: init.status,
      error: '',
      message: '',
      errors: this.errors,
      timestamp: '',
      path: '',
      requestId: '',
    });
    this.requestId = init.requestId;
  }

  /** True when any error in the response has this code. */
  has(code: string): boolean {
    return this.errors.some((e) => e.code === code);
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }

  /**
   * True when the same request may work in a moment: no network, a timeout, too many requests, a
   * server that is down. It says nothing about who is asking, so a session outlives it.
   */
  get isTemporary(): boolean {
    return [0, 408, 425, 429].includes(this.status) || this.status >= 500;
  }

  static fromBody(status: number, body: unknown, requestId?: string): HttpError {
    if (isApiErrorBody(body)) {
      const first = body.errors[0];
      return new HttpError({
        status,
        code: first?.code ?? CLIENT_ERROR_CODES.UNEXPECTED_RESPONSE,
        message: first?.message ?? body.message,
        errors: body.errors,
        requestId: body.requestId || requestId,
      });
    }
    return new HttpError({
      status,
      code: CLIENT_ERROR_CODES.UNEXPECTED_RESPONSE,
      message: `Unexpected response (${status})`,
      requestId,
    });
  }
}

export function isHttpError(e: unknown): e is HttpError {
  return e instanceof HttpError;
}
