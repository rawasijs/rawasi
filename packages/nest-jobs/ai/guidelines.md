Background work and schedules: anything slow, external or after the commit is a job, never work
done inside the request.

- `export const SEND_RECEIPT = defineJob<{ invoiceId: string }>('send-receipt', { attempts, backoffMs })`;
  its handler is a provider marked `@HandlesJob(SEND_RECEIPT)` implementing `JobHandler<T>`.
- Enqueue with `@Inject(JOB_QUEUE) jobs: JobQueue` → `jobs.enqueue(SEND_RECEIPT, { invoiceId },
{ dedupeKey })`, after the transaction commits.
- **Payloads carry ids** (and the organization's id), never whole records or secrets: the handler
  reads the record, and does nothing when it changed meanwhile.
- Throw to retry (backoff); throw `PermanentJobError` when trying again cannot help.
- Schedules live in one list (`JobSchedule[]`, cron in Asia/Riyadh) and run once across instances.
- Production: the `bullmq` driver with Redis (`bullmq` 5, or 6 with `ioredis` installed beside it); development and tests: `inline`
  (`InlineJobQueue.drain()` waits for them in a test).
