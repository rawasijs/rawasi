import 'reflect-metadata';
import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { setupApp } from '@rawasi/nest-common';
import {
  ACCESS_TOKEN_VERIFIER,
  API_KEY_AUTHENTICATOR,
  AuthenticationGuard,
  PermissionsGuard,
  RequireAnyPermission,
  RequirePermissions,
  type Principal,
} from '@rawasi/nest-auth';
import type { ApiErrorBody } from '@rawasi/shared';
import {
  ActiveOrganization,
  currentOrganization,
  OrganizationId,
  type OrganizationAccessRecord,
  type OrganizationContext,
  type OrganizationResolver,
} from '../access';
import { documentOrganizationHeader } from '../openapi';
import { OrganizationAccessModule } from '../organization-access.module';

const ORG_A = '11111111-1111-4111-8111-111111111111';
const ORG_B = '22222222-2222-4222-8222-222222222222'; // suspended
const NOWHERE = '33333333-3333-4333-8333-333333333333';
const ORGANIZATION_KEYS = ['invoices:view', 'invoices:create', 'invoices:export'];

/** organization id → { active, members: userId → membership } */
const ORGS: Record<
  string,
  { active: boolean; members: Record<string, NonNullable<OrganizationAccessRecord['member']>> }
> = {
  [ORG_A]: {
    active: true,
    members: {
      'u-owner': { roleId: 'r-owner', isOwner: true, permissions: [] },
      // A platform key stored on a role in an organization counts for nothing.
      'u-clerk': {
        roleId: 'r-clerk',
        isOwner: false,
        permissions: ['invoices:view', 'organizations:manage'],
      },
    },
  },
  [ORG_B]: {
    active: false,
    members: { 'u-clerk': { roleId: 'r-b', isOwner: false, permissions: ['invoices:view'] } },
  },
};

class MemoryResolver implements OrganizationResolver {
  resolve = vi.fn((userId: string, organizationId: string): Promise<OrganizationAccessRecord> => {
    const org = ORGS[organizationId];
    return Promise.resolve({
      organization: org ? { id: organizationId, active: org.active } : null,
      member: org?.members[userId] ?? null,
    });
  });
}
const resolver = new MemoryResolver();

const user = (userId: string, extra: Partial<Principal> = {}): Principal => ({
  type: 'user',
  id: userId,
  userId,
  permissions: [],
  ...extra,
});
const PRINCIPALS: Record<string, Principal> = {
  owner: user('u-owner'),
  clerk: user('u-clerk'),
  outsider: user('u-out'),
  admin: user('u-admin', { isAdmin: true }),
  // The people who run the app: a platform role holding an organization key counts everywhere.
  support: user('u-support', { permissions: ['invoices:view'] }),
  staff: user('u-staff', { permissions: ['organizations:manage'] }),
};

/** API keys by their raw value; each test sets the ones it uses. */
const KEYS: Record<string, Principal> = {};

@Controller('invoices')
class InvoicesController {
  @Get()
  @RequirePermissions('invoices:view')
  list(@ActiveOrganization() organization: OrganizationContext) {
    return { organization, fromContext: currentOrganization()?.id ?? null };
  }

  @Post()
  @RequirePermissions('invoices:create')
  create(@OrganizationId() organizationId: string) {
    return { organizationId };
  }

  @Get('either')
  @RequireAnyPermission('invoices:create', 'invoices:export')
  either(@OrganizationId() organizationId: string) {
    return { organizationId };
  }
}

@Controller('platform')
class PlatformController {
  @Get('organizations')
  @RequirePermissions('organizations:manage')
  organizations() {
    return { ok: true };
  }

  @Get('mistake')
  @RequirePermissions('organizations:manage')
  mistake(@OrganizationId() organizationId: string) {
    return { organizationId };
  }
}

let app: INestApplication;
beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [OrganizationAccessModule.forRoot({ organizationKeys: ORGANIZATION_KEYS, resolver })],
    controllers: [InvoicesController, PlatformController],
    providers: [
      {
        provide: ACCESS_TOKEN_VERIFIER,
        useValue: {
          verify: (t: string) => (PRINCIPALS[t] ? structuredClone(PRINCIPALS[t]) : null),
        },
      },
      {
        provide: API_KEY_AUTHENTICATOR,
        useValue: {
          authenticate: (raw: string) => (KEYS[raw] ? structuredClone(KEYS[raw]) : null),
        },
      },
      { provide: APP_GUARD, useClass: AuthenticationGuard },
      { provide: APP_GUARD, useClass: PermissionsGuard },
    ],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  setupApp(app);
  await app.init();
});
afterAll(() => app.close());
beforeEach(() => resolver.resolve.mockClear());

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const as = (who: string, organization?: string) => ({
  authorization: `Bearer ${who}`,
  ...(organization ? { 'x-organization-id': organization } : {}),
});
const code = (r: request.Response) => (r.body as ApiErrorBody).errors[0]?.code;
const get = (path: string, who: string, organization?: string) =>
  request(server()).get(`/api${path}`).set(as(who, organization));

describe('a route that names an organization key', () => {
  it('needs the organization header', async () => {
    const r = await get('/invoices', 'clerk').expect(400);
    expect(code(r)).toBe('ORGANIZATION_REQUIRED');
    expect(resolver.resolve).not.toHaveBeenCalled();
  });

  it('gives a member what their role holds there, and nothing of the platform', async () => {
    const r = await get('/invoices', 'clerk', ORG_A).expect(200);
    expect(r.body).toEqual({
      organization: {
        id: ORG_A,
        roleId: 'r-clerk',
        isOwner: false,
        permissions: ['invoices:view'],
      },
      fromContext: ORG_A,
    });
    expect(resolver.resolve).toHaveBeenCalledWith('u-clerk', ORG_A);
  });

  it('refuses a member what their role does not hold', async () => {
    const r = await request(server()).post('/api/invoices').set(as('clerk', ORG_A)).expect(403);
    expect(code(r)).toBe('FORBIDDEN');
  });

  it('gives an owner every organization key', async () => {
    const r = await get('/invoices', 'owner', ORG_A).expect(200);
    expect((r.body as { organization: OrganizationContext }).organization).toMatchObject({
      isOwner: true,
      permissions: ORGANIZATION_KEYS,
    });
    await request(server())
      .post('/api/invoices')
      .set(as('owner', ORG_A))
      .expect(201)
      .expect({ organizationId: ORG_A });
  });

  it('checks either key with RequireAnyPermission', async () => {
    await get('/invoices/either', 'owner', ORG_A).expect(200);
    expect(code(await get('/invoices/either', 'clerk', ORG_A).expect(403))).toBe('FORBIDDEN');
  });

  it('tells someone who is not a member so, whether or not the organization exists', async () => {
    expect(code(await get('/invoices', 'outsider', ORG_A).expect(403))).toBe(
      'ORGANIZATION_NOT_MEMBER',
    );
    expect(code(await get('/invoices', 'clerk', NOWHERE).expect(403))).toBe(
      'ORGANIZATION_NOT_MEMBER',
    );
  });

  it('never asks the resolver about an id that is not one', async () => {
    expect(code(await get('/invoices', 'clerk', 'not-an-id').expect(403))).toBe(
      'ORGANIZATION_NOT_MEMBER',
    );
    expect(resolver.resolve).not.toHaveBeenCalled();
  });

  it('keeps the members of a suspended organization out', async () => {
    expect(code(await get('/invoices', 'clerk', ORG_B).expect(403))).toBe('ORGANIZATION_SUSPENDED');
  });
});

describe('the people who run the app', () => {
  it('let an admin act in any organization, as no member', async () => {
    const r = await get('/invoices', 'admin', ORG_A).expect(200);
    expect((r.body as { organization: OrganizationContext }).organization).toEqual({
      id: ORG_A,
      roleId: null,
      isOwner: false,
      permissions: ORGANIZATION_KEYS,
    });
    await get('/invoices', 'admin', ORG_B).expect(200);
  });

  it('tell an admin when there is no such organization', async () => {
    expect(code(await get('/invoices', 'admin', NOWHERE).expect(404))).toBe(
      'ORGANIZATION_NOT_FOUND',
    );
  });

  it('give a platform role’s organization keys in every organization, and only those', async () => {
    const r = await get('/invoices', 'support', ORG_A).expect(200);
    expect((r.body as { organization: OrganizationContext }).organization).toEqual({
      id: ORG_A,
      roleId: null,
      isOwner: false,
      permissions: ['invoices:view'],
    });
    await get('/invoices', 'support', ORG_B).expect(200);
    const refused = await request(server()).post('/api/invoices').set(as('support', ORG_A));
    expect(refused.status).toBe(403);
    expect(code(refused)).toBe('FORBIDDEN');
  });

  it('need no organization on a platform route, and the header changes nothing', async () => {
    await get('/platform/organizations', 'staff').expect(200);
    await get('/platform/organizations', 'staff', 'anything').expect(200);
    await get('/platform/organizations', 'admin').expect(200);
    expect(resolver.resolve).not.toHaveBeenCalled();
  });

  it('are the only ones holding platform keys: a role in an organization never gives one', async () => {
    expect(code(await get('/platform/organizations', 'clerk', ORG_A).expect(403))).toBe(
      'FORBIDDEN',
    );
  });

  it('do not reach a platform staff role without organization keys into an organization', async () => {
    expect(code(await get('/invoices', 'staff', ORG_A).expect(403))).toBe(
      'ORGANIZATION_NOT_MEMBER',
    );
  });
});

describe('API keys', () => {
  const key = (permissions: string[], organizationId?: string): Principal => ({
    type: 'api-key',
    id: 'k1',
    userId: 'u-clerk',
    permissions,
    ...(organizationId ? { claims: { organizationId } } : {}),
  });
  const withKey = (method: 'get' | 'post', path: string, raw: string, organization?: string) =>
    request(server())
      [method](`/api${path}`)
      .set({
        'x-api-key': raw,
        ...(organization ? { 'x-organization-id': organization } : {}),
      });

  it('act in the organization they were made in, as far as their maker may', async () => {
    KEYS['key-a'] = key(['invoices:view', 'invoices:create'], ORG_A);
    const r = await withKey('get', '/invoices', 'key-a').expect(200);
    expect((r.body as { organization: OrganizationContext }).organization.permissions).toEqual([
      'invoices:view',
    ]);
    // Given invoices:create, but its maker does not hold it there.
    expect(code(await withKey('post', '/invoices', 'key-a').expect(403))).toBe('FORBIDDEN');
  });

  it('never act in another organization', async () => {
    KEYS['key-a'] = key(['invoices:view'], ORG_A);
    expect(code(await withKey('get', '/invoices', 'key-a', ORG_B).expect(403))).toBe(
      'ORGANIZATION_NOT_MEMBER',
    );
    await withKey('get', '/invoices', 'key-a', ORG_A).expect(200);
  });

  it('without an organization of their own take the header, never more than they were given', async () => {
    KEYS['key-free'] = key([]);
    expect(code(await withKey('get', '/invoices', 'key-free').expect(400))).toBe(
      'ORGANIZATION_REQUIRED',
    );
    expect(code(await withKey('get', '/invoices', 'key-free', ORG_A).expect(403))).toBe(
      'FORBIDDEN',
    );
  });

  it('are never the people who run the app', async () => {
    KEYS['key-wide'] = { ...key(['invoices:view']), userId: 'u-support' };
    expect(code(await withKey('get', '/invoices', 'key-wide', ORG_A).expect(403))).toBe(
      'ORGANIZATION_NOT_MEMBER',
    );
  });
});

describe('a mistake in the code', () => {
  it('answers 500 for the organization on a route that names no organization key', async () => {
    expect(code(await get('/platform/mistake', 'staff', ORG_A).expect(500))).toBe('INTERNAL_ERROR');
  });
});

describe('documentOrganizationHeader', () => {
  it('asks for the organization header on the routes that act in one, and only there', () => {
    const doc = documentOrganizationHeader(
      SwaggerModule.createDocument(
        app,
        new DocumentBuilder()
          .addBearerAuth(undefined, 'access-token')
          .addApiKey({ type: 'apiKey', in: 'header', name: 'x-api-key' }, 'api-key')
          .build(),
      ),
      ORGANIZATION_KEYS,
    );
    expect(doc.components?.securitySchemes?.organization).toMatchObject({
      type: 'apiKey',
      in: 'header',
      name: 'x-organization-id',
    });
    expect(doc.paths['/api/invoices']?.get?.security).toEqual([
      { 'access-token': [], organization: [] },
      { 'api-key': [], organization: [] },
    ]);
    expect(doc.paths['/api/invoices/either']?.get?.security).toContainEqual({
      'access-token': [],
      organization: [],
    });
    expect(doc.paths['/api/platform/organizations']?.get?.security).toEqual([
      { 'access-token': [] },
      { 'api-key': [] },
    ]);
  });
});
