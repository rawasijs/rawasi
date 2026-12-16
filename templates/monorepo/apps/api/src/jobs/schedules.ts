import type { JobSchedule } from '@rawasi/nest-jobs';
import { RUN_RENEWALS } from '../modules/billing/jobs/run-renewals.job';
// rawasi:schedule-imports — `pnpm rawasi make:job --cron` adds imports above this line

/**
 * Every cron schedule in the app, in Asia/Riyadh unless one says otherwise. This list is the
 * truth: a schedule removed here is removed from Redis at the next start.
 */
export const SCHEDULES: JobSchedule[] = [
  // Every morning: subscriptions renewed and charged, failed charges tried again.
  { job: RUN_RENEWALS, cron: '10 6 * * *' },
  // rawasi:schedules — `pnpm rawasi make:job --cron` adds schedules above this line
];
