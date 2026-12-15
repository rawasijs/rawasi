import { Global, Module } from '@nestjs/common';
import { CLOCK } from '../common/clock';
import { ENV, loadEnv } from './env';

@Global()
@Module({
  providers: [
    { provide: ENV, useFactory: () => loadEnv() },
    { provide: CLOCK, useValue: () => new Date() },
  ],
  exports: [ENV, CLOCK],
})
export class ConfigModule {}
