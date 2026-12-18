import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../common/clock';
import {
  NOTIFICATIONS_REPOSITORY,
  type INotificationsRepository,
} from '../interfaces/notifications.repository.interface';
import { PRUNE_NOTIFICATIONS } from './prune-notifications.job';

const DAY = 86_400_000;
/** How long a read notification stays in the bell. */
export const KEEP_READ_DAYS = 90;
/** How long the delivery log keeps an attempt. */
export const KEEP_LOG_DAYS = 180;

@Injectable()
@HandlesJob(PRUNE_NOTIFICATIONS)
export class PruneNotificationsHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(PruneNotificationsHandler.name);

  constructor(
    @Inject(NOTIFICATIONS_REPOSITORY) private readonly repo: INotificationsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle(_: Record<string, never>, ctx: JobContext): Promise<void> {
    const now = this.now().getTime();
    const pruned = await this.repo.prune(
      new Date(now - KEEP_READ_DAYS * DAY),
      new Date(now - KEEP_LOG_DAYS * DAY),
    );
    this.logger.log(
      `${ctx.name}: ${pruned.notifications} notifications, ${pruned.deliveries} log entries removed`,
    );
  }
}
