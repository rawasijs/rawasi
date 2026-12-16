import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

const base = {
  DATABASE_URL: 'postgresql://app:app@localhost:5432/app',
  JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
};

describe('loadEnv', () => {
  it('takes the defaults in development: emails kept in memory, the local web app', () => {
    expect(loadEnv(base)).toMatchObject({
      NODE_ENV: 'development',
      EMAIL_DRIVER: 'log',
      SMS_DRIVER: 'log',
      APP_URL: 'http://localhost:5173',
    });
  });

  it('refuses a bad key list, and a provider without its settings', () => {
    expect(() => loadEnv({ ...base, ENCRYPTION_KEYS: 'not-a-key' })).toThrow(/ENCRYPTION_KEYS/);
    expect(() => loadEnv({ ...base, EMAIL_DRIVER: 'smtp' })).toThrow(/EMAIL_FROM/);
    expect(() => loadEnv({ ...base, EMAIL_DRIVER: 'smtp' })).toThrow(/SMTP_HOST/);
    expect(() =>
      loadEnv({ ...base, SMS_DRIVER: '4jawaly', SMS_SENDER: 'Acme', SMS_API_KEY: 'k' }),
    ).toThrow(/SMS_API_SECRET/);
  });

  it('refuses, in production, emails that go nowhere and links to localhost', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production' })).toThrow(
      /EMAIL_DRIVER[\s\S]*APP_URL/,
    );
    expect(
      loadEnv({
        ...base,
        NODE_ENV: 'production',
        EMAIL_DRIVER: 'resend',
        EMAIL_FROM: 'Acme <no-reply@acme.sa>',
        RESEND_API_KEY: 're_x',
        APP_URL: 'https://app.acme.sa',
      }),
    ).toMatchObject({ EMAIL_DRIVER: 'resend', APP_URL: 'https://app.acme.sa' });
  });
});
