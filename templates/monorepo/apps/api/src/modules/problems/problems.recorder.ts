import { HttpException, Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import type { FailedRequest } from '@rawasi/nest-common';
import type { JobRun } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../common/clock';
import { problemOf, type ProblemData } from './common/problem-of';
import {
  PROBLEMS_REPOSITORY,
  type IProblems,
  type IProblemsRepository,
} from './interfaces/problems.interface';
import { ProblemNotices } from './problems.notices';

/** How long the next ones of an error just written are counted before they are written together. */
export const GATHER_MS = 10_000;

/**
 * Keeps what failed, and has the staff told. The first of an error is written at once; those that
 * follow within seconds are counted and written together, so a fault in a busy route does not
 * become a storm of writes. What cannot be kept (the database itself is down) is only logged.
 */
@Injectable()
export class ProblemsRecorder implements IProblems, OnModuleDestroy {
  private readonly logger = new Logger(ProblemsRecorder.name);
  private readonly gathering = new Map<
    string,
    { times: number; last: ProblemData; timer: NodeJS.Timeout }
  >();
  private readonly writing = new Set<Promise<void>>();

  constructor(
    @Inject(PROBLEMS_REPOSITORY) private readonly repo: IProblemsRepository,
    private readonly notices: ProblemNotices,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  request(exception: unknown, at: FailedRequest): void {
    // Said on purpose, with a code of its own: a provider that did not answer, a site that is closed.
    if (exception instanceof HttpException && exception.getStatus() !== 500) return;
    this.report(problemOf('api', `${at.method} ${at.route}`.trim(), exception, at.requestId));
  }

  job(run: JobRun): void {
    if (run.status !== 'failed') return;
    this.report(problemOf('job', run.name, run.cause ?? run.error, run.requestId));
  }

  report(problem: ProblemData): void {
    const same = this.gathering.get(problem.fingerprint);
    if (same) {
      same.times += 1;
      same.last = problem;
      return;
    }
    const timer = setTimeout(() => this.settle(problem.fingerprint), GATHER_MS);
    timer.unref();
    this.gathering.set(problem.fingerprint, { times: 0, last: problem, timer });
    this.write(problem, 1);
  }

  /** What was counted, written: when its time comes, and before the API stops. */
  async flush(): Promise<void> {
    for (const fingerprint of [...this.gathering.keys()]) this.settle(fingerprint);
    await Promise.all([...this.writing]);
  }

  onModuleDestroy(): Promise<void> {
    return this.flush();
  }

  private settle(fingerprint: string): void {
    const gathered = this.gathering.get(fingerprint);
    if (!gathered) return;
    clearTimeout(gathered.timer);
    this.gathering.delete(fingerprint);
    if (gathered.times > 0) this.write(gathered.last, gathered.times);
  }

  private write(problem: ProblemData, times: number): void {
    const done = this.repo
      .record(problem, times, this.now())
      .then(() => this.notices.tell())
      .catch((e: unknown) =>
        this.logger.error(`Not kept: ${e instanceof Error ? e.message : 'unknown error'}`),
      )
      .finally(() => this.writing.delete(done));
    this.writing.add(done);
  }
}
