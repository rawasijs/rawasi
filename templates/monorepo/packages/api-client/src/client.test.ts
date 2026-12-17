import { describe, expect, it, vi } from 'vitest';
import type { Session } from '@starter/api-types';
import { createClient, createSiteClient } from './client';
import { createSession, type TokenStore } from './session';

const memory = (token: string | null = null): TokenStore & { token: string | null } => {
  const store = {
    token,
    read: () => store.token,
    write: (t: string | null) => {
      store.token = t;
    },
  };
  return store;
};

const session = (n: number) =>
  ({
    accessToken: `access-${n}`,
    refreshToken: `refresh-${n}`,
    user: { id: 'u1', name: 'سارة', permissions: [], isAdmin: true },
  }) as unknown as Session;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const page = { data: [], meta: { total: 0, page: 1, limit: 20, totalPages: 0 } };

describe('createSession', () => {
  it('keeps the refresh token in its store and the access token in memory', () => {
    const store = memory();
    const s = createSession(store);
    const seen = vi.fn();
    s.subscribe(seen);
    s.start(session(1));
    expect(store.token).toBe('refresh-1');
    expect(s.get()).toMatchObject({ status: 'signed-in', accessToken: 'access-1' });
    s.end();
    expect(store.token).toBeNull();
    expect(s.get()).toEqual({ status: 'signed-out', accessToken: null, user: null });
    expect(seen).toHaveBeenCalledTimes(2);
  });
});

describe('createClient', () => {
  it('renews an expired access token once and retries the request', async () => {
    const s = createSession(memory('refresh-1'));
    s.start(session(1));
    const fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const path = url instanceof Request ? url.url : url.toString();
      if (path.endsWith('/auth/refresh')) {
        expect(JSON.parse(init?.body as string)).toEqual({ refreshToken: 'refresh-1' });
        return Promise.resolve(json(200, session(2)));
      }
      const auth = new Headers(init?.headers).get('authorization');
      return Promise.resolve(
        auth === 'Bearer access-2'
          ? json(200, page)
          : json(401, { statusCode: 401, errors: [{ code: 'UNAUTHENTICATED', message: 'x' }] }),
      );
    });
    const { api } = createClient({
      baseUrl: 'https://api.test/api/v1',
      session: s,
      locale: 'ar',
      fetch,
    });

    await expect(api.platform.users.list()).resolves.toEqual(page);
    expect(s.get().accessToken).toBe('access-2');
    expect(s.refreshToken()).toBe('refresh-2');
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('ends the session when there is no refresh token to renew it with', async () => {
    const s = createSession(memory());
    const fetch = vi.fn(() => Promise.resolve(json(401, { statusCode: 401, errors: [] })));
    const { api } = createClient({
      baseUrl: 'https://api.test/api/v1',
      session: s,
      locale: 'ar',
      fetch,
    });

    await expect(api.roles.list()).rejects.toMatchObject({ status: 401 });
    expect(s.get().status).toBe('signed-out');
  });

  it('sends list filters as the query, and the chosen ids of a picker', async () => {
    const s = createSession(memory());
    s.start(session(1));
    const urls: URL[] = [];
    const fetch = vi.fn((url: string | URL | Request) => {
      urls.push(new URL(url instanceof Request ? url.url : url));
      return Promise.resolve(json(200, page));
    });
    const { api } = createClient({
      baseUrl: 'https://api.test/api/v1',
      session: s,
      locale: 'ar',
      fetch,
    });

    await api.platform.users.list({ search: 'سارة', isActive: false, page: 2, limit: 20 });
    await api.roles.lookup({ includeIds: 'r1,r2' });
    expect(urls[0]!.pathname).toBe('/api/v1/platform/users');
    expect(Object.fromEntries(urls[0]!.searchParams)).toEqual({
      search: 'سارة',
      isActive: 'false',
      page: '2',
      limit: '20',
    });
    expect(urls[1]!.pathname).toBe('/api/v1/roles/lookup');
    expect(urls[1]!.searchParams.get('includeIds')).toBe('r1,r2');
  });

  it('sends the public account routes without a token, and a 401 there never signs out', async () => {
    const s = createSession(memory('refresh-1'));
    s.start(session(1));
    const calls: [string, string | null][] = [];
    const fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const path = new URL(url instanceof Request ? url.url : url).pathname;
      calls.push([path, new Headers(init?.headers).get('authorization')]);
      return Promise.resolve(
        path.endsWith('/auth/login')
          ? json(401, { statusCode: 401, errors: [{ code: 'MFA_REQUIRED', message: 'x' }] })
          : json(200, { recoveryCodes: [] }),
      );
    });
    const { api } = createClient({
      baseUrl: 'https://api.test/api/v1',
      session: s,
      locale: 'ar',
      fetch,
    });

    await expect(api.auth.login({ email: 'a@b.co', password: 'x' })).rejects.toMatchObject({
      code: 'MFA_REQUIRED',
    });
    await api.auth.password.forgot({ email: 'a@b.co' });
    await api.invitations.preview('inv_token');
    await api.auth.twoFactor.enable('123456');
    expect(calls).toEqual([
      ['/api/v1/auth/login', null],
      ['/api/v1/auth/password/forgot', null],
      ['/api/v1/invitations/preview', null],
      ['/api/v1/auth/two-factor/enable', 'Bearer access-1'],
    ]);
    expect(s.get().status).toBe('signed-in');
  });
});

/** What fetch was called with, as a string. */
const urlOf = (url: string | URL | Request) =>
  typeof url === 'string' ? url : url instanceof URL ? url.href : url.url;

describe('the site’s content', () => {
  it('uploads a file to the media library as a form, its alt text with it', async () => {
    const s = createSession(memory('refresh-1'));
    s.start(session(1));
    const fetch = vi.fn((_url: string | URL | Request, init?: RequestInit) => {
      const form = init?.body as FormData;
      expect(form).toBeInstanceOf(FormData);
      expect(form.get('alt')).toBe('الشعار');
      expect((form.get('file') as Blob).size).toBe(3);
      return Promise.resolve(json(201, { id: 'm1' }));
    });
    const { api } = createClient({
      baseUrl: 'https://api.example.com/api/v1',
      session: s,
      locale: 'ar',
      fetch,
    });
    expect(await api.cms.media.upload(new Blob(['abc']), { alt: 'الشعار' })).toEqual({ id: 'm1' });
    expect(urlOf(fetch.mock.calls[0]![0])).toBe('https://api.example.com/api/v1/cms/media');
  });

  it('reads the public site with no session, in the language asked', async () => {
    const fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      expect(headers.get('authorization')).toBeNull();
      expect(headers.get('accept-language')).toBe('en');
      expect(urlOf(url)).toBe(
        `http://api:3000/api/v1/site/pages/${encodeURIComponent('من-نحن')}?locale=en`,
      );
      return Promise.resolve(json(200, { slug: 'من-نحن' }));
    });
    const site = createSiteClient({ baseUrl: 'http://api:3000/api/v1', locale: 'en', fetch });
    expect(await site.page('من-نحن', { locale: 'en' })).toEqual({ slug: 'من-نحن' });
  });
});
