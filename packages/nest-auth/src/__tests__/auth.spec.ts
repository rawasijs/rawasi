import 'reflect-metadata';
import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildOpenApi, setupApp } from '@rawasi/nest-common';
import type { ApiErrorBody } from '@rawasi/shared';
import {
  CurrentPrincipal,
  Public,
  RequireAnyPermission,
  RequirePermissions,
  SkipPermissionCheck,
} from '../decorators';
import { AuthenticationGuard, PermissionsGuard } from '../guards';
import {
  ACCESS_TOKEN_VERIFIER,
  API_KEY_AUTHENTICATOR,
  API_KEY_PREFIX,
  PEOPLE_ONLY_PERMISSIONS,
  type AccessTokenVerifier,
  type ApiKeyAuthenticator,
} from '../ports';
import type { Principal } from '../principal';
import { routesWithoutPermission } from '../route-audit';

@Controller('things')
class ThingsController {
  // Open by design: the health check.
  @Get('health')
  @Public()
  health() {
    return { ok: true };
  }

  @Get('me')
  @SkipPermissionCheck()
  me(@CurrentPrincipal() p: Principal) {
    return { userId: p.userId };
  }

  @Get()
  @RequirePermissions('tasks:view')
  list() {
    return [];
  }

  @Get('report')
  @RequireAnyPermission('reports:view', 'tasks:view')
  report() {
    return { ok: true };
  }

  @Post('approve')
  @RequirePermissions('approvals:approve')
  approve() {
    return { ok: true };
  }

  @Get('forgotten')
  forgotten() {
    return { leaked: true };
  }
}

const verifier: AccessTokenVerifier = {
  verify: (token) =>
    (({
      'user-token': {
        type: 'user',
        id: 'u1',
        userId: 'u1',
        permissions: ['tasks:view', 'approvals:approve'],
      },
      'viewer-token': { type: 'user', id: 'u2', userId: 'u2', permissions: [] },
      'admin-token': { type: 'user', id: 'u3', userId: 'u3', isAdmin: true },
    })[token] as Principal | undefined) ?? null,
};

const apiKeys: ApiKeyAuthenticator = {
  authenticate: (key) =>
    Promise.resolve<Principal | null>(
      key === 'pk_good'
        ? {
            type: 'api-key',
            id: 'k1',
            userId: 'u1',
            permissions: ['tasks:view', 'approvals:approve'],
          }
        : null,
    ),
};

let app: INestApplication;
beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    controllers: [ThingsController],
    providers: [
      { provide: ACCESS_TOKEN_VERIFIER, useValue: verifier },
      { provide: API_KEY_AUTHENTICATOR, useValue: apiKeys },
      { provide: API_KEY_PREFIX, useValue: 'pk' },
      { provide: PEOPLE_ONLY_PERMISSIONS, useValue: ['approvals:approve'] },
      { provide: APP_GUARD, useClass: AuthenticationGuard },
      { provide: APP_GUARD, useClass: PermissionsGuard },
    ],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  setupApp(app);
  await app.init();
});
afterAll(() => app.close());

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const code = (res: request.Response) => (res.body as ApiErrorBody).errors[0]?.code;

describe('AuthenticationGuard', () => {
  it('lets a public route through without credentials', async () => {
    await request(server()).get('/api/things/health').expect(200);
  });
  it('answers 401 without or with a bad token', async () => {
    expect(code(await request(server()).get('/api/things').expect(401))).toBe('UNAUTHENTICATED');
    await request(server()).get('/api/things').set('authorization', 'Bearer nope').expect(401);
    await request(server()).get('/api/things').set('x-api-key', 'pk_bad').expect(401);
  });
  it('accepts an API key in x-api-key or as a bearer with its prefix', async () => {
    await request(server()).get('/api/things').set('x-api-key', 'pk_good').expect(200);
    await request(server()).get('/api/things').set('authorization', 'Bearer pk_good').expect(200);
  });
});

describe('PermissionsGuard', () => {
  it('allows a holder and refuses others with the keys needed', async () => {
    await request(server())
      .get('/api/things')
      .set('authorization', 'Bearer user-token')
      .expect(200);
    const res = await request(server())
      .get('/api/things')
      .set('authorization', 'Bearer viewer-token')
      .expect(403);
    expect((res.body as ApiErrorBody).errors[0]).toMatchObject({
      code: 'FORBIDDEN',
      meta: { required: ['tasks:view'] },
    });
  });
  it('supports any-of', async () => {
    await request(server())
      .get('/api/things/report')
      .set('authorization', 'Bearer user-token')
      .expect(200);
  });
  it('lets an admin do everything', async () => {
    await request(server())
      .post('/api/things/approve')
      .set('authorization', 'Bearer admin-token')
      .expect(201);
  });
  it('refuses an API key on a people-only permission even if it holds it', async () => {
    await request(server())
      .post('/api/things/approve')
      .set('authorization', 'Bearer user-token')
      .expect(201);
    expect(
      code(
        await request(server()).post('/api/things/approve').set('x-api-key', 'pk_good').expect(403),
      ),
    ).toBe('API_KEY_NOT_ALLOWED');
  });
  it('keeps a person’s own routes from API keys', async () => {
    expect(
      (
        await request(server())
          .get('/api/things/me')
          .set('authorization', 'Bearer viewer-token')
          .expect(200)
      ).body,
    ).toEqual({ userId: 'u2' });
    expect(
      code(await request(server()).get('/api/things/me').set('x-api-key', 'pk_good').expect(403)),
    ).toBe('API_KEY_NOT_ALLOWED');
  });
  it('fails closed on a route that names no permission, even for an admin', async () => {
    await request(server())
      .get('/api/things/forgotten')
      .set('authorization', 'Bearer admin-token')
      .expect(403);
  });
});

describe('route audit and docs', () => {
  it('finds the route that names no permission', () => {
    expect(routesWithoutPermission(app)).toEqual([
      {
        controller: 'ThingsController',
        handler: 'forgotten',
        method: 'GET',
        path: '/things/forgotten',
      },
    ]);
  });
  it('documents permissions and person-only routes in OpenAPI', () => {
    const doc = buildOpenApi(app, { title: 't' });
    expect(doc.paths['/api/things']?.get).toMatchObject({
      'x-permissions': { all: ['tasks:view'] },
    });
    expect(doc.paths['/api/things/me']?.get).toMatchObject({ 'x-person-only': true });
  });
  it('refuses a malformed permission key at startup', () => {
    expect(() => RequirePermissions('Task.Create')).toThrow(/resource:action/);
  });
});
