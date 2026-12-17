import { Prisma } from '../../../../generated/prisma';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  IStaffRolesRepository,
  StaffRoleWithCount,
} from '../interfaces/staff-roles.repository.interface';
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
    };
    service = new StaffRolesService(repo as unknown as IStaffRolesRepository);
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
    await service.create({
      name: 'Support',
      permissions: ['users:view', 'staff-roles:view', 'users:view'],
    });
    expect(repo.create).toHaveBeenCalledWith({
      name: 'Support',
      description: null,
      permissions: ['staff-roles:view', 'users:view'],
    });
  });
  // rawasi:feature organizations

  it('keeps organization keys too: they count in every organization', async () => {
    repo.create.mockResolvedValue(role());
    repo.findById.mockResolvedValue(role());
    await service.create({ name: 'Support', permissions: ['organizations:view', 'members:view'] });
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({ permissions: ['members:view', 'organizations:view'] }),
    );
  });
  // rawasi:end organizations

  it('refuses an unknown permission before writing', async () => {
    await expect(
      service.create({ name: 'X', permissions: ['rockets:launch'] }),
    ).rejects.toMatchObject({ status: 400 });
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses a name another role has, but not its own', async () => {
    repo.findByName.mockResolvedValue(role({ id: 'other' }));
    await expect(service.create({ name: 'Support', permissions: [] })).rejects.toMatchObject({
      status: 409,
    });
    repo.findById.mockResolvedValue(role());
    repo.findByName.mockResolvedValue(role());
    repo.update.mockResolvedValue(role());
    await service.update('r1', { name: 'Support' });
    expect(repo.update).toHaveBeenCalled();
  });

  it('turns a unique-index race into ROLE_NAME_TAKEN', async () => {
    repo.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
    );
    await expect(service.create({ name: 'Support', permissions: [] })).rejects.toMatchObject({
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

  it('builds the whole catalog for the editor, marking the platform’s', () => {
    const catalog = service.permissionCatalog();
    expect(catalog.find((r) => r.resource === 'users')).toMatchObject({ platform: true });
    // rawasi:feature organizations
    expect(catalog.find((r) => r.resource === 'members')).toMatchObject({ platform: false });
    expect(catalog.find((r) => r.resource === 'organizations')).toMatchObject({ platform: true });
    // rawasi:end organizations
    // rawasi:feature billing
    // Its everyone's-subscriptions key is the platform's; the rest are each organization's.
    expect(catalog.find((r) => r.resource === 'subscriptions')).toMatchObject({ platform: false });
    // rawasi:end billing
  });
});
