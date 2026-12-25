import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../../common/clock';
import {
  CONNECTIONS_REPOSITORY,
  type IConnectionsRepository,
} from '../interfaces/connections.repository.interface';
import { PRUNE_AD_SIGNALS } from './conversion.jobs';

/** How long what matches a request to an advert is kept: past it no platform takes it anyway. */
export const AD_SIGNALS_DAYS = 180;

@Injectable()
@HandlesJob(PRUNE_AD_SIGNALS)
export class PruneAdSignalsHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(PruneAdSignalsHandler.name);

  constructor(
    @Inject(CONNECTIONS_REPOSITORY) private readonly repo: IConnectionsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle(): Promise<void> {
    const before = new Date(this.now().getTime() - AD_SIGNALS_DAYS * 24 * 60 * 60 * 1000);
    const forgotten = await this.repo.prune(before);
    if (forgotten > 0) this.logger.log(`${forgotten} old ad signals and deliveries forgotten`);
  }
}
