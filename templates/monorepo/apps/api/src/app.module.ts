import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { JobsModule } from '@rawasi/nest-jobs';
// rawasi:feature cms
import { visitorOf, type IncomingRequest } from '@rawasi/server';
// rawasi:end cms
// rawasi:feature organizations
import { OrganizationAccessModule } from '@rawasi/nest-organizations';
import { ORGANIZATION_KEYS } from './common/permissions';
// rawasi:end organizations
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { NotifyModule } from './notify/notify.module';
// rawasi:feature billing
import { PaymentsModule } from './payments/payments.module';
// rawasi:end billing
import { ENV, type Env } from './config/env';
import { SCHEDULES } from './jobs/schedules';
// rawasi:feature assistant|visitor-chat|articles
import { AiModule } from './modules/ai/ai.module';
// rawasi:end assistant|visitor-chat|articles
// rawasi:feature assistant
import { AssistantModule } from './modules/assistant/assistant.module';
// rawasi:end assistant
// rawasi:feature whatsapp
import { WhatsAppModule } from './modules/whatsapp/whatsapp.module';
// rawasi:end whatsapp
// rawasi:feature attachments
import { AttachmentsModule } from './modules/attachments/attachments.module';
// rawasi:end attachments
// rawasi:feature audit
import { AuditModule } from './modules/audit/audit.module';
// rawasi:end audit
// rawasi:feature accounts
import { AuthModule } from './modules/auth/auth.module';
// rawasi:end accounts
// rawasi:feature billing
import { BillingModule } from './modules/billing/billing.module';
// rawasi:end billing
// rawasi:feature cms
import { CmsModule } from './modules/cms/cms.module';
// rawasi:end cms
// rawasi:feature visitor-chat
import { VisitorChatModule } from './modules/visitor-chat/visitor-chat.module';
// rawasi:end visitor-chat
// rawasi:feature articles
import { ArticlesModule } from './modules/articles/articles.module';
// rawasi:end articles
// rawasi:feature marketing
import { MarketingModule } from './modules/marketing/marketing.module';
// rawasi:end marketing
// rawasi:feature follow-ups
import { FollowUpsModule } from './modules/follow-ups/follow-ups.module';
// rawasi:end follow-ups
// rawasi:feature invoicing
import { InvoicingModule } from './modules/invoicing/invoicing.module';
// rawasi:end invoicing
// rawasi:feature payment-links
import { PaymentLinksModule } from './modules/payment-links/payment-links.module';
// rawasi:end payment-links
// rawasi:feature webhooks
import { WebhooksModule } from './modules/webhooks/webhooks.module';
// rawasi:end webhooks
// rawasi:feature approvals
import { ApprovalsModule } from './modules/approvals/approvals.module';
// rawasi:end approvals
// rawasi:feature notifications
import { NotificationsModule } from './modules/notifications/notifications.module';
// rawasi:end notifications
// rawasi:feature organizations
import { InvitationsModule } from './modules/invitations/invitations.module';
import { MembersModule } from './modules/members/members.module';
import {
  ORGANIZATIONS_REPOSITORY,
  type IOrganizationsRepository,
} from './modules/organizations/interfaces/organizations.repository.interface';
import { OrganizationsModule } from './modules/organizations/organizations.module';
// rawasi:end organizations
// rawasi:feature accounts
import { PlatformModule } from './modules/platform/platform.module';
import { PROBLEMS, type IProblems } from './modules/problems/interfaces/problems.interface';
import { ProblemsModule } from './modules/problems/problems.module';
import { TrashModule } from './modules/trash/trash.module';
import { IntegrationsModule } from './modules/integrations/integrations.module';
// rawasi:end accounts
// rawasi:feature places
import { PlacesModule } from './modules/places/places.module';
// rawasi:end places
// rawasi:feature spreadsheets
import { SpreadsheetsModule } from './modules/spreadsheets/spreadsheets.module';
// rawasi:end spreadsheets
// rawasi:feature organizations
import { RolesModule } from './modules/roles/roles.module';
import { TeamsModule } from './modules/teams/teams.module';
// rawasi:end organizations
// rawasi:imports — `pnpm rawasi make:module` adds imports above this line

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    // Emails and text messages (`Notifier`): EMAIL_DRIVER and SMS_DRIVER pick the providers, until
    // the staff set them in the admin.
    NotifyModule,
    // rawasi:feature billing
    // The payment gateway (PAYMENT_DRIVER), for subscriptions.
    PaymentsModule,
    // rawasi:end billing
    // Requests per address a minute, on any route (one may set its own: `@Throttle`). In memory:
    // fine for one instance. Behind several, pass `storage: new RedisThrottlerStorage(redis)`.
    ThrottlerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        throttlers: [{ limit: env.RATE_LIMIT, ttl: 60_000 }],
        // rawasi:feature cms
        // A call the site's server makes for a visitor counts against that visitor.
        getTracker: (req) =>
          visitorOf(req as unknown as IncomingRequest, env.SITE_API_KEY).ip ?? '',
        // rawasi:end cms
      }),
    }),
    // rawasi:feature accounts
    // What breaks while nobody looks, kept once each, and the staff told of it.
    ProblemsModule,
    // What is deleted, kept 30 days: services delete with @Inject(TRASH).
    TrashModule,
    // rawasi:end accounts
    // Background jobs: inject JOB_QUEUE to enqueue; handlers are providers marked @HandlesJob.
    JobsModule.forRootAsync({
      inject: [
        ENV,
        // rawasi:feature accounts
        PROBLEMS,
        // rawasi:end accounts
      ],
      useFactory: (
        env: Env,
        // rawasi:feature accounts
        problems: IProblems,
        // rawasi:end accounts
      ) => ({
        driver: env.JOBS_DRIVER,
        connection: env.REDIS_URL,
        prefix: 'jobs',
        schedules: SCHEDULES,
        // rawasi:feature accounts
        // One that failed for good is a problem the staff hear of.
        onRun: (run) => problems.job(run),
        // rawasi:end accounts
      }),
    }),
    // rawasi:feature attachments
    // Files attached to any record (PDFs, images), kept in STORAGE_DRIVER.
    AttachmentsModule,
    // rawasi:end attachments
    // rawasi:feature spreadsheets
    // CSV and Excel files in and out of the modules' lists, rows checked in the background.
    SpreadsheetsModule,
    // rawasi:end spreadsheets
    // rawasi:feature payment-links
    // Amounts asked of customers, each paid from a link; a module's record by @Inject(PAYMENT_LINKS).
    PaymentLinksModule,
    // rawasi:end payment-links
    // rawasi:feature webhooks
    // Other systems told of what happens; a module says so with @Inject(WEBHOOKS).
    WebhooksModule,
    // rawasi:end webhooks
    // rawasi:feature approvals
    // What needs others to agree: asked for by people, or by a module with @Inject(APPROVALS).
    ApprovalsModule,
    // rawasi:end approvals
    // rawasi:feature audit
    // The activity log: services record their changes with @Inject(AUDIT).
    AuditModule,
    // rawasi:end audit
    // rawasi:feature accounts
    // Sign-in, and who may call a route: its keys are the person's staff role's (an admin's: all).
    AuthModule,
    // Who sends the emails and the text messages, set and tried from the admin.
    IntegrationsModule,
    // rawasi:end accounts
    // rawasi:feature organizations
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
    // rawasi:end organizations
    // rawasi:feature billing
    // Plans and subscriptions; after AuthModule, so its guard runs after the sign-in's.
    BillingModule,
    // rawasi:end billing
    // rawasi:feature accounts
    // For the people who run the app: every account, their staff roles (and every organization).
    PlatformModule,
    // rawasi:end accounts
    // rawasi:feature cms
    // The site's content (pages, posts, media, menus) and the public site's API.
    CmsModule,
    // rawasi:end cms
    // rawasi:feature visitor-chat
    // The site's chat with its visitors, answered by the AI model from what is published.
    VisitorChatModule,
    // rawasi:end visitor-chat
    // rawasi:feature articles
    // The site's articles, written by the AI model on the days the team picks, and checked.
    ArticlesModule,
    // rawasi:end articles
    // rawasi:feature marketing
    // What marketing costs and brings: the campaigns' pages, the ad platforms, the report.
    MarketingModule,
    // rawasi:end marketing
    // rawasi:feature follow-ups
    // Who goes back to each record the team answers, on which day, and what was said.
    FollowUpsModule,
    // rawasi:end follow-ups
    // rawasi:feature invoicing
    // Tax invoices and credit notes, the seller's details, and its unit with ZATCA (phase 2).
    InvoicingModule,
    // rawasi:end invoicing
    // rawasi:feature notifications
    // A person's bell and the notifications they choose; the staff's log of what was sent.
    NotificationsModule,
    // rawasi:end notifications
    // rawasi:feature assistant|visitor-chat|articles
    // The AI model everything speaks to, set in the admin, and what it costs.
    AiModule,
    // rawasi:end assistant|visitor-chat|articles
    // rawasi:feature assistant
    // The assistant: it reads through the API's routes as the person, and proposes changes.
    AssistantModule,
    // rawasi:end assistant
    // rawasi:feature whatsapp
    // WhatsApp: each organization's number, its conversations with customers, Meta's webhook.
    WhatsAppModule,
    // rawasi:end whatsapp
    // rawasi:feature places
    // Countries, and the Kingdom's regions, governorates and cities, for the pickers.
    PlacesModule,
    // rawasi:end places
    // rawasi:modules — `pnpm rawasi make:module` adds modules above this line
  ],
  // The rate limit, first of every route's guards (with accounts, then who calls and may they).
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
