import { Prisma } from '../../../generated/prisma';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../database/prisma.service';
import type { IRolesRepository, RoleWithCount } from '../interfaces/roles.repository.interface';
import { RolesService } from '../roles.service';

const role = (over: Partial<RoleWithCount> = {}): RoleWithCount => ({
  id: 'r1',
  name: 'Sales',
  description: null,
  permissions: [],
  isDefault: false,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  usersCount: 0,
  ...over,
});

describe('RolesService', () => {
  let repo: { [K in keyof IRolesRepository]: ReturnType<typeof vi.fn> };
  let service: RolesService;
  const tx = { tx: true };

  beforeEach(() => {
    repo = {
      findPage: vi.fn(),
      lookup: vi.fn(),
      findById: vi.fn(),
      findByName: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      clearDefault: vi.fn(),
    };
    const prisma = {
      $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    } as unknown as PrismaService;
    service = new RolesService(repo as unknown as IRolesRepository, prisma);
  });

  it('pages the list', async () => {
    repo.findPage.mockResolvedValue({ rows: [role()], total: 41 });
    const page = await service.list({ page: 3, limit: 20, search: 'sa' });
    expect(repo.findPage).toHaveBeenCalledWith({ search: 'sa', skip: 40, take: 20 });
    expect(page.meta).toEqual({ total: 41, page: 3, limit: 20, totalPages: 3 });
  });

  it('serves the role picker: 15 a page, the chosen roles first', async () => {
    repo.lookup.mockResolvedValue({ rows: [{ id: 'r1', name: 'Sales' }], total: 16 });
    const page = await service.lookup({ page: 2, limit: 15, search: 'sa', includeIds: ['r1'] });
    expect(repo.lookup).toHaveBeenCalledWith({ search: 'sa', skip: 15, take: 15, ids: ['r1'] });
    expect(page.meta).toEqual({ total: 16, page: 2, limit: 15, totalPages: 2 });
  });

  it('creates with sorted, unique, known permissions and makes the default unique', async () => {
    repo.create.mockResolvedValue(role({ isDefault: true }));
    repo.findById.mockResolvedValue(role({ isDefault: true }));
    await service.create({
      name: 'Sales',
      permissions: ['users:view', 'roles:view', 'users:view'],
      isDefault: true,
    });
    expect(repo.create).toHaveBeenCalledWith(
      {
        name: 'Sales',
        description: null,
        permissions: ['roles:view', 'users:view'],
        isDefault: true,
      },
      tx,
    );
    expect(repo.clearDefault).toHaveBeenCalledWith('r1', tx);
  });

  it('refuses an unknown permission before writing', async () => {
    await expect(
      service.create({ name: 'X', permissions: ['rockets:launch'] }),
    ).rejects.toMatchObject({
      status: 400,
    });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses a name another role has, but not its own', async () => {
    repo.findByName.mockResolvedValue(role({ id: 'other' }));
    await expect(service.create({ name: 'Sales', permissions: [] })).rejects.toMatchObject({
      status: 409,
    });
    repo.findById.mockResolvedValue(role());
    repo.findByName.mockResolvedValue(role());
    repo.update.mockResolvedValue(role());
    await service.update('r1', { name: 'Sales' });
    expect(repo.update).toHaveBeenCalled();
  });

  it('turns a unique-index race into ROLE_NAME_TAKEN', async () => {
    repo.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
    );
    await expect(service.create({ name: 'Sales', permissions: [] })).rejects.toMatchObject({
      status: 409,
    });
  });

  it('404s an unknown role', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(service.get('nope')).rejects.toMatchObject({ status: 404 });
    await expect(service.update('nope', {})).rejects.toMatchObject({ status: 404 });
  });

  it('deletes only a role nobody holds', async () => {
    repo.findById.mockResolvedValue(role({ usersCount: 2 }));
    await expect(service.remove('r1')).rejects.toMatchObject({ status: 409 });
    repo.findById.mockResolvedValue(role());
    await service.remove('r1');
    expect(repo.delete).toHaveBeenCalledWith('r1');
  });

  it('builds the catalog for the editor', () => {
    expect(service.permissionCatalog().find((r) => r.resource === 'roles')!.keys).toContain(
      'roles:delete',
    );
  });
});
