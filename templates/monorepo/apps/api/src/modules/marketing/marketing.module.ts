import { Global, Module } from '@nestjs/common';
import { conversionHttp } from '@rawasi/marketing/server';
import { CmsModule } from '../cms/cms.module';
import { ConnectionsController } from './connections/connections.controller';
import { ConnectionsRepository } from './connections/connections.repository';
import { ConnectionsService } from './connections/connections.service';
import { CONNECTIONS_REPOSITORY } from './connections/interfaces/connections.repository.interface';
import {
  CONNECTIONS_SERVICE,
  CONVERSION_HTTP,
} from './connections/interfaces/connections.service.interface';
import { ConversionHappenedHandler } from './connections/jobs/conversion-happened.handler';
import { PruneAdSignalsHandler } from './connections/jobs/prune-ad-signals.handler';
import { SendConversionHandler } from './connections/jobs/send-conversion.handler';
import { ConversionsRepository } from './conversions/conversions.repository';
import { ConversionsService } from './conversions/conversions.service';
import { CONVERSIONS_REPOSITORY } from './conversions/interfaces/conversions.repository.interface';
import { MARKETING } from './conversions/interfaces/marketing.interface';
import { MARKETING_PAGES_REPOSITORY } from './pages/interfaces/pages.repository.interface';
import { MARKETING_PAGES_SERVICE } from './pages/interfaces/pages.service.interface';
import { MarketingPagesController } from './pages/pages.controller';
import { MarketingPagesRepository } from './pages/pages.repository';
import { MarketingPagesService } from './pages/pages.service';
import { CountsRepository } from './report/counts.repository';
import { COUNTS_REPOSITORY } from './report/interfaces/counts.repository.interface';
import { MARKETING_REPORT_SERVICE } from './report/interfaces/report.service.interface';
import { MarketingReportController } from './report/report.controller';
import { MarketingReportService } from './report/report.service';
import { MARKETING_SPENDS_REPOSITORY } from './spends/interfaces/spends.repository.interface';
import { MARKETING_SPENDS_SERVICE } from './spends/interfaces/spends.service.interface';
import { MarketingSpendsController } from './spends/spends.controller';
import { MarketingSpendsRepository } from './spends/spends.repository';
import { MarketingSpendsService } from './spends/spends.service';
import {
  MARKETING_VISITS_REPOSITORY,
  MARKETING_VISITS_SERVICE,
} from './visits/interfaces/visits.interface';
import { MarketingVisitsController } from './visits/visits.controller';
import { MarketingVisitsRepository } from './visits/visits.repository';
import { MarketingVisitsService } from './visits/visits.service';

/**
 * What marketing costs and what it brings (@rawasi/marketing): the campaigns' pages, where each
 * request came from, the ad platforms told of them, and the report that puts them together.
 *
 * Global, like the activity log: any module counts what it brought in with
 * `@Inject(MARKETING) marketing: IMarketing` (`conversions/interfaces/marketing.interface.ts`).
 */
@Global()
@Module({
  imports: [CmsModule],
  controllers: [
    MarketingReportController,
    MarketingPagesController,
    MarketingSpendsController,
    ConnectionsController,
    MarketingVisitsController,
  ],
  providers: [
    { provide: MARKETING, useClass: ConversionsService },
    { provide: CONVERSIONS_REPOSITORY, useClass: ConversionsRepository },
    { provide: CONNECTIONS_SERVICE, useClass: ConnectionsService },
    { provide: CONNECTIONS_REPOSITORY, useClass: ConnectionsRepository },
    { provide: CONVERSION_HTTP, useValue: conversionHttp },
    ConversionHappenedHandler,
    SendConversionHandler,
    PruneAdSignalsHandler,
    { provide: MARKETING_REPORT_SERVICE, useClass: MarketingReportService },
    { provide: COUNTS_REPOSITORY, useClass: CountsRepository },
    { provide: MARKETING_PAGES_SERVICE, useClass: MarketingPagesService },
    { provide: MARKETING_PAGES_REPOSITORY, useClass: MarketingPagesRepository },
    { provide: MARKETING_SPENDS_SERVICE, useClass: MarketingSpendsService },
    { provide: MARKETING_SPENDS_REPOSITORY, useClass: MarketingSpendsRepository },
    { provide: MARKETING_VISITS_SERVICE, useClass: MarketingVisitsService },
    { provide: MARKETING_VISITS_REPOSITORY, useClass: MarketingVisitsRepository },
  ],
  exports: [MARKETING],
})
export class MarketingModule {}
