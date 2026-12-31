import {
  Catch,
  HttpException,
  HttpStatus,
  Inject,
  Logger,
  Optional,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import {
  BASE_ERROR_CODES,
  errorMessage,
  type ApiErrorBody,
  type ApiErrorItem,
  type Locale,
} from '@rawasi/shared';
import { AppError } from './app-error';
import { REQUEST_ID_HEADER } from './request-id';

/** The code an error gets from its status when it does not name one itself. */
export const STATUS_ERROR_CODES: Readonly<Partial<Record<number, string>>> = {
  400: BASE_ERROR_CODES.BAD_REQUEST,
  401: BASE_ERROR_CODES.UNAUTHENTICATED,
  403: BASE_ERROR_CODES.FORBIDDEN,
  404: BASE_ERROR_CODES.NOT_FOUND,
  409: BASE_ERROR_CODES.CONFLICT,
  413: BASE_ERROR_CODES.FILE_TOO_LARGE,
  415: BASE_ERROR_CODES.FILE_TYPE_NOT_ALLOWED,
  429: BASE_ERROR_CODES.RATE_LIMITED,
};

const INTERNAL: ApiErrorItem = {
  code: BASE_ERROR_CODES.INTERNAL_ERROR,
  message: 'Internal server error',
};

interface HttpRequestLike {
  id?: string;
  method?: string;
  /** The route that answered, as Express matched it (`/api/v1/users/:id`). */
  route?: { path?: unknown };
  originalUrl?: string;
  url?: string;
  headers?: Record<string, string | string[] | undefined>;
}

interface HttpResponseLike {
  status(code: number): { json(body: unknown): unknown };
}

/**
 * The only place an error body is built:
 * `{ statusCode, error, message, errors: [{ code, field?, message, meta? }], timestamp, path, requestId }`.
 * An unexpected 5xx never shows its cause to the caller; it is logged with the request id instead.
 * A deliberate `AppError` keeps its code and message at any status.
 */
export interface AllExceptionsFilterOptions {
  /**
   * Message in the caller's language (from `Accept-Language`). Default: Arabic callers get the
   * shared Arabic text for known codes; field errors keep the validator's own words; a project
   * passes its own function to cover its codes.
   */
  translate?: false | ((code: string, locale: Locale, serverMessage: string) => string);
  /**
   * Told of every answer of 500 and above, after it is logged: to keep it, and tell someone. It is
   * not waited for, and what it throws is logged: the caller gets their answer either way.
   */
  onError?: (exception: unknown, at: FailedRequest) => void;
}

/** The request an unexpected error happened in. Never its body, its headers or its query. */
export interface FailedRequest {
  status: number;
  method: string;
  /** As it is declared (`/api/v1/users/:id`): the address without its query when none matched. */
  route: string;
  requestId: string;
}

/** Provide options when the filter is registered through DI (`{ provide: APP_FILTER, useClass: AllExceptionsFilter }`). */
export const ALL_EXCEPTIONS_FILTER_OPTIONS = Symbol('ALL_EXCEPTIONS_FILTER_OPTIONS');

function localeOf(header: string | string[] | undefined): Locale {
  const v = (Array.isArray(header) ? header[0] : header) ?? '';
  return v.trim().toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  private readonly options: AllExceptionsFilterOptions;

  constructor(
    @Optional() @Inject(ALL_EXCEPTIONS_FILTER_OPTIONS) options?: AllExceptionsFilterOptions,
  ) {
    this.options = options ?? {};
  }

  private translateItems(items: ApiErrorItem[], locale: Locale): ApiErrorItem[] {
    const t = this.options.translate;
    if (t === false || locale === 'en') return items;
    const fn = t ?? ((code: string, l: Locale, msg: string) => errorMessage(code, l, msg));
    return items.map((i) => (i.field ? i : { ...i, message: fn(i.code, locale, i.message) }));
  }

  private report(exception: unknown, at: FailedRequest): void {
    try {
      this.options.onError?.(exception, at);
    } catch (e) {
      this.logger.error('onError failed', e instanceof Error ? e.stack : String(e));
    }
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<HttpResponseLike>();
    const req = ctx.getRequest<HttpRequestLike>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const items = this.translateItems(
      itemsFor(exception, status),
      localeOf(req.headers?.['accept-language']),
    );
    const header = req.headers?.[REQUEST_ID_HEADER];
    const requestId = req.id ?? (Array.isArray(header) ? header[0] : header) ?? '';
    const path = req.originalUrl ?? req.url ?? '';

    if (status >= 500) {
      this.logger.error(
        `Unhandled error on ${path} (requestId=${requestId})`,
        exception instanceof Error ? exception.stack : String(exception),
      );
      const route = req.route?.path;
      this.report(exception, {
        status,
        method: req.method ?? '',
        route: typeof route === 'string' ? route : path.split('?')[0]!,
        requestId,
      });
    }

    const body: ApiErrorBody = {
      statusCode: status,
      error: String(HttpStatus[status] ?? 'ERROR'),
      message: items[0]?.message ?? 'Error',
      errors: items,
      timestamp: new Date().toISOString(),
      path,
      requestId,
    };
    res.status(status).json(body);
  }
}

function itemsFor(exception: unknown, status: number): ApiErrorItem[] {
  // An AppError was written on purpose (a 502 from a provider, say): its code is safe to show.
  if (exception instanceof AppError) return (exception as AppError).items;
  if (status >= 500) return [INTERNAL];
  if (!(exception instanceof HttpException)) return [INTERNAL];

  const response = exception.getResponse();
  const raw: Record<string, unknown> =
    typeof response === 'object' && response !== null
      ? (response as Record<string, unknown>)
      : { message: response };
  const code =
    typeof raw.code === 'string'
      ? raw.code
      : (STATUS_ERROR_CODES[status] ?? BASE_ERROR_CODES.BAD_REQUEST);
  const first: unknown = Array.isArray(raw.message) ? raw.message[0] : raw.message;
  const message = typeof first === 'string' ? first : exception.message;
  return [{ code, message, ...(typeof raw.field === 'string' ? { field: raw.field } : {}) }];
}
