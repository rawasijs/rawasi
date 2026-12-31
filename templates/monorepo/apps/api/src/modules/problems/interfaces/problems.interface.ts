import type { FailedRequest, ListQuery } from '@rawasi/nest-common';
import type { JobRun } from '@rawasi/nest-jobs';
import type { Paginated } from '@rawasi/shared';
import type { ProblemData, ProblemSource } from '../common/problem-of';
import type {
  ProblemDetailDto,
  ProblemDto,
  ProblemsQueryDto,
  ReportPageErrorDto,
  ServerHealthDto,
} from '../dto/problem.dto';

/** What failed, told by whoever saw it: never waited for, and never throws. */
export const PROBLEMS = Symbol('PROBLEMS');
export interface IProblems {
  /** An answer of 500 and above (`setupApp`'s `onError`). One made on purpose is not a problem. */
  request(exception: unknown, at: FailedRequest): void;
  /** A job's run (`JobsModule`'s `onRun`): kept when it failed for good. */
  job(run: JobRun): void;
  report(problem: ProblemData): void;
}

export const PROBLEMS_SERVICE = Symbol('PROBLEMS_SERVICE');
export interface IProblemsService {
  list(q: ListQuery<ProblemsQueryDto>): Promise<Paginated<ProblemDto>>;
  get(id: string): Promise<ProblemDetailDto>;
  resolve(id: string, userId: string): Promise<ProblemDetailDto>;
  server(): Promise<ServerHealthDto>;
  reportPage(dto: ReportPageErrorDto): void;
}

export interface ProblemRow {
  id: string;
  source: string;
  place: string;
  name: string;
  message: string;
  stack: string | null;
  count: number;
  requestId: string | null;
  firstAt: Date;
  lastAt: Date;
  resolvedAt: Date | null;
  resolvedBy: { id: string; name: string } | null;
}

export const PROBLEMS_REPOSITORY = Symbol('PROBLEMS_REPOSITORY');
export interface IProblemsRepository {
  /** Counts it, or keeps it the first time; one that was resolved is open again, and told again. */
  record(problem: ProblemData, times: number, at: Date): Promise<void>;
  findPage(q: {
    open: boolean;
    source?: ProblemSource;
    skip: number;
    take: number;
  }): Promise<{ rows: Omit<ProblemRow, 'stack'>[]; total: number }>;
  findById(id: string): Promise<ProblemRow | null>;
  resolve(id: string, userId: string, at: Date): Promise<void>;
  /** The server's checks that pass now: theirs of this source are over, but for `except`. */
  resolveSource(source: ProblemSource, except: string | null, at: Date): Promise<void>;
  /** The open ones nobody was told of, taken by this caller alone. */
  takeUntold(at: Date): Promise<Pick<ProblemRow, 'id' | 'source' | 'place' | 'name' | 'message'>[]>;
  toldSince(since: Date): Promise<number>;
  /** What was not met since, gone. */
  prune(before: Date): Promise<number>;
  /** The staff who may see them. */
  watchers(): Promise<{ id: string; email: string; locale: string }[]>;
}
