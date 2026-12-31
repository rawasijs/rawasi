import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsSaudiMobile, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  AMOUNT_MAX,
  AMOUNT_MIN,
  LINK_STATUSES,
  REFUND_STATUSES,
  type LinkStatus,
  type RefundStatus,
} from '../common/link';
import { PAY_WAYS, PAYER_DETAILS, type PayerDetail, type PayWay } from '../common/providers';

const CIVIL_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const KIND = /^[a-z][a-z0-9-]*$/;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
export const SEND_CHANNELS = ['email', 'sms'] as const;
export type SendChannel = (typeof SEND_CHANNELS)[number];

export class PaymentLinksQueryDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: LINK_STATUSES })
  @IsOptional()
  @IsIn(LINK_STATUSES)
  status?: LinkStatus;

  @ApiPropertyOptional({ description: 'A record’s own links: its kind, with `subjectId`' })
  @IsOptional()
  @IsString()
  @Matches(KIND)
  @MaxLength(100)
  subjectType?: string;

  @ApiPropertyOptional()
  @ValidateIf((q: PaymentLinksQueryDto, v) => v !== undefined || q.subjectType !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  subjectId?: string;
}

export class CreatePaymentLinkDto {
  @ApiProperty({ example: 'سارة العتيبي' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  payerName: string;

  @ApiPropertyOptional({ type: String, nullable: true, example: '0551234567' })
  @IsOptional()
  @IsSaudiMobile()
  payerPhone?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'sara@example.com' })
  @IsOptional()
  @Transform(trim)
  @IsEmail()
  @MaxLength(200)
  payerEmail?: string | null;

  @ApiProperty({ example: 'دفعة أولى من تصميم الموقع', description: 'As the payer reads it' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  description: string;

  @ApiProperty({
    ...{ type: 'integer', minimum: AMOUNT_MIN, maximum: AMOUNT_MAX, example: 150000 },
    description: 'Halalas, VAT included (150000 is 1,500.00 riyals)',
  })
  @IsInt()
  @Min(AMOUNT_MIN)
  @Max(AMOUNT_MAX)
  amount: number;

  @ApiPropertyOptional({
    ...{ type: String, nullable: true, format: 'date', example: '2027-01-31' },
    description: 'The last day it may be paid on; any day when left out',
  })
  @IsOptional()
  @Matches(CIVIL_DATE)
  payBy?: string | null;
}

export class AskForRecordDto {
  @ApiProperty({ example: 'bookings', description: 'The kind of record' })
  @IsString()
  @Matches(KIND)
  @MaxLength(100)
  subjectType: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  subjectId: string;
}

export class SendPaymentLinkDto {
  @ApiProperty({ enum: SEND_CHANNELS, isArray: true })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsIn(SEND_CHANNELS, { each: true })
  channels: SendChannel[];
}

export class MarkPaidDto {
  @ApiProperty({ example: 'حوالة بنكية، 22 ديسمبر', description: 'How it was paid, for the books' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note: string;
}

export class RefundPaymentLinkDto {
  @ApiPropertyOptional({
    ...{ type: 'integer', minimum: 1, example: 50000 },
    description: 'Halalas; all that is left when left out',
  })
  @ValidateIf((_, v) => v !== undefined)
  @IsInt()
  @Min(1)
  @Max(AMOUNT_MAX)
  amount?: number;

  @ApiProperty({ example: 'أُلغي الموعد' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason: string;
}

export class SettleRefundDto {
  @ApiProperty({ enum: ['done', 'failed'], description: 'What the gateway’s dashboard says of it' })
  @IsIn(['done', 'failed'])
  outcome: 'done' | 'failed';
}

class PaymentPersonDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}
class PaymentRecordDto {
  @ApiProperty({ description: 'In the caller’s language' }) label: string;
  @ApiProperty({ description: 'Its page in the web app' }) page: string;
}

export class PaymentLinkDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'PL-7K2M9QX' }) reference: string;
  @ApiProperty({ description: 'What is sent to the payer' }) url: string;
  @ApiProperty() payerName: string;
  @ApiProperty({ type: String, nullable: true }) payerPhone: string | null;
  @ApiProperty({ type: String, nullable: true }) payerEmail: string | null;
  @ApiProperty() description: string;
  @ApiProperty({ type: 'integer', description: 'Halalas, VAT included' }) amount: number;
  @ApiProperty({ type: 'integer' }) refundedAmount: number;
  @ApiProperty({ enum: LINK_STATUSES }) status: LinkStatus;
  @ApiProperty({ type: String, format: 'date', nullable: true }) payBy: string | null;
  @ApiProperty({ description: 'It waits, and its last day has gone by' }) expired: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) paidAt: Date | null;
  @ApiProperty({ enum: ['gateway', 'manual'], nullable: true, type: String })
  paidVia: 'gateway' | 'manual' | null;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
}

export class PaymentRefundDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: 'integer' }) amount: number;
  @ApiProperty() reason: string;
  @ApiProperty({ enum: REFUND_STATUSES }) status: RefundStatus;
  @ApiProperty({ type: String, nullable: true, description: 'What the gateway said against it' })
  problem: string | null;
  @ApiProperty({ type: PaymentPersonDto, nullable: true }) requestedBy: PaymentPersonDto | null;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) settledAt: Date | null;
}
class ExtraPaymentDto {
  @ApiProperty() provider: string;
  @ApiProperty({ description: 'The gateway’s own id, to find it in its dashboard' })
  providerPaymentId: string;
}

export class PaymentLinkDetailDto extends PaymentLinkDto {
  @ApiProperty({ type: String, nullable: true }) paidNote: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The gateway that took it' })
  provider: string | null;
  @ApiProperty({ type: String, nullable: true }) providerPaymentId: string | null;
  @ApiProperty({ type: 'integer', description: 'What may still be given back' }) refundable: number;
  @ApiProperty({ type: [PaymentRefundDto] }) refunds: PaymentRefundDto[];
  @ApiProperty({
    type: [ExtraPaymentDto],
    description: 'Paid again after it was paid: to be given back in the gateway’s dashboard',
  })
  extra: ExtraPaymentDto[];
  @ApiProperty({ type: PaymentRecordDto, nullable: true, description: 'The record it is for' })
  record: PaymentRecordDto | null;
  @ApiProperty({ type: PaymentPersonDto, nullable: true }) createdBy: PaymentPersonDto | null;
}

class PaymentTotalDto {
  @ApiProperty({ type: 'integer' }) count: number;
  @ApiProperty({ type: 'integer', description: 'Halalas' }) amount: number;
}
export class PaymentLinksSummaryDto {
  @ApiProperty({ type: PaymentTotalDto, description: 'What waits to be paid' })
  pending: PaymentTotalDto;
  @ApiProperty({
    type: PaymentTotalDto,
    description: 'What came this month (Riyadh), less what was given back of it',
  })
  paid: PaymentTotalDto;
  @ApiProperty({ description: 'A gateway is set: a payer may pay' }) online: boolean;
}

/** A link as whoever has it sees it. */
export class PayWayDto {
  @ApiProperty({
    ...{ enum: PAY_WAYS },
    description: '`online` is the gateway’s own page, with whatever it offers',
  })
  way: PayWay;
  @ApiProperty({
    ...{ enum: PAYER_DETAILS, isArray: true },
    description: 'What it needs of the payer that the link does not say: sent with the checkout',
  })
  needs: PayerDetail[];
}
export class PayPageDto {
  @ApiProperty() reference: string;
  @ApiProperty({ description: 'Who asks for it' }) seller: string;
  @ApiProperty() payerName: string;
  @ApiProperty() description: string;
  @ApiProperty({ type: 'integer', description: 'Halalas, VAT included' }) amount: number;
  @ApiProperty({ type: 'integer' }) refundedAmount: number;
  @ApiProperty({ enum: LINK_STATUSES }) status: LinkStatus;
  @ApiProperty({ type: String, format: 'date', nullable: true }) payBy: string | null;
  @ApiProperty() expired: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) paidAt: Date | null;
  @ApiProperty({ description: 'It may be paid here: a gateway is set' }) online: boolean;
  @ApiProperty({ type: [PayWayDto] }) ways: PayWayDto[];
}

export class StartCheckoutDto {
  @ApiPropertyOptional({ enum: PAY_WAYS, description: 'The first of its ways when left out' })
  @IsOptional()
  @IsIn(PAY_WAYS)
  way?: PayWay;

  @ApiPropertyOptional({ example: 'sara@example.com' })
  @IsOptional()
  @Transform(trim)
  @IsEmail()
  @MaxLength(200)
  email?: string;

  @ApiPropertyOptional({ example: '0551234567' })
  @IsOptional()
  @IsSaudiMobile()
  phone?: string;

  @ApiPropertyOptional({ example: 'الرياض' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional({ example: 'طريق الملك فهد' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  street?: string;

  @ApiPropertyOptional({ example: '12345' })
  @IsOptional()
  @Matches(/^\d{5}$/)
  postcode?: string;
}
export class PayCheckoutDto {
  @ApiProperty({ description: 'The gateway’s page: send the payer there' })
  redirectUrl: string;
}
