import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

const base = {
  DATABASE_URL: 'postgresql://app:app@localhost:5432/app',
  // rawasi:feature accounts
  JWT_SECRET: 'x'.repeat(40),
  ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
  // rawasi:end accounts
};

describe('loadEnv', () => {
  it('starts from .env.example with only the secrets filled in: an empty value is no value', () => {
    const example = Object.fromEntries(
      readFileSync(join(__dirname, '../../.env.example'), 'utf8')
        .split('\n')
        .filter((l) => /^[A-Z0-9_]+=/.test(l))
        .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
    );
    const env = loadEnv({ ...example, ...base });
    expect(env.CORS_ORIGINS).toEqual([]);
    // rawasi:feature billing
    expect(env).toMatchObject({ PAYMENT_DRIVER: 'none' });
    expect(env.API_URL).toBeUndefined();
    expect(env.PAYMENT_WEBHOOK_SECRET).toBeUndefined();
    // rawasi:end billing
    // rawasi:feature cms
    expect(env).toMatchObject({ STORAGE_DRIVER: 'local' });
    expect(env.S3_ENDPOINT).toBeUndefined();
    // rawasi:end cms
  });

  it('listens on every address, or on the one a proxy on the same server calls', () => {
    expect(loadEnv(base).HOST).toBeUndefined();
    expect(loadEnv({ ...base, HOST: '127.0.0.1' }).HOST).toBe('127.0.0.1');
    // What some shells keep there (the computer's name) is nothing to listen on.
    expect(() => loadEnv({ ...base, HOST: 'my-laptop' })).toThrow(/HOST/);
  });

  it('takes the defaults in development: emails kept in memory', () => {
    expect(loadEnv(base)).toMatchObject({
      NODE_ENV: 'development',
      EMAIL_DRIVER: 'log',
      SMS_DRIVER: 'log',
    });
  });
  // rawasi:feature accounts

  it('takes the local web app for links, and refuses a bad key list', () => {
    expect(loadEnv(base)).toMatchObject({ APP_URL: 'http://localhost:5173', SIGN_UP: 'closed' });
    expect(() => loadEnv({ ...base, ENCRYPTION_KEYS: 'not-a-key' })).toThrow(/ENCRYPTION_KEYS/);
  });
  // rawasi:end accounts

  it('refuses a provider without its settings', () => {
    expect(() => loadEnv({ ...base, EMAIL_DRIVER: 'smtp' })).toThrow(/EMAIL_FROM/);
    expect(() => loadEnv({ ...base, EMAIL_DRIVER: 'smtp' })).toThrow(/SMTP_HOST/);
    expect(() =>
      loadEnv({ ...base, SMS_DRIVER: '4jawaly', SMS_SENDER: 'Acme', SMS_API_KEY: 'k' }),
    ).toThrow(/SMS_API_SECRET/);
  });

  it('prints messages in development with console, needing no sender', () => {
    expect(loadEnv({ ...base, EMAIL_DRIVER: 'console', SMS_DRIVER: 'console' })).toMatchObject({
      EMAIL_DRIVER: 'console',
      SMS_DRIVER: 'console',
    });
  });
  // rawasi:feature accounts

  it('never prints them in production', () => {
    const production = {
      ...base,
      NODE_ENV: 'production',
      APP_URL: 'https://app.acme.sa',
      SITE_URL: 'https://acme.sa',
      SITE_API_KEY: 's'.repeat(40),
      MEDIA_BASE_URL: 'https://api.acme.sa/api/v1/site/media',
    };
    expect(() => loadEnv({ ...production, EMAIL_DRIVER: 'console' })).toThrow(
      /EMAIL_DRIVER: console/,
    );
    expect(() =>
      loadEnv({
        ...production,
        EMAIL_DRIVER: 'resend',
        EMAIL_FROM: 'Acme <no-reply@acme.sa>',
        RESEND_API_KEY: 're_x',
        SMS_DRIVER: 'console',
      }),
    ).toThrow(/SMS_DRIVER: console/);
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
        SITE_URL: 'https://acme.sa',
        SITE_API_KEY: 's'.repeat(40),
        MEDIA_BASE_URL: 'https://api.acme.sa/api/v1/site/media',
      }),
    ).toMatchObject({ EMAIL_DRIVER: 'resend', APP_URL: 'https://app.acme.sa' });
  });
  // rawasi:end accounts
  // rawasi:feature cms

  it('keeps uploads in a folder by default; a bucket needs its name', () => {
    expect(loadEnv(base)).toMatchObject({
      STORAGE_DRIVER: 'local',
      STORAGE_DIR: 'storage',
      MEDIA_MAX_MB: 10,
      SITE_URL: 'http://localhost:5174',
      MEDIA_BASE_URL: 'http://localhost:3000/api/v1/site/media',
    });
    expect(() => loadEnv({ ...base, STORAGE_DRIVER: 's3' })).toThrow(/S3_BUCKET/);
    expect(loadEnv({ ...base, STORAGE_DRIVER: 's3', S3_BUCKET: 'acme' })).toMatchObject({
      S3_BUCKET: 'acme',
    });
  });

  it('refuses, in production, uploads kept in memory and the site or its images on localhost', () => {
    const production = {
      ...base,
      NODE_ENV: 'production',
      EMAIL_DRIVER: 'resend',
      EMAIL_FROM: 'Acme <no-reply@acme.sa>',
      RESEND_API_KEY: 're_x',
      APP_URL: 'https://app.acme.sa',
      STORAGE_DRIVER: 'memory',
    };
    expect(() => loadEnv(production)).toThrow(/MEDIA_BASE_URL[\s\S]*SITE_URL[\s\S]*STORAGE_DRIVER/);
  });

  it('refuses, in production, a site whose visitors would share one limit, and a weak key', () => {
    expect(() => loadEnv({ ...base, NODE_ENV: 'production', SITE_URL: 'https://acme.sa' })).toThrow(
      /SITE_API_KEY/,
    );
    expect(() => loadEnv({ ...base, SITE_API_KEY: 'short' })).toThrow(/SITE_API_KEY/);
    expect(loadEnv(base).SITE_API_KEY).toBeUndefined();
  });
  // rawasi:end cms
});
