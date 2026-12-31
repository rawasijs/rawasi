import { beforeEach, describe, expect, it, vi } from 'vitest';
import { forMember, ORGANIZATION_KEYS } from '../../../common/permissions';
import type { Env } from '../../../config/env';
import type { PrismaService } from '../../../database/prisma.service';
import type { IOrganizationsRepository } from '../interfaces/organizations.repository.interface';
import { OrganizationsService } from '../organizations.service';

const NOW = new Date('2026-12-14T09:00:00Z');
const organization = {
  id: 'o1',
  name: 'Acme',
  locale: 'ar',
  crNumber: null,
  vatNumber: null,
  isActive: true,
  membersCount: 2,
  createdAt: NOW,
  updatedAt: NOW,
};

describe('OrganizationsService', () => {
  let repo: { [K in keyof IOrganizationsRepository]: ReturnType<typeof vi.fn> };
  let env: Env;
  let service: OrganizationsService;
  const tx = { tx: true };

  beforeEach(() => {
    repo = {
      resolve: vi.fn(),
      create: vi.fn().mockResolvedValue({ id: 'o1', ownerRoleId: 'r-owner' }),
      findById: vi.fn().mockResolvedValue(organization),
      update: vi.fn().mockResolvedValue(organization),
      findMembership: vi.fn().mockResolvedValue({
        id: 'm1',
        userId: 'u1',
        roleId: 'r-member',
        isOwner: false,
      }),
      countOwners: vi.fn().mockResolvedValue(1),
      lock: vi.fn(),
      deleteMembership: vi.fn(),
      owners: vi
        .fn()
        .mockResolvedValue([
          { name: 'Sara', email: 'sara@example.com', mobile: '+966551234567', locale: 'ar' },
        ]),
    };
    env = { SIGN_UP: 'open' } as Env;
    const prisma = { $transaction: (fn: (t: unknown) => unknown) => fn(tx) };
    service = new OrganizationsService(
      repo as unknown as IOrganizationsRepository,
      prisma as unknown as PrismaService,
      env,
    );
  });

  it('makes an organization with its first roles, in its language, and its owner', async () => {
    await service.create({ name: 'Acme', locale: 'en', vatNumber: '310123456700003' }, 'u1');
    const [data, roles, ownerId, db] = repo.create.mock.calls[0]! as [
      unknown,
      { name: string; permissions: string[]; isOwner: boolean; isDefault: boolean }[],
      string,
      unknown,
    ];
    expect(data).toEqual({
      name: 'Acme',
      locale: 'en',
      crNumber: null,
      vatNumber: '310123456700003',
    });
    expect(roles.map((r) => [r.name, r.isOwner, r.isDefault])).toEqual([
      ['Owner', true, false],
      ['Manager', false, false],
      ['Member', false, true],
    ]);
    expect(roles[1]!.permissions).toEqual([...ORGANIZATION_KEYS]);
    expect(roles[2]!.permissions).toEqual(ORGANIZATION_KEYS.filter(forMember));
    expect(ownerId).toBe('u1');
    expect(db).toBe(tx);
  });

  it('writes inside a given transaction', async () => {
    const outer = { outer: true };
    await service.create({ name: 'Acme' }, null, outer as never);
    expect(repo.create.mock.calls[0]![3]).toBe(outer);
    expect(repo.create.mock.calls[0]![2]).toBeNull();
  });

  it('lets someone make their own organization only while sign-up is open', async () => {
    expect(await service.createMine('u1', { name: 'Acme' })).toEqual({
      id: 'o1',
      name: 'Acme',
      isActive: true,
      role: { id: 'r-owner', name: 'المالك', isOwner: true },
      permissions: [...ORGANIZATION_KEYS],
    });
    env.SIGN_UP = 'closed';
    await expect(service.createMine('u1', { name: 'Acme' })).rejects.toMatchObject({
      status: 403,
      response: { errors: [{ code: 'SIGN_UP_CLOSED' }] },
    });
  });

  it('reads and changes the organization, 404 when it is gone', async () => {
    expect(await service.get('o1')).toEqual(organization);
    await service.update('o1', { name: 'Acme Co', crNumber: null });
    expect(repo.update).toHaveBeenCalledWith('o1', { name: 'Acme Co', crNumber: null });
    repo.findById.mockResolvedValueOnce(null);
    await expect(service.get('nope')).rejects.toMatchObject({ status: 404 });
  });

  it('lets a member leave, holding the organization, but keeps its last owner', async () => {
    await service.leave('u1', 'o1');
    expect(repo.lock).toHaveBeenCalledWith('o1', tx);
    expect(repo.deleteMembership).toHaveBeenCalledWith('m1', tx);
    repo.findMembership.mockResolvedValueOnce({
      id: 'm1',
      userId: 'u1',
      roleId: 'r',
      isOwner: true,
    });
    await expect(service.leave('u1', 'o1')).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'ORGANIZATION_LAST_OWNER' }] },
    });
    repo.findMembership.mockResolvedValueOnce(null);
    await expect(service.leave('u1', 'o1')).rejects.toMatchObject({ status: 404 });
    expect(repo.deleteMembership).toHaveBeenCalledOnce();
  });

  it('lists its owners, for its emails', async () => {
    expect(await service.owners('o1')).toHaveLength(1);
  });
  // rawasi:feature billing

  it('names the payer: the organization, with its first owner’s email and mobile', async () => {
    expect(await service.payer('o1')).toEqual({
      givenName: 'Acme',
      email: 'sara@example.com',
      phone: '+966551234567',
    });
    repo.owners.mockResolvedValueOnce([]);
    expect(await service.payer('o1')).toEqual({ givenName: 'Acme' });
    repo.findById.mockResolvedValueOnce(null);
    expect(await service.payer('gone')).toBeUndefined();
  });
  // rawasi:end billing
});
