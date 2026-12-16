import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { HttpError } from '@rawasi/http';
import { act, renderHook } from '@testing-library/react-native';
import { router } from 'expo-router';
import { api } from '@/services/api';
import { useSessionsStore } from '@/store';
import { useChangePasswordData } from './useChangePasswordData';

jest.mock('@/services/api', () => ({ api: { auth: { password: { change: jest.fn() } } } }));
jest.mock('expo-router', () => ({ router: { back: jest.fn() } }));

const change = api.auth.password.change as jest.MockedFunction<typeof api.auth.password.change>;

describe('useChangePasswordData', () => {
  beforeEach(() => {
    change.mockReset();
  });

  it('checks both fields before asking the API', async () => {
    const { result } = await renderHook(() => useChangePasswordData());
    await act(() => result.current.set('newPassword')('short'));
    await act(() => result.current.save());
    expect(result.current.errors).toEqual({
      currentPassword: 'هذا الحقل مطلوب.',
      newPassword: 'كلمة المرور 8 أحرف على الأقل.',
    });
    expect(change).not.toHaveBeenCalled();
  });

  it('changes it, marks my devices for reloading, and goes back', async () => {
    change.mockResolvedValue(undefined);
    const { result } = await renderHook(() => useChangePasswordData());
    await act(() => result.current.set('currentPassword')('the-old-one'));
    await act(() => result.current.set('newPassword')('a-new-long-password'));
    await act(() => result.current.save());
    expect(change).toHaveBeenCalledWith({
      currentPassword: 'the-old-one',
      newPassword: 'a-new-long-password',
    });
    expect(useSessionsStore.getState().stale).toBe(true);
    expect(router.back).toHaveBeenCalled();
  });

  it('says a wrong current password under its field', async () => {
    change.mockRejectedValue(
      new HttpError({
        status: 400,
        code: 'CURRENT_PASSWORD_WRONG',
        message: 'x',
        errors: [{ code: 'CURRENT_PASSWORD_WRONG', field: 'currentPassword', message: 'wrong' }],
      }),
    );
    const { result } = await renderHook(() => useChangePasswordData());
    await act(() => result.current.set('currentPassword')('not-it'));
    await act(() => result.current.set('newPassword')('a-new-long-password'));
    await act(() => result.current.save());
    expect(result.current.errors.currentPassword).toBe('wrong');
    expect(result.current.failure).toBeNull();
    expect(result.current.busy).toBe(false);
  });
});
