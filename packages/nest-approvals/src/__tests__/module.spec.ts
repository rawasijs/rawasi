import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ApprovalRequest } from '@rawasi/approvals';
import { setupApp } from '@rawasi/nest-common';
import {
  ACCESS_TOKEN_VERIFIER,
  AuthenticationGuard,
  PermissionsGuard,
  type Principal,
} from '@rawasi/nest-auth';
import type { ApiErrorBody } from '@rawasi/shared';
import { ApprovalsModule } from '../approvals.module';
import { ApprovalsService } from '../approvals.service';
import type { ApprovalStore } from '../options';

class MemoryStore implements ApprovalStore {
  rows = new Map<string, { request: ApprovalRequest; version: number; keys: string[] }>();
  /** Lets a test make the next save lose a race once. */
  loseNextSave = false;
  create(r: ApprovalRequest, keys: string[]) {
    this.rows.set(r.id, { request: structuredClone(r), version: 0, keys });
    return Promise.resolve();
  }
  find(id: string) {
    const row = this.rows.get(id);
    return Promise.resolve(
      row ? { request: structuredClone(row.request), version: row.version } : null,
    );
  }
  save(r: ApprovalRequest, v: number, keys: string[]) {
    const row = this.rows.get(r.id);
    if (this.loseNextSave) {
      this.loseNextSave = false;
      row!.version++;
      return Promise.resolve(false);
    }
    if (!row || row.version !== v) return Promise.resolve(false);
    this.rows.set(r.id, { request: structuredClone(r), version: v + 1, keys });
    return Promise.resolve(true);
  }
  inbox(keys: string[], q: { page: number; limit: number; subjectType?: string }) {
    const all = [...this.rows.values()]
      .filter(
        (r) =>
          r.request.status === 'pending' &&
          r.keys.some((k) => keys.includes(k)) &&
          (!q.subjectType || r.request.subjectType === q.subjectType),
      )
      .map((r) => r.request);
    return Promise.resolve({
      data: all.slice((q.page - 1) * q.limit, q.page * q.limit),
      total: all.length,
    });
  }
  forSubject(t: string, id: string) {
    return Promise.resolve(
      [...this.rows.values()]
        .map((r) => r.request)
        .filter((r) => r.subjectType === t && r.subjectId === id),
    );
  }
}

const store = new MemoryStore();
const onApproved = vi.fn();
const onRejected = vi.fn();
const users: Record<string, Principal> = {
  sara: {
    type: 'user',
    id: 'sara',
    userId: 'sara',
    permissions: ['approvals:view', 'approvals:decide'],
    claims: { roleIds: ['employee'] },
  },
  omar: {
    type: 'user',
    id: 'omar',
    userId: 'omar',
    permissions: ['approvals:view', 'approvals:decide'],
    claims: { roleIds: ['manager'] },
  },
  deputy: {
    type: 'user',
    id: 'deputy',
    userId: 'deputy',
    permissions: ['approvals:view', 'approvals:decide'],
  },
  lina: {
    type: 'user',
    id: 'lina',
    userId: 'lina',
    permissions: ['approvals:view', 'approvals:decide', 'expenses:approve'],
  },
  viewer: { type: 'user', id: 'viewer', userId: 'viewer', permissions: ['approvals:view'] },
};
let app: INestApplication;
let service: ApprovalsService;

beforeAll(async () => {
  const moduleRef = await Test.createTestingModule({
    imports: [
      ApprovalsModule.forRoot({
        store,
        workflows: {
          expense: {
            steps: ({ data }) => [
              { name: 'Manager', approvers: [{ type: 'role', roleId: 'manager' }] },
              ...((data?.amount as number) > 100_000
                ? [
                    {
                      name: 'Finance',
                      approvers: [{ type: 'permission' as const, key: 'expenses:approve' }],
                    },
                  ]
                : []),
            ],
            onApproved,
            onRejected,
          },
        },
        delegationsFor: (id) => (id === 'deputy' ? [{ id: 'omar', roleIds: ['manager'] }] : []),
      }),
    ],
    providers: [
      { provide: ACCESS_TOKEN_VERIFIER, useValue: { verify: (t: string) => users[t] ?? null } },
      { provide: APP_GUARD, useClass: AuthenticationGuard },
      { provide: APP_GUARD, useClass: PermissionsGuard },
    ],
  }).compile();
  app = moduleRef.createNestApplication({ logger: false });
  setupApp(app);
  await app.init();
  service = app.get(ApprovalsService);
});
afterAll(() => app.close());

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const as = (who: string) => ({ authorization: `Bearer ${who}` });
const code = (r: request.Response) => (r.body as ApiErrorBody).errors[0]?.code;

type Page = { data: ApprovalRequest[] };
describe('approvals module', () => {
  it('a large expense goes through the manager then finance, and the hook runs once at the end', async () => {
    const req = await service.request('expense', 'e1', 'sara', { amount: 250_000 });
    expect(req.steps).toHaveLength(2);

    const omarInbox = await request(server())
      .get('/api/approvals/inbox')
      .set(as('omar'))
      .expect(200);
    expect((omarInbox.body as Page).data.map((r: ApprovalRequest) => r.id)).toEqual([req.id]);
    expect(
      (
        (await request(server()).get('/api/approvals/inbox').set(as('lina')).expect(200))
          .body as Page
      ).data,
    ).toEqual([]);

    await request(server())
      .post(`/api/approvals/${req.id}/decision`)
      .set(as('omar'))
      .send({ decision: 'approve', comment: 'ok' })
      .expect(200);
    expect(onApproved).not.toHaveBeenCalled();
    expect(
      (
        (await request(server()).get('/api/approvals/inbox').set(as('lina')).expect(200))
          .body as Page
      ).data,
    ).toHaveLength(1);

    const done = await request(server())
      .post(`/api/approvals/${req.id}/decision`)
      .set(as('lina'))
      .send({ decision: 'approve' })
      .expect(200);
    expect(done.body).toMatchObject({ status: 'approved' });
    expect(onApproved).toHaveBeenCalledWith(expect.objectContaining({ actorId: 'lina' }));
  });

  it('a small expense needs only the manager, and a rejection runs its hook', async () => {
    const req = await service.request('expense', 'e2', 'sara', { amount: 500 });
    expect(req.steps).toHaveLength(1);
    await request(server())
      .post(`/api/approvals/${req.id}/decision`)
      .set(as('omar'))
      .send({ decision: 'reject', comment: 'no receipt' })
      .expect(200);
    expect(onRejected).toHaveBeenCalledTimes(1);
    expect(
      code(
        await request(server())
          .post(`/api/approvals/${req.id}/decision`)
          .set(as('omar'))
          .send({ decision: 'approve' })
          .expect(409),
      ),
    ).toBe('APPROVAL_NOT_PENDING');
  });

  it('refuses outsiders, people without the decide permission, and bad input', async () => {
    const req = await service.request('expense', 'e3', 'sara', { amount: 10 });
    expect(
      code(
        await request(server())
          .post(`/api/approvals/${req.id}/decision`)
          .set(as('lina'))
          .send({ decision: 'approve' })
          .expect(403),
      ),
    ).toBe('APPROVAL_NOT_ALLOWED');
    await request(server())
      .post(`/api/approvals/${req.id}/decision`)
      .set(as('viewer'))
      .send({ decision: 'approve' })
      .expect(403);
    await request(server())
      .post(`/api/approvals/${req.id}/decision`)
      .set(as('omar'))
      .send({ decision: 'maybe' })
      .expect(400);
    await request(server()).get('/api/approvals/not-a-uuid').set(as('omar')).expect(400);
    await request(server())
      .get('/api/approvals/00000000-0000-4000-8000-000000000000')
      .set(as('omar'))
      .expect(404);
  });

  it('lets a delegate decide and records who acted for whom', async () => {
    const req = await service.request('expense', 'e4', 'sara', { amount: 10 });
    expect(
      (
        (await request(server()).get('/api/approvals/inbox').set(as('deputy')).expect(200))
          .body as Page
      ).data.map((r: ApprovalRequest) => r.id),
    ).toContain(req.id);
    const res = await request(server())
      .post(`/api/approvals/${req.id}/decision`)
      .set(as('deputy'))
      .send({ decision: 'approve' })
      .expect(200);
    expect((res.body as ApprovalRequest).decisions[0]).toMatchObject({
      actorId: 'deputy',
      onBehalfOf: 'omar',
    });
  });

  it('retries when another decision landed at the same moment', async () => {
    const req = await service.request('expense', 'e5', 'sara', { amount: 10 });
    store.loseNextSave = true;
    await request(server())
      .post(`/api/approvals/${req.id}/decision`)
      .set(as('omar'))
      .send({ decision: 'approve' })
      .expect(200);
  });

  it('lets only the requester cancel, and shows a subject’s history', async () => {
    const req = await service.request('expense', 'e6', 'sara', { amount: 10 });
    expect(
      code(
        await request(server()).post(`/api/approvals/${req.id}/cancel`).set(as('omar')).expect(403),
      ),
    ).toBe('APPROVAL_NOT_ALLOWED');
    await request(server()).post(`/api/approvals/${req.id}/cancel`).set(as('sara')).expect(200);
    const history = await request(server())
      .get('/api/approvals?subjectType=expense&subjectId=e6')
      .set(as('viewer'))
      .expect(200);
    expect(history.body).toMatchObject([{ status: 'cancelled' }]);
  });

  it('refuses an unknown subject type', async () => {
    await expect(service.request('unknown', 'x', 'sara')).rejects.toMatchObject({
      items: [{ code: 'APPROVAL_UNKNOWN_TYPE' }],
    });
  });
});
