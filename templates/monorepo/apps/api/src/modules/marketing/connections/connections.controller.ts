import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseEnumPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CONVERSION_PROVIDERS, type ConversionProviderName } from '@rawasi/marketing/server';
import { RequirePermissions } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import { PERMISSIONS } from '../../../common/permissions';
import {
  MarketingConnectionDto,
  MarketingConnectionTestDto,
  MarketingDeliveryDto,
  MarketingDeliveryFilterDto,
  MarketingRetriedDto,
  UpdateMarketingConnectionDto,
} from './dto/connection.dto';
import {
  CONNECTIONS_SERVICE,
  type IConnectionsService,
} from './interfaces/connections.service.interface';

const P = PERMISSIONS.marketingConnections;
const Provider = () =>
  Param('provider', new ParseEnumPipe(Object.fromEntries(CONVERSION_PROVIDERS.map((p) => [p, p]))));
const PROVIDER_PARAM = { name: 'provider', enum: [...CONVERSION_PROVIDERS] };
/** Each asks the platform itself: a few times a minute is plenty. */
const FEW = { default: { limit: 10, ttl: 60_000 } };

/** The ad platforms told, server to server, of what their visitors did (@rawasi/marketing). */
@ApiTags('marketing')
@Controller('marketing')
export class ConnectionsController {
  constructor(@Inject(CONNECTIONS_SERVICE) private readonly connections: IConnectionsService) {}

  @Get('connections')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The ad platforms: how each is connected, and how telling it goes' })
  @ApiOkResponse({ type: [MarketingConnectionDto] })
  list() {
    return this.connections.list();
  }

  @Put('connections/:provider')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Connect a platform, or turn it off (what is left out stays)' })
  @ApiParam(PROVIDER_PARAM)
  @ApiOkResponse({ type: MarketingConnectionDto })
  @ApiBadRequestResponse({
    description: 'VALIDATION_ERROR on `url`: an address inside the network',
  })
  @ApiConflictResponse({
    description: 'MARKETING_CONNECTION_INCOMPLETE: its code or its secret is missing',
  })
  update(@Provider() provider: ConversionProviderName, @Body() dto: UpdateMarketingConnectionDto) {
    return this.connections.update(provider, dto);
  }

  @Post('connections/:provider/test')
  @HttpCode(HttpStatus.OK)
  @Throttle(FEW)
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Try a connection: tells it of someone made up, as a try' })
  @ApiParam(PROVIDER_PARAM)
  @ApiOkResponse({ type: MarketingConnectionTestDto })
  @ApiConflictResponse({
    description: 'MARKETING_CONNECTION_INCOMPLETE, MARKETING_TEST_CODE_NEEDED',
  })
  @ApiTooManyRequestsResponse()
  test(@Provider() provider: ConversionProviderName) {
    return this.connections.test(provider);
  }

  @Post('connections/:provider/retry')
  @HttpCode(HttpStatus.OK)
  @Throttle(FEW)
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Tell a platform again of what it refused in the last week' })
  @ApiParam(PROVIDER_PARAM)
  @ApiOkResponse({ type: MarketingRetriedDto })
  @ApiTooManyRequestsResponse()
  retry(@Provider() provider: ConversionProviderName) {
    return this.connections.retry(provider);
  }

  @Get('deliveries')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What the platforms were told, newest first (a platform, a status)' })
  @ApiPaginatedResponse(MarketingDeliveryDto)
  deliveries(@Query() q: MarketingDeliveryFilterDto) {
    return this.connections.deliveries(q);
  }
}
