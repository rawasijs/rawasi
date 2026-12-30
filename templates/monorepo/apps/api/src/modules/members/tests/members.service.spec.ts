import type { Principal } from '@rawasi/nest-auth';
import type { OrganizationContext } from '@rawasi/nest-organizations';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ORGANIZATION_KEYS } from '../../../common/permissions';
import type { PrismaService } from '../../../database/prisma.service';
import type { MemberAccess, MemberView } from '../interfaces/members.repository.interface';
import type { IMembersRepository } from '../interfaces/members.repository.interface';
import { MembersService } from '../members.service';

const NOW = new Date('2026-12-14T09:00:00Z');
const member = (over: Partial<MemberView> = {}): MemberView => ({
  id: 'm2',
  userId: 'reem',
  name: 'Reem',
  email: 'reem@example.com',
  mobile: null,
  isActive: true,
  role: { id: 'r-member', name: 'Member', isOwner: false },
  ownPermissions: 0,
  teams: [],
  joinedAt: NOW,
  ...over,
});
const access = (over: Partial<MemberAccess> = {}): MemberAccess => ({
  userId: 'reem',
  role: { id: 'r-member', name: 'Member', isOwner: false, permissions: ['teams:view'] },
  granted: [],
  denied: [],
  ...over,
});
const me = (userId: string) => ({ type: 'user', id: userId, userId }) as Principal;
const ownerCtx: OrganizationContext = {
  id: 'o1',
  roleId: 'r-owner',
  isOwner: true,
  permissions: ORGANIZATION_KEYS,
};
const managerCtx: OrganizationContext = {
  id: 'o1',
  roleId: 'r-manager',
  isOwner: false,
  permissions: ['members:view', 'members:update', 'teams:view'],
};
const staffCtx: OrganizationContext = {
  id: 'o1',
  roleId: null,
  isOwner: false,
  permissions: ['members:view', 'members:update'],
};

describe('MembersService', () => {
  let repo: { [K in keyof IMembersRepository]: ReturnType<typeof vi.fn> };
  let service: MembersService;
  const tx = { tx: true };

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [member()], total: 21 }),
      lookup: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(member()),
      findRole: vi
        .fn()
        .mockResolvedValue({ id: 'r-clerk', isOwner: false, permissions: ['teams:view'] }),
      countOwners: vi.fn().mockResolvedValue(1),
      lock: vi.fn(),
      findAccess: vi.fn().mockResolvedValue(access()),
      setAccess: vi.fn(),
      setRole: vi.fn(),
      delete: vi.fn(),
    };
    const prisma = { $transaction: (fn: (t: unknown) => unknown) => fn(tx) };
    service = new MembersService(
      repo as unknown as IMembersRepository,
      prisma as unknown as PrismaService,
      // rawasi:feature audit
      { record: vi.fn() },
      // rawasi:end audit
    );
  });

  it('pages and filters inside the organization', async () => {
    const page = await service.list('o1', { page: 2, limit: 20, search: 're', teamId: 't1' });
    expect(repo.findPage).toHaveBeenCalledWith('o1', {
      search: 're',
      roleId: undefined,
      teamId: 't1',
      skip: 20,
      take: 20,
    });
    expect(page.meta.totalPages).toBe(2);
    await service.lookup('o1', { page: 1, limit: 15, includeIds: ['reem'] });
    expect(repo.lookup).toHaveBeenCalledWith('o1', {
      search: undefined,
      skip: 0,
      take: 15,
      ids: ['reem'],
    });
  });

  it('gives a member another role, holding the organization while it checks', async () => {
    await service.changeRole(managerCtx, me('sara'), 'm2', { roleId: 'r-clerk' });
    expect(repo.lock).toHaveBeenCalledWith('o1', tx);
    expect(repo.setRole).toHaveBeenCalledWith('o1', 'm2', 'r-clerk', tx);
  });

  it('refuses a role of another organization, and does nothing for the same role', async () => {
    repo.findRole.mockResolvedValueOnce(null);
    await expect(
      service.changeRole(managerCtx, me('sara'), 'm2', { roleId: 'elsewhere' }),
    ).rejects.toMatchObject({ status: 400 });
    repo.findRole.mockResolvedValueOnce({ id: 'r-member', isOwner: false, permissions: [] });
    await service.changeRole(managerCtx, me('sara'), 'm2', { roleId: 'r-member' });
    expect(repo.setRole).not.toHaveBeenCalled();
  });

  it('never lets someone give a role holding keys they do not hold', async () => {
    repo.findRole.mockResolvedValueOnce({
      id: 'r-admin',
      isOwner: false,
      permissions: ['roles:delete'],
    });
    await expect(
      service.changeRole(managerCtx, me('sara'), 'm2', { roleId: 'r-admin' }),
    ).rejects.toMatchObject({
      status: 403,
      response: { errors: [{ code: 'ORGANIZATION_KEYS_NOT_HELD' }] },
    });
    expect(repo.setRole).not.toHaveBeenCalled();
  });

  it('keeps the owners’ rules: only an owner makes one, nobody changes their own role, one stays', async () => {
    repo.findRole.mockResolvedValue({ id: 'r-owner', isOwner: true, permissions: [] });
    await expect(
      service.changeRole(managerCtx, me('sara'), 'm2', { roleId: 'r-owner' }),
    ).rejects.toMatchObject({ response: { errors: [{ code: 'ORGANIZATION_OWNER_ONLY' }] } });
    await service.changeRole(ownerCtx, me('sara'), 'm2', { roleId: 'r-owner' });
    expect(repo.setRole).toHaveBeenCalledOnce();

    repo.findRole.mockResolvedValue({ id: 'r-member', isOwner: false, permissions: [] });
    repo.findById.mockResolvedValue(
      member({ userId: 'sara', role: { id: 'r-owner', name: 'Owner', isOwner: true } }),
    );
    await expect(
      service.changeRole(ownerCtx, me('sara'), 'm2', { roleId: 'r-member' }),
    ).rejects.toMatchObject({ response: { errors: [{ code: 'ORGANIZATION_LAST_OWNER' }] } });
    repo.findById.mockResolvedValue(member({ userId: 'sara' }));
    repo.findRole.mockResolvedValue({ id: 'r-clerk', isOwner: false, permissions: [] });
    await expect(
      service.changeRole(managerCtx, me('sara'), 'm2', { roleId: 'r-clerk' }),
    ).rejects.toMatchObject({ response: { errors: [{ code: 'ORGANIZATION_SELF_CHANGE' }] } });
  });

  it('lets the app’s staff act on owners, with keys beyond their own', async () => {
    repo.findById.mockResolvedValue(
      member({ role: { id: 'r-owner', name: 'Owner', isOwner: true } }),
    );
    repo.countOwners.mockResolvedValue(2);
    repo.findRole.mockResolvedValue({
      id: 'r-manager',
      isOwner: false,
      permissions: ['roles:delete'],
    });
    await service.changeRole(staffCtx, me('support'), 'm2', { roleId: 'r-manager' });
    expect(repo.setRole).toHaveBeenCalledWith('o1', 'm2', 'r-manager', tx);
  });

  it('removes a member, never oneself, an owner only by an owner, never the last', async () => {
    await service.remove(managerCtx, me('sara'), 'm2');
    expect(repo.delete).toHaveBeenCalledWith('o1', 'm2', tx);
    await expect(service.remove(managerCtx, me('reem'), 'm2')).rejects.toMatchObject({
      response: { errors: [{ code: 'ORGANIZATION_SELF_CHANGE' }] },
    });
    repo.findById.mockResolvedValue(
      member({ role: { id: 'r-owner', name: 'Owner', isOwner: true } }),
    );
    await expect(service.remove(managerCtx, me('sara'), 'm2')).rejects.toMatchObject({
      response: { errors: [{ code: 'ORGANIZATION_OWNER_ONLY' }] },
    });
    await expect(service.remove(ownerCtx, me('sara'), 'm2')).rejects.toMatchObject({
      response: { errors: [{ code: 'ORGANIZATION_LAST_OWNER' }] },
    });
    repo.findById.mockResolvedValue(null);
    await expect(service.remove(ownerCtx, me('sara'), 'm9')).rejects.toMatchObject({ status: 404 });
    expect(repo.delete).toHaveBeenCalledOnce();
  });

  const set = (granted: string[] = [], denied: string[] = [], roleId = 'r-clerk') => ({
    roleId,
    granted,
    denied,
  });
  const codeOf = (work: Promise<unknown>) =>
    work.then(
      () => 'done',
      (e: { response: { errors: { code: string }[] } }) => e.response.errors[0]!.code,
    );

  it('gives one member a key and takes another, on top of the role', async () => {
    await service.setAccess(managerCtx, me('sara'), 'm2', set(['members:view'], ['teams:view']));
    expect(repo.lock).toHaveBeenCalledWith('o1', tx);
    expect(repo.setAccess).toHaveBeenCalledWith(
      'o1',
      'm2',
      { roleId: 'r-clerk', granted: ['members:view'], denied: ['teams:view'] },
      tx,
    );
    repo.findAccess.mockResolvedValue(
      access({ granted: ['members:view'], denied: ['teams:view'] }),
    );
    expect(await service.access(managerCtx, me('sara'), 'm2')).toMatchObject({
      permissions: ['members:view'],
      grantable: managerCtx.permissions,
      locked: null,
    });
  });

  it('never gives a key the giver does not hold, even one also taken by the role’s change', async () => {
    expect(
      await codeOf(service.setAccess(managerCtx, me('sara'), 'm2', set(['roles:delete']))),
    ).toBe('ORGANIZATION_KEYS_NOT_HELD');
    // The app's staff may, as with roles.
    expect(await codeOf(service.setAccess(staffCtx, me('ops'), 'm2', set(['roles:delete'])))).toBe(
      'done',
    );
  });

  it('refuses the platform’s keys, and one both given and taken', async () => {
    expect(await codeOf(service.setAccess(ownerCtx, me('sara'), 'm2', set(['users:view'])))).toBe(
      'UNKNOWN_PERMISSION',
    );
    expect(
      await codeOf(
        service.setAccess(ownerCtx, me('sara'), 'm2', set(['teams:view'], ['teams:view'])),
      ),
    ).toBe('VALIDATION_ERROR');
  });

  it('leaves alone oneself, the owners, and whoever holds more', async () => {
    expect(await codeOf(service.setAccess(managerCtx, me('reem'), 'm2', set()))).toBe(
      'ORGANIZATION_SELF_CHANGE',
    );
    expect((await service.access(managerCtx, me('reem'), 'm2')).locked).toBe('self');

    repo.findAccess.mockResolvedValue(access({ granted: ['roles:delete'] }));
    expect(await codeOf(service.setAccess(managerCtx, me('sara'), 'm2', set()))).toBe(
      'USER_ABOVE_YOU',
    );
    expect((await service.access(managerCtx, me('sara'), 'm2')).locked).toBe('above');
    expect((await service.access(ownerCtx, me('sara'), 'm2')).locked).toBeNull();

    repo.findAccess.mockResolvedValue(
      access({ role: { id: 'r-owner', name: 'Owner', isOwner: true, permissions: [] } }),
    );
    expect(await codeOf(service.setAccess(managerCtx, me('sara'), 'm2', set()))).toBe(
      'ORGANIZATION_OWNER_ONLY',
    );
    const owner = await service.access(managerCtx, me('sara'), 'm2');
    expect(owner).toMatchObject({ locked: 'owner', permissions: ORGANIZATION_KEYS });
    expect(repo.setAccess).not.toHaveBeenCalled();
  });

  it('keeps nothing given or taken for an owner: they hold everything', async () => {
    repo.findRole.mockResolvedValue({ id: 'r-owner', isOwner: true, permissions: [] });
    await service.setAccess(ownerCtx, me('sara'), 'm2', set([], ['teams:view'], 'r-owner'));
    expect(repo.setAccess).toHaveBeenCalledWith(
      'o1',
      'm2',
      { roleId: 'r-owner', granted: [], denied: [] },
      tx,
    );
  });
});
