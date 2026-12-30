import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import {
  CONNECTIONS_SERVICE,
  type IConnectionsService,
} from '../interfaces/connections.service.interface';
import { TIDY_CONNECTIONS } from './tidy-connections.job';

@Injectable()
@HandlesJob(TIDY_CONNECTIONS)
export class TidyConnectionsHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(TidyConnectionsHandler.name);

  constructor(@Inject(CONNECTIONS_SERVICE) private readonly connections: IConnectionsService) {}

  async handle(): Promise<void> {
    const gone = await this.connections.tidy();
    if (gone > 0) this.logger.log(`Connections tidied: rows=${gone}`);
  }
}
