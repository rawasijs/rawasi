import { Platform } from 'react-native';

/**
 * What this phone calls itself in the person's list of signed-in devices: `iPhone · iOS 18.1`,
 * `Pixel 9 · Android 15`. Undefined in the web preview (the API then says «جهاز غير معروف»).
 */
export function deviceName(): string | undefined {
  if (Platform.OS === 'ios') {
    const kind = Platform.constants.interfaceIdiom === 'pad' ? 'iPad' : 'iPhone';
    return `${kind} · iOS ${String(Platform.Version)}`;
  }
  if (Platform.OS === 'android') {
    const { Model, Release } = Platform.constants;
    return `${Model || 'Android'} · Android ${Release}`;
  }
  return undefined;
}
