import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import {
  CONNECTIONS_SERVICE,
  type IConnectionsService,
} from '../interfaces/connections.service.interface';
import { CONVERSION_HAPPENED, type ConversionHappenedData } from './conversion.jobs';

@Injectable()
@HandlesJob(CONVERSION_HAPPENED)
export class ConversionHappenedHandler implements JobHandler<ConversionHappenedData> {
  constructor(@Inject(CONNECTIONS_SERVICE) private readonly connections: IConnectionsService) {}

  handle({ conversionId }: ConversionHappenedData): Promise<void> {
    return this.connections.spread(conversionId);
  }
}
