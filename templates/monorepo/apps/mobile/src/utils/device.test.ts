import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Platform } from 'react-native';
import { deviceName } from './device';

/** A phone of this kind: its system, version and constants as React Native reports them. */
function asPhone(os: 'ios' | 'android' | 'web', version: string, constants: object = {}) {
  jest.replaceProperty(Platform, 'OS', os);
  jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version);
  jest.spyOn(Platform, 'constants', 'get').mockReturnValue({ ...Platform.constants, ...constants });
}

describe('deviceName', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('names an iPhone (or an iPad) and its system', () => {
    asPhone('ios', '18.1', { interfaceIdiom: 'phone' });
    expect(deviceName()).toBe('iPhone · iOS 18.1');
    asPhone('ios', '18.1', { interfaceIdiom: 'pad' });
    expect(deviceName()).toBe('iPad · iOS 18.1');
  });

  it('names an Android phone by its model', () => {
    asPhone('android', '35', { Model: 'Pixel 9', Release: '15' });
    expect(deviceName()).toBe('Pixel 9 · Android 15');
  });

  it('says nothing in the web preview', () => {
    asPhone('web', '');
    expect(deviceName()).toBeUndefined();
  });
});
