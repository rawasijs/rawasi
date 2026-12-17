import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, renderHook } from '@testing-library/react-native';
import type { User } from '@starter/api-types';
import { api } from '@/services/api';
import { useUsersStore } from '@/store';
import { useUserFormData } from './useUserFormData';

// The signed-in person, as the session holds them: one object until it changes.
const mockSignedIn = {
  status: 'signed-in',
  accessToken: 'a',
  user: { id: 'me', name: 'سارة', email: 'sara@example.com', permissions: [], isAdmin: true },
};
jest.mock('@/services/api', () => ({
  api: {
    platform: { users: { create: jest.fn(), update: jest.fn() }, roles: { lookup: jest.fn() } },
    auth: { me: jest.fn(() => new Promise(() => undefined)) },
  },
  session: {
    subscribe: () => () => undefined,
    get: () => mockSignedIn,
    setUser: jest.fn(),
  },
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

const create = api.platform.users.create as jest.MockedFunction<typeof api.platform.users.create>;
const update = api.platform.users.update as jest.MockedFunction<typeof api.platform.users.update>;

const person = (over: Partial<User>): User => ({
  id: 'u1',
  email: 'reem@example.com',
  name: 'ريم',
  isActive: true,
  isAdmin: false,
  locale: 'ar',
  mobile: null,
  twoFactor: false,
  staffRole: { id: 'r1', name: 'المبيعات' },
  organizations: [],
  lastLoginAt: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
  ...over,
});

describe('useUserFormData', () => {
  beforeEach(() => {
    create.mockReset();
    update.mockReset();
    useUsersStore.getState().setPage(
      {
        data: [person({}), person({ id: 'me', name: 'سارة' })],
        meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
      },
      false,
    );
  });

  it('takes a Saudi mobile, or none', async () => {
    const { result } = await renderHook(() => useUserFormData('u1'));
    await act(() => result.current.set('mobile')('123'));
    await act(() => result.current.save());
    expect(result.current.errors.mobile).toBe('اكتب رقم جوال سعوديًا صحيحًا، مثل 0551234567.');
    expect(update).not.toHaveBeenCalled();
    await act(() => result.current.set('mobile')('0551234567'));
    await act(() => result.current.save());
    expect(update).toHaveBeenLastCalledWith(
      'u1',
      expect.objectContaining({ mobile: '0551234567' }),
    );
  });

  it('checks the fields before asking the API', async () => {
    const { result } = await renderHook(() => useUserFormData());
    await act(() => result.current.save());
    expect(result.current.errors).toEqual({
      name: 'الاسم حرفان على الأقل.',
      email: 'هذا الحقل مطلوب.',
      password: 'كلمة المرور 8 أحرف على الأقل.',
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('adds a person (the default role when none is picked) and marks the list stale', async () => {
    create.mockResolvedValue(person({ id: 'u9', name: 'نواف' }));
    const { result } = await renderHook(() => useUserFormData());
    await act(() => result.current.set('name')(' نواف '));
    await act(() => result.current.set('email')('nawaf@example.com'));
    await act(() => result.current.set('password')('a-long-first-password'));
    await act(() => result.current.save());
    expect(create).toHaveBeenCalledWith({
      name: 'نواف',
      email: 'nawaf@example.com',
      password: 'a-long-first-password',
      staffRoleId: undefined,
      locale: 'ar',
    });
    expect(useUsersStore.getState().stale).toBe(true);
  });

  it('stops another person, and never sends a role or a stop for oneself', async () => {
    update.mockResolvedValue(person({}));
    const other = await renderHook(() => useUserFormData('u1'));
    expect(other.result.current.role).toEqual({ id: 'r1', label: 'المبيعات' });
    await act(() => other.result.current.setActive(false));
    await act(() => other.result.current.save());
    expect(update).toHaveBeenLastCalledWith('u1', {
      name: 'ريم',
      mobile: null,
      staffRoleId: 'r1',
      isActive: false,
    });

    const self = await renderHook(() => useUserFormData('me'));
    expect(self.result.current.self).toBe(true);
    await act(() => self.result.current.set('name')('سارة أحمد'));
    await act(() => self.result.current.save());
    expect(update).toHaveBeenLastCalledWith('me', { name: 'سارة أحمد', mobile: null });
  });
});
