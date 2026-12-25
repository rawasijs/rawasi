import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MARKETING_CHANNELS, type MarketingChannel } from '@rawasi/marketing';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';
import { IsIn, IsISO8601, IsOptional, Matches } from 'class-validator';
import { ChannelResultsDto, MarketingDayDto, MarketingResultsDto } from '../../common/results.dto';

/** The longest period a report looks at, in days. */
export const REPORT_DAYS = 366;

const Day = (example: string, description: string) => (target: object, key: string) => {
  ApiProperty({ type: String, format: 'date', example, description })(target, key);
  Matches(/^\d{4}-\d{2}-\d{2}$/)(target, key);
  IsISO8601({ strict: true })(target, key);
};

export class ReportQueryDto {
  @Day('2027-01-01', 'The first day') from: string;
  @Day('2027-01-31', `The last, in it too: ${REPORT_DAYS} days at most`) to: string;
}

export class CampaignReportQueryDto extends SearchPaginationQueryDto {
  @Day('2027-01-01', 'The first day') from: string;
  @Day('2027-01-31', `The last, in it too: ${REPORT_DAYS} days at most`) to: string;

  @ApiPropertyOptional({
    enum: [...MARKETING_CHANNELS],
    description: 'What it brought by this one',
  })
  @IsOptional()
  @IsIn(MARKETING_CHANNELS)
  channel?: MarketingChannel;
}

export class MarketingReportDto {
  @ApiProperty({ type: MarketingResultsDto }) total: MarketingResultsDto;
  @ApiProperty({ type: MarketingResultsDto, description: 'As many days, right before these' })
  previous: MarketingResultsDto;
  @ApiProperty({ type: [ChannelResultsDto], description: 'What brought the most, first' })
  channels: ChannelResultsDto[];
  @ApiProperty({ type: [MarketingDayDto], description: 'Every day, oldest first, quiet ones too' })
  days: MarketingDayDto[];
}

/** A campaign's page, by its name. */
export class CampaignPageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
}

export class CampaignResultsDto extends MarketingResultsDto {
  @ApiProperty({ example: 'summer-sale', description: 'How it is compared: its links’ own word' })
  key: string;
  @ApiProperty({ example: 'Summer Sale', description: 'As its page or its bill calls it' })
  name: string;
  @ApiProperty({ type: [ChannelResultsDto], description: 'What brought the most, first' })
  channels: ChannelResultsDto[];
  @ApiProperty({ type: [CampaignPageDto], description: 'The pages made for it' })
  pages: CampaignPageDto[];
}

/** A campaign in a picker. */
export class CampaignOptionDto {
  @ApiProperty({ example: 'summer-sale' }) id: string;
  @ApiProperty({ example: 'Summer Sale' }) label: string;
}
