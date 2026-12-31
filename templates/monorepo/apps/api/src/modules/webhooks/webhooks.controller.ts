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
  Req,
} from '@nestjs/common';
import {
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { Locale } from '@rawasi/shared';
import { accessOf } from '../../common/access';
import { PERMISSIONS } from '../../common/permissions';
import { RequestLocale } from '../../common/request-locale';
import {
  CreateWebhookDto,
  UpdateWebhookDto,
  WebhookDeliveriesQueryDto,
  WebhookDeliveryDto,
  WebhookDto,
  WebhookKindDto,
  WebhookTestDto,
  WebhookWithSecretDto,
} from './dto/webhook.dto';
import {
  WEBHOOKS_SERVICE,
  type IWebhooksService,
  type WebhookCaller,
} from './interfaces/webhooks.service.interface';

const P = PERMISSIONS.webhooks;
const callerOf = (me: Principal, request: unknown): WebhookCaller => ({
  ...accessOf(me, request),
  userId: me.userId,
});

/** Other systems told of what happens here, each at its own address. */
@ApiTags('webhooks')
@Controller('webhooks')
export class WebhooksController {
  constructor(@Inject(WEBHOOKS_SERVICE) private readonly webhooks: IWebhooksService) {}

  @Get('events')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What a system may be told of, by kind of record' })
  @ApiOkResponse({ type: [WebhookKindDto] })
  events(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
  ) {
    return this.webhooks.kinds(callerOf(me, request), locale);
  }

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'The systems told, the newest first' })
  @ApiPaginatedResponse(WebhookDto)
  list(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Query() q: SearchPaginationQueryDto,
  ) {
    return this.webhooks.list(callerOf(me, request).scopeId, q);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'One of them' })
  @ApiOkResponse({ type: WebhookDto })
  @ApiNotFoundResponse()
  get(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.webhooks.get(callerOf(me, request).scopeId, id);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Tell another system; the answer has its secret, this once' })
  @ApiCreatedResponse({ type: WebhookWithSecretDto })
  create(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Body() dto: CreateWebhookDto,
  ) {
    return this.webhooks.create(callerOf(me, request), dto);
  }

  @Patch(':id')
  @RequirePermissions(P.update)
  @ApiOperation({ summary: 'Change where to, of what, or turn it off and on' })
  @ApiOkResponse({ type: WebhookDto })
  @ApiNotFoundResponse()
  update(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWebhookDto,
  ) {
    return this.webhooks.update(callerOf(me, request), id, dto);
  }

  @Delete(':id')
  @RequirePermissions(P.delete)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Tell it nothing more, and forget what it was told' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  remove(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.webhooks.remove(callerOf(me, request).scopeId, id);
  }

  @Post(':id/secret')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Another secret in place of its own, shown this once' })
  @ApiOkResponse({ type: WebhookWithSecretDto })
  @ApiNotFoundResponse()
  newSecret(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.webhooks.newSecret(callerOf(me, request).scopeId, id);
  }

  @Post(':id/test')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send it a `ping` now, and say how it answered' })
  @ApiOkResponse({ type: WebhookTestDto })
  @ApiNotFoundResponse()
  test(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.webhooks.test(callerOf(me, request).scopeId, id);
  }

  @Get(':id/deliveries')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What it was told this last month, and how it answered' })
  @ApiPaginatedResponse(WebhookDeliveryDto)
  @ApiNotFoundResponse()
  deliveries(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() q: WebhookDeliveriesQueryDto,
  ) {
    return this.webhooks.deliveries(callerOf(me, request).scopeId, id, q);
  }

  @Post(':id/deliveries/:deliveryId/send')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Tell it again: the same delivery, from its first try' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  again(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('deliveryId', ParseUUIDPipe) deliveryId: string,
  ) {
    return this.webhooks.again(callerOf(me, request).scopeId, id, deliveryId);
  }
}
