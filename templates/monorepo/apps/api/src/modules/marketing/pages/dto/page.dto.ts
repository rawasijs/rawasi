import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { SLUG_MAX_LENGTH } from '@rawasi/cms';
import { SOURCE_LIMITS, type MarketingChannel } from '@rawasi/marketing';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
import { Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { PAGE_FRAMES, type PageFrame } from '../../../cms/common/cms.constants';
import { CmsPageFilterDto, CmsPageSummaryDto } from '../../../cms/pages/dto/page.dto';
import { VISIT_PERIODS } from '../../../cms/visits/dto/visits.dto';
import { CHANNEL_PROPERTY, MarketingDayDto, MarketingResultsDto } from '../../common/results.dto';
import { PAGE_TEMPLATES } from '../templates';

const TEMPLATE_KEYS = PAGE_TEMPLATES.map((t) => t.key);
type Days = (typeof VISIT_PERIODS)[number];

/** What a campaign's page is for: its campaign, and whom it speaks to. */
export class UpdateMarketingPageDto {
  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: SOURCE_LIMITS.utmCampaign,
    example: 'Summer Sale',
    description: 'As people call it: its links carry `summer-sale`',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(SOURCE_LIMITS.utmCampaign)
  campaign?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    maxLength: 200,
    description: 'Whom it speaks to: a note for the team, shown to no visitor',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  audience?: string | null;
}

export class CreateMarketingPageDto extends UpdateMarketingPageDto {
  @ApiProperty({ enum: TEMPLATE_KEYS, example: 'service' })
  @IsIn(TEMPLATE_KEYS)
  template: string;

  @ApiProperty({ maxLength: 160, example: 'عرض الصيف', description: 'Its headline too' })
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  title: string;

  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: Locale;

  @ApiPropertyOptional({
    maxLength: SLUG_MAX_LENGTH,
    description: 'Its address; made from the title when left out',
  })
  @IsOptional()
  @IsString()
  @MaxLength(SLUG_MAX_LENGTH)
  slug?: string;

  @ApiPropertyOptional({
    enum: [...PAGE_FRAMES],
    default: 'minimal',
    description: 'What of the site stands around it',
  })
  @IsOptional()
  @IsIn(PAGE_FRAMES)
  frame?: PageFrame;
}

const Period = (description: string) => (target: object, key: string) => {
  ApiPropertyOptional({ enum: VISIT_PERIODS, default: 30, description })(target, key);
  IsOptional()(target, key);
  Type(() => Number)(target, key);
  IsIn(VISIT_PERIODS)(target, key);
};

export class MarketingPageFilterDto extends OmitType(CmsPageFilterDto, ['campaign'] as const) {
  @Period('What its numbers count: days, today included') days: Days = 30;
}

export class MarketingPagePeriodDto {
  @Period('Days, today included') days: Days = 30;
}

/** What a page brought. What it earned is in the campaigns' report, for who may read that. */
export class MarketingPageNumbersDto extends OmitType(MarketingResultsDto, [
  'revenue',
  'spend',
  'clicks',
  'costPerLead',
  'returnOnSpend',
] as const) {}

export class MarketingPageDto extends CmsPageSummaryDto {
  @ApiProperty({ type: String, nullable: true, example: 'Summer Sale' }) campaign: string | null;
  @ApiProperty({ type: String, nullable: true }) audience: string | null;
}

export class MarketingPageRowDto extends MarketingPageDto {
  @ApiProperty({ type: MarketingPageNumbersDto }) numbers: MarketingPageNumbersDto;
}

export class MarketingPageDayDto extends OmitType(MarketingDayDto, [
  'revenue',
  'spend',
  'clicks',
] as const) {}

export class MarketingPageSourceDto extends MarketingPageNumbersDto {
  @ApiProperty(CHANNEL_PROPERTY) channel: MarketingChannel | null;
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Summer Sale',
    description: 'As its page or its bill calls it, else as the link does; null for none',
  })
  campaign: string | null;
}

/** How one page did: day by day, and what brought people to it. */
export class MarketingPageReportDto {
  @ApiProperty({ type: MarketingPageNumbersDto }) numbers: MarketingPageNumbersDto;
  @ApiProperty({ type: MarketingPageNumbersDto, description: 'As many days, right before these' })
  previous: MarketingPageNumbersDto;
  @ApiProperty({
    type: [MarketingPageDayDto],
    description: 'Every day, oldest first, quiet ones too',
  })
  days: MarketingPageDayDto[];
  @ApiProperty({ type: [MarketingPageSourceDto], description: 'What brought the most, first' })
  sources: MarketingPageSourceDto[];
}

export class MarketingTemplatesQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale: Locale = 'ar';
}

export class MarketingTemplateDto {
  @ApiProperty({ example: 'service' }) key: string;
  @ApiProperty({ example: 'خدمة أو منتج' }) name: string;
  @ApiProperty({ description: 'What it holds, in a line' }) purpose: string;
  @ApiProperty({ description: 'Whom it speaks to' }) audience: string;
  @ApiProperty({ type: [String], description: 'Its sections’ types, in order' }) sections: string[];
}
