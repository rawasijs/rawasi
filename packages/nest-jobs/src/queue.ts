import type { EnqueueOptions, JobDefinition } from './job';

/** Injected where work is handed off: `@Inject(JOB_QUEUE) private readonly jobs: JobQueue`. */
export interface JobQueue {
  /** Queues a job and returns its id. With a `dedupeKey` already waiting, returns that job's id. */
  enqueue<T>(job: JobDefinition<T>, data: T, options?: EnqueueOptions): Promise<string>;
}

export const JOB_QUEUE = Symbol('JOB_QUEUE');
