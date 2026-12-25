import { Body, Controller, HttpCode, HttpStatus, Inject, Post } from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Public } from '@rawasi/nest-auth';
import { RecordMarketingContactDto, RecordMarketingVisitDto } from './dto/visit.dto';
import {
  MARKETING_VISITS_SERVICE,
  type IMarketingVisitsService,
} from './interfaces/visits.interface';

/**
 * What the site says of its visits (`@Public`: its visitors have no account), each visitor under
 * the app's own limit a minute (`visitorOf`, in app.module.ts).
 */
@ApiTags('site')
@Public()
@Controller('site/marketing')
export class MarketingVisitsController {
  constructor(@Inject(MARKETING_VISITS_SERVICE) private readonly visits: IMarketingVisitsService) {}

  @Post('visits')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'A visit began, or saw a page for the first time: counted by what brought it',
  })
  @ApiNoContentResponse()
  @ApiTooManyRequestsResponse()
  visited(@Body() dto: RecordMarketingVisitDto) {
    return this.visits.visited(dto);
  }

  @Post('contacts')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'WhatsApp or the phone pressed: counted for the page and the advert' })
  @ApiNoContentResponse()
  @ApiTooManyRequestsResponse()
  contacted(@Body() dto: RecordMarketingContactDto) {
    return this.visits.contacted(dto);
  }
}
