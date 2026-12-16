import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { HttpError } from '@rawasi/http';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Alert, type AlertButton } from 'react-native';
import type { DeviceSession, Page } from '@starter/api-types';
import { api } from '@/services/api';
import { useSessionsStore } from '@/store';
import { useDevicesData } from './useDevicesData';

jest.mock('@/services/api', () => ({
  api: { auth: { sessions: { list: jest.fn(), end: jest.fn(), endOthers: jest.fn() } } },
}));
jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));

const sessions = api.auth.sessions as jest.Mocked<typeof api.auth.sessions>;
const device = (over: Partial<DeviceSession>): DeviceSession => ({
  id: 's1',
  device: 'Pixel 9 · Android 15',
  createdAt: '2026-12-01T09:00:00Z',
  lastUsedAt: '2026-12-14T08:00:00Z',
  current: false,
  ...over,
});
const page = (data: DeviceSession[]): Page<DeviceSession> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
/** The phone's alert, answered with its red button. */
const answerYes = () =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _text, buttons?: AlertButton[]) => {
    buttons?.find((b) => b.style === 'destructive')?.onPress?.();
  });

describe('useDevicesData', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    useSessionsStore.getState().setFilters({});
    sessions.list.mockResolvedValue(
      page([device({ id: 'here', device: 'iPhone · iOS 18.1', current: true }), device({})]),
    );
    sessions.end.mockResolvedValue(undefined);
    sessions.endOthers.mockResolvedValue(undefined);
  });

  it('loads my devices, 20 at a time, and names one that said nothing', async () => {
    const { result } = await renderHook(() => useDevicesData());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(sessions.list).toHaveBeenCalledWith({ page: 1, limit: 20 });
    expect(result.current.items.map((s) => s.id)).toEqual(['here', 's1']);
    expect(result.current.name(device({ device: null }))).toBe('جهاز غير معروف');
  });

  it('signs a device out after a yes, then loads the list again', async () => {
    const alert = answerYes();
    const { result } = await renderHook(() => useDevicesData());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(() => result.current.end(result.current.items[1]!));
    expect(alert.mock.calls[0]![0]).toBe('إخراج Pixel 9 · Android 15 من حسابك؟');
    await waitFor(() => expect(sessions.end).toHaveBeenCalledWith('s1'));
    await waitFor(() => expect(sessions.list).toHaveBeenCalledTimes(2));
    expect(result.current.ending).toBeNull();
  });

  it('asks nothing of the API when the answer is no', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { result } = await renderHook(() => useDevicesData());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(() => result.current.endOthers());
    expect(sessions.endOthers).not.toHaveBeenCalled();
  });

  it('signs every other device out, and says so if the API refuses', async () => {
    answerYes();
    sessions.endOthers.mockRejectedValueOnce(
      new HttpError({ status: 0, code: 'NETWORK_ERROR', message: 'x' }),
    );
    const { result } = await renderHook(() => useDevicesData());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    await act(() => result.current.endOthers());
    await waitFor(() =>
      expect(result.current.failure).toBe('لا اتصال بالخادم. تأكد من الإنترنت ثم أعد المحاولة.'),
    );
    await act(() => result.current.endOthers());
    await waitFor(() => expect(sessions.endOthers).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(result.current.failure).toBeNull());
  });
});
