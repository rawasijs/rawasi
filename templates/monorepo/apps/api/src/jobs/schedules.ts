import type { JobSchedule } from '@rawasi/nest-jobs';
// rawasi:schedule-imports — `pnpm rawasi make:job --cron` adds imports above this line

/**
 * Every cron schedule in the app, in Asia/Riyadh unless one says otherwise. This list is the
 * truth: a schedule removed here is removed from Redis at the next start.
 */
export const SCHEDULES: JobSchedule[] = [
  // rawasi:schedules — `pnpm rawasi make:job --cron` adds schedules above this line
];
