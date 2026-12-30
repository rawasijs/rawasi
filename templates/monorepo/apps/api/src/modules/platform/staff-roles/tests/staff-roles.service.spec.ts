import { Prisma } from '../../../../generated/prisma';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  IStaffRolesRepository,
  StaffRoleWithCount,
} from '../interfaces/staff-roles.repository.interface';
import { PERMISSION_CATALOG } from '../../../../common/permissions';
import type { Actor } from '../../../../common/authority';
import { StaffRolesService } from '../staff-roles.service';

const role = (over: Partial<StaffRoleWithCount> = {}): StaffRoleWithCount => ({
  id: 'r1',
  name: 'Support',
  description: null,
  permissions: [],
  createdAt: new Date(0),
  updatedAt: new Date(0),
  usersCount: 0,
  ...over,
});

const boss: Actor = { userId: 'admin', isAdmin: true, permissions: [] };
const lead: Actor = {
  userId: 'lead',
  isAdmin: false,
  permissions: ['staff-roles:update', 'staff-roles:create', 'users:view'],
};

describe('StaffRolesService', () => {
  let repo: { [K in keyof IStaffRolesRepository]: ReturnType<typeof vi.fn> };
  let service: StaffRolesService;

  beforeEach(() => {
    repo = {
      findPage: vi.fn(),
      lookup: vi.fn(),
      findById: vi.fn(),
      findByName: vi.fn().mockResolvedValue(null),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      isHeldBy: vi.fn().mockResolvedValue(false),
    };
    service = new StaffRolesService(
      repo as unknown as IStaffRolesRepository,
      // rawasi:feature audit
      { record: vi.fn() },
      // rawasi:end audit
    );
  });

  it('pages the list', async () => {
    repo.findPage.mockResolvedValue({ rows: [role()], total: 41 });
    const page = await service.list({ page: 3, limit: 20, search: 'su' });
    expect(repo.findPage).toHaveBeenCalledWith({ search: 'su', skip: 40, take: 20 });
    expect(page.meta).toEqual({ total: 41, page: 3, limit: 20, totalPages: 3 });
  });

  it('serves the role picker: 15 a page, the chosen roles first', async () => {
    repo.lookup.mockResolvedValue({ rows: [{ id: 'r1', name: 'Support' }], total: 16 });
    const page = await service.lookup({ page: 2, limit: 15, search: 'su', includeIds: ['r1'] });
    expect(repo.lookup).toHaveBeenCalledWith({ search: 'su', skip: 15, take: 15, ids: ['r1'] });
    expect(page.meta).toEqual({ total: 16, page: 2, limit: 15, totalPages: 2 });
  });

  it('keeps any known key, once each, sorted', async () => {
    repo.create.mockResolvedValue(role());
    repo.findById.mockResolvedValue(role());
    await service.create(
      {
        name: 'Support',
        permissions: ['users:view', 'staff-roles:view', 'users:view'],
      },
      boss,
    );
    expect(repo.create).toHaveBeenCalledWith({
      name: 'Support',
      description: null,
      permissions: ['staff-roles:view', 'users:view'],
    });
  });

  it('refuses an unknown permission before writing', async () => {
    await expect(
      service.create({ name: 'X', permissions: ['rockets:launch'] }, boss),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses a name another role has, but not its own', async () => {
    repo.findByName.mockResolvedValue(role({ id: 'other' }));
    await expect(service.create({ name: 'Support', permissions: [] }, boss)).rejects.toMatchObject({
      status: 409,
    });
    repo.findById.mockResolvedValue(role());
    repo.findByName.mockResolvedValue(role());
    repo.update.mockResolvedValue(role());
    await service.update('r1', { name: 'Support' }, boss);
    expect(repo.update).toHaveBeenCalled();
  });

  it('turns a unique-index race into ROLE_NAME_TAKEN', async () => {
    repo.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
    );
    await expect(service.create({ name: 'Support', permissions: [] }, boss)).rejects.toMatchObject({
      status: 409,
    });
  });

  it('404s an unknown role', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(service.get('nope')).rejects.toMatchObject({ status: 404 });
    await expect(service.update('nope', {}, boss)).rejects.toMatchObject({ status: 404 });
  });

  it('deletes only a role nobody holds', async () => {
    repo.findById.mockResolvedValue(role({ usersCount: 2 }));
    await expect(service.remove('r1')).rejects.toMatchObject({ status: 409 });
    repo.findById.mockResolvedValue(role());
    await service.remove('r1');
    expect(repo.delete).toHaveBeenCalledWith('r1');
  });

  it('builds the whole catalog for the editor, marking the platform’s', () => {
    const catalog = service.permissionCatalog();
    expect(catalog.find((r) => r.resource === 'users')).toMatchObject({ platform: true });
    // rawasi:feature organizations
    expect(catalog.find((r) => r.resource === 'members')).toMatchObject({ platform: false });
    // rawasi:end organizations
  });

  it('gives and takes only the keys the person changing it holds', async () => {
    const refused = { status: 403, response: { errors: [{ code: 'PERMISSION_NOT_YOURS' }] } };
    await expect(
      service.create({ name: 'X1', permissions: ['users:delete'] }, lead),
    ).rejects.toMatchObject(refused);
    repo.findById.mockResolvedValue(role({ permissions: ['users:delete'] }));
    await expect(service.update('r1', { permissions: [] }, lead)).rejects.toMatchObject(refused);
    // What it holds beyond them stays, and they add what they hold.
    await service.update('r1', { permissions: ['users:delete', 'users:view'] }, lead);
    expect(repo.update).toHaveBeenCalledTimes(1);
  });

  it('never lets someone change what their own role may do', async () => {
    repo.findById.mockResolvedValue(role({ permissions: ['users:view'] }));
    repo.isHeldBy.mockResolvedValue(true);
    await expect(service.update('r1', { permissions: [] }, lead)).rejects.toMatchObject({
      status: 409,
    });
    await service.update('r1', { name: 'Desk' }, lead);
    await service.update('r1', { permissions: [] }, boss);
    expect(repo.update).toHaveBeenCalledTimes(2);
  });

  it('puts every resource in a part of the admin', () => {
    const catalog = service.permissionCatalog();
    expect(catalog.map((r) => r.resource).sort()).toEqual(
      PERMISSION_CATALOG.map((r) => r.resource).sort(),
    );
    expect(catalog.find((r) => r.resource === 'users')).toMatchObject({ section: { key: 'team' } });
  });
});
