import type { JobSchedule } from '@rawasi/nest-jobs';
// rawasi:feature accounts
import { WATCH_SERVER } from '../modules/problems/jobs/watch-server.job';
import { EMPTY_TRASH } from '../modules/trash/jobs/empty-trash.job';
// rawasi:end accounts
// rawasi:feature billing
import { RUN_RENEWALS } from '../modules/billing/jobs/run-renewals.job';
// rawasi:end billing
// rawasi:feature notifications
import { PRUNE_NOTIFICATIONS } from '../modules/notifications/jobs/prune-notifications.job';
// rawasi:end notifications
// rawasi:feature spreadsheets
import { PRUNE_SHEET_IMPORTS } from '../modules/spreadsheets/jobs/prune-sheet-imports.job';
// rawasi:end spreadsheets
// rawasi:feature cms
import { PRUNE_MISSING_PATHS } from '../modules/cms/missing/jobs/prune-missing-paths.job';
// rawasi:end cms
// rawasi:feature marketing
import { PRUNE_AD_SIGNALS } from '../modules/marketing/connections/jobs/conversion.jobs';
// rawasi:end marketing
// rawasi:feature approvals
import { APPROVALS_WAITING } from '../modules/approvals/jobs/approvals.jobs';
// rawasi:end approvals
// rawasi:feature follow-ups
import { FOLLOW_UPS_DUE } from '../modules/follow-ups/jobs/follow-up.jobs';
// rawasi:end follow-ups
// rawasi:feature visitor-chat
import { PRUNE_VISITOR_CHATS } from '../modules/visitor-chat/jobs/prune-visitor-chats.job';
// rawasi:end visitor-chat
// rawasi:feature articles
import { PLAN_ARTICLES } from '../modules/articles/jobs/articles.jobs';
// rawasi:end articles
// rawasi:feature webhooks
import { TIDY_WEBHOOKS } from '../modules/webhooks/jobs/webhooks.jobs';
// rawasi:end webhooks
// rawasi:feature connections
import { TIDY_CONNECTIONS } from '../modules/connections/jobs/tidy-connections.job';
// rawasi:end connections
// rawasi:schedule-imports — `pnpm rawasi make:job --cron` adds imports above this line

/**
 * Every cron schedule in the app, in Asia/Riyadh unless one says otherwise. This list is the
 * truth: a schedule removed here is removed from Redis at the next start.
 */
export const SCHEDULES: JobSchedule[] = [
  // rawasi:feature accounts
  // Every hour: the backups and the disk looked at, the staff told of what broke.
  { job: WATCH_SERVER, cron: '5 * * * *' },
  // Every night: what was deleted 30 days ago, gone for good.
  { job: EMPTY_TRASH, cron: '10 4 * * *' },
  // rawasi:end accounts
  // rawasi:feature billing
  // Every morning: subscriptions renewed and charged, failed charges tried again.
  { job: RUN_RENEWALS, cron: '10 6 * * *' },
  // rawasi:end billing
  // rawasi:feature notifications
  // Every night: old read notifications and old delivery log entries removed.
  { job: PRUNE_NOTIFICATIONS, cron: '40 3 * * *' },
  // rawasi:end notifications
  // rawasi:feature spreadsheets
  // Every night: imports left halfway, and old files of refused rows, removed.
  { job: PRUNE_SHEET_IMPORTS, cron: '20 3 * * *' },
  // rawasi:end spreadsheets
  // rawasi:feature cms
  // Every night: addresses asked for in vain that nobody asks for any more, forgotten.
  { job: PRUNE_MISSING_PATHS, cron: '30 3 * * *' },
  // rawasi:end cms
  // rawasi:feature marketing
  // Every night: what matched old requests to adverts, and old deliveries, forgotten.
  { job: PRUNE_AD_SIGNALS, cron: '50 3 * * *' },
  // rawasi:end marketing
  // rawasi:feature approvals
  // Every morning: each person told how many requests wait for them.
  { job: APPROVALS_WAITING, cron: '40 7 * * *' },
  // rawasi:end approvals
  // rawasi:feature follow-ups
  // Every morning, before work: each person told how many wait for them that day.
  { job: FOLLOW_UPS_DUE, cron: '20 7 * * *' },
  // rawasi:end follow-ups
  // rawasi:feature visitor-chat
  // Every night: the visitors' chats of more than 90 days ago, forgotten.
  { job: PRUNE_VISITOR_CHATS, cron: '30 3 * * *' },
  // rawasi:end visitor-chat
  // rawasi:feature articles
  // Every hour: the articles due today are written, and those left halfway taken up again.
  { job: PLAN_ARTICLES, cron: '4 * * * *' },
  // rawasi:end articles
  // rawasi:feature webhooks
  // Every hour: what other systems were to be told and nobody sent, sent; a month ago, forgotten.
  { job: TIDY_WEBHOOKS, cron: '26 * * * *' },
  // rawasi:end webhooks
  // rawasi:feature connections
  // Every night: programs' spent tokens, apps nobody let in, and what was asked 90 days ago, forgotten.
  { job: TIDY_CONNECTIONS, cron: '5 4 * * *' },
  // rawasi:end connections
  // rawasi:schedules — `pnpm rawasi make:job --cron` adds schedules above this line
];
