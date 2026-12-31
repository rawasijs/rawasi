import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { PaginationQueryDto } from '@rawasi/nest-common';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import {
  DELIVERY_STATUSES,
  type DeliveryStatus,
} from '../interfaces/webhooks.repository.interface';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class WebhookEventDto {
  @ApiProperty({ example: 'payment-links.paid' }) name: string;
  @ApiProperty({ example: 'دُفع' }) label: string;
}
export class WebhookKindDto {
  @ApiProperty({ example: 'payment-links' }) resource: string;
  @ApiProperty({ example: 'روابط الدفع' }) label: string;
  @ApiProperty({ type: [WebhookEventDto] }) events: WebhookEventDto[];
}

export class CreateWebhookDto {
  @ApiProperty({ example: 'نظام المحاسبة' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'https://example.com/hooks/app' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  url: string;

  @ApiProperty({ type: [String], example: ['payment-links.paid'] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsString({ each: true })
  events: string[];
}

export class UpdateWebhookDto extends PartialType(CreateWebhookDto, {
  skipNullProperties: false,
}) {
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class WebhookDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() url: string;
  @ApiProperty({ type: [String] }) events: string[];
  @ApiProperty() isActive: boolean;
  @ApiProperty({
    ...{ type: String, format: 'date-time', nullable: true },
    description: 'When the app turned it off by itself: it took nothing for too long',
  })
  pausedAt: Date | null;
  @ApiProperty() createdAt: Date;
}
export class WebhookWithSecretDto extends WebhookDto {
  @ApiProperty({ description: 'What each delivery is signed with: shown this once' })
  secret: string;
}

export class WebhookDeliveriesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: DELIVERY_STATUSES })
  @IsOptional()
  @IsIn(DELIVERY_STATUSES)
  status?: DeliveryStatus;
}
export class WebhookDeliveryDto {
  @ApiProperty() id: string;
  @ApiProperty() event: string;
  @ApiProperty({ enum: DELIVERY_STATUSES }) status: DeliveryStatus;
  @ApiProperty({ type: 'integer' }) attempts: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) nextAttemptAt: Date | null;
  @ApiProperty({ type: 'integer', nullable: true }) statusCode: number | null;
  @ApiProperty({
    ...{ type: String, nullable: true, example: 'timeout' },
    description: '`timeout`, `network`, `redirect`, `http_500`, `url_not_allowed:…`, `turned_off`',
  })
  problem: string | null;
  @ApiProperty({ type: 'integer', nullable: true }) durationMs: number | null;
  @ApiProperty() createdAt: Date;
}

export class WebhookTestDto {
  @ApiProperty() ok: boolean;
  @ApiProperty({ type: 'integer', nullable: true }) statusCode: number | null;
  @ApiProperty({ type: String, nullable: true }) problem: string | null;
}
