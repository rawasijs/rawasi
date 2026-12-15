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

// Screens read their words through i18next, in Arabic, as in the app.
import '@/i18n';
