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
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentPrincipal, RequirePermissions, type Principal } from '@rawasi/nest-auth';
import { ApiPaginatedResponse } from '@rawasi/nest-common';
import type { Locale } from '@rawasi/shared';
import { accessOf } from '../../common/access';
import { PERMISSIONS } from '../../common/permissions';
import { RequestLocale } from '../../common/request-locale';
import {
  PaymentGatewaySettingsDto,
  PaymentGatewayTestDto,
  SavePaymentGatewayDto,
  TurnOffPaymentGatewayDto,
} from './dto/payment-gateway.dto';
import {
  AskForRecordDto,
  CreatePaymentLinkDto,
  MarkPaidDto,
  PaymentLinkDetailDto,
  PaymentLinkDto,
  PaymentLinksQueryDto,
  PaymentLinksSummaryDto,
  RefundPaymentLinkDto,
  SendPaymentLinkDto,
  SettleRefundDto,
} from './dto/payment-link.dto';
import {
  PAYMENT_LINKS_SERVICE,
  type IPaymentLinksService,
  type PaymentCaller,
} from './interfaces/payment-links.service.interface';
import { PaymentGatewaysService } from './payment-gateways.service';

const P = PERMISSIONS.paymentLinks;
const SETTINGS = PERMISSIONS.paymentLinkSettings;

const callerOf = (me: Principal, request: unknown, locale: Locale = 'ar'): PaymentCaller => ({
  ...accessOf(me, request),
  userId: me.userId,
  locale,
});

/** The amounts the team asks its customers for, each paid from its link. */
@ApiTags('payment-links')
@Controller('payment-links')
export class PaymentLinksController {
  constructor(
    @Inject(PAYMENT_LINKS_SERVICE) private readonly links: IPaymentLinksService,
    private readonly gateways: PaymentGatewaysService,
  ) {}

  @Get()
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'Payment links, the newest first; a record’s with its kind and id' })
  @ApiPaginatedResponse(PaymentLinkDto)
  list(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Query() q: PaymentLinksQueryDto,
  ) {
    return this.links.list(callerOf(me, request), q);
  }

  @Get('summary')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'What waits to be paid, and what came this month' })
  @ApiOkResponse({ type: PaymentLinksSummaryDto })
  summary(@CurrentPrincipal() me: Principal, @Req() request: unknown) {
    return this.links.summary(callerOf(me, request));
  }

  @Get('settings')
  @RequirePermissions(SETTINGS.view)
  @ApiOperation({ summary: 'The gateway the links’ money is taken through' })
  @ApiOkResponse({ type: PaymentGatewaySettingsDto })
  settings(@CurrentPrincipal() me: Principal, @Req() request: unknown) {
    return this.gateways.settings(accessOf(me, request).scopeId);
  }

  @Put('settings')
  @RequirePermissions(SETTINGS.update)
  @ApiOperation({ summary: 'Set the gateway and its keys: used at once' })
  @ApiOkResponse({ type: PaymentGatewaySettingsDto })
  saveSettings(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Body() dto: SavePaymentGatewayDto,
  ) {
    return this.gateways.save(accessOf(me, request).scopeId, dto);
  }

  @Delete('settings')
  @RequirePermissions(SETTINGS.update)
  @ApiOperation({ summary: 'Take no payments online; what was paid may still be given back' })
  @ApiOkResponse({ type: PaymentGatewaySettingsDto })
  turnOff(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Query() q: TurnOffPaymentGatewayDto,
  ) {
    return this.gateways.turnOff(accessOf(me, request).scopeId, q.provider);
  }

  @Post('settings/test')
  @RequirePermissions(SETTINGS.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ask the gateway whether it takes these keys, saved or not' })
  @ApiOkResponse({ type: PaymentGatewayTestDto })
  test(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Body() dto: SavePaymentGatewayDto,
  ) {
    return this.gateways.tried(accessOf(me, request).scopeId, dto);
  }

  @Post()
  @RequirePermissions(P.create)
  @ApiOperation({ summary: 'Ask someone for an amount: it gets a link to pay it from' })
  @ApiCreatedResponse({ type: PaymentLinkDetailDto })
  create(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Body() dto: CreatePaymentLinkDto,
  ) {
    return this.links.create(callerOf(me, request, locale), dto);
  }

  @Post('records')
  @RequirePermissions(P.create)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'A record’s link: the one that waits, or a new one for what it is' })
  @ApiOkResponse({ type: PaymentLinkDetailDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'PAYMENT_LINK_PAID, PAYMENT_LINK_NOTHING' })
  askForRecord(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Body() dto: AskForRecordDto,
  ) {
    return this.links.askForRecord(callerOf(me, request, locale), dto);
  }

  @Get(':id')
  @RequirePermissions(P.view)
  @ApiOperation({ summary: 'A payment link, how it was paid, and what was given back' })
  @ApiOkResponse({ type: PaymentLinkDetailDto })
  @ApiNotFoundResponse()
  get(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.links.get(callerOf(me, request, locale), id);
  }

  @Post(':id/send')
  @RequirePermissions(P.create)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Send it to its payer, by email or SMS' })
  @ApiNoContentResponse()
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'PAYMENT_LINK_NOT_PENDING' })
  send(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SendPaymentLinkDto,
  ) {
    return this.links.send(callerOf(me, request), id, dto);
  }

  @Post(':id/check')
  @RequirePermissions(P.view)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ask the gateway now whether it was paid' })
  @ApiOkResponse({ type: PaymentLinkDetailDto })
  @ApiNotFoundResponse()
  check(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.links.check(callerOf(me, request, locale), id);
  }

  @Post(':id/mark-paid')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Write down money that came another way: a transfer, cash' })
  @ApiOkResponse({ type: PaymentLinkDetailDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'PAYMENT_LINK_NOT_PENDING' })
  markPaid(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MarkPaidDto,
  ) {
    return this.links.markPaid(callerOf(me, request, locale), id, dto);
  }

  @Post(':id/cancel')
  @RequirePermissions(P.update)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ask for it no more: its link takes no payment' })
  @ApiOkResponse({ type: PaymentLinkDetailDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'PAYMENT_LINK_NOT_PENDING' })
  cancel(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.links.cancel(callerOf(me, request, locale), id);
  }

  @Post(':id/refunds')
  @RequirePermissions(P.refund)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Give back all of it or part, through the gateway that took it' })
  @ApiOkResponse({ type: PaymentLinkDetailDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'PAYMENT_NOT_REFUNDABLE, APPROVAL_STEP_EMPTY' })
  refund(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RefundPaymentLinkDto,
  ) {
    return this.links.refund(callerOf(me, request, locale), id, dto);
  }

  @Post(':id/refunds/:refundId/send')
  @RequirePermissions(P.refund)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send again a refund the gateway never got' })
  @ApiOkResponse({ type: PaymentLinkDetailDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'PAYMENT_REFUND_SETTLED' })
  sendRefund(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
  ) {
    return this.links.sendRefund(callerOf(me, request, locale), id, refundId);
  }

  @Post(':id/refunds/:refundId/settle')
  @RequirePermissions(P.refund)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Say what became of a refund whose answer was lost' })
  @ApiOkResponse({ type: PaymentLinkDetailDto })
  @ApiNotFoundResponse()
  @ApiConflictResponse({ description: 'PAYMENT_REFUND_SETTLED' })
  settleRefund(
    @CurrentPrincipal() me: Principal,
    @Req() request: unknown,
    @RequestLocale() locale: Locale,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('refundId', ParseUUIDPipe) refundId: string,
    @Body() dto: SettleRefundDto,
  ) {
    return this.links.settleRefund(callerOf(me, request, locale), id, refundId, dto);
  }
}
