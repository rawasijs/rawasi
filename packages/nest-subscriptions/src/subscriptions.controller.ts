import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  type Type,
} from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiPaginatedResponse, AppError, PaginationQueryDto } from '@rawasi/nest-common';
import type { WebhookHeaders } from '@rawasi/payments';
import { BASE_ERROR_CODES, paginated } from '@rawasi/shared';
import type { RouteAuth } from './auth';
import {
  CancelSubscriptionBody,
  SubscriptionCheckoutBody,
  SubscriptionCheckoutDto,
  checkoutDto,
  SubscriptionInvoiceDto,
  invoiceDto,
  SubscriptionPlanChoiceBody,
  SubscriptionPlanDto,
  planDto,
  ResolveSubscriptionInvoiceBody,
  SubscriptionDto,
  subscriptionDto,
  SubscriptionListQuery,
  SubscriptionResultDto,
  SubscriptionSummaryDto,
} from './dto';
import type { StoredInvoice, StoredSubscription } from './options';
import { SubscriptionsService, type SubscriptionSummary } from './subscriptions.service';

export interface SubscriptionsPermissions {
  /** See my subscription and invoices. */
  view: string;
  /** Subscribe, change plan, cancel, pay. */
  update: string;
  /** Every subscription, and invoices set aside for a person. */
  manage: string;
}

interface UserRequest {
  user?: unknown;
  rawBody?: Buffer;
  headers: WebhookHeaders;
}

const result = (r: { subscription: StoredSubscription; invoice: StoredInvoice | null }) => ({
  subscription: subscriptionDto(r.subscription),
  invoice: r.invoice ? invoiceDto(r.invoice) : null,
});

const summary = (s: SubscriptionSummary): SubscriptionSummaryDto => ({
  subscription: s.subscription ? subscriptionDto(s.subscription) : null,
  plan: s.plan ? planDto(s.plan) : null,
  openInvoice: s.openInvoice ? invoiceDto(s.openInvoice) : null,
  access: s.access,
});

/** The module's routes, built with the project's auth decorators and permission keys. */
export function createSubscriptionsController(
  auth: RouteAuth,
  permissions: SubscriptionsPermissions,
): Type<unknown> {
  @ApiTags('subscriptions')
  @Controller('subscriptions')
  class SubscriptionsController {
    constructor(private readonly subscriptions: SubscriptionsService) {}

    @Get('plans')
    @auth.public()
    @ApiOperation({ summary: 'The plans on sale, with their prices, features and limits' })
    @ApiOkResponse({ type: [SubscriptionPlanDto] })
    plans(): SubscriptionPlanDto[] {
      return this.subscriptions.plans().map(planDto);
    }

    @Get('mine')
    @auth.require(permissions.view)
    @ApiOperation({ summary: 'My subscription, its plan, the invoice to pay, and my access' })
    @ApiOkResponse({ type: SubscriptionSummaryDto })
    async mine(@Req() req: UserRequest): Promise<SubscriptionSummaryDto> {
      return summary(
        await this.subscriptions.summary(await this.subscriptions.subscriberOf(req.user, req)),
      );
    }

    @Post('mine')
    @auth.require(permissions.update)
    @ApiOperation({ summary: 'Subscribe: a trial, or the first invoice to pay' })
    @ApiOkResponse({ type: SubscriptionResultDto })
    async subscribe(@Req() req: UserRequest, @Body() body: SubscriptionPlanChoiceBody) {
      const subscriberId = await this.subscriptions.subscriberOf(req.user, req);
      return result(await this.subscriptions.subscribe(subscriberId, body));
    }

    @Post('mine/change')
    @auth.require(permissions.update)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
      summary: 'Change plan, interval or quantity (dearer now, cheaper at the period’s end)',
    })
    @ApiOkResponse({ type: SubscriptionResultDto })
    async change(@Req() req: UserRequest, @Body() body: SubscriptionPlanChoiceBody) {
      const subscriberId = await this.subscriptions.subscriberOf(req.user, req);
      return result(await this.subscriptions.changePlan(subscriberId, body));
    }

    @Post('mine/cancel')
    @auth.require(permissions.update)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Cancel at the period’s end, or at once' })
    @ApiOkResponse({ type: SubscriptionDto })
    async cancel(@Req() req: UserRequest, @Body() body: CancelSubscriptionBody) {
      const subscriberId = await this.subscriptions.subscriberOf(req.user, req);
      return subscriptionDto(
        await this.subscriptions.cancel(subscriberId, { immediately: body.immediately === true }),
      );
    }

    @Post('mine/resume')
    @auth.require(permissions.update)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Take back a cancellation at the period’s end' })
    @ApiOkResponse({ type: SubscriptionDto })
    async resume(@Req() req: UserRequest) {
      return subscriptionDto(
        await this.subscriptions.resume(await this.subscriptions.subscriberOf(req.user, req)),
      );
    }

    @Delete('mine/card')
    @auth.require(permissions.update)
    @ApiOperation({ summary: 'Forget my kept card: renewals then wait for a payment by link' })
    @ApiOkResponse({ type: SubscriptionDto })
    async removeCard(@Req() req: UserRequest) {
      return subscriptionDto(
        await this.subscriptions.removeCard(await this.subscriptions.subscriberOf(req.user, req)),
      );
    }

    @Get('mine/invoices')
    @auth.require(permissions.view)
    @ApiOperation({ summary: 'My invoices, newest first' })
    @ApiPaginatedResponse(SubscriptionInvoiceDto)
    async invoices(@Req() req: UserRequest, @Query() q: PaginationQueryDto) {
      const subscriberId = await this.subscriptions.subscriberOf(req.user, req);
      const { data, total } = await this.subscriptions.invoices(subscriberId, q);
      return paginated(data.map(invoiceDto), total, q.page, q.limit);
    }

    @Post('mine/invoices/:id/checkout')
    @auth.require(permissions.update)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({
      summary: 'Pay an invoice on the gateway’s page (the card is kept for renewals)',
    })
    @ApiOkResponse({ type: SubscriptionCheckoutDto })
    async checkout(
      @Req() req: UserRequest,
      @Param('id', ParseUUIDPipe) id: string,
      @Body() body: SubscriptionCheckoutBody,
    ) {
      const subscriberId = await this.subscriptions.subscriberOf(req.user, req);
      return checkoutDto(await this.subscriptions.checkout(subscriberId, id, body));
    }

    @Post('mine/invoices/:id/confirm')
    @auth.require(permissions.update)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Back from the gateway: ask it what became of the payment' })
    @ApiOkResponse({ type: SubscriptionInvoiceDto })
    async confirm(@Req() req: UserRequest, @Param('id', ParseUUIDPipe) id: string) {
      const subscriberId = await this.subscriptions.subscriberOf(req.user, req);
      return invoiceDto(await this.subscriptions.confirm(subscriberId, id));
    }

    @Post('webhook')
    @auth.public()
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'The payment gateway’s webhook (needs the app created with rawBody)' })
    async webhook(@Req() req: UserRequest) {
      if (!req.rawBody || !(await this.subscriptions.webhook(req.rawBody, req.headers))) {
        throw AppError.of(
          HttpStatus.UNAUTHORIZED,
          BASE_ERROR_CODES.UNAUTHENTICATED,
          'Not from the payment gateway',
        );
      }
      return { ok: true };
    }

    @Get()
    @auth.require(permissions.manage)
    @ApiOperation({ summary: 'Every subscription, newest first' })
    @ApiPaginatedResponse(SubscriptionDto)
    async list(@Query() q: SubscriptionListQuery) {
      const { data, total } = await this.subscriptions.list(q);
      return paginated(data.map(subscriptionDto), total, q.page, q.limit);
    }

    @Post('invoices/:id/resolve')
    @auth.require(permissions.manage)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Resolve an invoice set aside after a charge got no answer' })
    @ApiOkResponse({ type: SubscriptionInvoiceDto })
    async resolve(
      @Param('id', ParseUUIDPipe) id: string,
      @Body() body: ResolveSubscriptionInvoiceBody,
    ) {
      return invoiceDto(await this.subscriptions.resolveInvoice(id, body.outcome));
    }
  }
  return SubscriptionsController;
}
