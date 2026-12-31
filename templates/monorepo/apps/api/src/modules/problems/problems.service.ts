import { Inject, Injectable } from '@nestjs/common';
import { paginated } from '@rawasi/shared';
import type { ListQuery } from '@rawasi/nest-common';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import { problemOf, withoutIds, type ProblemSource } from './common/problem-of';
import { diskOf, isDiskLow, readBackupStatus } from './common/server-health';
import type { ProblemDto, ProblemsQueryDto, ReportPageErrorDto } from './dto/problem.dto';
import {
  PROBLEMS,
  PROBLEMS_REPOSITORY,
  type IProblems,
  type IProblemsRepository,
  type IProblemsService,
} from './interfaces/problems.interface';

@Injectable()
export class ProblemsService implements IProblemsService {
  constructor(
    @Inject(PROBLEMS_REPOSITORY) private readonly repo: IProblemsRepository,
    @Inject(PROBLEMS) private readonly problems: IProblems,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async list(q: ListQuery<ProblemsQueryDto>) {
    const { rows, total } = await this.repo.findPage({
      open: q.state !== 'resolved',
      source: q.source,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<ProblemDto>(
      rows.map((r) => ({ ...r, source: r.source as ProblemSource })),
      total,
      q.page,
      q.limit,
    );
  }

  async get(id: string) {
    const problem = await this.repo.findById(id);
    if (!problem) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Problem not found');
    return { ...problem, source: problem.source as ProblemSource };
  }

  async resolve(id: string, userId: string) {
    await this.get(id);
    await this.repo.resolve(id, userId, this.now());
    return this.get(id);
  }

  async server() {
    const file = this.env.BACKUP_STATUS_FILE;
    const [backup, disk] = await Promise.all([
      file ? readBackupStatus(file) : null,
      diskOf(process.cwd()),
    ]);
    return {
      backups: Boolean(file),
      backup,
      disk: disk && { ...disk, low: isDiskLow(disk) },
    };
  }

  reportPage(dto: ReportPageErrorDto) {
    const error = Object.assign(new Error(dto.message), { name: dto.name, stack: dto.stack ?? '' });
    this.problems.report(problemOf('web', withoutIds(dto.path), error));
  }
}
