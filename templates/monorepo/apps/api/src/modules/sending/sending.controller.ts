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
import { SERVICE_NAMES, type ServiceName } from './common/services';
import {
  SaveSendingDto,
  SendingServiceDto,
  SendingTestDto,
  TestSendingDto,
} from './dto/sending.dto';
import { SENDING_SERVICE, type ISendingService } from './interfaces/sending.service.interface';

const P = PERMISSIONS.sending;
const service = new ParseEnumPipe(Object.fromEntries(SERVICE_NAMES.map((s) => [s, s])));
/** Each try sends a real message, and an SMS costs money. */
const TEST_LIMIT = { default: { limit: 10, ttl: 60_000 } };

/** Email and text messages: who sends them, set and tried from the admin. */
@ApiTags('sending')
@Controller('sending')
export class SendingController {
  constructor(@Inject(SENDING_SERVICE) private readonly sending: ISendingService) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Email and SMS: the provider in use, its settings, the last try' })
  @ApiOkResponse({ type: [SendingServiceDto] })
  list() {
    return this.sending.list();
  }

  @Post(':service/test')
  @RequirePermissions(P.update)
  @Throttle(TEST_LIMIT)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Try email or SMS: what is in use, or what is typed and not saved yet',
    description: 'A real message goes to whoever tries it.',
  })
  @ApiParam({ name: 'service', enum: [...SERVICE_NAMES] })
  @ApiOkResponse({ type: SendingTestDto })
  test(
    @Param('service', service) name: ServiceName,
    @Body() body: TestSendingDto,
    @CurrentPrincipal() me: Principal,
  ) {
    return this.sending.test(name, body, actorOf(me));
  }

  @Put(':service')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Set who sends email or SMS, in place of the server’s own settings' })
  @ApiParam({ name: 'service', enum: [...SERVICE_NAMES] })
  @ApiOkResponse({ type: SendingServiceDto })
  @ApiBadRequestResponse({ description: 'Each field that is missing or wrong' })
  save(@Param('service', service) name: ServiceName, @Body() body: SaveSendingDto) {
    return this.sending.save(name, body);
  }

  @Delete(':service')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Back to the server’s own settings (what was typed is kept, not used)' })
  @ApiParam({ name: 'service', enum: [...SERVICE_NAMES] })
  @ApiOkResponse({ type: SendingServiceDto })
  release(@Param('service', service) name: ServiceName) {
    return this.sending.release(name);
  }
}
