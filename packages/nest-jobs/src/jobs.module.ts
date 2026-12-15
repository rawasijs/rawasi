import {
  Inject,
  Injectable,
  Module,
  SetMetadata,
  type DynamicModule,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
  type Provider,
} from '@nestjs/common';
import { DiscoveryModule, DiscoveryService } from '@nestjs/core';
import {
  BullJobsDriver,
  InlineJobQueue,
  type JobsDriver,
  type RedisConnection,
  type Registered,
} from './drivers';
import type { JobDefinition, JobHandler, JobRun, JobSchedule } from './job';
import { JOB_QUEUE } from './queue';

const HANDLES_JOB = 'rawasi:handles-job';

/**
 * Marks a provider as the handler of one job. Register it in its feature module like any
 * provider; the jobs module finds it at start.
 *
 *   @Injectable() @HandlesJob(SEND_RECEIPT)
 *   export class SendReceiptHandler implements JobHandler<{ bookingId: string }> { … }
 */
export const HandlesJob = <T>(job: JobDefinition<T>): ClassDecorator =>
  SetMetadata(HANDLES_JOB, job);

export interface JobsModuleOptions {
  /** `bullmq` (Redis) in every running environment; `inline` in tests and without Redis. */
  driver: 'bullmq' | 'inline';
  /** Redis URL or host options (required for `bullmq`). */
  connection?: RedisConnection;
  /** Redis key prefix (default `jobs`). */
  prefix?: string;
  /** false: enqueue only, never process (default true). */
  workers?: boolean;
  /** Cron schedules: the full list; a schedule removed here is removed from Redis at start. */
  schedules?: JobSchedule[];
  /** Every finished try: write it to a `job_runs` table, count it, alert on `failed`. */
  onRun?: (run: JobRun) => Promise<void> | void;
  keepCompleted?: number;
  keepFailed?: number;
  /** For tests. */
  now?: () => Date;
}

export const JOBS_OPTIONS = Symbol('JOBS_OPTIONS');
const JOBS_DRIVER = Symbol('JOBS_DRIVER');

@Injectable()
class JobsLifecycle implements OnApplicationBootstrap, OnApplicationShutdown {
  constructor(
    private readonly discovery: DiscoveryService,
    @Inject(JOBS_DRIVER) private readonly driver: JobsDriver,
    @Inject(JOBS_OPTIONS) private readonly options: JobsModuleOptions,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const registry = new Map<string, Registered>();
    for (const wrapper of this.discovery.getProviders()) {
      const metatype = wrapper.metatype;
      const instance: unknown = wrapper.instance;
      if (!metatype || !instance) continue;
      const job = Reflect.getMetadata(HANDLES_JOB, metatype) as JobDefinition<unknown> | undefined;
      if (!job) continue;
      if (registry.has(job.name)) throw new Error(`Job "${job.name}" has two handlers`);
      registry.set(job.name, { job, handler: instance as JobHandler<unknown> });
    }
    const schedules = this.options.schedules ?? [];
    if (this.options.workers !== false) {
      const orphan = schedules.find((s) => !registry.has(s.job.name));
      if (orphan) throw new Error(`Job "${orphan.job.name}" is scheduled but has no handler`);
    }
    await this.driver.start(registry, schedules);
  }

  async onApplicationShutdown(): Promise<void> {
    await this.driver.stop();
  }
}

export interface JobsModuleAsyncOptions {
  imports?: DynamicModule['imports'];
  inject?: (string | symbol | (abstract new (...args: never[]) => unknown))[];
  useFactory: (...args: never[]) => JobsModuleOptions | Promise<JobsModuleOptions>;
}

/**
 * Background jobs for the whole app (global): inject `JOB_QUEUE` to enqueue, mark handlers with
 * `@HandlesJob`. Needs `app.enableShutdownHooks()` (setupApp does it) so workers finish cleanly.
 */
@Module({})
export class JobsModule {
  static forRoot(options: JobsModuleOptions): DynamicModule {
    return JobsModule.forRootAsync({ useFactory: () => options });
  }

  static forRootAsync(options: JobsModuleAsyncOptions): DynamicModule {
    const driver: Provider = {
      provide: JOBS_DRIVER,
      inject: [JOBS_OPTIONS],
      useFactory: (o: JobsModuleOptions): JobsDriver => {
        const hooks = { onRun: o.onRun, now: o.now ?? (() => new Date()) };
        if (o.driver === 'inline') return new InlineJobQueue(hooks);
        if (!o.connection)
          throw new Error('JobsModule: the bullmq driver needs a Redis connection');
        return new BullJobsDriver(
          {
            connection: o.connection,
            prefix: o.prefix ?? 'jobs',
            workers: o.workers ?? true,
            keepCompleted: o.keepCompleted ?? 1000,
            keepFailed: o.keepFailed ?? 5000,
          },
          hooks,
        );
      },
    };
    return {
      module: JobsModule,
      global: true,
      imports: [DiscoveryModule, ...(options.imports ?? [])],
      providers: [
        { provide: JOBS_OPTIONS, inject: options.inject ?? [], useFactory: options.useFactory },
        driver,
        { provide: JOB_QUEUE, useExisting: JOBS_DRIVER },
        JobsLifecycle,
      ],
      exports: [JOB_QUEUE],
    };
  }
}
