import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../common/clock';
import { TRASH_SERVICE, type ITrashService } from '../interfaces/trash.interface';
import { KEEP_DAYS } from '../trash.service';
import { EMPTY_TRASH } from './empty-trash.job';

const DAY = 86_400_000;

@Injectable()
@HandlesJob(EMPTY_TRASH)
export class EmptyTrashHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(EmptyTrashHandler.name);

  constructor(
    @Inject(TRASH_SERVICE) private readonly trash: ITrashService,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle(_: Record<string, never>, ctx: JobContext): Promise<void> {
    const gone = await this.trash.empty(new Date(this.now().getTime() - KEEP_DAYS * DAY));
    this.logger.log(`${ctx.name}: ${gone} gone for good`);
  }
}
