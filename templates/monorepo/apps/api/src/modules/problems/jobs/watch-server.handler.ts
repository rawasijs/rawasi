import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { serverProblem } from '../common/problem-of';
import {
  backupProblem,
  diskOf,
  isDiskLow,
  readBackupStatus,
  SERVER_PROBLEMS,
} from '../common/server-health';
import { PROBLEMS_REPOSITORY, type IProblemsRepository } from '../interfaces/problems.interface';
import { ProblemNotices } from '../problems.notices';
import { WATCH_SERVER } from './watch-server.job';

/** How long a problem is kept after it was last met. */
export const KEEP_DAYS = 90;
const DAY = 86_400_000;

@Injectable()
@HandlesJob(WATCH_SERVER)
export class WatchServerHandler implements JobHandler<Record<string, never>> {
  constructor(
    @Inject(PROBLEMS_REPOSITORY) private readonly repo: IProblemsRepository,
    private readonly notices: ProblemNotices,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle(_: Record<string, never>, _ctx: JobContext): Promise<void> {
    const now = this.now();
    const file = this.env.BACKUP_STATUS_FILE;
    if (file) await this.say('backup', backupProblem(await readBackupStatus(file), now), now);
    // A computer someone develops on may be as full as they like.
    if (this.env.NODE_ENV === 'production') {
      const low = isDiskLow(await diskOf(process.cwd()));
      await this.say('server', low ? SERVER_PROBLEMS.DISK_LOW : null, now);
    }
    await this.repo.prune(new Date(now.getTime() - KEEP_DAYS * DAY));
    await this.notices.tell(true);
  }

  /** What is wrong now is met once more; what is not any longer is over, without anyone. */
  private async say(source: 'backup' | 'server', code: string | null, now: Date): Promise<void> {
    if (code) await this.repo.record(serverProblem(source, code), 1, now);
    await this.repo.resolveSource(source, code, now);
  }
}
