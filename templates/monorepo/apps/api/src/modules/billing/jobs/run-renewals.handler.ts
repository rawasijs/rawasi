import { Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { SubscriptionsService } from '@rawasi/nest-subscriptions';
import { RUN_RENEWALS } from './run-renewals.job';

/**
 * Once a day (`jobs/schedules.ts`): renews what has come to its renewal date, charging the kept
 * card, and tries failed charges again. One subscription that fails is logged and the rest go on.
 */
@Injectable()
@HandlesJob(RUN_RENEWALS)
export class RunRenewalsHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(RunRenewalsHandler.name);

  constructor(private readonly subscriptions: SubscriptionsService) {}

  async handle(_data: Record<string, never>, ctx: JobContext): Promise<void> {
    const run = await this.subscriptions.runDue();
    this.logger.log(
      `${ctx.name} #${ctx.id}: ${run.renewed} renewed, ${run.paid} paid, ${run.failed} failed, ${run.ended} ended`,
    );
  }
}
