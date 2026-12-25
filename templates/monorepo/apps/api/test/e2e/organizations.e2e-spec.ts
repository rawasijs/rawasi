import type { INestApplication } from '@nestjs/common';
import { PrismaClient } from '../../src/generated/prisma';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ENV, loadEnv } from '../../src/config/env';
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

type Organization = {
  id: string;
  name: string;
  crNumber: string | null;
  vatNumber: string | null;
  isActive: boolean;
  membersCount: number;
};
type Me = {
  organizations: { id: string; name: string; role: { isOwner: boolean }; permissions: string[] }[];
};
type Page<T> = { data: T[]; meta: { total: number } };

/**
 * Organizations: the one a request acts in, a person's own (signing up, making one, leaving one),
 * and every organization for the people who run the app. This app signs people up (`SIGN_UP=open`).
 */
describe('organizations', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let seed: Awaited<ReturnType<typeof resetDatabase>>;
  let admin: string;
  let viewer: string;
  let other: string;
  const http = () => request(app.getHttpServer());
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  beforeAll(async () => {
    process.env.SIGN_UP = 'open';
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

  describe('the one a request acts in', () => {
    it('needs the header, a membership, and answers for the organization sent', async () => {
      expect(
        code(await http().get('/api/v1/organization').set(bearer(viewer, null)).expect(400)),
      ).toBe('ORGANIZATION_REQUIRED');
      expect(code(await http().get('/api/v1/organization').set(bearer(other)).expect(403))).toBe(
        'ORGANIZATION_NOT_MEMBER',
      );
      const mine = (await http().get('/api/v1/organization').set(bearer(viewer)).expect(200))
        .body as Organization;
      expect(mine).toMatchObject({ id: TEST_ORGANIZATION_ID, name: 'Test Org', membersCount: 3 });
      const theirs = (
        await http().get('/api/v1/organization').set(bearer(other, seed.other.id)).expect(200)
      ).body as Organization;
      expect(theirs.name).toBe('Other Org');
    });

    it('changes its details, its numbers as people type them', async () => {
      await http()
        .patch('/api/v1/organization')
        .set(bearer(viewer))
        .send({ name: 'Mine' })
        .expect(403);
      const changed = (
        await http()
          .patch('/api/v1/organization')
          .set(bearer(admin))
          .send({ name: 'مؤسسة الاختبار', crNumber: '١٠١٠١٢٣٤٥٦', vatNumber: '310 1234 5670 0003' })
          .expect(200)
      ).body as Organization;
      expect(changed).toMatchObject({
        name: 'مؤسسة الاختبار',
        crNumber: '1010123456',
        vatNumber: '310123456700003',
      });
      const bad = await http()
        .patch('/api/v1/organization')
        .set(bearer(admin))
        .send({ vatNumber: '123', crNumber: '12' })
        .expect(400);
      expect((bad.body as ErrorBody).errors.map((e) => e.field)).toEqual(
        expect.arrayContaining(['vatNumber', 'crNumber']),
      );
      const emptied = await http()
        .patch('/api/v1/organization')
        .set(bearer(admin))
        .send({ name: null, locale: null })
        .expect(400);
      expect((emptied.body as ErrorBody).errors.map((e) => e.field)).toEqual(
        expect.arrayContaining(['name', 'locale']),
      );
      await http()
        .patch('/api/v1/organization')
        .set(bearer(admin))
        .send({ crNumber: null })
        .expect(200);
    });
  });

  describe('a person’s own', () => {
    it('signs up: an account and an organization of which they are the owner, signed in', async () => {
      expect((await http().get('/api/v1/auth/sign-up').expect(200)).body).toEqual({ open: true });
      const res = await http()
        .post('/api/v1/auth/sign-up')
        .send({
          email: ' Noura@Example.com ',
          name: 'نورة',
          password: PASSWORD,
          organizationName: 'نورة للتجارة',
          mobile: '0551112233',
        })
        .expect(201);
      const session = res.body as { accessToken: string; user: Me };
      expect(session.user.organizations).toHaveLength(1);
      expect(session.user.organizations[0]).toMatchObject({
        name: 'نورة للتجارة',
        role: { isOwner: true },
      });
      const orgId = session.user.organizations[0]!.id;
      const roles = (
        await http().get('/api/v1/roles').set(bearer(session.accessToken, orgId)).expect(200)
      ).body as Page<{ name: string }>;
      // The owners first, then by name.
      expect(roles.data.map((r) => r.name)).toEqual(['المالك', 'العضو', 'المدير']);
      // Their organization only: the test organization stays closed to them.
      await http().get('/api/v1/members').set(bearer(session.accessToken)).expect(403);
      expect(
        code(
          await http()
            .post('/api/v1/auth/sign-up')
            .send({
              email: 'noura@example.com',
              name: 'N2',
              password: PASSWORD,
              organizationName: 'Again',
            })
            .expect(409),
        ),
      ).toBe('USER_EMAIL_TAKEN');
      await http().post('/api/v1/auth/sign-up').send({ email: 'x@example.com' }).expect(400);
    });

    it('refuses signing up while it is closed', async () => {
      const closed = await createTestApp((b) =>
        b.overrideProvider(ENV).useValue(loadEnv({ ...process.env, SIGN_UP: 'closed' })),
      );
      try {
        expect(
          (await request(closed.getHttpServer()).get('/api/v1/auth/sign-up').expect(200)).body,
        ).toEqual({ open: false });
        const res = await request(closed.getHttpServer())
          .post('/api/v1/auth/sign-up')
          .send({
            email: 'z@example.com',
            name: 'Zed',
            password: PASSWORD,
            organizationName: 'Zed Co',
          })
          .expect(403);
        expect(code(res)).toBe('SIGN_UP_CLOSED');
        const token = await tokenFor(closed, prisma, 'viewer@example.com');
        expect(
          code(
            await request(closed.getHttpServer())
              .post('/api/v1/organizations')
              .set(bearer(token, null))
              .send({ name: 'My own' })
              .expect(403),
          ),
        ).toBe('SIGN_UP_CLOSED');
      } finally {
        await closed.close();
      }
    });

    it('makes another organization of one’s own, and it shows in who I am', async () => {
      const made = (
        await http()
          .post('/api/v1/organizations')
          .set(bearer(viewer, null))
          .send({ name: 'Side Co', locale: 'en' })
          .expect(201)
      ).body as { id: string; role: { name: string; isOwner: boolean } };
      expect(made.role).toEqual(expect.objectContaining({ name: 'Owner', isOwner: true }));
      const me = (await http().get('/api/v1/auth/me').set(bearer(viewer)).expect(200)).body as Me;
      // The one joined first leads.
      expect(me.organizations.map((o) => o.id)).toEqual([TEST_ORGANIZATION_ID, made.id]);
      expect(me.organizations[1]!.permissions).toContain('members:create');
      expect(me.organizations[0]!.permissions).not.toContain('members:create');
      await http().get('/api/v1/members').set(bearer(viewer, made.id)).expect(200);
    });

    it('leaves an organization, but its last owner stays', async () => {
      expect(
        code(
          await http()
            .delete(`/api/v1/organizations/${TEST_ORGANIZATION_ID}/membership`)
            .set(bearer(admin))
            .expect(409),
        ),
      ).toBe('ORGANIZATION_LAST_OWNER');
      await addPerson(prisma, 'leaver@example.com', { roleId: seed.roles.member.id });
      const leaver = await tokenFor(app, prisma, 'leaver@example.com');
      await http()
        .delete(`/api/v1/organizations/${TEST_ORGANIZATION_ID}/membership`)
        .set(bearer(leaver))
        .expect(204);
      await http()
        .delete(`/api/v1/organizations/${TEST_ORGANIZATION_ID}/membership`)
        .set(bearer(leaver))
        .expect(404);
      expect(code(await http().get('/api/v1/organization').set(bearer(leaver)).expect(403))).toBe(
        'ORGANIZATION_NOT_MEMBER',
      );
    });
  });

  describe('for the people who run the app', () => {
    it('lists every organization to the staff, and to nobody else', async () => {
      const all = (
        await http().get('/api/v1/platform/organizations').set(bearer(viewer)).expect(200)
      ).body as Page<Organization & { owners: { email: string }[] }>;
      expect(all.data.find((o) => o.id === seed.other.id)!.owners).toEqual([
        expect.objectContaining({ email: 'other@example.com' }),
      ]);
      const found = (
        await http()
          .get('/api/v1/platform/organizations?search=other')
          .set(bearer(viewer))
          .expect(200)
      ).body as Page<Organization>;
      expect(found.data.map((o) => o.name)).toEqual(['Other Org']);
      expect(JSON.stringify([all, found])).not.toMatch(/(?:search|sound)Text/);
      await http().get('/api/v1/platform/organizations').set(bearer(other)).expect(403);
      await http()
        .post('/api/v1/platform/organizations')
        .set(bearer(viewer))
        .send({ name: 'X Co', ownerEmail: 'x@example.com' })
        .expect(403);
    });

    it('takes on an organization: its owner added, or invited by email', async () => {
      const withAccount = (
        await http()
          .post('/api/v1/platform/organizations')
          .set(bearer(admin))
          .send({ name: 'Other’s second', ownerEmail: 'Other@Example.com' })
          .expect(201)
      ).body as Organization & { owners: { email: string }[] };
      expect(withAccount.owners).toEqual([expect.objectContaining({ email: 'other@example.com' })]);

      const invited = (
        await http()
          .post('/api/v1/platform/organizations')
          .set(bearer(admin))
          .send({ name: 'New Customer', ownerEmail: 'boss@example.com' })
          .expect(201)
      ).body as Organization & { owners: unknown[] };
      expect(invited.owners).toEqual([]);
      const email = (await sent(app)).emails.at(-1)!;
      expect(email.to).toBe('boss@example.com');
      const token = /\/invite#(\S+)/.exec(email.text)![1]!;
      await http()
        .post('/api/v1/invitations/accept')
        .send({ token, name: 'The Boss', password: PASSWORD })
        .expect(201);
      const boss = (await signIn(app, 'boss@example.com')).accessToken;
      const me = (await http().get('/api/v1/auth/me').set(bearer(boss)).expect(200)).body as Me;
      expect(me.organizations).toHaveLength(1);
      expect(me.organizations[0]).toMatchObject({ id: invited.id, role: { isOwner: true } });
    });

    it('suspends an organization: its members are kept out at once; the staff still reach it', async () => {
      await http()
        .patch(`/api/v1/platform/organizations/${seed.other.id}`)
        .set(bearer(viewer))
        .send({ isActive: false })
        .expect(403);
      await http()
        .patch(`/api/v1/platform/organizations/${seed.other.id}`)
        .set(bearer(admin))
        .send({ isActive: false })
        .expect(200);
      expect(
        code(await http().get('/api/v1/members').set(bearer(other, seed.other.id)).expect(403)),
      ).toBe('ORGANIZATION_SUSPENDED');
      await http().get('/api/v1/members').set(bearer(admin, seed.other.id)).expect(200);
      await http()
        .patch(`/api/v1/platform/organizations/${seed.other.id}`)
        .set(bearer(admin))
        .send({ isActive: true })
        .expect(200);
      await http().get('/api/v1/members').set(bearer(other, seed.other.id)).expect(200);
      for (const body of [{ isActive: null }, { name: null }])
        await http()
          .patch(`/api/v1/platform/organizations/${seed.other.id}`)
          .set(bearer(admin))
          .send(body)
          .expect(400);
      await http()
        .patch('/api/v1/platform/organizations/00000000-0000-4000-8000-000000000000')
        .set(bearer(admin))
        .send({ isActive: true })
        .expect(404);
    });

    it('lets an administrator act in any organization, and tells them when there is none', async () => {
      await http().get('/api/v1/members').set(bearer(admin, seed.other.id)).expect(200);
      expect(
        code(
          await http()
            .get('/api/v1/members')
            .set(bearer(admin, '00000000-0000-4000-8000-000000000000'))
            .expect(404),
        ),
      ).toBe('ORGANIZATION_NOT_FOUND');
      expect(
        code(
          await http()
            .get('/api/v1/members')
            .set(bearer(viewer, '00000000-0000-4000-8000-000000000000'))
            .expect(403),
        ),
      ).toBe('ORGANIZATION_NOT_MEMBER');
    });
  });
});
