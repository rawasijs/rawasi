import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../common/clock';
import {
  SPREADSHEETS_REPOSITORY,
  type ISpreadsheetsRepository,
} from '../interfaces/spreadsheets.repository.interface';
import { PRUNE_SHEET_IMPORTS } from './prune-sheet-imports.job';

const DAY = 86_400_000;
/** How long an import nobody finished waits for its person. */
export const KEEP_UNFINISHED_DAYS = 2;
/** How long a finished import's refused rows can be downloaded. */
export const KEEP_PROBLEMS_DAYS = 7;

@Injectable()
@HandlesJob(PRUNE_SHEET_IMPORTS)
export class PruneSheetImportsHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(PruneSheetImportsHandler.name);

  constructor(
    @Inject(SPREADSHEETS_REPOSITORY) private readonly repo: ISpreadsheetsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle(_: Record<string, never>, ctx: JobContext): Promise<void> {
    const now = this.now().getTime();
    const pruned = await this.repo.prune(
      new Date(now - KEEP_UNFINISHED_DAYS * DAY),
      new Date(now - KEEP_PROBLEMS_DAYS * DAY),
    );
    this.logger.log(`${ctx.name}: ${pruned.imports} imports, ${pruned.rows} refused rows removed`);
  }
}
