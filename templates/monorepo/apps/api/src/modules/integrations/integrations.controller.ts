import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseEnumPipe,
  Post,
  Put,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { actorOf } from '../../common/authority';
import { PERMISSIONS } from '../../common/permissions';
import { SERVICE_NAMES, SERVICES_DOCUMENTED, type ServiceName } from './common/services';
import {
  SaveIntegrationDto,
  IntegrationServiceDto,
  IntegrationTestDto,
  TestIntegrationDto,
} from './dto/integrations.dto';
import {
  INTEGRATIONS_SERVICE,
  type IIntegrationsService,
} from './interfaces/integrations.service.interface';

const P = PERMISSIONS.integrations;
const service = new ParseEnumPipe(Object.fromEntries(SERVICE_NAMES.map((s) => [s, s])));
/** Each try sends a real message, and an SMS costs money. */
const TEST_LIMIT = { default: { limit: 10, ttl: 60_000 } };

/** Email, text messages and the payment gateway: who does each, set and tried from the admin. */
@ApiTags('integrations')
@Controller('integrations')
export class IntegrationsController {
  constructor(@Inject(INTEGRATIONS_SERVICE) private readonly integrations: IIntegrationsService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({
    summary: 'Email, SMS and payments: the provider in use, its settings, the last try',
  })
  @ApiOkResponse({ type: [IntegrationServiceDto] })
  list() {
    return this.integrations.list();
  }

  @Post(':service/test')
  @RequirePermissions(P.update)
  @Throttle(TEST_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Try a service: what is in use, or what is typed and not saved yet',
    description:
      'Email and SMS: a real message goes to whoever tries it. Payments: the gateway is asked about a payment nobody made, to see that it takes the keys.',
  })
  @ApiParam({ name: 'service', enum: [...SERVICES_DOCUMENTED] })
  @ApiOkResponse({ type: IntegrationTestDto })
  test(
    @Param('service', service) name: ServiceName,
    @Body() body: TestIntegrationDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.integrations.test(name, body, actorOf(me));
  }

  @Put(':service')
  @RequirePermissions(P.update)
  @ApiOperation({
    summary: 'Set who sends email or SMS, or takes payments, in place of the server’s own settings',
  })
  @ApiParam({ name: 'service', enum: [...SERVICES_DOCUMENTED] })
  @ApiOkResponse({ type: IntegrationServiceDto })
  @ApiBadRequestResponse({ description: 'Each field that is missing or wrong' })
  save(@Param('service', service) name: ServiceName, @Body() body: SaveIntegrationDto) {
    return this.integrations.save(name, body);
  }

  @Delete(':service')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Back to the server’s own settings (what was typed is kept, not used)' })
  @ApiParam({ name: 'service', enum: [...SERVICES_DOCUMENTED] })
  @ApiOkResponse({ type: IntegrationServiceDto })
  release(@Param('service', service) name: ServiceName) {
    return this.integrations.release(name);
  }
}
