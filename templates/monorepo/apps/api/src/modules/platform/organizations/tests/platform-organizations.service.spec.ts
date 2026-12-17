import type { Principal } from '@rawasi/nest-auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ORGANIZATION_KEYS } from '../../../../common/permissions';
import type { IInvitationsService } from '../../../invitations/interfaces/invitations.service.interface';
import type { IOrganizationsService } from '../../../organizations/interfaces/organizations.service.interface';
import type { IPlatformOrganizationsRepository } from '../interfaces/platform-organizations.repository.interface';
import { PlatformOrganizationsService } from '../platform-organizations.service';

const NOW = new Date(0);
const view = {
  id: 'o1',
  name: 'Acme',
  locale: 'ar',
  crNumber: null,
  vatNumber: null,
  isActive: true,
  membersCount: 1,
  owners: [{ name: 'Sara', email: 'sara@example.com' }],
  createdAt: NOW,
  updatedAt: NOW,
};
const staff = { type: 'user', id: 'staff', userId: 'staff' } as Principal;

describe('PlatformOrganizationsService', () => {
  let repo: { [K in keyof IPlatformOrganizationsRepository]: ReturnType<typeof vi.fn> };
  let organizations: { create: ReturnType<typeof vi.fn> };
  let invitations: { invite: ReturnType<typeof vi.fn> };
  let service: PlatformOrganizationsService;

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [view], total: 1 }),
      findById: vi.fn().mockResolvedValue(view),
      update: vi.fn(),
      findAccount: vi.fn().mockResolvedValue(null),
    };
    organizations = { create: vi.fn().mockResolvedValue({ id: 'o1', ownerRoleId: 'r-owner' }) };
    invitations = { invite: vi.fn() };
    service = new PlatformOrganizationsService(
      repo as unknown as IPlatformOrganizationsRepository,
      organizations as unknown as IOrganizationsService,
      invitations as unknown as IInvitationsService,
    );
  });

  it('lists every organization, filtered and paged', async () => {
    await service.list({ page: 1, limit: 20, search: 'acme', isActive: false });
    expect(repo.findPage).toHaveBeenCalledWith({
      search: 'acme',
      isActive: false,
      skip: 0,
      take: 20,
    });
  });

  it('takes one on: the owner added at once when their email signs in already', async () => {
    repo.findAccount.mockResolvedValueOnce({ id: 'sara' });
    await service.create(staff, { name: 'Acme', ownerEmail: 'sara@example.com' });
    expect(organizations.create).toHaveBeenCalledWith({ name: 'Acme' }, 'sara');
    expect(invitations.invite).not.toHaveBeenCalled();
  });

  it('takes one on: the owner invited by email otherwise, as the app’s staff', async () => {
    await service.create(staff, { name: 'Acme', ownerEmail: 'new@example.com', locale: 'en' });
    expect(organizations.create).toHaveBeenCalledWith({ name: 'Acme', locale: 'en' }, null);
    expect(invitations.invite).toHaveBeenCalledWith(
      { id: 'o1', roleId: null, isOwner: false, permissions: ORGANIZATION_KEYS },
      staff,
      { email: 'new@example.com', roleId: 'r-owner', locale: 'en' },
    );
  });

  it('suspends and renames, 404 for one that is not there', async () => {
    await service.update('o1', { isActive: false });
    expect(repo.update).toHaveBeenCalledWith('o1', { isActive: false });
    repo.findById.mockResolvedValueOnce(null);
    await expect(service.update('nope', { name: 'X' })).rejects.toMatchObject({ status: 404 });
  });
});
