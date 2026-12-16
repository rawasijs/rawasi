import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { JobsModule } from '@rawasi/nest-jobs';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { NotifyModule } from './notify/notify.module';
import { PaymentsModule } from './payments/payments.module';
import { ENV, type Env } from './config/env';
import { SCHEDULES } from './jobs/schedules';
import { AuthModule } from './modules/auth/auth.module';
import { BillingModule } from './modules/billing/billing.module';
import { CmsModule } from './modules/cms/cms.module';
import { InvitationsModule } from './modules/invitations/invitations.module';
import { RolesModule } from './modules/roles/roles.module';
import { UsersModule } from './modules/users/users.module';
// rawasi:imports — `pnpm rawasi make:module` adds imports above this line

/** Requests per address per minute on any route (sign-in has its own, lower limit). */
const DEFAULT_RATE_LIMIT = { limit: 300, ttl: 60_000 };

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    // Emails and text messages (`Notifier`): EMAIL_DRIVER and SMS_DRIVER pick the providers.
    NotifyModule,
    // The payment gateway (PAYMENT_DRIVER), for subscriptions.
    PaymentsModule,
    // In memory: fine for one instance. Behind several, pass `storage: new RedisThrottlerStorage(redis)`.
    ThrottlerModule.forRoot([DEFAULT_RATE_LIMIT]),
    // Background jobs: inject JOB_QUEUE to enqueue; handlers are providers marked @HandlesJob.
    JobsModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        driver: env.JOBS_DRIVER,
        connection: env.REDIS_URL,
        prefix: 'jobs',
        schedules: SCHEDULES,
      }),
    }),
    AuthModule,
    UsersModule,
    InvitationsModule,
    RolesModule,
    // Plans and subscriptions; after AuthModule, so its guard runs after the sign-in's.
    BillingModule,
    // The site's content (pages, posts, media, menus) and the public site's API.
    CmsModule,
    // rawasi:modules — `pnpm rawasi make:module` adds modules above this line
  ],
})
export class AppModule {}
