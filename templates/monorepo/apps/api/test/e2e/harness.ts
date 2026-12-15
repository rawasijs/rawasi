import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { PrismaClient } from '../../src/generated/prisma';
import { hashPassword } from '@rawasi/server';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/bootstrap';
import { PERMISSION_KEYS } from '../../src/common/permissions';
import { ENV, type Env } from '../../src/config/env';

export const PASSWORD = 'correct-horse-battery';

/** The real app with the real pipeline (prefix, validation, error filter, guards). */
export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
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

export async function signIn(app: INestApplication<App>, email: string) {
  const res = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password: PASSWORD })
    .expect(200);
  return res.body as { accessToken: string; refreshToken: string };
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });

export interface ErrorBody {
  statusCode: number;
  errors: { code: string; field?: string }[];
}
