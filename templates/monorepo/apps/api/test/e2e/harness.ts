import { randomUUID } from 'node:crypto';
import type { INestApplication, Type } from '@nestjs/common';
import { Test, type TestingModuleBuilder } from '@nestjs/testing';
import type { PrismaClient } from '../../src/generated/prisma';
import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';
import type { EmailMessage, LogSender, SmsMessage } from '@rawasi/notify';
import { hashPassword } from '@rawasi/server';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { PERMISSION_KEYS } from '../../src/common/permissions';
import { ENV, type Env } from '../../src/config/env';
import { AccessTokens } from '../../src/modules/auth/access-tokens';
import { EMAIL_SENDER, SMS_SENDER } from '../../src/notify/notify.module';

export const PASSWORD = 'correct-horse-battery';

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

/** A clean database (every table emptied) with two roles and three people: an admin, a viewer and a deactivated one. */
export async function resetDatabase(prisma: PrismaClient) {
  // Every table the migrations made, so a new module's table starts empty too.
  const tables = await prisma.$queryRaw<{ name: string }[]>`
    SELECT tablename AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await prisma.$executeRawUnsafe(`TRUNCATE ${tables.map((t) => `"${t.name}"`).join(', ')} CASCADE`);
  const admin = await prisma.role.create({
    data: { name: 'Administrator', permissions: [...PERMISSION_KEYS] },
  });
  const viewer = await prisma.role.create({
    data: {
      name: 'Viewer',
      permissions: PERMISSION_KEYS.filter((k) => k.endsWith(':view')),
      isDefault: true,
    },
  });
  const passwordHash = await hashPassword(PASSWORD);
  const mk = (email: string, roleId: string, isActive = true) =>
    prisma.user.create({
      data: { email, name: email.split('@')[0]!, passwordHash, roleId, isActive },
    });
  return {
    roles: { admin, viewer },
    users: {
      admin: await mk('admin@example.com', admin.id),
      viewer: await mk('viewer@example.com', viewer.id),
      inactive: await mk('inactive@example.com', viewer.id, false),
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

/** One more person (password `PASSWORD`, the given role), for a test that changes their account. */
export async function addPerson(
  prisma: PrismaClient,
  email: string,
  roleId: string,
  more: { mobile?: string } = {},
) {
  return prisma.user.create({
    data: {
      email,
      name: email.split('@')[0]!,
      passwordHash: await hashPassword(PASSWORD),
      roleId,
      ...more,
    },
  });
}

/** What the app sent (kept in memory in tests), once its background jobs have run. */
export async function sent(app: INestApplication<App>) {
  await app.get<InlineJobQueue>(JOB_QUEUE).drain();
  return {
    emails: app.get<LogSender>(EMAIL_SENDER).sent as EmailMessage[],
    sms: app.get<LogSender>(SMS_SENDER).sent as SmsMessage[],
  };
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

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
