import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '@rawasi/nest-common';
import { CHANNELS } from '@rawasi/notify';

export const DELIVERY_STATUSES = ['sent', 'skipped', 'failed'] as const;

export class NotificationsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: Boolean, description: 'Only the unread' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  unread?: boolean;
}

export class NotificationDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'billing.invoice-due' }) templateKey: string;
  @ApiProperty() title: string;
  @ApiProperty() body: string;
  @ApiProperty({ nullable: true, type: String, description: 'Where it opens in the apps' })
  link: string | null;
  @ApiProperty({ nullable: true, type: String, format: 'date-time' }) readAt: Date | null;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
}

export class UnreadNotificationsDto {
  @ApiProperty() count: number;
}

export class MarkNotificationsReadDto {
  @ApiPropertyOptional({ type: [String], description: 'These; every unread one when left out' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID('4', { each: true })
  ids?: string[];
}

export class NotificationChannelDto {
  @ApiProperty({ enum: CHANNELS }) channel: string;
  @ApiProperty() enabled: boolean;
}

/** An optional notification, and on which channels the person gets it. */
export class NotificationPreferenceDto {
  @ApiProperty({ example: 'billing.invoice-due' }) key: string;
  @ApiProperty({ example: 'فاتورة اشتراك بانتظار الدفع' }) labelAr: string;
  @ApiProperty({ example: 'A subscription invoice is due' }) labelEn: string;
  @ApiProperty({ type: [NotificationChannelDto] }) channels: NotificationChannelDto[];
}

export class SetNotificationPreferenceDto {
  @ApiProperty({ example: 'billing.invoice-due' })
  @IsString()
  @MaxLength(100)
  templateKey: string;

  @ApiProperty({ enum: CHANNELS })
  @IsIn(CHANNELS)
  channel: string;

  @ApiProperty()
  @IsBoolean()
  enabled: boolean;
}

export class PushDeviceDto {
  @ApiProperty({
    example: 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
    description: 'Expo’s push token',
  })
  @Matches(/^Expo(nent)?PushToken\[[^\]]{10,200}\]$/, {
    message: 'token must be an Expo push token',
  })
  token: string;

  @ApiPropertyOptional({ enum: ['ios', 'android'] })
  @IsOptional()
  @IsIn(['ios', 'android'])
  platform?: 'ios' | 'android';
}

export class NotificationDeliveriesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: DELIVERY_STATUSES })
  @IsOptional()
  @IsIn(DELIVERY_STATUSES)
  status?: string;

  @ApiPropertyOptional({ enum: CHANNELS })
  @IsOptional()
  @IsIn(CHANNELS)
  channel?: string;

  @ApiPropertyOptional({ example: 'auth.reset-code' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  templateKey?: string;
}

/** One attempt to send, on one channel: the address masked, never the text. */
export class NotificationDeliveryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: CHANNELS }) channel: string;
  @ApiProperty() templateKey: string;
  @ApiProperty({ example: 'sa***@example.com' }) recipient: string;
  @ApiProperty({ example: 'resend' }) provider: string;
  @ApiProperty({ enum: DELIVERY_STATUSES }) status: string;
  @ApiProperty({ nullable: true, type: String, example: 'opted_out' }) reason: string | null;
  @ApiProperty({ nullable: true, type: String }) subjectType: string | null;
  @ApiProperty({ nullable: true, type: String }) subjectId: string | null;
  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'For an SMS: the messages it costs (an Arabic one is 70 characters a message)',
  })
  segments: number | null;
  @ApiProperty({ format: 'date-time' }) at: Date;
}
