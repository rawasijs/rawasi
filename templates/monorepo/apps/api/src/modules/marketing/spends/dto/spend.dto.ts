import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { MARKETING_CHANNELS, SOURCE_LIMITS, type MarketingChannel } from '@rawasi/marketing';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';
import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateBy,
  type ValidationArguments,
} from 'class-validator';

/** A civil date: `YYYY-MM-DD`. */
const CIVIL_DATE = /^\d{4}-\d{2}-\d{2}$/;
/** What an integer column holds. */
const INT_MAX = 2_147_483_647;

/** On or after the day it starts, when both are sent (one alone is checked by the service). */
const NotBeforeItStarts = () =>
  ValidateBy({
    name: 'notBefore',
    validator: {
      validate: (value: unknown, at?: ValidationArguments) => {
        const { startsOn } = at?.object as { startsOn?: unknown };
        return typeof value !== 'string' || typeof startsOn !== 'string' || value >= startsOn;
      },
      defaultMessage: () => 'endsOn is before startsOn',
    },
  });

/** What was paid for adverts, as a platform's bill says it. */
export class CreateMarketingSpendDto {
  @ApiProperty({ enum: [...MARKETING_CHANNELS], example: 'snapchat' })
  @IsIn(MARKETING_CHANNELS)
  channel: MarketingChannel;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: SOURCE_LIMITS.utmCampaign,
    example: 'Summer Sale',
    description:
      'As people call it: «Summer Sale» is joined to what `summer-sale` in a link brought',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(SOURCE_LIMITS.utmCampaign)
  campaign?: string | null;

  @ApiProperty({ type: String, format: 'date', example: '2027-01-01' })
  @Matches(CIVIL_DATE)
  @IsISO8601({ strict: true })
  startsOn: string;

  @ApiProperty({ type: String, format: 'date', example: '2027-01-31', description: 'In it too' })
  @Matches(CIVIL_DATE)
  @IsISO8601({ strict: true })
  @NotBeforeItStarts()
  endsOn: string;

  @ApiProperty({
    type: 'integer',
    minimum: 0,
    example: 150000,
    description: 'Halalas (150000 = 1,500 SAR), spread evenly over its days in the report',
  })
  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  amount: number;

  @ApiPropertyOptional({ type: 'integer', nullable: true, example: 1200 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT_MAX)
  clicks?: number | null;

  @ApiPropertyOptional({ type: 'integer', nullable: true, example: 90000 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT_MAX)
  impressions?: number | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  note?: string | null;
}

export class UpdateMarketingSpendDto extends PartialType(CreateMarketingSpendDto, {
  skipNullProperties: false,
}) {}

export class MarketingSpendFilterDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: [...MARKETING_CHANNELS] })
  @IsOptional()
  @IsIn(MARKETING_CHANNELS)
  channel?: MarketingChannel;
}

export class MarketingSpendDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...MARKETING_CHANNELS] }) channel: MarketingChannel;
  @ApiProperty({ type: String, nullable: true }) campaign: string | null;
  @ApiProperty({ type: String, format: 'date', example: '2027-01-01' }) startsOn: string;
  @ApiProperty({ type: String, format: 'date', example: '2027-01-31' }) endsOn: string;
  @ApiProperty({ type: 'integer', example: 150000, description: 'Halalas' }) amount: number;
  @ApiProperty({ type: 'integer', nullable: true }) clicks: number | null;
  @ApiProperty({ type: 'integer', nullable: true }) impressions: number | null;
  @ApiProperty({ type: String, nullable: true }) note: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
