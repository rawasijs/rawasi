# @rawasi/nest-jobs

Background jobs and cron schedules (BullMQ), retries, run once across instances.

```bash
pnpm add @rawasi/nest-jobs bullmq ioredis
```

```ts
// a job: a name and its payload (ids, never whole records or secrets)
export const SEND_RECEIPT = defineJob<{ bookingId: string }>('send-receipt', { attempts: 5 });

// its handler: a provider in its own feature module
@Injectable()
@HandlesJob(SEND_RECEIPT)
export class SendReceiptHandler implements JobHandler<{ bookingId: string }> {
  async handle({ bookingId }, ctx) {
    /* throw to retry; PermanentJobError to stop */
  }
}

// app.module.ts
JobsModule.forRoot({
  driver: env.NODE_ENV === 'test' ? 'inline' : 'bullmq',
  connection: env.REDIS_URL,
  schedules: [{ job: RELEASE_DEPOSITS, cron: '0 * * * *' }], // Asia/Riyadh unless timezone is given
  onRun: (run) => jobRuns.record(run), // optional: a job_runs table, alerts; `run.cause` is what was thrown
});

// anywhere
await this.jobs.enqueue(SEND_RECEIPT, { bookingId }, { dedupeKey: bookingId, delayMs: 60_000 });
```

The job runs with the request id and actor of the request that queued it, so its logs and audit
entries line up; a schedule runs as the system. Schedules live in Redis: with any number of
instances each tick runs once, and a schedule removed from the list is removed at the next start.
`workers: false` makes an instance enqueue only. In tests the `inline` driver runs jobs in process
(`await jobs.drain()`).

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
