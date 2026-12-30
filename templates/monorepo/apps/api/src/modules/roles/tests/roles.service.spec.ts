import type { OrganizationContext } from '@rawasi/nest-organizations';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../../generated/prisma';
import { ORGANIZATION_KEYS } from '../../../common/permissions';
import type { PrismaService } from '../../../database/prisma.service';
import type { IRolesRepository, RoleView } from '../interfaces/roles.repository.interface';
import { RolesService } from '../roles.service';
// rawasi:feature audit
import type { IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit

const NOW = new Date(0);
const role = (over: Partial<RoleView> = {}): RoleView => ({
  id: 'r1',
  name: 'Sales',
  description: null,
  permissions: ['members:view'],
  isOwner: false,
  isDefault: false,
  membersCount: 0,
  createdAt: NOW,
  updatedAt: NOW,
  ...over,
});
const owner: OrganizationContext = {
  id: 'o1',
  roleId: 'r0',
  isOwner: true,
  permissions: ORGANIZATION_KEYS,
};
const editor: OrganizationContext = {
  id: 'o1',
  roleId: 'r2',
  isOwner: false,
  permissions: ['roles:update', 'members:view', 'teams:view'],
};

describe('RolesService (an organization’s roles)', () => {
  let repo: { [K in keyof IRolesRepository]: ReturnType<typeof vi.fn> };
  let service: RolesService;
  const tx = { tx: true };
  // rawasi:feature audit
  let audit: { record: ReturnType<typeof vi.fn> };
  // rawasi:end audit

  beforeEach(() => {
    repo = {
      findPage: vi
        .fn()
        .mockResolvedValue({ rows: [role({ isOwner: true, permissions: [] })], total: 1 }),
      lookup: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(role()),
      findByName: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 'r1' }),
      update: vi.fn(),
      delete: vi.fn(),
      clearDefault: vi.fn(),
    };
    const prisma = { $transaction: (fn: (t: unknown) => unknown) => fn(tx) };
    // rawasi:feature audit
    audit = { record: vi.fn() };
    // rawasi:end audit
    service = new RolesService(
      repo as unknown as IRolesRepository,
      prisma as unknown as PrismaService,
      // rawasi:feature audit
      audit as unknown as IAuditTrail,
      // rawasi:end audit
    );
  });

  it('lists inside the organization, showing the owners’ role with every key', async () => {
    const page = await service.list('o1', { page: 1, limit: 20 });
    expect(repo.findPage).toHaveBeenCalledWith('o1', { search: undefined, skip: 0, take: 20 });
    expect(page.data[0]!.permissions).toEqual([...ORGANIZATION_KEYS]);
  });

  it('creates with organization keys only, once each, in catalog order, and one default', async () => {
    await service.create(owner, {
      name: 'Sales',
      permissions: ['teams:view', 'members:view', 'teams:view'],
      isDefault: true,
    });
    expect(repo.create).toHaveBeenCalledWith(
      'o1',
      {
        name: 'Sales',
        description: null,
        permissions: ['members:view', 'teams:view'],
        isDefault: true,
      },
      tx,
    );
    expect(repo.clearDefault).toHaveBeenCalledWith('o1', 'r1', tx);
  });

  it('refuses a platform or unknown key, and keys the editor does not hold', async () => {
    await expect(
      service.create(owner, { name: 'X', permissions: ['organizations:view'] }),
    ).rejects.toMatchObject({
      status: 400,
      response: { errors: [{ code: 'ORGANIZATION_ROLE_KEYS_INVALID' }] },
    });
    await expect(
      service.create(editor, { name: 'X', permissions: ['roles:delete'] }),
    ).rejects.toMatchObject({
      status: 403,
      response: { errors: [{ code: 'ORGANIZATION_KEYS_NOT_HELD' }] },
    });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('checks only the keys a change adds: taking away, or keeping what was there, is fine', async () => {
    repo.findById.mockResolvedValue(role({ permissions: ['members:view', 'roles:delete'] }));
    await service.update(editor, 'r1', {
      permissions: ['members:view', 'roles:delete', 'teams:view'],
    });
    await service.update(editor, 'r1', { permissions: [] });
    expect(repo.update).toHaveBeenCalledTimes(2);
    await expect(
      service.update(editor, 'r1', { permissions: ['members:delete'] }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('never changes the owners’ role, and keeps a default', async () => {
    repo.findById.mockResolvedValueOnce(role({ isOwner: true }));
    await expect(service.update(owner, 'r1', { name: 'Boss' })).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'ORGANIZATION_ROLE_PROTECTED' }] },
    });
    repo.findById.mockResolvedValueOnce(role({ isDefault: true }));
    await expect(service.update(owner, 'r1', { isDefault: false })).rejects.toMatchObject({
      status: 409,
    });
    await service.update(owner, 'r1', { isDefault: true });
    expect(repo.clearDefault).toHaveBeenCalledWith('o1', 'r1', tx);
  });

  it('refuses a name another role there has; a race on the index says the same', async () => {
    repo.findByName.mockResolvedValueOnce({ id: 'other' });
    await expect(service.create(owner, { name: 'Sales', permissions: [] })).rejects.toMatchObject({
      response: { errors: [{ code: 'ROLE_NAME_TAKEN' }] },
    });
    repo.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
    );
    await expect(service.create(owner, { name: 'Sales', permissions: [] })).rejects.toMatchObject({
      status: 409,
    });
  });

  it('deletes only an unused role that is neither the owners’ nor the default', async () => {
    repo.findById.mockResolvedValueOnce(role({ membersCount: 3 }));
    await expect(service.remove('o1', 'r1')).rejects.toMatchObject({
      response: { errors: [{ code: 'ORGANIZATION_ROLE_IN_USE' }] },
    });
    repo.findById.mockResolvedValueOnce(role({ isDefault: true }));
    await expect(service.remove('o1', 'r1')).rejects.toMatchObject({ status: 409 });
    await service.remove('o1', 'r1');
    expect(repo.delete).toHaveBeenCalledWith('o1', 'r1');
    repo.findById.mockResolvedValueOnce(null);
    await expect(service.get('o1', 'nope')).rejects.toMatchObject({ status: 404 });
  });

  // rawasi:feature audit
  it('records each change in the activity log, inside its transaction', async () => {
    await service.create(owner, { name: 'Sales', permissions: ['members:view'] });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({ entityType: 'roles', action: 'created', scopeId: 'o1' }),
      tx,
    );
    await service.update(owner, 'r1', { name: 'Sales team' });
    const [updated] = audit.record.mock.calls[1] as [{ before: object; after: object }];
    expect(updated).toMatchObject({
      action: 'updated',
      before: { name: 'Sales' },
      after: { name: 'Sales team' },
    });
    await service.remove('o1', 'r1');
    expect(audit.record).toHaveBeenLastCalledWith(
      expect.objectContaining({ entityId: 'r1', action: 'deleted' }),
    );
  });

  // rawasi:end audit
  it('offers the editor the organization keys only', () => {
    const keys = service.permissionCatalog().flatMap((g) => g.keys);
    expect([...keys].sort()).toEqual([...ORGANIZATION_KEYS].sort());
    // Each under a part of the app, as the menu groups them.
    const sectionOf = (r: string) =>
      service.permissionCatalog().find((g) => g.resource === r)?.section.key;
    expect(sectionOf('members')).toBe('team');
    expect(service.permissionCatalog().some((g) => g.resource === 'organizations')).toBe(false);
    // rawasi:feature billing
    expect(keys).not.toContain('subscriptions:manage');
    // rawasi:end billing
  });
});
