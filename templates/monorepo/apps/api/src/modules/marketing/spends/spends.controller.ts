import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  CreateMarketingSpendDto,
  MarketingSpendDto,
  MarketingSpendFilterDto,
  UpdateMarketingSpendDto,
} from './dto/spend.dto';
import {
  MARKETING_SPENDS_SERVICE,
  type IMarketingSpendsService,
} from './interfaces/spends.service.interface';

const P = PERMISSIONS.marketingSpends;

@ApiTags('marketing')
@Controller('marketing/spends')
export class MarketingSpendsController {
  constructor(@Inject(MARKETING_SPENDS_SERVICE) private readonly spends: IMarketingSpendsService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What was spent on adverts, the latest days first (search, channel)' })
  @ApiPaginatedResponse(MarketingSpendDto)
  list(@Query() q: MarketingSpendFilterDto) {
    return this.spends.list(q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A bill for adverts' })
  @ApiOkResponse({ type: MarketingSpendDto })
  @ApiNotFoundResponse()
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.spends.get(id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Write down what was spent on adverts' })
  @ApiCreatedResponse({ type: MarketingSpendDto })
  create(@Body() dto: CreateMarketingSpendDto) {
    return this.spends.create(dto);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change a bill for adverts' })
  @ApiOkResponse({ type: MarketingSpendDto })
  @ApiNotFoundResponse()
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateMarketingSpendDto) {
    return this.spends.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermissions(P.delete)
  @ApiOperation({ summary: 'Delete a bill for adverts: out of the report too' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.spends.remove(id);
  }
}
