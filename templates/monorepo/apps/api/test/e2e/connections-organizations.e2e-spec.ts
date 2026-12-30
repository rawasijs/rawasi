import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import {
  addPerson,
  bearer,
  createTestApp,
  OTHER_ORGANIZATION_ID,
  resetDatabase,
  TEST_ORGANIZATION_ID,
  tokenFor,
  type ErrorBody,
} from './harness';
import { API, CHALLENGE, program, programsOf, REDIRECT, VERIFIER, type Tokens } from './programs';

const URL_ = `${API}/connections`;
const TEAMS = `${API}/teams`;

/** An organization's programs: each acts in it and nowhere else, as one of its members. */
describe('connections (an organization’s programs)', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let editor: string;
  let other: string;
  let editorRole: string;
  let programs: ReturnType<typeof programsOf>;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  const make = (permissions: string[], as = admin, organizationId = TEST_ORGANIZATION_ID) =>
    http().post(URL_).set(bearer(as, organizationId)).send({ name: 'Claude', permissions });
  const connect = async (...args: Parameters<typeof make>) =>
    (await make(...args).expect(201)).body as { id: string; token: string };
  const membership = () =>
    prisma.membership.findFirstOrThrow({ where: { user: { email: 'editor@example.com' } } });

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp();
    await app.listen(0, '127.0.0.1');
    programs = programsOf(app);
    const role = await prisma.organizationRole.create({
      data: {
        organizationId: TEST_ORGANIZATION_ID,
        name: 'Editor',
        permissions: ['teams:view', 'connections:create', 'connections:view'],
      },
    });
    editorRole = role.id;
    await addPerson(prisma, 'editor@example.com', { roleId: role.id });
    await prisma.team.createMany({
      data: [
        { organizationId: TEST_ORGANIZATION_ID, name: 'فرع الرياض' },
        { organizationId: OTHER_ORGANIZATION_ID, name: 'فرع جدة' },
      ],
    });
    admin = await tokenFor(app, prisma, 'admin@example.com');
    editor = await tokenFor(app, prisma, 'editor@example.com');
    other = await tokenFor(app, prisma, 'other@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('reads and writes in its own organization, whatever it says', async () => {
    const { token } = await connect(['teams:view', 'teams:create']);
    expect(await programs.tools(token)).toEqual(
      expect.arrayContaining(['Teams_list', 'Teams_create']),
    );
    const names = (text: string) =>
      (JSON.parse(text) as { data: { name: string }[] }).data.map((t) => t.name);
    expect(names((await programs.call(token, 'Teams_list')).text)).toEqual(['فرع الرياض']);
    // It names another: over MCP that is not listened to, and on the API it is refused.
    const elsewhere = { 'x-organization-id': OTHER_ORGANIZATION_ID };
    expect(names((await programs.call(token, 'Teams_list', {}, elsewhere)).text)).toEqual([
      'فرع الرياض',
    ]);
    const refused = await http()
      .get(TEAMS)
      .set({ ...program(token), ...elsewhere })
      .expect(403);
    expect(code(refused)).toBe('ORGANIZATION_NOT_MEMBER');
    await http().get(TEAMS).set(program(token)).expect(200);

    const made = await programs.call(token, 'Teams_create', { body: { name: 'فرع الدمام' } });
    expect(made.isError).toBe(false);
    expect(await prisma.team.findFirst({ where: { name: 'فرع الدمام' } })).toMatchObject({
      organizationId: TEST_ORGANIZATION_ID,
    });
  });
  // rawasi:feature audit

  it('is named in the activity log, with the person it acted for', async () => {
    const { id: programId, token } = await connect(['teams:create']);
    const { id } = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@example.com' } });
    // As the trail writes what a program does (its request's actor).
    await prisma.auditLog.create({
      data: {
        id: '00000000-0000-4000-8000-0000000000d1',
        entityType: 'teams',
        entityId: 't1',
        action: 'created',
        changes: [],
        actorType: 'api-key',
        actorId: programId,
        onBehalfOf: id,
        scopeId: TEST_ORGANIZATION_ID,
        at: new Date(),
      },
    });
    const log = async (query: string) =>
      (await http().get(`${API}/audit?${query}`).set(bearer(admin)).expect(200)).body as {
        data: unknown[];
      };
    for (const query of ['entityType=teams', `actorId=${id}&entityType=teams`])
      expect((await log(query)).data[0]).toMatchObject({
        action: 'created',
        actorType: 'api-key',
        actorName: 'admin',
        via: 'Claude',
      });
    const [connected] = (await log('entityType=connections')).data;
    expect(connected).toMatchObject({ action: 'created', actorName: 'admin', via: null });
    expect(JSON.stringify(connected)).not.toContain(token);
  });
  // rawasi:end audit

  it('offers the organization’s keys the member holds, theirs alone among them', async () => {
    const offered = async (as: string) =>
      (
        (await http().get(`${URL_}/info`).set(bearer(as)).expect(200)).body as {
          grantable: { keys: string[] }[];
        }
      ).grantable.flatMap((r) => r.keys);
    expect(await offered(editor)).toEqual(['teams:view']);
    const all = await offered(admin);
    expect(all).toContain('teams:delete');
    // The platform's, and what only a person may do.
    for (const key of ['users:view', 'members:create', 'connections:view'])
      expect(all).not.toContain(key);
    const own = await membership();
    await prisma.membership.update({
      where: { id: own.id },
      data: { grantedPermissions: ['teams:create'], deniedPermissions: ['teams:view'] },
    });
    expect(await offered(editor)).toEqual(['teams:create']);
    await prisma.membership.update({
      where: { id: own.id },
      data: { grantedPermissions: [], deniedPermissions: [] },
    });
    expect(code(await make(['users:view']).expect(400))).toBe('PERMISSION_NOT_GRANTABLE');
  });

  it('keeps each organization’s programs from the others, and from the staff’s', async () => {
    const { id } = await connect(['teams:view']);
    const seen = async (as: string, organizationId?: string) =>
      (
        (await http().get(URL_).set(bearer(as, organizationId)).expect(200)).body as {
          data: { id: string }[];
        }
      ).data.map((c) => c.id);
    expect(await seen(admin)).toContain(id);
    expect(await seen(other, OTHER_ORGANIZATION_ID)).toEqual([]);
    const theirs = bearer(other, OTHER_ORGANIZATION_ID);
    await http().get(`${URL_}/${id}`).set(theirs).expect(404);
    await http().patch(`${URL_}/${id}`).set(theirs).send({ name: 'Mine' }).expect(404);
    await http().delete(`${URL_}/${id}`).set(theirs).expect(404);
    await http()
      .get(`${URL_}/calls`)
      .set(theirs)
      .expect(200, {
        data: [],
        meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
      });
    await http().get(`${API}/platform/connections/${id}`).set(bearer(admin)).expect(404);
    await http().get(`${API}/platform/connections`).set(theirs).expect(403);
    const documented = (await http().get(`${URL_}/api`).set(bearer(admin)).expect(200)).body as {
      routes: { path: string }[];
    };
    const paths = documented.routes.map((r) => r.path);
    expect(paths).toContain(TEAMS);
    expect(paths.some((p) => p.includes('/platform/'))).toBe(false);
  });

  it('gives a program of the staff nothing inside an organization', async () => {
    const made = await http()
      .post(`${API}/platform/connections`)
      .set(bearer(admin))
      .send({ name: 'Staff', permissions: ['users:view'] })
      .expect(201);
    const { token } = made.body as { token: string };
    await http().get(`${API}/platform/users`).set(program(token)).expect(200);
    await http().get(TEAMS).set(bearer(token)).expect(403);
    await http()
      .post(`${API}/platform/connections`)
      .set(bearer(admin))
      .send({ name: 'Staff', permissions: ['teams:view'] })
      .expect(400);
  });

  it('gives nothing to one of the staff who is no member there', async () => {
    const res = await make(['teams:view'], admin, OTHER_ORGANIZATION_ID).expect(400);
    expect(code(res)).toBe('PERMISSION_NOT_GRANTABLE');
  });

  it('stops with the membership, and does not come back with a new one', async () => {
    const { token } = await connect(['teams:view'], editor);
    await http().get(TEAMS).set(program(token)).expect(200);
    const own = await membership();
    const change = (deniedPermissions: string[]) =>
      prisma.membership.update({ where: { id: own.id }, data: { deniedPermissions } });
    await change(['teams:view']);
    await http().get(TEAMS).set(program(token)).expect(403);
    await change([]);

    const organization = (isActive: boolean) =>
      prisma.organization.update({ where: { id: TEST_ORGANIZATION_ID }, data: { isActive } });
    await organization(false);
    await http().get(TEAMS).set(program(token)).expect(401);
    await organization(true);
    await http().get(TEAMS).set(program(token)).expect(200);

    await prisma.membership.delete({ where: { id: own.id } });
    await http().get(TEAMS).set(program(token)).expect(401);
    await programs.rpc(token, 'tools/list').expect(401);
    await prisma.membership.create({
      data: { organizationId: TEST_ORGANIZATION_ID, userId: own.userId, roleId: editorRole },
    });
    await http().get(TEAMS).set(program(token)).expect(401);
    const { data } = (await http().get(URL_).set(bearer(admin)).expect(200)).body as {
      data: { person: { name: string }; isStopped: boolean }[];
    };
    expect(data.find((c) => c.person.name === 'editor')).toMatchObject({ isStopped: true });
  });

  it('signs an app in to the organization the person chose', async () => {
    const client = await programs.register();
    const { redirectTo } = (
      await http()
        .post(`${URL_}/authorize`)
        .set(bearer(editor))
        .send({
          clientId: client,
          redirectUri: REDIRECT,
          codeChallenge: CHALLENGE,
          codeChallengeMethod: 'S256',
          permissions: ['teams:view'],
        })
        .expect(200)
    ).body as { redirectTo: string };
    const { access_token } = (
      await programs
        .take({
          grant_type: 'authorization_code',
          code: new URL(redirectTo).searchParams.get('code')!,
          client_id: client,
          redirect_uri: REDIRECT,
          code_verifier: VERIFIER,
        })
        .expect(200)
    ).body as Tokens;
    const { text } = await programs.call(access_token, 'Teams_list', { search: 'الرياض' });
    expect(JSON.parse(text)).toMatchObject({ data: [{ name: 'فرع الرياض' }] });
    await vi.waitFor(async () => {
      const calls = await http().get(`${URL_}/calls`).set(bearer(admin)).expect(200);
      expect((calls.body as { data: unknown[] }).data[0]).toMatchObject({
        path: TEAMS,
        connection: { name: 'Claude' },
        resource: { key: 'teams' },
      });
    });
  });
});
