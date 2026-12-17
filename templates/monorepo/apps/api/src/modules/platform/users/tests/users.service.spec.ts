import { verifyPassword } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../../database/prisma.service';
import type { IUsersRepository, UserView } from '../interfaces/users.repository.interface';
import { UsersService } from '../users.service';

const NOW = new Date('2026-12-14T09:00:00Z');
const user = (over: Partial<UserView> = {}): UserView => ({
  id: 'u1',
  email: 'sara@example.com',
  name: 'Sara',
  isActive: true,
  isAdmin: false,
  locale: 'ar',
  mobile: null,
  twoFactor: false,
  staffRole: null,
  // rawasi:feature organizations
  organizations: [],
  // rawasi:end organizations
  lastLoginAt: null,
  createdAt: NOW,
  updatedAt: NOW,
  ...over,
});

describe('UsersService', () => {
  let repo: { [K in keyof IUsersRepository]: ReturnType<typeof vi.fn> };
  let service: UsersService;
  const tx = { tx: true };

  beforeEach(() => {
    repo = {
      findPage: vi.fn(),
      lookup: vi.fn(),
      findById: vi.fn().mockResolvedValue(user()),
      emailTaken: vi.fn().mockResolvedValue(false),
      mobileTaken: vi.fn().mockResolvedValue(false),
      staffRoleExists: vi.fn().mockResolvedValue(true),
      create: vi.fn().mockResolvedValue(user()),
      update: vi.fn().mockResolvedValue(user()),
      delete: vi.fn(),
      revokeSessions: vi.fn(),
      turnOffTwoFactor: vi.fn(),
    };
    const prisma = {
      $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    } as unknown as PrismaService;
    service = new UsersService(repo as unknown as IUsersRepository, prisma, () => NOW);
  });

  it('passes filters and paging to the repository', async () => {
    repo.findPage.mockResolvedValue({ rows: [], total: 0 });
    await service.list({ page: 2, limit: 10, search: 's', isActive: false, staffRoleId: 'r' });
    expect(repo.findPage).toHaveBeenCalledWith({
      search: 's',
      staffRoleId: 'r',
      isActive: false,
      skip: 10,
      take: 10,
    });
  });

  it('looks up with the current selection', async () => {
    repo.lookup.mockResolvedValue({ rows: [], total: 0 });
    await service.lookup({ page: 1, limit: 15, includeIds: ['a'] });
    expect(repo.lookup).toHaveBeenCalledWith({ search: undefined, skip: 0, take: 15, ids: ['a'] });
  });

  it('creates with a hashed password and no staff role unless one is given', async () => {
    await service.create({
      email: 'sara@example.com',
      name: 'Sara',
      password: 'a-long-passphrase',
    });
    const data = repo.create.mock.calls[0]![0] as {
      passwordHash: string;
      roleId: string | null;
      locale: string;
    };
    expect(data).toMatchObject({ roleId: null, locale: 'ar' });
    expect(await verifyPassword('a-long-passphrase', data.passwordHash)).toBe(true);
    await service.create({
      email: 'staff@example.com',
      name: 'Staff',
      password: 'a-long-passphrase',
      staffRoleId: 'support',
    });
    expect(repo.create.mock.calls[1]![0]).toMatchObject({ roleId: 'support' });
  });

  it('refuses a taken email and an unknown role', async () => {
    repo.emailTaken.mockResolvedValue(true);
    await expect(
      service.create({ email: 'a@b.co', name: 'A', password: 'xxxxxxxx' }),
    ).rejects.toMatchObject({ status: 409 });
    repo.emailTaken.mockResolvedValue(false);
    repo.staffRoleExists.mockResolvedValue(false);
    await expect(
      service.create({ email: 'a@b.co', name: 'A', password: 'xxxxxxxx', staffRoleId: 'r' }),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  it('signs a person out when their password changes or they are deactivated', async () => {
    await service.update('u1', { password: 'another-long-one' }, 'admin');
    expect(repo.revokeSessions).toHaveBeenCalledWith('u1', NOW, tx);
    repo.revokeSessions.mockClear();
    await service.update('u1', { isActive: false }, 'admin');
    expect(repo.revokeSessions).toHaveBeenCalledTimes(1);
    repo.revokeSessions.mockClear();
    await service.update('u1', { name: 'S' }, 'admin');
    expect(repo.revokeSessions).not.toHaveBeenCalled();
  });

  it('never lets someone lock themselves out', async () => {
    await expect(service.update('u1', { isActive: false }, 'u1')).rejects.toMatchObject({
      status: 409,
    });
    await expect(service.update('u1', { staffRoleId: null }, 'u1')).rejects.toMatchObject({
      status: 409,
    });
    await expect(service.remove('u1', 'u1')).rejects.toMatchObject({ status: 409 });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('keeps a mobile unique, on add and on change', async () => {
    await service.create({
      email: 'sara@example.com',
      name: 'Sara',
      password: 'a-long-passphrase',
      mobile: '+966551234567',
    });
    expect(repo.create.mock.calls[0]![0]).toMatchObject({ mobile: '+966551234567' });
    repo.mobileTaken.mockResolvedValue(true);
    await expect(
      service.create({ email: 'b@b.co', name: 'B', password: 'xxxxxxxx', mobile: '+966551234567' }),
    ).rejects.toMatchObject({ status: 409, response: { errors: [{ code: 'USER_MOBILE_TAKEN' }] } });
    await expect(service.update('u1', { mobile: '+966551234567' }, 'admin')).rejects.toMatchObject({
      status: 409,
    });
    expect(repo.mobileTaken).toHaveBeenLastCalledWith('+966551234567', 'u1');
    repo.mobileTaken.mockResolvedValue(false);
    await service.update('u1', { mobile: null }, 'admin');
    expect(repo.update).toHaveBeenLastCalledWith('u1', { mobile: null }, tx);
  });

  it("turns someone's two-step sign-in off (a lost phone), in the same change", async () => {
    await service.update('u1', { twoFactor: false }, 'admin');
    expect(repo.turnOffTwoFactor).toHaveBeenCalledWith('u1', tx);
    repo.turnOffTwoFactor.mockClear();
    await service.update('u1', { name: 'S' }, 'admin');
    expect(repo.turnOffTwoFactor).not.toHaveBeenCalled();
  });

  it('404s an unknown person', async () => {
    repo.findById.mockResolvedValue(null);
    await expect(service.get('x')).rejects.toMatchObject({ status: 404 });
    await expect(service.remove('x', 'admin')).rejects.toMatchObject({ status: 404 });
  });
});
