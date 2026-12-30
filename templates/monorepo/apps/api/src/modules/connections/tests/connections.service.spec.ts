import { hashToken } from '@rawasi/server';
import { beforeEach, describe, expect, it } from 'vitest';
// rawasi:feature audit
import { vi } from 'vitest';
// rawasi:end audit
import { ApiRoutes } from '../api-log/api-routes';
import { ConnectionAuthenticator } from '../connection.authenticator';
import { ConnectionsService } from '../connections.service';
import { STAFF_SCOPE } from '../scope';
import {
  asRepo,
  connectionRow,
  connectionsRepo,
  inTransaction,
  me,
  NOW,
  testEnv,
  type MockedRepo,
} from './fixtures';

const DAY = 86_400_000;

describe('ConnectionsService', () => {
  let repo: MockedRepo;
  // rawasi:feature audit
  const audit = { record: vi.fn() };
  // rawasi:end audit
  let service: ConnectionsService;
  beforeEach(() => {
    repo = connectionsRepo();
    // rawasi:feature audit
    audit.record.mockReset();
    // rawasi:end audit
    service = new ConnectionsService(
      asRepo(repo),
      inTransaction,
      testEnv({ APP_URL: 'https://app.acme.sa/admin' }),
      () => NOW,
      new ApiRoutes(),
      // rawasi:feature audit
      audit,
      // rawasi:end audit
    );
  });

  it('offers what the person holds there, and nothing to someone who may not act there', async () => {
    const info = await service.info(STAFF_SCOPE, me);
    expect(info).toMatchObject({ url: 'https://app.acme.sa/api/v1/mcp', name: 'app-acme-sa' });
    expect(info.grantable.flatMap((r) => r.keys)).toEqual(['users:view']);
    repo.holder.mockResolvedValue(null);
    expect((await service.info(STAFF_SCOPE, me)).grantable).toEqual([]);
  });

  it('makes a key once: its hash and its end are all that is kept', async () => {
    const made = await service.create(STAFF_SCOPE, me, {
      name: 'المستودع',
      permissions: ['users:view', 'users:view'],
      days: 30,
    });
    expect(made.token).toMatch(/^mcp_/);
    const in30 = new Date(NOW.getTime() + 30 * DAY);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'key',
        scopeId: STAFF_SCOPE,
        heldBy: STAFF_SCOPE,
        permissions: ['users:view'],
        hint: made.token.slice(-4),
        expiresAt: in30,
      }),
      expect.anything(),
    );
    expect(repo.addToken).toHaveBeenCalledWith(
      expect.objectContaining({ tokenHash: hashToken(made.token), expiresAt: in30 }),
      expect.anything(),
    );
    // rawasi:feature audit
    expect(audit.record).toHaveBeenCalledOnce();
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain(made.token);
    // rawasi:end audit
  });

  it('refuses permissions one does not hold there, people-only ones and unknown ones', async () => {
    for (const key of ['staff-roles:view', 'users:create', 'nothing:at-all'])
      await expect(
        service.create(STAFF_SCOPE, me, { name: 'X1', permissions: [key] }),
      ).rejects.toMatchObject({
        items: [
          expect.objectContaining({
            code: 'PERMISSION_NOT_GRANTABLE',
            meta: { permissions: [key] },
          }),
        ],
      });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('lets less be done by anyone who may, and more only by whom it acts for', async () => {
    repo.find.mockResolvedValue(
      connectionRow({ userId: 'u2', permissions: ['staff-roles:view', 'teams:view'] }),
    );
    await service.update(STAFF_SCOPE, me, 'c1', { permissions: ['teams:view'] });
    expect(repo.update).toHaveBeenCalledWith('c1', { permissions: ['teams:view'] });
    await expect(
      service.update(STAFF_SCOPE, me, 'c1', { permissions: ['teams:view', 'users:view'] }),
    ).rejects.toMatchObject({ items: [{ code: 'CONNECTION_NOT_YOURS' }] });

    repo.find.mockResolvedValue(connectionRow({ permissions: [] }));
    await service.update(STAFF_SCOPE, me, 'c1', { permissions: ['users:view'] });
    await expect(
      service.update(STAFF_SCOPE, me, 'c1', { permissions: ['staff-roles:view'] }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('ends one of this scope only', async () => {
    await service.end(STAFF_SCOPE, 'c1');
    expect(repo.find).toHaveBeenCalledWith('c1', NOW, STAFF_SCOPE);
    expect(repo.end).toHaveBeenCalledWith('c1', NOW);
    repo.find.mockResolvedValue(null);
    await expect(service.end(STAFF_SCOPE, 'c2')).rejects.toMatchObject({ status: 404 });
  });

  it('lists them, saying which no longer work', async () => {
    const page = await service.list(STAFF_SCOPE, me, { page: 1, limit: 20 });
    expect(page.data[0]).toMatchObject({
      name: 'Claude',
      person: { id: 'u1', name: 'سارة' },
      isMine: true,
      isStopped: false,
    });
    repo.working.mockResolvedValue(new Set());
    expect(await service.get(STAFF_SCOPE, me, 'c1')).toMatchObject({ isStopped: true });
  });

  it('forgets apps nobody let in, those made by hand later, and old calls', async () => {
    expect(await service.tidy()).toBe(3);
    const before = (days: number) => new Date(NOW.getTime() - days * DAY);
    expect(repo.tidy).toHaveBeenCalledWith({
      now: NOW,
      unusedClients: before(7),
      unusedSecretClients: before(90),
      calls: before(90),
    });
  });
});

describe('ConnectionAuthenticator', () => {
  const repo = connectionsRepo();
  const auth = new ConnectionAuthenticator(asRepo(repo), () => NOW);
  const holder = { heldBy: STAFF_SCOPE, permissions: ['users:view', 'staff-roles:view'] };

  it('stands for the person with what both they and the program may do', async () => {
    expect(await auth.authenticate('mcp_wrong')).toBeNull();
    repo.findByToken.mockResolvedValue(
      connectionRow({ permissions: ['users:view', 'teams:view'] }),
    );
    repo.holder.mockResolvedValue(holder);
    expect(await auth.authenticate('mcp_right')).toEqual({
      type: 'api-key',
      id: 'c1',
      userId: 'u1',
      permissions: ['users:view'],
      claims: { connectionScope: STAFF_SCOPE },
    });
    expect(repo.findByToken).toHaveBeenLastCalledWith(hashToken('mcp_right'), NOW);
    expect(repo.touch).toHaveBeenCalled();
  });

  it('refuses one whose person may no longer act there, or left and came back', async () => {
    repo.findByToken.mockResolvedValue(connectionRow({ heldBy: 'membership-1' }));
    repo.holder.mockResolvedValue(null);
    expect(await auth.authenticate('mcp_right')).toBeNull();
    repo.holder.mockResolvedValue({ ...holder, heldBy: 'membership-2' });
    expect(await auth.authenticate('mcp_right')).toBeNull();
  });
  // rawasi:feature organizations

  it('binds an organization’s to it', async () => {
    repo.findByToken.mockResolvedValue(connectionRow({ scopeId: 'o1', heldBy: 'm1' }));
    repo.holder.mockResolvedValue({ heldBy: 'm1', permissions: ['teams:view'] });
    expect(await auth.authenticate('mcp_right')).toMatchObject({
      permissions: [],
      claims: { organizationId: 'o1' },
    });
  });
  // rawasi:end organizations
});
