import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import {
  CONNECTIONS_SERVICE,
  type IConnectionsService,
} from '../interfaces/connections.service.interface';
import { SEND_CONVERSION, SEND_CONVERSION_TRIES, type SendConversionData } from './conversion.jobs';

@Injectable()
@HandlesJob(SEND_CONVERSION)
export class SendConversionHandler implements JobHandler<SendConversionData> {
  constructor(@Inject(CONNECTIONS_SERVICE) private readonly connections: IConnectionsService) {}

  handle({ deliveryId }: SendConversionData, ctx: JobContext): Promise<void> {
    return this.connections.send(deliveryId, ctx.attempt >= SEND_CONVERSION_TRIES);
  }
}
