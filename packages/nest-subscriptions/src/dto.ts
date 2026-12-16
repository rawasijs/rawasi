import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '@rawasi/nest-common';
import type { PaymentSession } from '@rawasi/payments';
import {
  INTERVALS,
  type Interval,
  type Plan,
  type SubscriptionStatus,
} from '@rawasi/subscriptions';
import type { StoredInvoice, StoredSubscription } from './options';

const STATUSES: readonly SubscriptionStatus[] = [
  'incomplete',
  'trialing',
  'active',
  'past_due',
  'canceled',
];
const ISO = { type: String, format: 'date-time' } as const;
const CIVIL = { type: String, format: 'date', example: '2027-01-31' } as const;

// ── What comes in ──────────────────────────────────────────────────────────────────────────────

export class SubscriptionPlanChoiceBody {
  @ApiProperty({ type: String, example: 'pro' })
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/)
  plan!: string;

  @ApiProperty({ enum: INTERVALS })
  @IsIn(INTERVALS)
  interval!: Interval;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 10_000, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10_000)
  quantity: number = 1;
}

export class CancelSubscriptionBody {
  @ApiPropertyOptional({ type: Boolean, description: 'Now, instead of at the period’s end' })
  @IsOptional()
  @IsBoolean()
  immediately?: boolean;
}

export class SubscriptionCheckoutBody {
  @ApiPropertyOptional({
    type: String,
    description: 'The gateway’s own method: `mada`, `creditcard`',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  method?: string;

  @ApiPropertyOptional({ enum: ['ar', 'en'] })
  @IsOptional()
  @IsIn(['ar', 'en'])
  locale?: 'ar' | 'en';
}

export class ResolveSubscriptionInvoiceBody {
  @ApiProperty({ enum: ['paid', 'unpaid'], description: 'What the gateway’s dashboard says' })
  @IsIn(['paid', 'unpaid'])
  outcome!: 'paid' | 'unpaid';
}

export class SubscriptionListQuery extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES)
  status?: SubscriptionStatus;
}

// ── What goes out ──────────────────────────────────────────────────────────────────────────────

export class SubscriptionPlanNameDto {
  @ApiProperty({ type: String }) ar!: string;
  @ApiPropertyOptional({ type: String, nullable: true }) en?: string | null;
}

export class SubscriptionPlanPriceDto {
  @ApiProperty({ enum: INTERVALS }) interval!: Interval;
  @ApiProperty({ type: Number, description: 'Halalas for one unit and one period, VAT included' })
  amount!: number;
}

export class SubscriptionPlanDto {
  @ApiProperty({ type: String }) key!: string;
  @ApiProperty({ type: SubscriptionPlanNameDto }) name!: SubscriptionPlanNameDto;
  @ApiProperty({ type: [SubscriptionPlanPriceDto] }) prices!: SubscriptionPlanPriceDto[];
  @ApiProperty({ type: Number }) trialDays!: number;
  @ApiProperty({ type: [String] }) features!: string[];
  @ApiProperty({ type: 'object', additionalProperties: { type: 'number' } })
  limits!: Record<string, number>;
}

export class SubscriptionPlanChoiceDto {
  @ApiProperty({ type: String }) plan!: string;
  @ApiProperty({ enum: INTERVALS }) interval!: Interval;
  @ApiProperty({ type: Number }) quantity!: number;
}

export class SubscriptionDiscountDto {
  @ApiProperty({ enum: ['percent', 'fixed'] }) type!: 'percent' | 'fixed';
  @ApiProperty({ type: Number, description: 'Basis points for percent, halalas for fixed' })
  value!: number;
  @ApiProperty({ type: Number, nullable: true }) periodsLeft!: number | null;
}

/** A kept card, as the payer may see it: never the gateway's ids. */
export class SubscriptionCardDto {
  @ApiProperty({ type: String }) provider!: string;
  @ApiPropertyOptional({ type: String }) brand?: string;
  @ApiPropertyOptional({ type: String }) last4?: string;
  @ApiPropertyOptional({ type: Number }) expiryMonth?: number;
  @ApiPropertyOptional({ type: Number }) expiryYear?: number;
}

export class SubscriptionDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String }) subscriberId!: string;
  @ApiProperty({ type: String }) plan!: string;
  @ApiProperty({ enum: INTERVALS }) interval!: Interval;
  @ApiProperty({ type: Number }) quantity!: number;
  @ApiProperty({ enum: STATUSES }) status!: SubscriptionStatus;
  @ApiProperty(CIVIL) anchor!: string;
  @ApiProperty(CIVIL) periodStart!: string;
  @ApiProperty({ ...CIVIL, description: 'The renewal date, not included in the period' })
  periodEnd!: string;
  @ApiProperty({ ...CIVIL, nullable: true }) trialEnd!: string | null;
  @ApiProperty({ type: Boolean }) cancelAtPeriodEnd!: boolean;
  @ApiProperty({ ...CIVIL, nullable: true }) endedOn!: string | null;
  @ApiProperty({ type: Number }) failedAttempts!: number;
  @ApiProperty({ ...CIVIL, nullable: true }) retryOn!: string | null;
  @ApiProperty({ type: SubscriptionPlanChoiceDto, nullable: true })
  pendingChange!: SubscriptionPlanChoiceDto | null;
  @ApiProperty({ type: SubscriptionDiscountDto, nullable: true })
  discount!: SubscriptionDiscountDto | null;
  @ApiProperty({ type: SubscriptionCardDto, nullable: true }) card!: SubscriptionCardDto | null;
  @ApiProperty(ISO) createdAt!: string;
}

export class SubscriptionInvoiceLineDto {
  @ApiProperty({ enum: ['plan', 'unused', 'remaining', 'discount'] })
  kind!: 'plan' | 'unused' | 'remaining' | 'discount';
  @ApiProperty({ type: String }) plan!: string;
  @ApiProperty({ enum: INTERVALS }) interval!: Interval;
  @ApiProperty({ type: Number }) quantity!: number;
  @ApiProperty(CIVIL) periodStart!: string;
  @ApiProperty(CIVIL) periodEnd!: string;
  @ApiProperty({ type: Number, description: 'Halalas, VAT included; negative for credits' })
  amount!: number;
}

export class SubscriptionInvoiceDto {
  @ApiProperty({ type: String, format: 'uuid' }) id!: string;
  @ApiProperty({ type: String, format: 'uuid' }) subscriptionId!: string;
  @ApiProperty({ enum: ['subscribe', 'renewal', 'change'] })
  reason!: 'subscribe' | 'renewal' | 'change';
  @ApiProperty({ type: [SubscriptionInvoiceLineDto] }) lines!: SubscriptionInvoiceLineDto[];
  @ApiProperty({ type: Number }) total!: number;
  @ApiProperty({ type: Number }) vat!: number;
  @ApiProperty({ enum: ['open', 'paid', 'void'] }) status!: 'open' | 'paid' | 'void';
  @ApiProperty({ type: Number }) attempts!: number;
  @ApiProperty({ type: String, nullable: true }) attention!: string | null;
  @ApiProperty(ISO) createdAt!: string;
  @ApiProperty({ ...ISO, nullable: true }) paidAt!: string | null;
}

export class SubscriptionSummaryDto {
  @ApiProperty({ type: SubscriptionDto, nullable: true }) subscription!: SubscriptionDto | null;
  @ApiProperty({ type: SubscriptionPlanDto, nullable: true }) plan!: SubscriptionPlanDto | null;
  @ApiProperty({ type: SubscriptionInvoiceDto, nullable: true })
  openInvoice!: SubscriptionInvoiceDto | null;
  @ApiProperty({ type: Boolean, description: 'Whether the plan may be used today' })
  access!: boolean;
}

export class SubscriptionResultDto {
  @ApiProperty({ type: SubscriptionDto }) subscription!: SubscriptionDto;
  @ApiProperty({ type: SubscriptionInvoiceDto, nullable: true })
  invoice!: SubscriptionInvoiceDto | null;
}

export class SubscriptionCheckoutFormDto {
  @ApiProperty({ type: String }) action!: string;
  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' } })
  fields!: Record<string, string>;
}

export class SubscriptionCheckoutWidgetDto {
  @ApiProperty({ type: String }) scriptUrl!: string;
  @ApiProperty({ type: String, nullable: true }) integrity!: string | null;
  @ApiProperty({ type: String }) brands!: string;
}

/** Where to send the payer: the gateway's page, a form to post, or its card form for your page. */
export class SubscriptionCheckoutDto {
  @ApiPropertyOptional({ type: String }) redirectUrl?: string;
  @ApiPropertyOptional({ type: SubscriptionCheckoutFormDto }) form?: SubscriptionCheckoutFormDto;
  @ApiPropertyOptional({ type: SubscriptionCheckoutWidgetDto })
  widget?: SubscriptionCheckoutWidgetDto;
}

// ── From what is kept to what is sent ──────────────────────────────────────────────────────────

export function planDto(plan: Plan): SubscriptionPlanDto {
  return {
    key: plan.key,
    name: { ar: plan.name.ar, en: plan.name.en ?? null },
    prices: plan.prices.map(({ interval, amount }) => ({ interval, amount })),
    trialDays: plan.trialDays ?? 0,
    features: [...(plan.features ?? [])],
    limits: { ...(plan.limits ?? {}) },
  };
}

export function subscriptionDto(s: StoredSubscription): SubscriptionDto {
  const card = s.card
    ? {
        provider: s.card.provider,
        ...(s.card.brand ? { brand: s.card.brand } : {}),
        ...(s.card.last4 ? { last4: s.card.last4 } : {}),
        ...(s.card.expiryMonth ? { expiryMonth: s.card.expiryMonth } : {}),
        ...(s.card.expiryYear ? { expiryYear: s.card.expiryYear } : {}),
      }
    : null;
  return {
    id: s.id,
    subscriberId: s.subscriberId,
    plan: s.plan,
    interval: s.interval,
    quantity: s.quantity,
    status: s.status,
    anchor: s.anchor,
    periodStart: s.periodStart,
    periodEnd: s.periodEnd,
    trialEnd: s.trialEnd,
    cancelAtPeriodEnd: s.cancelAtPeriodEnd,
    endedOn: s.endedOn,
    failedAttempts: s.failedAttempts,
    retryOn: s.retryOn,
    pendingChange: s.pendingChange,
    discount: s.discount,
    card,
    createdAt: s.createdAt.toISOString(),
  };
}

export function invoiceDto(i: StoredInvoice): SubscriptionInvoiceDto {
  return {
    id: i.id,
    subscriptionId: i.subscriptionId,
    reason: i.reason,
    lines: i.lines,
    total: i.total,
    vat: i.vat,
    status: i.status,
    attempts: i.attempts,
    attention: i.attention,
    createdAt: i.createdAt.toISOString(),
    paidAt: i.paidAt ? i.paidAt.toISOString() : null,
  };
}

export function checkoutDto(session: PaymentSession): SubscriptionCheckoutDto {
  return {
    ...(session.redirectUrl ? { redirectUrl: session.redirectUrl } : {}),
    ...(session.form ? { form: session.form } : {}),
    ...(session.widget ? { widget: session.widget } : {}),
  };
}
