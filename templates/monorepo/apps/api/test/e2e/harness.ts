// rawasi:feature accounts
import { randomUUID } from 'node:crypto';
// rawasi:end accounts
import type { INestApplication, Type } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { PrismaClient } from '../../src/generated/prisma';
import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';
// rawasi:feature organizations
import { defaultOrganizationRoles, ORGANIZATION_ROLE_NAMES } from '@rawasi/nest-organizations';
// rawasi:end organizations
import type { EmailMessage, LogSender, SmsMessage } from '@rawasi/notify';
// rawasi:feature accounts
import { hashPassword } from '@rawasi/server';
import request from 'supertest';
// rawasi:end accounts
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
// rawasi:feature accounts
import { PERMISSION_KEYS, PLATFORM_KEYS } from '../../src/common/permissions';
// rawasi:end accounts
// rawasi:feature organizations
import { forMember, ORGANIZATION_KEYS } from '../../src/common/permissions';
// rawasi:end organizations
import { ENV, type Env } from '../../src/config/env';
import { engine } from '../../src/database/engine';
// rawasi:feature accounts
import { AccessTokens } from '../../src/modules/auth/access-tokens';
// rawasi:end accounts
import { EMAIL_SENDER, SMS_SENDER } from '../../src/notify/notify.module';
// rawasi:feature accounts

export const PASSWORD = 'correct-horse-battery';
// rawasi:end accounts
// rawasi:feature organizations

/** The organization the tests act in (`bearer()` sends it), and another one, for isolation. */
export const TEST_ORGANIZATION_ID = '00000000-0000-4000-8000-0000000000a1';
export const OTHER_ORGANIZATION_ID = '00000000-0000-4000-8000-0000000000a2';
// rawasi:end organizations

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
// rawasi:feature organizations

/** An organization with the roles every one starts with (named in English here). */
export async function makeOrganization(prisma: PrismaClient, id: string, name: string) {
  const [owner, manager, member] = defaultOrganizationRoles(ORGANIZATION_KEYS, {
    memberKeys: forMember,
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
// rawasi:end organizations

/**
 * Empties every table the migrations made in the database DATABASE_URL names, so a new module's
 * table starts empty too.
 */
async function emptyTables(prisma: PrismaClient) {
  if (engine() === 'mysql') {
    const tables = await prisma.$queryRaw<{ name: string }[]>`
      SELECT table_name AS name FROM information_schema.tables
      WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
        AND table_name <> '_prisma_migrations'`;
    // One transaction, so one connection: the foreign keys are let go there and nowhere else.
    await prisma.$transaction([
      prisma.$executeRaw`SET FOREIGN_KEY_CHECKS = 0`,
      ...tables.map((t) => prisma.$executeRawUnsafe(`DELETE FROM \`${t.name}\``)),
      prisma.$executeRaw`SET FOREIGN_KEY_CHECKS = 1`,
    ]);
    return;
  }
  // The schema DATABASE_URL names: public unless `?schema=`.
  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name FROM pg_tables
    WHERE schemaname = current_schema() AND tablename <> '_prisma_migrations'`;
  if (tables.length > 0)
    await prisma.$executeRawUnsafe(
      `TRUNCATE ${tables.map((t) => `"${t.name}"`).join(', ')} CASCADE`,
    );
}

/**
 * A clean database: every table emptied.
 * rawasi:feature accounts
 * With four people: `admin` (the app's administrator), `viewer` (on the app's staff, with the
 * platform's `view` keys), `inactive` (deactivated) and `other` (no role).
 * rawasi:feature organizations
 * With two organizations: `admin` owns the test organization, `viewer` and `inactive` are
 * members there (the `view` keys), and `other` owns the other organization.
 * rawasi:end organizations
 * rawasi:end accounts
 */
export async function resetDatabase(prisma: PrismaClient) {
  await emptyTables(prisma);
  // rawasi:feature accounts
  const staffAdmin = await prisma.role.create({
    data: { name: 'Administrator', permissions: [...PERMISSION_KEYS] },
  });
  // The platform's `view` keys only (in an organization, its holder is just its member there).
  const staffViewer = await prisma.role.create({
    data: { name: 'Viewer', permissions: PLATFORM_KEYS.filter((k) => k.endsWith(':view')) },
  });
  // rawasi:feature organizations
  const organization = await makeOrganization(prisma, TEST_ORGANIZATION_ID, 'Test Org');
  const other = await makeOrganization(prisma, OTHER_ORGANIZATION_ID, 'Other Org');
  // rawasi:end organizations
  const passwordHash = await hashPassword(PASSWORD);
  const mk = async (
    email: string,
    more: {
      isActive?: boolean;
      isAdmin?: boolean;
      staffRoleId?: string;
      // rawasi:feature organizations
      roleId?: string;
      // rawasi:end organizations
    } = {},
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
    // rawasi:feature organizations
    if (more.roleId) await join(prisma, user.id, more.roleId);
    // rawasi:end organizations
    return user;
  };
  return {
    // rawasi:feature organizations
    organization,
    other,
    /** The test organization's roles (`viewer`: its member role, the default). */
    roles: { ...organization.roles, viewer: organization.roles.member },
    // rawasi:end organizations
    staffRoles: { admin: staffAdmin, viewer: staffViewer },
    users: {
      admin: await mk('admin@example.com', {
        isAdmin: true,
        staffRoleId: staffAdmin.id,
        // rawasi:feature organizations
        roleId: organization.roles.owner.id,
        // rawasi:end organizations
      }),
      viewer: await mk('viewer@example.com', {
        staffRoleId: staffViewer.id,
        // rawasi:feature organizations
        roleId: organization.roles.member.id,
        // rawasi:end organizations
      }),
      inactive: await mk('inactive@example.com', {
        isActive: false,
        // rawasi:feature organizations
        roleId: organization.roles.member.id,
        // rawasi:end organizations
      }),
      other: await mk('other@example.com', {
        // rawasi:feature organizations
        roleId: other.roles.owner.id,
        // rawasi:end organizations
      }),
    },
  };
  // rawasi:end accounts
}
// rawasi:feature organizations

/** Makes the person a member of the organization `roleId` belongs to, with that role. */
async function join(prisma: PrismaClient, userId: string, roleId: string) {
  const role = await prisma.organizationRole.findUniqueOrThrow({ where: { id: roleId } });
  await prisma.membership.create({
    data: { organizationId: role.organizationId, userId, roleId },
  });
}
// rawasi:end organizations
// rawasi:feature accounts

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
 * One more person (password `PASSWORD`): `staffRoleId` for one of the app's staff (with
 * organizations, `roleId` for a member: a role of an organization).
 */
export async function addPerson(
  prisma: PrismaClient,
  email: string,
  more: {
    mobile?: string;
    staffRoleId?: string;
    // rawasi:feature organizations
    roleId?: string;
    // rawasi:end organizations
  } = {},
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
  // rawasi:feature organizations
  if (more.roleId) await join(prisma, user.id, more.roleId);
  // rawasi:end organizations
  return user;
}
// rawasi:end accounts

/** What the app sent (kept in memory in tests), once its background jobs have run. */
export async function sent(app: INestApplication<App>) {
  await app.get<InlineJobQueue>(JOB_QUEUE).drain();
  return {
    emails: app.get<LogSender>(EMAIL_SENDER).sent as EmailMessage[],
    sms: app.get<LogSender>(SMS_SENDER).sent as SmsMessage[],
  };
}

// rawasi:feature accounts
/**
 * A request's headers: the token (with organizations, and the organization it acts in: the test
 * organization unless given, null for none; routes that act in none ignore it).
 */
export const bearer = (
  token: string,
  // rawasi:feature organizations
  organizationId: string | null = TEST_ORGANIZATION_ID,
  // rawasi:end organizations
) => ({
  authorization: `Bearer ${token}`,
  // rawasi:feature organizations
  ...(organizationId ? { 'x-organization-id': organizationId } : {}),
  // rawasi:end organizations
});
// rawasi:end accounts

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
