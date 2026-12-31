import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import * as Notifications from 'expo-notifications';
import { api } from '@/services/api';
import { appRouteOf, registerPush, unregisterPush } from './push';

let mockIsDevice = true;
let mockProjectId: string | undefined = 'project-1';
jest.mock('expo-device', () => ({
  get isDevice() {
    return mockIsDevice;
  },
}));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    get expoConfig() {
      return { extra: { eas: { projectId: mockProjectId } } };
    },
    easConfig: null,
  },
}));
jest.mock('@/services/api', () => ({
  api: {
    notifications: {
      addDevice: jest.fn(() => Promise.resolve()),
      removeDevice: jest.fn(() => Promise.resolve()),
    },
  },
}));

const addDevice = jest.mocked(api.notifications.addDevice);
const removeDevice = jest.mocked(api.notifications.removeDevice);

describe('push', () => {
  beforeEach(() => {
    mockIsDevice = true;
    mockProjectId = 'project-1';
    addDevice.mockClear();
    removeDevice.mockClear();
  });

  it('sends this phone’s token to the API, and forgets it on signing out', async () => {
    expect(await registerPush()).toBe('ExponentPushToken[test-token-0001]');
    expect(addDevice).toHaveBeenCalledWith(
      'ExponentPushToken[test-token-0001]',
      expect.any(String),
    );
    await unregisterPush();
    expect(removeDevice).toHaveBeenCalledWith('ExponentPushToken[test-token-0001]');
    await unregisterPush();
    expect(removeDevice).toHaveBeenCalledTimes(1);
  });

  it('does nothing on a simulator or without an EAS project', async () => {
    mockIsDevice = false;
    expect(await registerPush()).toBeNull();
    mockIsDevice = true;
    mockProjectId = undefined;
    expect(await registerPush()).toBeNull();
    expect(addDevice).not.toHaveBeenCalled();
  });

  it('does nothing when the person says no', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({
      granted: false,
    } as Awaited<ReturnType<typeof Notifications.getPermissionsAsync>>);
    jest.mocked(Notifications.requestPermissionsAsync).mockResolvedValueOnce({
      granted: false,
    } as Awaited<ReturnType<typeof Notifications.requestPermissionsAsync>>);
    expect(await registerPush()).toBeNull();
    expect(addDevice).not.toHaveBeenCalled();
  });

  it('opens the phone’s screen for a notification’s link', () => {
    const id = '0d5f8a52-1c1e-4a5b-9d7e-6f1a2b3c4d5e';
    expect(appRouteOf(`/invoicing/${id}`)).toEqual({
      pathname: '/invoicing/[id]',
      params: { id },
    });
    // rawasi:feature approvals
    expect(appRouteOf(`/approvals/${id}`)).toEqual({ pathname: '/approvals/[id]', params: { id } });
    expect(appRouteOf('/approvals?scope=waiting')).toBe('/approvals');
    // rawasi:end approvals
    // rawasi:feature payment-links
    expect(appRouteOf(`/payment-links/${id}`)).toEqual({
      pathname: '/payment-links/[id]',
      params: { id },
    });
    // rawasi:end payment-links
    expect(appRouteOf('/subscription')).toBe('/account/subscription');
    expect(appRouteOf('/somewhere-else')).toBe('/notifications');
    expect(appRouteOf(undefined)).toBe('/notifications');
  });
});
