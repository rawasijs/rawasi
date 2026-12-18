import { jest } from '@jest/globals';

// The phone's keychain, kept in memory for tests.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: (key: string) => Promise.resolve(void store.delete(key)),
  };
});

// The safe area, as on a phone (the provider has no native module in tests).
jest.mock(
  'react-native-safe-area-context',
  () =>
    jest.requireActual<{ default: unknown }>('react-native-safe-area-context/jest/mock').default,
);

// rawasi:feature notifications
// Pushes: no native module in tests; a test that asks sets what it answers.
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  requestPermissionsAsync: jest.fn(() => Promise.resolve({ granted: true })),
  setNotificationChannelAsync: jest.fn(() => Promise.resolve(null)),
  getExpoPushTokenAsync: jest.fn(() =>
    Promise.resolve({ type: 'expo', data: 'ExponentPushToken[test-token-0001]' }),
  ),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
}));
// rawasi:end notifications

// Screens read their words through i18next, in Arabic, as in the app.
import '@/i18n';
