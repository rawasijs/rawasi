import { describe, expect, it } from '@jest/globals';
import { apiAddress } from './address';

describe('apiAddress', () => {
  it('takes the address set at build time', () => {
    expect(apiAddress('https://api.example.com/api/v1', '192.168.1.20:8081')).toBe(
      'https://api.example.com/api/v1',
    );
  });

  it('reaches the computer running Expo in development, at the address the phone loaded from', () => {
    expect(apiAddress(undefined, '192.168.1.20:8081')).toBe('http://192.168.1.20:3000/api/v1');
    expect(apiAddress('', '10.0.2.2:8081')).toBe('http://10.0.2.2:3000/api/v1');
    expect(apiAddress(undefined, '[fd00::5]:8081')).toBe('http://[fd00::5]:3000/api/v1');
  });

  it('falls back to localhost with no address (the web preview)', () => {
    expect(apiAddress(undefined, undefined)).toBe('http://localhost:3000/api/v1');
  });
});
