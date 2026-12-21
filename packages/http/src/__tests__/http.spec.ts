import { describe, expect, it, vi } from 'vitest';
import type { ApiErrorBody } from '@rawasi/shared';
import { createHttpClient } from '../client';
import { HttpError } from '../http-error';
import { toQueryString } from '../query';

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...headers },
  });

const errorBody = (status: number, code: string, field?: string): ApiErrorBody => ({
  statusCode: status,
  error: 'X',
  message: `${code} message`,
  errors: [{ code, message: `${code} message`, ...(field ? { field } : {}) }],
  timestamp: '',
  path: '/x',
  requestId: 'rid-1',
});

describe('toQueryString', () => {
  it('drops empty values and repeats arrays', () => {
    expect(
      toQueryString({
        page: 2,
        search: '',
        status: ['a', 'b'],
        x: null,
        from: new Date('2026-01-01T00:00:00Z'),
      }),
    ).toBe('?page=2&status=a&status=b&from=2026-01-01T00%3A00%3A00.000Z');
    expect(toQueryString({})).toBe('');
  });
});

describe('createHttpClient', () => {
  it('sends the token, locale and JSON body to the base URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, { id: 1 }));
    const http = createHttpClient({
      baseUrl: '/api/',
      fetch: fetchMock,
      getAccessToken: () => 'tok',
      getLocale: () => 'ar',
    });
    expect(await http.post('/users', { name: 'a' }, { query: { notify: true } })).toEqual({
      id: 1,
    });
    const [url, init] = fetchMock.mock.calls[0] as [
      string,
      RequestInit & { headers: Record<string, string> },
    ];
    expect(url).toBe('/api/users?notify=true');
    expect(init.headers).toMatchObject({
      authorization: 'Bearer tok',
      'accept-language': 'ar',
      'content-type': 'application/json',
    });
    expect(init.body).toBe('{"name":"a"}');
  });

  it('turns an API error into HttpError with code and field errors', async () => {
    const http = createHttpClient({
      baseUrl: '/api',
      fetch: vi.fn().mockResolvedValue(json(400, errorBody(400, 'VALIDATION_ERROR', 'email'))),
    });
    const err = await http.get('/x').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err).toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      fieldErrors: { email: 'VALIDATION_ERROR message' },
      requestId: 'rid-1',
    });
    expect((err as HttpError).has('VALIDATION_ERROR')).toBe(true);
  });

  it('handles a non-API error page', async () => {
    const http = createHttpClient({
      baseUrl: '/api',
      fetch: vi.fn().mockResolvedValue(new Response('<html>Bad gateway</html>', { status: 502 })),
    });
    await expect(http.get('/x')).rejects.toMatchObject({
      status: 502,
      code: 'UNEXPECTED_RESPONSE',
    });
  });

  it('refreshes once for parallel 401s and retries each request', async () => {
    let token = 'old';
    const fetchMock = vi.fn((_url: RequestInfo | URL, init?: RequestInit) => {
      const auth = (init?.headers as Record<string, string>).authorization;
      return Promise.resolve(
        auth === 'Bearer new'
          ? json(200, { ok: true })
          : json(401, errorBody(401, 'TOKEN_EXPIRED')),
      );
    });
    const refresh = vi.fn(async () => {
      await new Promise((r) => setTimeout(r, 5));
      token = 'new';
      return token;
    });
    const http = createHttpClient({
      baseUrl: '/api',
      fetch: fetchMock,
      getAccessToken: () => token,
      refresh,
    });
    const results = await Promise.all([http.get('/a'), http.get('/b'), http.get('/c')]);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('ends the session when the refresh fails', async () => {
    const onSessionExpired = vi.fn();
    const http = createHttpClient({
      baseUrl: '/api',
      fetch: vi.fn().mockResolvedValue(json(401, errorBody(401, 'UNAUTHENTICATED'))),
      getAccessToken: () => 'old',
      refresh: () => Promise.resolve(null),
      onSessionExpired,
    });
    await expect(http.get('/a')).rejects.toMatchObject({ status: 401 });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['too many requests', () => Promise.resolve(json(429, errorBody(429, 'TOO_MANY_REQUESTS')))],
    ['a server that is down', () => Promise.resolve(new Response('<html>', { status: 502 }))],
    ['no network', () => Promise.reject(new TypeError('Failed to fetch'))],
  ])('keeps the session when the refresh meets %s', async (_name, answer) => {
    const onSessionExpired = vi.fn();
    const http = createHttpClient({
      baseUrl: '/api',
      fetch: (url) =>
        (url as string).endsWith('/auth/refresh')
          ? answer()
          : Promise.resolve(json(401, errorBody(401, 'TOKEN_EXPIRED'))),
      getAccessToken: () => 'old',
      refresh: () => http.post<string>('/auth/refresh', {}, { skipAuth: true }),
      onSessionExpired,
    });
    // What the screen shows is what went wrong, to try again.
    await expect(http.get('/a')).rejects.toMatchObject({ isTemporary: true });
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it('ends the session when the API refuses the refresh', async () => {
    const onSessionExpired = vi.fn();
    const http = createHttpClient({
      baseUrl: '/api',
      fetch: vi.fn(() => Promise.resolve(json(401, errorBody(401, 'UNAUTHENTICATED')))),
      getAccessToken: () => 'old',
      refresh: () => http.post<string>('/auth/refresh', {}, { skipAuth: true }),
      onSessionExpired,
    });
    await expect(http.get('/a')).rejects.toMatchObject({ status: 401, isTemporary: false });
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('never refreshes for a skipAuth request (sign-in)', async () => {
    const refresh = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(json(401, errorBody(401, 'INVALID_CREDENTIALS')));
    const http = createHttpClient({
      baseUrl: '/api',
      fetch: fetchMock,
      getAccessToken: () => 'tok',
      refresh,
    });
    await expect(http.post('/auth/login', {}, { skipAuth: true })).rejects.toMatchObject({
      code: 'INVALID_CREDENTIALS',
    });
    expect(refresh).not.toHaveBeenCalled();
    expect(
      (fetchMock.mock.calls[0]?.[1] as { headers: Record<string, string> }).headers.authorization,
    ).toBeUndefined();
  });

  it('reports a 403 so permissions can be reloaded', async () => {
    const onForbidden = vi.fn();
    const http = createHttpClient({
      baseUrl: '/api',
      fetch: vi.fn().mockResolvedValue(json(403, errorBody(403, 'FORBIDDEN'))),
      onForbidden,
    });
    await expect(http.get('/x')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(onForbidden).toHaveBeenCalledTimes(1);
  });

  it('reports network failures, timeouts and cancellations by code', async () => {
    const net = createHttpClient({
      baseUrl: '/api',
      fetch: vi.fn().mockRejectedValue(new TypeError('Failed to fetch')),
    });
    await expect(net.get('/x')).rejects.toMatchObject({ status: 0, code: 'NETWORK_ERROR' });

    const hang = (_u: string, init: RequestInit) =>
      new Promise<Response>((_r, reject) =>
        init.signal?.addEventListener('abort', () => reject(new DOMException('x', 'AbortError'))),
      );
    const slow = createHttpClient({ baseUrl: '/api', fetch: hang as typeof fetch, timeoutMs: 10 });
    await expect(slow.get('/x')).rejects.toMatchObject({ code: 'TIMEOUT' });

    const controller = new AbortController();
    const pending = slow.get('/x', { signal: controller.signal, timeoutMs: 10_000 });
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'ABORTED' });
  });

  it('returns undefined for 204 and passes FormData through', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    const http = createHttpClient({ baseUrl: '/api', fetch: fetchMock });
    const form = new FormData();
    form.append('file', new Blob(['x']), 'a.txt');
    expect(await http.post('/upload', form)).toBeUndefined();
    const init = fetchMock.mock.calls[0]?.[1] as { body: unknown; headers: Record<string, string> };
    expect(init.body).toBe(form);
    expect(init.headers['content-type']).toBeUndefined();
  });
});
