import { randomUUID } from 'node:crypto';
import type { INestApplication, Type } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { PrismaClient } from '../../src/generated/prisma';
import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';
import { defaultOrganizationRoles, ORGANIZATION_ROLE_NAMES } from '@rawasi/nest-organizations';
import type { EmailMessage, LogSender, SmsMessage } from '@rawasi/notify';
import { hashPassword } from '@rawasi/server';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { ORGANIZATION_KEYS, PERMISSION_KEYS, PLATFORM_KEYS } from '../../src/common/permissions';
import { ENV, type Env } from '../../src/config/env';
import { AccessTokens } from '../../src/modules/auth/access-tokens';
import { EMAIL_SENDER, SMS_SENDER } from '../../src/notify/notify.module';

export const PASSWORD = 'correct-horse-battery';

/** The organization the tests act in (`bearer()` sends it), and another one, for isolation. */
export const TEST_ORGANIZATION_ID = '00000000-0000-4000-8000-0000000000a1';
export const OTHER_ORGANIZATION_ID = '00000000-0000-4000-8000-0000000000a2';

/**
 * The real app with the real pipeline (prefix, validation, error filter, guards). `override`
 * puts a stand-in in place of what leaves the app (the payment gateway); `modules` adds a test's
 * own routes.
 */
export async function createTestApp(
  override: (builder: TestingModuleBuilder) => TestingModuleBuilder = (b) => b,
  modules: Type[] = [],
): Promise<INestApplication<App>> {
  const moduleRef = await override(
    Test.createTestingModule({ imports: [AppModule, ...modules] }),
  ).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({
    logger: false,
    rawBody: true,
  });
  configureApp(app, app.get<Env>(ENV));
  await app.init();
  return app;
}

/** An organization with the roles every one starts with (named in English here). */
export async function makeOrganization(prisma: PrismaClient, id: string, name: string) {
  const [owner, manager, member] = defaultOrganizationRoles(ORGANIZATION_KEYS, {
    names: ORGANIZATION_ROLE_NAMES.en,
  });
  await prisma.organization.create({ data: { id, name } });
  const role = (r: typeof owner) =>
    prisma.organizationRole.create({
      data: {
        organizationId: id,
        name: r!.name,
        permissions: r!.permissions,
        isOwner: r!.isOwner,
        isDefault: r!.isDefault,
      },
    });
  return {
    id,
    roles: { owner: await role(owner), manager: await role(manager), member: await role(member) },
  };
}

/** One more organization (a new id), for a test that needs its own. */
export const addOrganization = (prisma: PrismaClient, name: string) =>
  makeOrganization(prisma, randomUUID(), name);

/**
 * A clean database (every table emptied) with two organizations and four people: `admin` (the
 * app's administrator, and the test organization's owner), `viewer` (a member there, with the
 * `view` keys; and on the app's staff, seeing the platform's pages), `inactive` (a member,
 * deactivated) and `other` (the other organization's owner).
 */
export async function resetDatabase(prisma: PrismaClient) {
  // Every table the migrations made, so a new module's table starts empty too.
  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.name}"`).join(', ')} CASCADE`);
  const staffAdmin = await prisma.role.create({
    data: { name: 'Administrator', permissions: [...PERMISSION_KEYS] },
  });
  // The platform's `view` keys only: in an organization, its holder is just its member there.
  const staffViewer = await prisma.role.create({
    data: { name: 'Viewer', permissions: PLATFORM_KEYS.filter((k) => k.endsWith(':view')) },
  });
  const organization = await makeOrganization(prisma, TEST_ORGANIZATION_ID, 'Test Org');
  const other = await makeOrganization(prisma, OTHER_ORGANIZATION_ID, 'Other Org');
  const passwordHash = await hashPassword(PASSWORD);
  const mk = async (
    email: string,
    roleId: string,
    more: { isActive?: boolean; isAdmin?: boolean; staffRoleId?: string } = {},
  ) => {
    const user = await prisma.user.create({
      data: {
        email,
        name: email.split('@')[0]!,
        passwordHash,
        isActive: more.isActive ?? true,
        isAdmin: more.isAdmin ?? false,
        roleId: more.staffRoleId ?? null,
      },
    });
    const role = await prisma.organizationRole.findUniqueOrThrow({ where: { id: roleId } });
    await prisma.membership.create({
      data: { organizationId: role.organizationId, userId: user.id, roleId },
    });
    return user;
  };
  return {
    organization,
    other,
    /** The test organization's roles (`viewer`: its member role, the default). */
    roles: { ...organization.roles, viewer: organization.roles.member },
    staffRoles: { admin: staffAdmin, viewer: staffViewer },
    users: {
      admin: await mk('admin@example.com', organization.roles.owner.id, {
        isAdmin: true,
        staffRoleId: staffAdmin.id,
      }),
      viewer: await mk('viewer@example.com', organization.roles.member.id, {
        staffRoleId: staffViewer.id,
      }),
      inactive: await mk('inactive@example.com', organization.roles.member.id, { isActive: false }),
      other: await mk('other@example.com', other.roles.owner.id),
    },
  };
}

export async function signIn(app: INestApplication<App>, email: string, device?: string) {
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD, device })
    .expect(200);
  return res.body as { accessToken: string; refreshToken: string };
}

/**
 * An access token for a new session, without the sign-in route and its rate limit (ten a minute
 * from one address): for tests about something else than signing in.
 */
export async function tokenFor(app: INestApplication<App>, prisma: PrismaClient, email: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  const now = new Date();
  const session = await prisma.session.create({
    data: {
      id: randomUUID(),
      userId: user.id,
      createdAt: now,
      lastUsedAt: now,
      expiresAt: new Date(now.getTime() + 86_400_000),
    },
  });
  return app.get(AccessTokens, { strict: false }).sign(user.id, session.id);
}

/**
 * One more person (password `PASSWORD`): a member with `roleId` (a role of an organization;
 * null for none), and `staffRoleId` for one of the app's staff.
 */
export async function addPerson(
  prisma: PrismaClient,
  email: string,
  roleId: string | null,
  more: { mobile?: string; staffRoleId?: string } = {},
) {
  const user = await prisma.user.create({
    data: {
      email,
      name: email.split('@')[0]!,
      passwordHash: await hashPassword(PASSWORD),
      roleId: more.staffRoleId ?? null,
      ...(more.mobile ? { mobile: more.mobile } : {}),
    },
  });
  if (roleId) {
    const role = await prisma.organizationRole.findUniqueOrThrow({ where: { id: roleId } });
    await prisma.membership.create({
      data: { organizationId: role.organizationId, userId: user.id, roleId },
    });
  }
  return user;
}

/** What the app sent (kept in memory in tests), once its background jobs have run. */
export async function sent(app: INestApplication<App>) {
  await app.get<InlineJobQueue>(JOB_QUEUE).drain();
  return {
    emails: app.get<LogSender>(EMAIL_SENDER).sent as EmailMessage[],
    sms: app.get<LogSender>(SMS_SENDER).sent as SmsMessage[],
  };
}

/**
 * A request's headers: the token, and the organization it acts in (the test organization unless
 * given; null for none). Routes that act in no organization ignore the header.
 */
export const bearer = (token: string, organizationId: string | null = TEST_ORGANIZATION_ID) => ({
  authorization: `Bearer ${token}`,
  ...(organizationId ? { 'x-organization-id': organizationId } : {}),
});

export interface ErrorBody {
  statusCode: number;
  errors: { code: string; field?: string }[];
}

/** The first bytes of a PNG of this size: enough for the type and size checks (never drawn). */
export function pngOf(width: number, height: number, extra = 0): Buffer {
  const b = Buffer.alloc(33 + extra);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12, 'ascii');
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  b[24] = 8;
  b[25] = 6;
  return b;
}
