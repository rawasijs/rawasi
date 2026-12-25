import { ApiProperty } from '@nestjs/swagger';
import { MARKETING_CHANNELS, type MarketingChannel } from '@rawasi/marketing';
import type { Counts } from './results';

/** What was spent and what it brought. Money in halalas. */
export class MarketingCountsDto implements Counts {
  @ApiProperty() visits: number;
  @ApiProperty({ description: 'WhatsApp or a call pressed on the site' }) contacts: number;
  @ApiProperty({
    description: 'Requests sent: the site’s messages, and whatever the project counts',
  })
  leads: number;
  @ApiProperty() applications: number;
  @ApiProperty() purchases: number;
  @ApiProperty({ type: 'integer', description: 'Halalas paid, refunds taken off' }) revenue: number;
  @ApiProperty({ type: 'integer', description: 'Halalas spent on adverts for these days' })
  spend: number;
  @ApiProperty({ description: 'Clicks the platforms charged for' }) clicks: number;
}

export class MarketingResultsDto extends MarketingCountsDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Requests in a hundred visits, to one decimal; null while nobody came',
  })
  leadRate: number | null;
  @ApiProperty({ type: 'integer', nullable: true, description: 'Halalas spent for each request' })
  costPerLead: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Paid for each riyal spent' })
  returnOnSpend: number | null;
}

export const CHANNEL_PROPERTY = {
  enum: [...MARKETING_CHANNELS],
  nullable: true,
  description: 'Null: where they came from is not known',
};

export class ChannelResultsDto extends MarketingResultsDto {
  @ApiProperty(CHANNEL_PROPERTY) channel: MarketingChannel | null;
}

export class MarketingDayDto extends MarketingCountsDto {
  @ApiProperty({ type: String, format: 'date', example: '2026-12-20', description: 'In Riyadh' })
  day: string;
}
