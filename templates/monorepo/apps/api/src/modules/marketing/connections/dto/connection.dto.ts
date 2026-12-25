import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CONVERSION_EVENTS,
  CONVERSION_PROVIDERS,
  type ConversionEvent,
  type ConversionProviderName,
} from '@rawasi/marketing/server';
import { PaginationQueryDto } from '@rawasi/nest-common';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  DELIVERY_STATUSES,
  type DeliveryStatus,
} from '../interfaces/connections.repository.interface';

/** How a platform is connected, and how telling it went in the last week. */
export class MarketingConnectionDto {
  @ApiProperty({ enum: [...CONVERSION_PROVIDERS] }) provider: ConversionProviderName;
  @ApiProperty() enabled: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The pixel it is told under, from the site’s tracking codes; null for the webhook',
  })
  code: string | null;
  @ApiProperty({ description: 'Whether its secret is kept: the secret itself is never shown' })
  hasSecret: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'The platform’s test events code' })
  testCode: string | null;
  @ApiProperty({
    description: 'Trying it out needs that code, or the try would count as a real one',
  })
  needsTestCode: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'The webhook’s address' })
  url: string | null;
  @ApiProperty({ description: 'All it needs is there' }) ready: boolean;
  @ApiProperty({ enum: [...CONVERSION_EVENTS], isArray: true, description: 'What it is told of' })
  events: ConversionEvent[];
  @ApiProperty({ description: 'Taken in the last seven days' }) sent: number;
  @ApiProperty({ description: 'Refused in the last seven days' }) failed: number;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) lastSentAt: Date | null;
}

/** What is left out stays as it is. */
export class UpdateMarketingConnectionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description:
      'Its access token (Google Analytics: the API secret; the webhook: what signs it). null forgets it',
  })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(2000)
  secret?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, example: 'TEST12345' })
  @IsOptional()
  @Matches(/^[\w-]{3,60}$/)
  testCode?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'https://hooks.example.com/leads',
    description: 'The webhook’s address, reached from the internet over https',
  })
  @IsOptional()
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(1000)
  url?: string | null;
}

export class MarketingConnectionTestDto {
  @ApiProperty() ok: boolean;
  @ApiProperty({
    type: String,
    nullable: true,
    description:
      'What the platform said was wrong; `timeout` or `no_answer` when it said nothing, `url_not_allowed…` for an address inside the network',
  })
  problem: string | null;
}

export class MarketingRetriedDto {
  @ApiProperty({ description: 'How many are being told again' }) count: number;
}

export class MarketingDeliveryFilterDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: [...CONVERSION_PROVIDERS] })
  @IsOptional()
  @IsIn(CONVERSION_PROVIDERS)
  provider?: ConversionProviderName;

  @ApiPropertyOptional({ enum: [...DELIVERY_STATUSES] })
  @IsOptional()
  @IsIn(DELIVERY_STATUSES)
  status?: DeliveryStatus;
}

export class MarketingDeliveryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...CONVERSION_PROVIDERS] }) provider: ConversionProviderName;
  @ApiProperty({ enum: [...DELIVERY_STATUSES] }) status: DeliveryStatus;
  @ApiProperty() attempts: number;
  @ApiProperty({ type: String, nullable: true, description: 'What the platform said was wrong' })
  error: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) sentAt: Date | null;
  @ApiProperty({ enum: [...CONVERSION_EVENTS] }) event: ConversionEvent;
  @ApiProperty({ example: 'cms-messages', description: 'The record it told of, by its resource' })
  entityType: string;
  @ApiProperty({ format: 'uuid' }) entityId: string;
  @ApiProperty({ type: String, nullable: true, example: 'INV-2027-000001' })
  reference: string | null;
  @ApiProperty({ type: 'integer', nullable: true, description: 'Halalas, for a payment' })
  value: number | null;
  @ApiProperty() happenedAt: Date;
}
