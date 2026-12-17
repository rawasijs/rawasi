import { Global, Module } from '@nestjs/common';
// rawasi:feature accounts
import { SecretBox } from '@rawasi/server';
// rawasi:end accounts
import { CLOCK } from '../common/clock';
import { ENV, loadEnv } from './env';
// rawasi:feature accounts
import type { Env } from './env';

/** `ENCRYPTION_KEYS` (`id:base64,…`, the first one current) as a SecretBox. */
const secretBox = (env: Env) => {
  const keys = env.ENCRYPTION_KEYS.split(',').map((k) => k.split(':') as [string, string]);
  return new SecretBox({ keys: Object.fromEntries(keys), currentKeyId: keys[0]![0] });
};
// rawasi:end accounts

/**
 * The settings and the clock (with accounts, and the SecretBox: secrets kept in the database),
 * everywhere.
 */
@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    { provide: CLOCK, useValue: () => new Date() },
    // rawasi:feature accounts
    { provide: SecretBox, inject: [ENV], useFactory: secretBox },
    // rawasi:end accounts
  ],
  exports: [
    ENV,
    CLOCK,
    // rawasi:feature accounts
    SecretBox,
    // rawasi:end accounts
  ],
})
export class ConfigModule {}
