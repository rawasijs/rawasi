import { describe, expect, it, vi } from 'vitest';
// rawasi:feature accounts
import type { Session } from '@starter/api-types';
// rawasi:end accounts
import { createClient } from './client';
// rawasi:feature cms
import { createSiteClient } from './client';
// rawasi:end cms
// rawasi:feature accounts
import { createSession, permissionsIn, type TokenStore } from './session';
// rawasi:feature organizations
import { organizationToActIn } from './session';
// rawasi:end organizations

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

const org = (id: string, isActive = true, permissions: string[] = []) => ({
  id,
  name: `Org ${id}`,
  isActive,
  role: { id: `role-${id}`, name: 'Owner', isOwner: true },
  permissions,
});
type Me = Session['user'];
/** A signed-in person (with organizations, in theirs). */
const person = (organizations: ReturnType<typeof org>[] = [org('o1'), org('o2')]) =>
  ({ id: 'u1', name: 'سارة', permissions: [], isAdmin: true, organizations }) as unknown as Me;

const session = (n: number, user: Me = person()) =>
  ({ accessToken: `access-${n}`, refreshToken: `refresh-${n}`, user }) as unknown as Session;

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
    expect(s.get()).toEqual({
      status: 'signed-out',
      accessToken: null,
      user: null,
      // rawasi:feature organizations
      organizationId: null,
      // rawasi:end organizations
    });
    expect(seen).toHaveBeenCalledTimes(2);
  });

  // rawasi:feature organizations
  it('acts in the organization chosen last, remembered, and only in one of the person’s', () => {
    const chosen = memory();
    const s = createSession(memory(), chosen);
    s.start(session(1));
    expect(s.get().organizationId).toBe('o1');
    s.chooseOrganization('o2');
    expect(chosen.token).toBe('o2');
    s.chooseOrganization('not-mine');
    expect(s.get().organizationId).toBe('o2');
    // A new session (a reload) acts where the last one left off.
    const again = createSession(memory(), chosen);
    again.start(session(2));
    expect(again.get().organizationId).toBe('o2');
    // Let go of it: the first one left.
    again.setUser(person([org('o1')]));
    expect(again.get().organizationId).toBe('o1');
  });
  // rawasi:end organizations
});
// rawasi:feature organizations

describe('organizationToActIn', () => {
  it('passes over a suspended organization, unless there is no other', () => {
    expect(organizationToActIn(person([org('a', false), org('b')]), 'a')).toBe('b');
    expect(organizationToActIn(person([org('a', false)]), null)).toBe('a');
    expect(organizationToActIn(person([]), 'a')).toBeNull();
  });
});
// rawasi:end organizations

describe('permissionsIn', () => {
  it('gives the staff role’s keys, and nothing signed out', () => {
    const user = person();
    user.permissions = ['users:view'];
    const s = createSession(memory());
    expect(permissionsIn(s.get())).toEqual([]);
    s.start(session(1, user));
    expect(permissionsIn(s.get())).toEqual(['users:view']);
  });
  // rawasi:feature organizations

  it('joins the staff keys with the keys of the role where the person acts', () => {
    const user = person([org('a', true, ['members:view']), org('b', true, ['teams:view'])]);
    user.permissions = ['cms-pages:view', 'members:view'];
    const where = (organizationId: string | null) => ({
      status: 'signed-in' as const,
      accessToken: 'a',
      user,
      organizationId,
    });
    expect(permissionsIn(where('a'))).toEqual(['cms-pages:view', 'members:view']);
    expect(permissionsIn(where('b'))).toEqual(['cms-pages:view', 'members:view', 'teams:view']);
    expect(permissionsIn(where(null))).toEqual(['cms-pages:view', 'members:view']);
  });
  // rawasi:end organizations
});
// rawasi:end accounts

describe('createClient', () => {
  it('calls the API at its address, in the person’s language', async () => {
    const calls: [string, string | null][] = [];
    const fetch = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      calls.push([
        new URL(url instanceof Request ? url.url : url).pathname,
        new Headers(init?.headers).get('accept-language'),
      ]);
      return Promise.resolve(new Response(null, { status: 200 }));
    });
    const { api } = createClient({
      baseUrl: 'https://api.test/api/v1',
      // rawasi:feature accounts
      session: createSession(memory()),
      // rawasi:end accounts
      locale: 'ar',
      fetch,
    });

    await api.health.ready();
    expect(calls).toEqual([['/api/v1/health/ready', 'ar']]);
  });
  // rawasi:feature accounts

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
    // rawasi:feature organizations
    // Every request names the organization it acts in.
    const sent = fetch.mock.calls.map(([, init]) =>
      new Headers(init?.headers).get('x-organization-id'),
    );
    expect(sent).toEqual(['o1', 'o1', 'o1']);
    // rawasi:end organizations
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

    await expect(api.platform.roles.list()).rejects.toMatchObject({ status: 401 });
    expect(s.get().status).toBe('signed-out');
  });

  it('opens on the stored refresh token, spent once however often it is asked', async () => {
    const s = createSession(memory('refresh-1'));
    const fetch = vi.fn(() => Promise.resolve(json(200, session(2))));
    const { resume } = createClient({
      baseUrl: 'https://api.test/api/v1',
      session: s,
      locale: 'ar',
      fetch,
    });
    await Promise.all([resume(), resume()]);
    expect(s.get().status).toBe('signed-in');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when it cannot be renewed just now, and ends it when refused', async () => {
    const store = memory('refresh-1');
    const s = createSession(store);
    let status = 429;
    const { resume } = createClient({
      baseUrl: 'https://api.test/api/v1',
      session: s,
      locale: 'ar',
      fetch: () => Promise.resolve(json(status, { statusCode: status, errors: [] })),
    });
    await expect(resume()).rejects.toMatchObject({ status: 429 });
    expect(store.token).toBe('refresh-1');
    expect(s.get().status).toBe('unknown');
    status = 401;
    await resume();
    expect(store.token).toBeNull();
    expect(s.get().status).toBe('signed-out');
  });

  it('is signed out when there is nothing to open on', async () => {
    const s = createSession(memory());
    const { resume } = createClient({
      baseUrl: 'https://api.test/api/v1',
      session: s,
      locale: 'ar',
    });
    await resume();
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
    await api.platform.roles.lookup({ includeIds: 'r1,r2' });
    expect(urls[0]!.pathname).toBe('/api/v1/platform/users');
    expect(Object.fromEntries(urls[0]!.searchParams)).toEqual({
      search: 'سارة',
      isActive: 'false',
      page: '2',
      limit: '20',
    });
    expect(urls[1]!.pathname).toBe('/api/v1/platform/roles/lookup');
    expect(urls[1]!.searchParams.get('includeIds')).toBe('r1,r2');
    // rawasi:feature places

    await api.places.cities({ regionId: 'r1', search: 'الدمام' });
    expect(urls[2]!.pathname).toBe('/api/v1/cities/lookup');
    expect(Object.fromEntries(urls[2]!.searchParams)).toEqual({ regionId: 'r1', search: 'الدمام' });
    // rawasi:end places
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
    await api.auth.twoFactor.enable('123456');
    expect(calls).toEqual([
      ['/api/v1/auth/login', null],
      ['/api/v1/auth/password/forgot', null],
      ['/api/v1/auth/two-factor/enable', 'Bearer access-1'],
    ]);
    // rawasi:feature organizations
    await api.invitations.preview('inv_token');
    expect(calls.at(-1)).toEqual(['/api/v1/invitations/preview', null]);
    // rawasi:end organizations
    expect(s.get().status).toBe('signed-in');
  });
  // rawasi:end accounts
});
// rawasi:feature cms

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
      expect(form.get('posterId')).toBe('still');
      expect((form.get('file') as Blob).size).toBe(3);
      return Promise.resolve(json(201, { id: 'm1' }));
    });
    const { api } = createClient({
      baseUrl: 'https://api.example.com/api/v1',
      session: s,
      locale: 'ar',
      fetch,
    });
    expect(
      await api.cms.media.upload(new Blob(['abc']), { alt: 'الشعار', posterId: 'still' }),
    ).toEqual({ id: 'm1' });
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
// rawasi:end cms
