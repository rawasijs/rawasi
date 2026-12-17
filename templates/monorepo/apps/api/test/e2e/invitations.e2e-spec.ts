import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addPerson,
  bearer,
  createTestApp,
  PASSWORD,
  resetDatabase,
  sent,
  signIn,
  TEST_ORGANIZATION_ID,
  tokenFor,
  type ErrorBody,
} from './harness';

interface Invitation {
  id: string;
  email: string;
  role: { id: string; name: string } | null;
  invitedBy: { id: string; name: string } | null;
  sentAt: string | null;
  expired: boolean;
}
type Page<T> = { data: T[]; meta: { total: number } };

/** Invitations to an organization (`/invitations`), and the link's two public steps. */
describe('invitations', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let seed: Awaited<ReturnType<typeof resetDatabase>>;
  let admin: string;
  let viewer: string;
  let other: string;
  const http = () => request(app.getHttpServer());
  const codeOf = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;
  /** The token in the last invitation email's link (`/invite#<token>`). */
  const lastToken = async () => /\/invite#(\S+)/.exec((await sent(app)).emails.at(-1)!.text)![1]!;
  const invite = (body: object, token = admin, organizationId?: string) =>
    http().post('/api/v1/invitations').set(bearer(token, organizationId)).send(body);

  beforeAll(async () => {
    seed = await resetDatabase(prisma);
    app = await createTestApp();
    admin = await tokenFor(app, prisma, 'admin@example.com');
    viewer = await tokenFor(app, prisma, 'viewer@example.com');
    other = await tokenFor(app, prisma, 'other@example.com');
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('emails a link naming the organization; accepting it makes the account and the member', async () => {
    const res = await invite({ email: ' Reem@Example.com ', roleId: seed.roles.manager.id }).expect(
      201,
    );
    const inv = res.body as Invitation;
    expect(inv).toMatchObject({
      email: 'reem@example.com',
      role: { id: seed.roles.manager.id, name: 'Manager' },
      invitedBy: { name: 'admin' },
      expired: false,
    });
    expect(inv.sentAt).not.toBeNull();
    const email = (await sent(app)).emails.at(-1)!;
    expect(email.to).toBe('reem@example.com');
    expect(email.subject).toContain('Test Org');
    expect(email.text).toContain('http://localhost:5173/invite#inv_');
    const token = await lastToken();

    const preview = await http().post('/api/v1/invitations/preview').send({ token }).expect(200);
    expect(preview.body).toMatchObject({
      email: 'reem@example.com',
      organization: { id: TEST_ORGANIZATION_ID, name: 'Test Org' },
      hasAccount: false,
    });
    const accepted = await http()
      .post('/api/v1/invitations/accept')
      .send({ token, name: 'Reem', password: PASSWORD, mobile: '0551234560' })
      .expect(201);
    expect(accepted.body).toEqual({
      email: 'reem@example.com',
      organization: { id: TEST_ORGANIZATION_ID, name: 'Test Org' },
      newAccount: true,
    });
    // The link worked once.
    await http()
      .post('/api/v1/invitations/accept')
      .send({ token, name: 'Reem Two', password: PASSWORD })
      .expect(404);

    const reem = (await signIn(app, 'reem@example.com')).accessToken;
    const me = (await http().get('/api/v1/auth/me').set(bearer(reem)).expect(200)).body as {
      organizations: { id: string; role: { name: string } }[];
    };
    expect(me.organizations).toHaveLength(1);
    expect(me.organizations[0]).toMatchObject({
      id: TEST_ORGANIZATION_ID,
      role: { name: 'Manager' },
    });
    await http().get('/api/v1/members').set(bearer(reem)).expect(200);
  });

  it('joins someone who signs in already with the token alone, in the default role', async () => {
    await addPerson(prisma, 'fahad@example.com', { roleId: seed.other.roles.member.id });
    await invite({ email: 'fahad@example.com' }).expect(201);
    const token = await lastToken();
    expect(
      (await http().post('/api/v1/invitations/preview').send({ token }).expect(200)).body,
    ).toMatchObject({
      hasAccount: true,
    });
    const accepted = await http().post('/api/v1/invitations/accept').send({ token }).expect(201);
    expect((accepted.body as { newAccount: boolean }).newAccount).toBe(false);
    const fahad = (await signIn(app, 'fahad@example.com')).accessToken;
    const me = (await http().get('/api/v1/auth/me').set(bearer(fahad)).expect(200)).body as {
      organizations: { name: string; role: { name: string } }[];
    };
    expect(me.organizations.map((o) => [o.name, o.role.name])).toEqual([
      ['Other Org', 'Member'],
      ['Test Org', 'Member'],
    ]);
  });

  it('asks someone new for a name and a password, and refuses a mobile in use', async () => {
    await invite({ email: 'lama@example.com' }).expect(201);
    const token = await lastToken();
    const noName = await http()
      .post('/api/v1/invitations/accept')
      .send({ token, password: PASSWORD })
      .expect(400);
    expect((noName.body as ErrorBody).errors[0]).toMatchObject({
      code: 'VALIDATION_ERROR',
      field: 'name',
    });
    const taken = await http()
      .post('/api/v1/invitations/accept')
      .send({ token, name: 'Lama', password: PASSWORD, mobile: '0551234560' })
      .expect(409);
    expect(codeOf(taken)).toBe('USER_MOBILE_TAKEN');
    // Nothing was spent: the link still works.
    await http()
      .post('/api/v1/invitations/accept')
      .send({ token, name: 'Lama', password: PASSWORD })
      .expect(201);
  });

  it('refuses a member, a role of another organization, and an expired link', async () => {
    expect(codeOf(await invite({ email: 'viewer@example.com' }).expect(409))).toBe(
      'ORGANIZATION_ALREADY_MEMBER',
    );
    const elsewhere = await invite({
      email: 'sami@example.com',
      roleId: seed.other.roles.manager.id,
    }).expect(400);
    expect((elsewhere.body as ErrorBody).errors[0]).toMatchObject({
      code: 'NOT_FOUND',
      field: 'roleId',
    });
    await invite({ email: 'sami@example.com' }).expect(201);
    const token = await lastToken();
    await prisma.invitation.updateMany({
      where: { email: 'sami@example.com' },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    expect(
      codeOf(await http().post('/api/v1/invitations/preview').send({ token }).expect(404)),
    ).toBe('INVITATION_INVALID');
  });

  it('lets only an owner invite an owner, and nobody invite with keys they do not hold', async () => {
    const inviters = await prisma.organizationRole.create({
      data: {
        organizationId: TEST_ORGANIZATION_ID,
        name: 'Inviters',
        permissions: ['members:view', 'members:create'],
      },
    });
    await addPerson(prisma, 'hind@example.com', { roleId: inviters.id });
    const hind = await tokenFor(app, prisma, 'hind@example.com');
    expect(
      codeOf(
        await invite({ email: 'x1@example.com', roleId: seed.roles.owner.id }, hind).expect(403),
      ),
    ).toBe('ORGANIZATION_OWNER_ONLY');
    expect(
      codeOf(
        await invite({ email: 'x1@example.com', roleId: seed.roles.manager.id }, hind).expect(403),
      ),
    ).toBe('ORGANIZATION_KEYS_NOT_HELD');
    await invite({ email: 'x1@example.com', roleId: inviters.id }, hind).expect(201);
    await invite({ email: 'x2@example.com', roleId: seed.roles.owner.id }).expect(201);
  });

  it('keeps each organization’s invitations its own', async () => {
    const mine = (await http().get('/api/v1/invitations').set(bearer(admin)).expect(200))
      .body as Page<Invitation>;
    expect(mine.meta.total).toBeGreaterThan(0);
    const theirs = (
      await http().get('/api/v1/invitations').set(bearer(other, seed.other.id)).expect(200)
    ).body as Page<Invitation>;
    expect(theirs.meta.total).toBe(0);
    const one = mine.data[0]!;
    await http()
      .post(`/api/v1/invitations/${one.id}/resend`)
      .set(bearer(other, seed.other.id))
      .expect(404);
    await http()
      .delete(`/api/v1/invitations/${one.id}`)
      .set(bearer(other, seed.other.id))
      .expect(404);
    await http().get('/api/v1/invitations').set(bearer(other)).expect(403);
  });

  it('resends a new link, cancels one, and needs the permission for each', async () => {
    await invite({ email: 'nada@example.com' }).expect(201);
    const first = await lastToken();
    const list = (
      await http().get('/api/v1/invitations?search=nada').set(bearer(admin)).expect(200)
    ).body as Page<Invitation>;
    const id = list.data[0]!.id;
    await http().post(`/api/v1/invitations/${id}/resend`).set(bearer(admin)).expect(200);
    const second = await lastToken();
    expect(second).not.toBe(first);
    await http().post('/api/v1/invitations/preview').send({ token: first }).expect(404);
    await http().post('/api/v1/invitations/preview').send({ token: second }).expect(200);

    await http().post(`/api/v1/invitations/${id}/resend`).set(bearer(viewer)).expect(403);
    await http().delete(`/api/v1/invitations/${id}`).set(bearer(viewer)).expect(403);
    await http().delete(`/api/v1/invitations/${id}`).set(bearer(admin)).expect(204);
    await http().delete(`/api/v1/invitations/${id}`).set(bearer(admin)).expect(404);
    await http().post('/api/v1/invitations/preview').send({ token: second }).expect(404);
    await invite({ email: 'z@example.com' }, viewer).expect(403);
    await http().post('/api/v1/invitations').send({ email: 'z@example.com' }).expect(401);
    await invite({ email: 'not-an-email' }).expect(400);
  });
});
