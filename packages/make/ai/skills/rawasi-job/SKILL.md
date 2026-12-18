---
name: rawasi-job
description: Add background work or a schedule to this Rawasi project (an email after an action, a nightly clean-up, a call to an outside service, anything slow). Use when work should not run inside the request, or must run on a schedule.
---

# A background job

1. Generate it in the module it belongs to:

   ```bash
   pnpm rawasi make:job send-receipt --module invoices --data "invoiceId:uuid"
   pnpm rawasi make:job release-deposits --module invoices --cron "0 * * * *"   # Asia/Riyadh
   ```

2. **Payloads carry ids** (and the organization's id), never whole records or secrets. The handler
   reads the record itself and does nothing when it changed meanwhile.
3. **Enqueue after the commit:** `@Inject(JOB_QUEUE) jobs: JobQueue` →
   `jobs.enqueue(SEND_RECEIPT, { invoiceId }, { dedupeKey: invoiceId })`.
4. Throw to retry with backoff; throw `PermanentJobError` when trying again cannot help.
5. Test the handler with its repository mocked; e2e tests run jobs inline (drain the queue).
