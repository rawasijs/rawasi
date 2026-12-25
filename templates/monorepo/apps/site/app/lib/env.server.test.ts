import { describe, expect, it } from 'vitest';
import { readEnv } from './env.server';

describe('the site server’s settings', () => {
  it('has what development needs without any', () => {
    expect(readEnv({})).toEqual({
      API_URL: 'http://localhost:3000/api/v1',
      SITE_URL: 'http://localhost:5174',
      APP_URL: 'http://localhost:5173',
      SITE_API_KEY: null,
      TRUST_PROXY_HOPS: 1,
    });
  });

  it('takes addresses with no slash at their end, the admin’s as its origin alone', () => {
    expect(
      readEnv({
        API_URL: 'http://api:3000/api/v1/',
        SITE_URL: ' https://acme.sa ',
        APP_URL: 'https://app.acme.sa/cms',
        SITE_API_KEY: ' the-shared-key ',
        TRUST_PROXY_HOPS: '2',
      }),
    ).toEqual({
      API_URL: 'http://api:3000/api/v1',
      SITE_URL: 'https://acme.sa',
      APP_URL: 'https://app.acme.sa',
      SITE_API_KEY: 'the-shared-key',
      TRUST_PROXY_HOPS: 2,
    });
    // `KEY=` in .env is not set.
    expect(readEnv({ SITE_API_KEY: '', TRUST_PROXY_HOPS: '' })).toMatchObject({
      SITE_API_KEY: null,
      TRUST_PROXY_HOPS: 1,
    });
    expect(readEnv({ TRUST_PROXY_HOPS: '0' }).TRUST_PROXY_HOPS).toBe(0);
  });

  it('stops the server on a wrong one, by its name', () => {
    expect(() => readEnv({ SITE_URL: 'acme.sa' })).toThrow(/SITE_URL/);
    expect(() => readEnv({ API_URL: 'ftp://acme.sa' })).toThrow(/API_URL/);
    expect(() => readEnv({ TRUST_PROXY_HOPS: 'one' })).toThrow(/TRUST_PROXY_HOPS/);
    expect(() => readEnv({ TRUST_PROXY_HOPS: '-1' })).toThrow(/TRUST_PROXY_HOPS/);
  });
});
