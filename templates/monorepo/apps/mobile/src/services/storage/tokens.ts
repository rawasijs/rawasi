import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { TokenStore } from '@starter/api-client';

/**
 * A value kept between launches: the phone's keychain (iOS) or keystore (Android), never plain
 * storage. The web build (a preview) has only the browser's storage.
 */
const stored = (key: string): TokenStore =>
  Platform.OS === 'web'
    ? {
        read: () => globalThis.localStorage?.getItem(key) ?? null,
        write: (value) =>
          value === null
            ? globalThis.localStorage?.removeItem(key)
            : globalThis.localStorage?.setItem(key, value),
      }
    : {
        read: () => SecureStore.getItem(key),
        write: (value) => {
          if (value === null) void SecureStore.deleteItemAsync(key);
          else SecureStore.setItem(key, value);
        },
      };

/** The refresh token; the access token lives in memory only. */
export const tokenStore = stored('app.refresh');

// rawasi:feature organizations
/** The organization chosen last, to act in it again on the next launch. */
export const organizationStore = stored('app.organization');
// rawasi:end organizations
