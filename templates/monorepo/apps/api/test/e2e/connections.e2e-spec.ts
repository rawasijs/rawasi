import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import {
  CONNECTIONS_SERVICE,
  type IConnectionsService,
} from '../../src/modules/connections/interfaces/connections.service.interface';
import {
  addPerson,
  bearer,
  createTestApp,
  resetDatabase,
  tokenFor,
  type ErrorBody,
} from './harness';
import { API, CHALLENGE, program, programsOf, REDIRECT, VERIFIER, type Tokens } from './programs';

/** The resource of the staff's programs, and their routes. */
const [RESOURCE, URL_] = [
  ['connections', `${API}/connections`],
  // rawasi:feature organizations
  ['platform-connections', `${API}/platform/connections`],
  // rawasi:end organizations
].at(-1) as [string, string];
const PEOPLE = `${API}/platform/users`;
const ROLES = `${API}/platform/roles`;

/** Programs that work for the app's own staff: let in by a person, as them, never past them. */
describe('connections (the staff’s programs)', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let support: string;
  let programs: ReturnType<typeof programsOf>;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const connect = async (permissions: string[], as = admin, name = 'Gemini CLI') =>
    (await http().post(URL_).set(bearer(as)).send({ name, permissions }).expect(201)).body as {
      id: string;
      token: string;
    };

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    // The tools call this API over HTTP, as the program: it listens on a port of its own.
    await app.listen(0, '127.0.0.1');
    programs = programsOf(app);
    const role = await prisma.role.create({
      data: { name: 'Support', permissions: ['users:view', `${RESOURCE}:create`] },
    });
    await addPerson(prisma, 'support@example.com', { staffRoleId: role.id });
    admin = await tokenFor(app, prisma, 'admin@example.com');
    support = await tokenFor(app, prisma, 'support@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('tells a program without a token where to get one', async () => {
    const refused = await http().post(`${API}/mcp`).send({}).expect(401);
    const header = String(refused.headers['www-authenticate']);
    expect(header).not.toContain('invalid_token');
    const metadata = /resource_metadata="([^"]+)"/.exec(header)![1]!;
    expect(metadata).toBe('http://localhost:5173/.well-known/oauth-protected-resource/api/v1/mcp');
    const resource = await http().get(new URL(metadata).pathname).expect(200);
    expect(resource.body).toMatchObject({
      resource: 'http://localhost:5173/api/v1/mcp',
      authorization_servers: ['http://localhost:5173'],
    });
    const server = await http().get('/.well-known/oauth-authorization-server').expect(200);
    expect(server.body).toMatchObject({
      issuer: 'http://localhost:5173',
      authorization_endpoint: 'http://localhost:5173/connect',
      token_endpoint: 'http://localhost:5173/api/v1/oauth/token',
      registration_endpoint: 'http://localhost:5173/api/v1/oauth/register',
      code_challenge_methods_supported: ['S256'],
    });
    const ended = await programs.rpc('mcp_ended', 'tools/list').expect(401);
    expect(ended.headers['www-authenticate']).toContain('error="invalid_token"');
    // A person's own session is not a program's token.
    await programs.rpc(admin, 'tools/list').expect(401);
    await http().get(`${API}/mcp`).set(program(admin)).expect(405);
  });

  it('works with a key, with the tools it was given and no other', async () => {
    const { token } = await connect(['users:view']);
    const hello = (
      await programs
        .rpc(token, 'initialize', {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'test', version: '1' },
        })
        .expect(200)
    ).body as { result: { instructions: string; serverInfo: { name: string } } };
    expect(hello.result.serverInfo.name).toBe('app');
    expect(hello.result.instructions).toContain('التطبيق');

    const tools = await programs.tools(token);
    expect(tools).toEqual(expect.arrayContaining(['Users_list', 'Users_get']));
    expect(tools.some((t) => /^(StaffRoles_list|Users_create|.*Connections|Oauth)/.test(t))).toBe(
      false,
    );
    const found = await programs.call(token, 'Users_list', { search: 'viewer' });
    expect(JSON.parse(found.text)).toMatchObject({ data: [{ email: 'viewer@example.com' }] });

    const many = Array.from({ length: 21 }, () => ({ jsonrpc: '2.0', id: 1, method: 'ping' }));
    await http().post(`${API}/mcp`).set(program(token)).send(many).expect(400);
  });

  it('is refused what it was not given, however it asks', async () => {
    const { token } = await connect(['users:view']);
    expect(await programs.call(token, 'StaffRoles_list')).toMatchObject({ isError: true });
    // The API itself, with the same key: either header.
    await http().get(PEOPLE).set(program(token)).expect(200);
    await http().get(PEOPLE).set('x-api-key', token).expect(200);
    await http().get(ROLES).set(program(token)).expect(403);
    // A person's own routes, and what only a person may do.
    await http().get(`${API}/auth/me`).set(program(token)).expect(403);
    const another = await http()
      .post(URL_)
      .set(program(token))
      .send({ name: 'Another', permissions: ['users:view'] })
      .expect(403);
    expect(code(another)).toBe('API_KEY_NOT_ALLOWED');
  });

  it('gives no more than the person holds, and loses what they lose at once', async () => {
    for (const [as, key] of [
      [support, 'staff-roles:view'],
      [admin, 'users:create'],
      [admin, `${RESOURCE}:create`],
      [admin, 'nothing:at-all'],
    ]) {
      const refused = await http()
        .post(URL_)
        .set(bearer(as!))
        .send({ name: 'Mine', permissions: [key] })
        .expect(400);
      expect(code(refused)).toBe('PERMISSION_NOT_GRANTABLE');
    }

    const { token } = await connect(['users:view'], support);
    const where = { email: 'support@example.com' };
    await http().get(PEOPLE).set(program(token)).expect(200);
    await prisma.user.update({ where, data: { deniedPermissions: ['users:view'] } });
    await http().get(PEOPLE).set(program(token)).expect(403);
    await prisma.user.update({ where, data: { deniedPermissions: [], isActive: false } });
    await http().get(PEOPLE).set(program(token)).expect(401);
    await programs.rpc(token, 'tools/list').expect(401);
    const { data } = (await http().get(URL_).set(bearer(admin)).expect(200)).body as {
      data: { person: { name: string }; isStopped: boolean; isMine: boolean }[];
    };
    expect(data.find((c) => c.person.name === 'support')).toMatchObject({ isStopped: true });
    expect(data.find((c) => c.isMine)).toMatchObject({ isStopped: false });
    await prisma.user.update({ where, data: { isActive: true } });
  });

  it('lists connections, never a token; narrows one and ends it at once', async () => {
    const { id, token } = await connect(['users:view', 'staff-roles:view'], admin, 'Cursor');
    await http().get(ROLES).set(program(token)).expect(200);
    const list = await http().get(`${URL_}?search=cursor`).set(bearer(admin)).expect(200);
    expect((list.body as { data: unknown[] }).data[0]).toMatchObject({
      id,
      kind: 'key',
      person: { name: 'admin' },
      hint: token.slice(-4),
    });
    expect(JSON.stringify(list.body)).not.toContain(token);
    expect(JSON.stringify(await prisma.connectionToken.findMany())).not.toContain(token);
    await http().get(URL_).set(bearer(support)).expect(403);

    await http()
      .patch(`${URL_}/${id}`)
      .set(bearer(admin))
      .send({ permissions: ['users:view'] })
      .expect(200);
    await http().get(ROLES).set(program(token)).expect(403);
    await http().delete(`${URL_}/${id}`).set(bearer(admin)).expect(204);
    await http().get(PEOPLE).set(program(token)).expect(401);
    await http().get(`${URL_}/${id}`).set(bearer(admin)).expect(404);
    await http().delete(`${URL_}/${id}`).set(bearer(admin)).expect(404);
  });

  it('lets a program do more only by the word of the person it acts for', async () => {
    const { id } = await connect(['users:view'], support);
    const change = (permissions: string[]) =>
      http().patch(`${URL_}/${id}`).set(bearer(admin)).send({ permissions });
    expect(code(await change(['users:view', 'staff-roles:view']).expect(403))).toBe(
      'CONNECTION_NOT_YOURS',
    );
    await change([]).expect(400);
    await http().patch(`${URL_}/${id}`).set(bearer(admin)).send({ name: 'الدعم' }).expect(200);
  });

  describe('an app that signs in by itself (Claude, ChatGPT)', () => {
    let client: string;
    const authorize = (more: object = {}, as = admin) =>
      http()
        .post(`${URL_}/authorize`)
        .set(bearer(as))
        .send({
          clientId: client,
          redirectUri: REDIRECT,
          state: 'xyz',
          codeChallenge: CHALLENGE,
          codeChallengeMethod: 'S256',
          resource: 'http://localhost:5173/api/v1/mcp',
          permissions: ['users:view'],
          ...more,
        });
    const allowed = async (more: object = {}, as = admin) => {
      const { redirectTo } = (await authorize(more, as).expect(200)).body as {
        redirectTo: string;
      };
      expect(redirectTo.startsWith(`${REDIRECT}?`)).toBe(true);
      const answer = new URL(redirectTo).searchParams;
      expect(answer.get('state')).toBe('xyz');
      expect(answer.get('iss')).toBe('http://localhost:5173');
      return {
        grant_type: 'authorization_code',
        code: answer.get('code')!,
        client_id: client,
        redirect_uri: REDIRECT,
        code_verifier: VERIFIER,
      };
    };
    const refresh = (token: string, client_id = client) =>
      programs.take({ grant_type: 'refresh_token', refresh_token: token, client_id });

    beforeAll(async () => {
      client = await programs.register();
    });

    it('asks the person, and takes its tokens once', async () => {
      const asked = await http()
        .get(`${API}/oauth/request`)
        .query({ clientId: client, redirectUri: REDIRECT, state: 'xyz' })
        .set(bearer(support))
        .expect(200);
      expect(asked.body).toMatchObject({ name: 'Claude', returnsTo: 'localhost' });
      const form = await allowed();
      // Whoever has the code without the app's proof gets nothing, and spoils nothing.
      const stolen = await programs.take({ ...form, code_verifier: 'x'.repeat(50) }).expect(400);
      expect(stolen.body).toEqual({
        error: 'invalid_grant',
        error_description: 'The code is wrong or has expired',
      });
      await programs.take({ ...form, redirect_uri: 'http://localhost/callback' }).expect(400);
      const res = await programs.take(form).expect(200);
      expect(res.headers['cache-control']).toBe('no-store');
      const { access_token, refresh_token } = res.body as Tokens;
      expect(await programs.tools(access_token)).toContain('Users_list');
      // What it is refreshed with is not a token.
      await http().get(PEOPLE).set('x-api-key', refresh_token).expect(401);
      // The same code again, with its proof: it has leaked, so what it became ends.
      await programs.take(form).expect(400);
      await programs.rpc(access_token, 'tools/list').expect(401);
    });

    it('gives one connection for a code brought twice at the same moment, and ends it', async () => {
      const form = await allowed();
      const both = await Promise.all([programs.take(form), programs.take(form)]);
      expect(both.map((r) => r.status).sort()).toEqual([200, 400]);
      const { access_token } = both.find((r) => r.status === 200)!.body as Tokens;
      await programs.rpc(access_token, 'tools/list').expect(401);
    });

    it('refreshes, and ends when a spent token comes back or it signs out', async () => {
      const first = (await programs.take(await allowed()).expect(200)).body as Tokens;
      const second = (await refresh(first.refresh_token).expect(200)).body as Tokens;
      await programs.tools(second.access_token);
      const other = await programs.register();
      await refresh(second.refresh_token, other).expect(400);
      // Long after it was spent: a thief's, not the app's own second try.
      await prisma.connectionToken.updateMany({
        where: { kind: 'refresh', usedAt: { not: null } },
        data: { usedAt: new Date(Date.now() - 60_000) },
      });
      await refresh(first.refresh_token).expect(400);
      await programs.rpc(second.access_token, 'tools/list').expect(401);
      await refresh(second.refresh_token).expect(400);

      const third = (await programs.take(await allowed()).expect(200)).body as Tokens;
      await http()
        .post(`${API}/oauth/revoke`)
        .type('form')
        .send({ token: third.refresh_token })
        .expect(200);
      await programs.rpc(third.access_token, 'tools/list').expect(401);
    });

    it('gives nothing to someone whose account was stopped in between', async () => {
      const where = { email: 'support@example.com' };
      const connected = (await programs.take(await allowed({}, support)).expect(200))
        .body as Tokens;
      const waiting = await allowed({}, support);
      await prisma.user.update({ where, data: { isActive: false } });
      await programs.take(waiting).expect(400);
      await refresh(connected.refresh_token).expect(400);
      await programs.rpc(connected.access_token, 'tools/list').expect(401);
      await prisma.user.update({ where, data: { isActive: true } });
    });

    it('is refused a way back it did not register, and more than the person may give', async () => {
      const invalid = [
        { redirectUri: 'https://evil.example/callback' },
        { redirectUri: 'http://localhost:4567/callback/more' },
        { resource: 'https://other.example/mcp' },
        { codeChallenge: undefined, codeChallengeMethod: undefined },
      ];
      for (const more of invalid)
        expect(code(await authorize(more).expect(400))).toBe('CONNECT_REQUEST_INVALID');
      expect(
        code(await authorize({ permissions: ['staff-roles:view'] }, support).expect(400)),
      ).toBe('PERMISSION_NOT_GRANTABLE');
      await authorize({ codeChallengeMethod: 'plain' }).expect(400);
      // The yes is the person's own: never a program's, never without their session.
      const { token } = await connect(['users:view']);
      await http().post(`${URL_}/authorize`).set(program(token)).send({}).expect(403);
      await http().post(`${URL_}/authorize`).send({}).expect(401);
      for (const uri of [
        'javascript:alert(1)',
        'http://example.com/cb',
        'ms-msdt://example.com/',
      ]) {
        const bad = await http()
          .post(`${API}/oauth/register`)
          .send({ redirect_uris: [uri] })
          .expect(400);
        expect(bad.body).toMatchObject({ error: 'invalid_redirect_uri' });
      }
    });

    it('answers what is not a request of its own without an error of ours', async () => {
      for (const body of [[], [1], { grant_type: ['a', 'b'] }, { grant_type: 'password' }])
        await http().post(`${API}/oauth/token`).send(body).expect(400);
      await http().post(`${API}/oauth/revoke`).send({}).expect(400);
      await http().post(`${API}/oauth/revoke`).send({ token: 'unknown' }).expect(200);
    });
  });

  it('lets a service with a client id and a secret in (Gemini Enterprise)', async () => {
    const redirect = 'https://vertexaisearch.cloud.google.com/oauth-redirect';
    const made = (
      await http()
        .post(`${URL_}/clients`)
        .set(bearer(admin))
        .send({ name: 'Gemini Enterprise', redirectUri: redirect })
        .expect(201)
    ).body as { clientId: string; clientSecret: string };
    const { redirectTo } = (
      await http()
        .post(`${URL_}/authorize`)
        .set(bearer(admin))
        .send({ clientId: made.clientId, redirectUri: redirect, permissions: ['users:view'] })
        .expect(200)
    ).body as { redirectTo: string };
    const form = {
      grant_type: 'authorization_code',
      code: new URL(redirectTo).searchParams.get('code')!,
      redirect_uri: redirect,
      client_id: made.clientId,
    };
    const refused = await programs.take({ ...form, client_secret: 'mcpsecret_wrong' }).expect(401);
    expect(refused.body).toMatchObject({ error: 'invalid_client' });
    // Its proof was taken out of the address on the way to the person.
    await programs
      .take({ ...form, client_secret: made.clientSecret, code_verifier: VERIFIER })
      .expect(400);
    const { access_token } = (
      await programs.take({ ...form, client_secret: made.clientSecret }).expect(200)
    ).body as Tokens;
    expect(await programs.tools(access_token)).toContain('Users_list');
  });

  it('keeps what each program asked for: the route, the record, the outcome', async () => {
    const { id, token } = await connect(['users:view'], admin, 'نظام العملاء');
    const { data } = (await http().get(PEOPLE).set(program(token)).expect(200)).body as {
      data: { id: string }[];
    };
    await http().get(`${PEOPLE}/${data[0]!.id}`).set(program(token)).expect(200);
    await http().get(`${PEOPLE}/0551234567`).set(program(token)).expect(400);
    await http().post(ROLES).set(program(token)).send({ name: 'سر' }).expect(403);
    await programs.call(token, 'Users_list', { search: 'سر' });
    const calls = async (query = '') =>
      (await http().get(`${URL_}/calls?connectionId=${id}${query}`).set(bearer(admin)).expect(200))
        .body as { data: Record<string, unknown>[]; meta: { total: number } };
    // Written once the answer is sent.
    await vi.waitFor(async () => expect((await calls()).meta.total).toBe(5));
    const all = await calls();
    expect(all.data).toContainEqual(
      expect.objectContaining({
        method: 'GET',
        path: `${PEOPLE}/{id}`,
        recordId: data[0]!.id,
        ok: true,
        connection: { id, name: 'نظام العملاء' },
        resource: { key: 'users', label: { ar: 'كل الحسابات', en: 'All accounts' } },
      }),
    );
    expect(JSON.stringify(all)).not.toMatch(/سر|0551234567/);
    const [refused] = (await calls('&changes=true')).data;
    expect(refused).toMatchObject({ method: 'POST', status: 403, ok: false, changes: true });
    await http().get(`${URL_}/calls`).set(program(token)).expect(403);
    await http().get(`${URL_}/calls?changes=maybe`).set(bearer(admin)).expect(400);
  });

  it('documents the API for other systems, what only people do left out', async () => {
    const res = await http().get(`${URL_}/api`).set(bearer(admin)).expect(200);
    const { routes } = res.body as {
      routes: { method: string; path: string; permissions: string[]; fields: object[] }[];
    };
    const people = routes.find((r) => r.method === 'GET' && r.path === PEOPLE);
    expect(people?.permissions).toEqual(['users:view']);
    expect(people?.fields).toContainEqual(expect.objectContaining({ name: 'search', in: 'query' }));
    const asked = routes.flatMap((r) => r.permissions);
    for (const key of [`${RESOURCE}:view`, 'users:create', 'staff-roles:update'])
      expect(asked).not.toContain(key);
    const file = await http().get(`${URL_}/openapi.json`).set(bearer(admin)).expect(200);
    expect(file.body).toMatchObject({ servers: [{ url: 'http://localhost:5173' }] });
    expect(JSON.stringify(file.body)).not.toMatch(/ConnectionMadeDto|x-organization-id/);
  });

  it('forgets apps nobody let in, and spent tokens', async () => {
    const days = (n: number) => new Date(Date.now() - n * 86_400_000);
    const app_ = (name: string, createdAt: Date, secretHash?: string) =>
      prisma.oauthClient.create({ data: { name, redirectUris: [], createdAt, secretHash } });
    const gone = [await app_('Nobody', days(8)), await app_('Unused', days(91), 'hash')];
    const kept = [await app_('Just now', days(1)), await app_('By hand', days(8), 'hash')];
    await prisma.connectionToken.updateMany({
      where: { kind: 'access' },
      data: { expiresAt: days(8) },
    });
    const connections = app.get<IConnectionsService>(CONNECTIONS_SERVICE, { strict: false });
    expect(await connections.tidy()).toBeGreaterThan(0);
    const left = await prisma.oauthClient.findMany({
      where: { id: { in: [...gone, ...kept].map((c) => c.id) } },
    });
    expect(left.map((c) => c.id).sort()).toEqual(kept.map((c) => c.id).sort());
    expect(await prisma.connectionToken.count({ where: { kind: 'access' } })).toBe(0);
  });

  it('lets few apps an hour introduce themselves from one address', async () => {
    const statuses = [];
    for (let i = 0; i < 21; i++)
      statuses.push(
        (
          await http()
            .post(`${API}/oauth/register`)
            .send({ redirect_uris: ['https://example.com/cb'] })
        ).status,
      );
    expect(statuses.at(-1)).toBe(429);
  });
});
