import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { JobsModule } from '@rawasi/nest-jobs';
import { OrganizationAccessModule } from '@rawasi/nest-organizations';
import { ORGANIZATION_KEYS } from './common/permissions';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { NotifyModule } from './notify/notify.module';
// rawasi:feature billing
import { PaymentsModule } from './payments/payments.module';
// rawasi:end billing
import { ENV, type Env } from './config/env';
import { SCHEDULES } from './jobs/schedules';
import { AuthModule } from './modules/auth/auth.module';
// rawasi:feature billing
import { BillingModule } from './modules/billing/billing.module';
// rawasi:end billing
// rawasi:feature cms
import { CmsModule } from './modules/cms/cms.module';
// rawasi:end cms
import { InvitationsModule } from './modules/invitations/invitations.module';
import { MembersModule } from './modules/members/members.module';
import {
  ORGANIZATIONS_REPOSITORY,
  type IOrganizationsRepository,
} from './modules/organizations/interfaces/organizations.repository.interface';
import { OrganizationsModule } from './modules/organizations/organizations.module';
import { PlatformModule } from './modules/platform/platform.module';
import { RolesModule } from './modules/roles/roles.module';
import { TeamsModule } from './modules/teams/teams.module';
// rawasi:imports — `pnpm rawasi make:module` adds imports above this line

/** Requests per address per minute on any route (sign-in has its own, lower limit). */
const DEFAULT_RATE_LIMIT = { limit: 300, ttl: 60_000 };

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    // Emails and text messages (`Notifier`): EMAIL_DRIVER and SMS_DRIVER pick the providers.
    NotifyModule,
    // rawasi:feature billing
    // The payment gateway (PAYMENT_DRIVER), for subscriptions.
    PaymentsModule,
    // rawasi:end billing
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
    // Who may act in which organization: a route naming an organization key acts in the one in
    // `x-organization-id`, through the person's role there (common/permissions.ts).
    OrganizationAccessModule.forRootAsync({
      imports: [OrganizationsModule],
      inject: [ORGANIZATIONS_REPOSITORY],
      useFactory: (resolver: IOrganizationsRepository) => ({
        organizationKeys: ORGANIZATION_KEYS,
        resolver,
      }),
    }),
    // An organization: its details, its members, roles, invitations and teams.
    OrganizationsModule,
    MembersModule,
    RolesModule,
    InvitationsModule,
    TeamsModule,
    // rawasi:feature billing
    // Plans and subscriptions; after AuthModule, so its guard runs after the sign-in's.
    BillingModule,
    // rawasi:end billing
    // For the people who run the app: every organization, every account, their staff roles.
    PlatformModule,
    // rawasi:feature cms
    // The site's content (pages, posts, media, menus) and the public site's API.
    CmsModule,
    // rawasi:end cms
    // rawasi:modules — `pnpm rawasi make:module` adds modules above this line
  ],
})
export class AppModule {}
