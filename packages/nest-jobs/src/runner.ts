import type { Logger } from '@nestjs/common';
import { runWithContext } from '@rawasi/nest-common';
import {
  PermanentJobError,
  type JobContext,
  type JobEnvelope,
  type JobHandler,
  type JobRun,
} from './job';

/** The person or key that enqueued the job, or the system for a schedule. */
const SYSTEM = { type: 'system', id: 'jobs' } as const;

/** An error's message, never its stack. */
const describe = (e: unknown): string =>
  e instanceof Error ? e.message : typeof e === 'string' ? e : 'unknown error';

export interface RunHooks {
  onRun?: (run: JobRun) => Promise<void> | void;
  now: () => Date;
}

/**
 * Runs one try of a job inside its own request context (the enqueuer's request id and actor, so
 * audit entries and logs line up), logs the outcome without the payload, and reports the run.
 * Rethrows so the driver retries; a `PermanentJobError` is marked so it does not.
 */
export async function runOnce<T>(
  handler: JobHandler<T>,
  envelope: JobEnvelope<T>,
  ctx: JobContext,
  finalTry: boolean,
  hooks: RunHooks,
  logger: Logger,
): Promise<void> {
  const startedAt = hooks.now();
  const report = async (status: JobRun['status'], error?: unknown) => {
    const run: JobRun = {
      id: ctx.id,
      name: ctx.name,
      attempt: ctx.attempt,
      status,
      startedAt,
      durationMs: hooks.now().getTime() - startedAt.getTime(),
      requestId: ctx.requestId,
      ...(error ? { error: describe(error), cause: error } : {}),
    };
    try {
      await hooks.onRun?.(run);
    } catch (e) {
      logger.error(`onRun failed for ${ctx.name}#${ctx.id}: ${describe(e)}`);
    }
  };
  try {
    await runWithContext({ requestId: ctx.requestId, actor: envelope.actor ?? SYSTEM }, () =>
      handler.handle(envelope.data, ctx),
    );
    await report('succeeded');
  } catch (e) {
    const last = finalTry || e instanceof PermanentJobError;
    const message = describe(e);
    if (last)
      logger.error(`${ctx.name}#${ctx.id} failed for good (try ${ctx.attempt}): ${message}`);
    else logger.warn(`${ctx.name}#${ctx.id} try ${ctx.attempt} failed, will retry: ${message}`);
    await report(last ? 'failed' : 'retrying', e);
    throw e;
  }
}
