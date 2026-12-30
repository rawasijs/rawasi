import { verifyPassword } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../../database/prisma.service';
import type { Actor } from '../../../../common/authority';
import type {
  IUsersRepository,
  UserAccess,
  UserView,
} from '../interfaces/users.repository.interface';
import { PERMISSION_KEYS } from '../../../../common/permissions';
import type { SetUserAccessDto } from '../dto/user-access.dto';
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
  ownPermissions: 0,
  // rawasi:feature organizations
  organizations: [],
  // rawasi:end organizations
  lastLoginAt: null,
  createdAt: NOW,
  updatedAt: NOW,
  ...over,
});

const access = (over: Partial<UserAccess> = {}): UserAccess => ({
  isAdmin: false,
  role: null,
  granted: [],
  denied: [],
  ...over,
});
const boss: Actor = { userId: 'admin', isAdmin: true, permissions: [] };
/** Someone who manages people, and may only read the forms besides. */
const lead: Actor = {
  userId: 'lead',
  isAdmin: false,
  permissions: ['users:view', 'users:update', 'staff-roles:view'],
};
const self: Actor = { ...boss, userId: 'u1' };

describe('UsersService', () => {
  // rawasi:feature audit
  const record = vi.fn();
  // rawasi:end audit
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
      findRole: vi.fn((id: string) => ({ id, name: 'Support', permissions: ['staff-roles:view'] })),
      findAccess: vi.fn().mockResolvedValue(access()),
      setAccess: vi.fn(),
      otherAdmins: vi.fn().mockResolvedValue(1),
      create: vi.fn().mockResolvedValue(user()),
      update: vi.fn().mockResolvedValue(user()),
      delete: vi.fn(),
      revokeSessions: vi.fn(),
      turnOffTwoFactor: vi.fn(),
    };
    const prisma = {
      $transaction: (fn: (t: unknown) => unknown) => fn(tx),
    } as unknown as PrismaService;
    service = new UsersService(
      repo as unknown as IUsersRepository,
      prisma,
      () => NOW,
      // rawasi:feature audit
      { record },
      // rawasi:end audit
    );
    // rawasi:feature audit
    record.mockClear();
    // rawasi:end audit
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
    await service.create(
      {
        email: 'sara@example.com',
        name: 'Sara',
        password: 'a-long-passphrase',
      },
      boss,
    );
    const data = repo.create.mock.calls[0]![0] as {
      passwordHash: string;
      roleId: string | null;
      locale: string;
    };
    expect(data).toMatchObject({ roleId: null, locale: 'ar' });
    expect(await verifyPassword('a-long-passphrase', data.passwordHash)).toBe(true);
    await service.create(
      {
        email: 'staff@example.com',
        name: 'Staff',
        password: 'a-long-passphrase',
        staffRoleId: 'support',
      },
      boss,
    );
    expect(repo.create.mock.calls[1]![0]).toMatchObject({ roleId: 'support' });
  });

  it('refuses a taken email and an unknown role', async () => {
    repo.emailTaken.mockResolvedValue(true);
    await expect(
      service.create({ email: 'a@b.co', name: 'A', password: 'xxxxxxxx' }, boss),
    ).rejects.toMatchObject({ status: 409 });
    repo.emailTaken.mockResolvedValue(false);
    repo.findRole.mockResolvedValue(null);
    await expect(
      service.create({ email: 'a@b.co', name: 'A', password: 'xxxxxxxx', staffRoleId: 'r' }, boss),
    ).rejects.toMatchObject({
      status: 400,
    });
  });

  it('signs a person out when their password changes or they are deactivated', async () => {
    await service.update('u1', { password: 'another-long-one' }, boss);
    expect(repo.revokeSessions).toHaveBeenCalledWith('u1', NOW, tx);
    repo.revokeSessions.mockClear();
    await service.update('u1', { isActive: false }, boss);
    expect(repo.revokeSessions).toHaveBeenCalledTimes(1);
    repo.revokeSessions.mockClear();
    await service.update('u1', { name: 'S' }, boss);
    expect(repo.revokeSessions).not.toHaveBeenCalled();
  });

  it('never lets someone lock themselves out', async () => {
    await expect(service.update('u1', { isActive: false }, self)).rejects.toMatchObject({
      status: 409,
    });
    await expect(service.update('u1', { staffRoleId: null }, self)).rejects.toMatchObject({
      status: 409,
    });
    await expect(service.remove('u1', self)).rejects.toMatchObject({ status: 409 });
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('keeps a mobile unique, on add and on change', async () => {
    await service.create(
      {
        email: 'sara@example.com',
        name: 'Sara',
        password: 'a-long-passphrase',
        mobile: '+966551234567',
      },
      boss,
    );
    expect(repo.create.mock.calls[0]![0]).toMatchObject({ mobile: '+966551234567' });
    repo.mobileTaken.mockResolvedValue(true);
    await expect(
      service.create(
        { email: 'b@b.co', name: 'B', password: 'xxxxxxxx', mobile: '+966551234567' },
        boss,
      ),
    ).rejects.toMatchObject({ status: 409, response: { errors: [{ code: 'USER_MOBILE_TAKEN' }] } });
    await expect(service.update('u1', { mobile: '+966551234567' }, boss)).rejects.toMatchObject({
      status: 409,
    });
    expect(repo.mobileTaken).toHaveBeenLastCalledWith('+966551234567', 'u1');
    repo.mobileTaken.mockResolvedValue(false);
    await service.update('u1', { mobile: null }, boss);
    expect(repo.update).toHaveBeenLastCalledWith('u1', { mobile: null }, tx);
  });

  it("turns someone's two-step sign-in off (a lost phone), in the same change", async () => {
    await service.update('u1', { twoFactor: false }, boss);
    expect(repo.turnOffTwoFactor).toHaveBeenCalledWith('u1', tx);
    repo.turnOffTwoFactor.mockClear();
    await service.update('u1', { name: 'S' }, boss);
    expect(repo.turnOffTwoFactor).not.toHaveBeenCalled();
  });

  it('404s an unknown person', async () => {
    repo.findById.mockResolvedValue(null);
    repo.findAccess.mockResolvedValue(null);
    await expect(service.get('x')).rejects.toMatchObject({ status: 404 });
    await expect(service.remove('x', boss)).rejects.toMatchObject({ status: 404 });
  });

  it('says what a person ends up with, and what the reader may change of it', async () => {
    repo.findAccess.mockResolvedValue(
      access({
        role: { id: 'r', name: 'Support', permissions: ['staff-roles:view', 'staff-roles:delete'] },
        granted: ['users:delete'],
        denied: ['staff-roles:delete'],
      }),
    );
    expect(await service.access('u1', boss)).toMatchObject({
      permissions: ['staff-roles:view', 'users:delete'],
      locked: null,
    });
    // The menus are beyond the lead: they read it and change nothing.
    expect(await service.access('u1', lead)).toMatchObject({
      grantable: ['staff-roles:view', 'users:view', 'users:update'].sort(
        (a, b) => PERMISSION_KEYS.indexOf(a) - PERMISSION_KEYS.indexOf(b),
      ),
      locked: 'above',
    });
    expect(await service.access('u1', self)).toMatchObject({ locked: 'self' });
  });

  const set = (over: Partial<SetUserAccessDto> = {}): SetUserAccessDto => ({
    isAdmin: false,
    staffRoleId: null,
    granted: [],
    denied: [],
    ...over,
  });
  const codeOf = (work: Promise<unknown>) =>
    work.then(
      () => 'done',
      (e: { response: { errors: { code: string }[] } }) => e.response.errors[0]!.code,
    );

  it('sets a role with keys given and taken', async () => {
    await service.setAccess(
      'u1',
      set({ staffRoleId: 'r', granted: ['staff-roles:view'], denied: ['users:delete'] }),
      lead,
    );
    expect(repo.setAccess).toHaveBeenCalledWith(
      'u1',
      { isAdmin: false, roleId: 'r', granted: ['staff-roles:view'], denied: ['users:delete'] },
      tx,
    );
    // rawasi:feature audit
    expect(record).toHaveBeenCalledWith(
      expect.objectContaining({ entityType: 'users', action: 'updated' }),
      tx,
    );
    // rawasi:end audit
  });

  it('never gives a permission the giver does not hold, by a role or outright', async () => {
    expect(await codeOf(service.setAccess('u1', set({ granted: ['users:delete'] }), lead))).toBe(
      'PERMISSION_NOT_YOURS',
    );
    expect(await codeOf(service.setAccess('u1', set({ isAdmin: true }), lead))).toBe(
      'PERMISSION_NOT_YOURS',
    );
    repo.findRole.mockResolvedValue({ id: 'r', name: 'R', permissions: ['users:create'] });
    expect(await codeOf(service.setAccess('u1', set({ staffRoleId: 'r' }), lead))).toBe(
      'PERMISSION_NOT_YOURS',
    );
    expect(await codeOf(service.update('u1', { staffRoleId: 'r' }, lead))).toBe(
      'PERMISSION_NOT_YOURS',
    );
    expect(
      await codeOf(
        service.create(
          { email: 'a@b.co', name: 'A', password: 'xxxxxxxx', staffRoleId: 'r' },
          lead,
        ),
      ),
    ).toBe('PERMISSION_NOT_YOURS');
    expect(repo.setAccess).not.toHaveBeenCalled();
    expect(repo.create).not.toHaveBeenCalled();
  });

  it('refuses an unknown key, one both given and taken, and one’s own permissions', async () => {
    expect(await codeOf(service.setAccess('u1', set({ granted: ['rockets:launch'] }), boss))).toBe(
      'UNKNOWN_PERMISSION',
    );
    const both = set({ granted: ['staff-roles:view'], denied: ['staff-roles:view'] });
    expect(await codeOf(service.setAccess('u1', both, boss))).toBe('VALIDATION_ERROR');
    expect(await codeOf(service.setAccess('u1', set(), self))).toBe('USER_SELF_CHANGE');
  });

  it('leaves someone who holds more alone: no password, no stopping, no deleting', async () => {
    repo.findAccess.mockResolvedValue(access({ isAdmin: true }));
    expect(await codeOf(service.update('u1', { password: 'mine-from-now' }, lead))).toBe(
      'USER_ABOVE_YOU',
    );
    expect(await codeOf(service.remove('u1', lead))).toBe('USER_ABOVE_YOU');
    expect(await codeOf(service.setAccess('u1', set(), lead))).toBe('USER_ABOVE_YOU');
    expect(repo.update).not.toHaveBeenCalled();
  });

  it('keeps one administrator who can sign in', async () => {
    repo.findAccess.mockResolvedValue(access({ isAdmin: true }));
    repo.otherAdmins.mockResolvedValue(0);
    expect(await codeOf(service.setAccess('u1', set(), boss))).toBe('LAST_ADMIN');
    expect(await codeOf(service.update('u1', { isActive: false }, boss))).toBe('LAST_ADMIN');
    expect(await codeOf(service.remove('u1', boss))).toBe('LAST_ADMIN');
    repo.otherAdmins.mockResolvedValue(1);
    expect(await codeOf(service.setAccess('u1', set(), boss))).toBe('done');
  });
});
