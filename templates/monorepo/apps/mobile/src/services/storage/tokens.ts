import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import type { TokenStore } from '@starter/api-client';

const KEY = 'app.refresh';

/**
 * The refresh token between launches: the phone's keychain (iOS) or keystore (Android), never
 * plain storage. The web build (a preview) has only the browser's storage.
 */
export const tokenStore: TokenStore =
  Platform.OS === 'web'
    ? {
        read: () => globalThis.localStorage?.getItem(KEY) ?? null,
        write: (token) =>
          token === null
            ? globalThis.localStorage?.removeItem(KEY)
            : globalThis.localStorage?.setItem(KEY, token),
      }
    : {
        read: () => SecureStore.getItem(KEY),
        write: (token) => {
          if (token === null) void SecureStore.deleteItemAsync(KEY);
          else SecureStore.setItem(KEY, token);
        },
      };
