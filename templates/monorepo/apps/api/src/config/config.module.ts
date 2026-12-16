import { Global, Module } from '@nestjs/common';
import { SecretBox } from '@rawasi/server';
import { CLOCK } from '../common/clock';
import { ENV, loadEnv, type Env } from './env';

/** `ENCRYPTION_KEYS` (`id:base64,…`, the first one current) as a SecretBox. */
const secretBox = (env: Env) => {
  const keys = env.ENCRYPTION_KEYS.split(',').map((k) => k.split(':') as [string, string]);
  return new SecretBox({ keys: Object.fromEntries(keys), currentKeyId: keys[0]![0] });
};

/** The settings, the clock and the SecretBox (secrets kept in the database), everywhere. */
@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    { provide: CLOCK, useValue: () => new Date() },
    { provide: SecretBox, inject: [ENV], useFactory: secretBox },
  ],
  exports: [ENV, CLOCK, SecretBox],
})
export class ConfigModule {}
