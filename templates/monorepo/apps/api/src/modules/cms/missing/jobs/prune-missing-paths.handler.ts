import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import {
  CMS_MISSING_SERVICE,
  type ICmsMissingService,
} from '../interfaces/missing.service.interface';
import { PRUNE_MISSING_PATHS } from './prune-missing-paths.job';

@Injectable()
@HandlesJob(PRUNE_MISSING_PATHS)
export class PruneMissingPathsHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(PruneMissingPathsHandler.name);

  constructor(@Inject(CMS_MISSING_SERVICE) private readonly paths: ICmsMissingService) {}

  async handle(_: Record<string, never>, ctx: JobContext): Promise<void> {
    this.logger.log(`${ctx.name}: ${await this.paths.prune()} addresses forgotten`);
  }
}
