import type { Locale } from '@rawasi/shared';
import { CLIENT_ERROR_CODES, HttpError } from './http-error';
import { toQueryString, type QueryValue } from './query';

/** 15 s for normal calls; pass `timeoutMs` for exports (120 s) or AI (300 s). */
export const DEFAULT_TIMEOUT_MS = 15_000;
export const LONG_TIMEOUT_MS = 120_000;
export const LLM_TIMEOUT_MS = 300_000;

export interface HttpClientOptions {
  /** e.g. `/api` (same origin) or `https://api.example.com/api`. */
  baseUrl: string;
  /** The access token held in memory, or null when signed out. */
  getAccessToken?: () => string | null;
  /**
   * Gets a new access token (usually `POST /auth/refresh` with the httpOnly cookie) and returns it,
   * or null when the session is over. Called once for any number of requests that got a 401. When it
   * throws an `HttpError` that `isTemporary` (no network, a 429, a 502), the session is kept and the
   * request fails with that error; anything else it throws ends the session.
   */
  refresh?: () => Promise<string | null>;
  /** Called when the session cannot be renewed: clear it and go to sign-in. */
  onSessionExpired?: () => void;
  /** Called on a 403, e.g. to reload permissions that changed mid-session. */
  onForbidden?: (error: HttpError) => void;
  getLocale?: () => Locale;
  /** Extra headers on every request (an API key, an app version). */
  headers?: () => Record<string, string>;
  timeoutMs?: number;
  /** `include` sends cookies to another origin (the refresh cookie); default `same-origin`. */
  credentials?: RequestCredentials;
  fetch?: typeof fetch;
}

export interface RequestOptions {
  query?: Record<string, QueryValue>;
  /** JSON-encoded unless it is FormData, a Blob or a string. */
  body?: unknown;
  headers?: Record<string, string>;
  timeoutMs?: number;
  signal?: AbortSignal;
  /** Sign-in, refresh and public routes: no token, no refresh on 401. */
  skipAuth?: boolean;
  responseType?: 'json' | 'text' | 'blob';
}

export interface HttpClient {
  request<T>(method: string, path: string, options?: RequestOptions): Promise<T>;
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, options?: RequestOptions): Promise<T>;
  delete<T>(path: string, options?: RequestOptions): Promise<T>;
}

function isRawBody(body: unknown): boolean {
  return (
    typeof body === 'string' ||
    (typeof FormData !== 'undefined' && body instanceof FormData) ||
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer
  );
}

export function createHttpClient(options: HttpClientOptions): HttpClient {
  const doFetch = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  let refreshing: Promise<string | null> | null = null;

  /** One refresh in flight, shared by every request that got a 401 (refresh tokens are single use). */
  const refreshOnce = (): Promise<string | null> => {
    if (!options.refresh) return Promise.resolve(null);
    refreshing ??= options
      .refresh()
      .catch((e: unknown) => {
        if (e instanceof HttpError && e.isTemporary) throw e;
        return null;
      })
      .finally(() => {
        refreshing = null;
      });
    return refreshing;
  };

  async function send<T>(
    method: string,
    path: string,
    opts: RequestOptions,
    token: string | null,
  ): Promise<T> {
    const headers: Record<string, string> = {
      accept: 'application/json',
      ...options.headers?.(),
      ...opts.headers,
    };
    const locale = options.getLocale?.();
    if (locale) headers['accept-language'] = locale;
    if (token && !opts.skipAuth) headers.authorization = `Bearer ${token}`;
    let body: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (isRawBody(opts.body)) body = opts.body as BodyInit;
      else {
        headers['content-type'] = 'application/json';
        body = JSON.stringify(opts.body);
      }
    }

    const timeout = AbortSignal.timeout(opts.timeoutMs ?? options.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout;
    const url = `${options.baseUrl.replace(/\/$/, '')}/${path.replace(/^\//, '')}${toQueryString(opts.query)}`;

    let res: Response;
    try {
      res = await doFetch(url, {
        method,
        headers,
        body,
        signal,
        credentials: options.credentials ?? 'same-origin',
      });
    } catch (e) {
      if (opts.signal?.aborted) {
        throw new HttpError({
          status: 0,
          code: CLIENT_ERROR_CODES.ABORTED,
          message: 'Request cancelled',
        });
      }
      if (timeout.aborted) {
        throw new HttpError({
          status: 0,
          code: CLIENT_ERROR_CODES.TIMEOUT,
          message: 'Request timed out',
        });
      }
      throw new HttpError({
        status: 0,
        code: CLIENT_ERROR_CODES.NETWORK_ERROR,
        message: e instanceof Error ? e.message : 'Network error',
      });
    }

    const requestId = res.headers.get('x-request-id') ?? undefined;
    if (!res.ok) {
      const data: unknown = await res.json().catch(() => null);
      throw HttpError.fromBody(res.status, data, requestId);
    }
    if (res.status === 204) return undefined as T;
    if (opts.responseType === 'blob') return (await res.blob()) as T;
    if (opts.responseType === 'text') return (await res.text()) as T;
    const text = await res.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
    const token = opts.skipAuth ? null : (options.getAccessToken?.() ?? null);
    try {
      return await send<T>(method, path, opts, token);
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      if (e.status === 401 && !opts.skipAuth && options.refresh) {
        const fresh = await refreshOnce();
        if (!fresh) {
          options.onSessionExpired?.();
          throw e;
        }
        try {
          return await send<T>(method, path, opts, fresh);
        } catch (retryError) {
          if (retryError instanceof HttpError && retryError.status === 401)
            options.onSessionExpired?.();
          if (retryError instanceof HttpError && retryError.status === 403)
            options.onForbidden?.(retryError);
          throw retryError;
        }
      }
      if (e.status === 403) options.onForbidden?.(e);
      throw e;
    }
  }

  return {
    request,
    get: (path, o) => request('GET', path, o),
    post: (path, body, o) => request('POST', path, { ...o, body }),
    put: (path, body, o) => request('PUT', path, { ...o, body }),
    patch: (path, body, o) => request('PATCH', path, { ...o, body }),
    delete: (path, o) => request('DELETE', path, o),
  };
}
