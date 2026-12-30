import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import { HttpError } from '@rawasi/http';
import type { Member } from '@starter/api-types';
import { api } from '@/services/api';
import { useHomeStore, useMembersStore } from '@/store';
import { useInviteData } from './useInviteData';
import { useMemberFormData } from './useMemberFormData';

// The signed-in person, as the session holds them: the owner of the organization they act in.
const mockSignedIn = {
  status: 'signed-in',
  accessToken: 'a',
  organizationId: 'o1',
  user: {
    id: 'me',
    name: 'سارة',
    email: 'sara@example.com',
    permissions: [],
    isAdmin: false,
    organizations: [
      {
        id: 'o1',
        name: 'Sara Co',
        isActive: true,
        role: { id: 'r-owner', name: 'المالك', isOwner: true },
        permissions: ['members:view', 'members:create', 'members:update', 'members:delete'],
      },
    ],
  },
};
jest.mock('@/services/api', () => ({
  api: {
    members: { changeRole: jest.fn(), remove: jest.fn() },
    invitations: { invite: jest.fn() },
    roles: { lookup: jest.fn() },
  },
  session: { subscribe: () => () => undefined, get: () => mockSignedIn },
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));
// The phone's own question, answered yes at once.
jest.mock('@/utils/confirm', () => ({
  confirmThen: (_: unknown, onConfirm: () => void) => onConfirm(),
}));

const changeRole = api.members.changeRole as jest.MockedFunction<typeof api.members.changeRole>;
const remove = api.members.remove as jest.MockedFunction<typeof api.members.remove>;
const invite = api.invitations.invite as jest.MockedFunction<typeof api.invitations.invite>;

const member = (over: Partial<Member> = {}): Member => ({
  id: 'm1',
  userId: 'u1',
  name: 'ريم',
  email: 'reem@example.com',
  mobile: null,
  isActive: true,
  role: { id: 'r-member', name: 'العضو', isOwner: false },
  ownPermissions: 0,
  teams: [],
  joinedAt: '2026-12-01T09:00:00Z',
  ...over,
});

describe('useMemberFormData', () => {
  beforeEach(() => {
    changeRole.mockReset();
    remove.mockReset();
    useMembersStore
      .getState()
      .setPage({ data: [member()], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } }, false);
  });

  it('gives a member another of the organization’s roles, and marks the people stale', async () => {
    changeRole.mockResolvedValue(
      member({ role: { id: 'r-manager', name: 'المدير', isOwner: false } }),
    );
    const { result } = await renderHook(() => useMemberFormData('m1'));
    expect(result.current.role).toEqual({ id: 'r-member', label: 'العضو' });
    expect(result.current.changed).toBe(false);
    await act(() => result.current.setRole({ id: 'r-manager', label: 'المدير' }));
    expect(result.current.changed).toBe(true);
    await act(() => result.current.save());
    expect(changeRole).toHaveBeenCalledWith('m1', { roleId: 'r-manager' });
    expect(useMembersStore.getState().stale).toBe(true);
    expect(useHomeStore.getState().stale).toBe(true);
  });

  it('lets a member go, after asking', async () => {
    remove.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useMemberFormData('m1'));
    await act(() => result.current.remove());
    expect(remove).toHaveBeenCalledWith('m1');
  });

  it('shows what the API refused', async () => {
    changeRole.mockRejectedValue(
      new HttpError({ status: 409, code: 'ORGANIZATION_LAST_OWNER', message: 'x' }),
    );
    const { result } = await renderHook(() => useMemberFormData('m1'));
    await act(() => result.current.setRole({ id: 'r-manager', label: 'المدير' }));
    await act(() => result.current.save());
    expect(result.current.failure).toBe('تبقى للمنشأة مالك واحد على الأقل؛ عيّن مالكًا آخر أولًا.');
  });
});

describe('useInviteData', () => {
  beforeEach(() => {
    invite.mockReset();
  });

  it('checks the email, then invites with the role picked', async () => {
    invite.mockResolvedValue({
      id: 'i1',
      email: 'nawaf@example.com',
      locale: 'ar',
      role: null,
      invitedBy: null,
      sentAt: '2026-12-14T09:00:00Z',
      expiresAt: '2026-12-21T09:00:00Z',
      expired: false,
      createdAt: '2026-12-14T09:00:00Z',
    });
    const { result } = await renderHook(() => useInviteData());
    await act(() => result.current.send());
    expect(result.current.error).toBe('هذا الحقل مطلوب.');
    expect(invite).not.toHaveBeenCalled();
    await act(() => result.current.setEmail(' nawaf@example.com '));
    await act(() => result.current.setRole({ id: 'r-manager', label: 'المدير' }));
    await act(() => result.current.send());
    expect(invite).toHaveBeenCalledWith({
      email: 'nawaf@example.com',
      roleId: 'r-manager',
      locale: 'ar',
    });
  });
});
