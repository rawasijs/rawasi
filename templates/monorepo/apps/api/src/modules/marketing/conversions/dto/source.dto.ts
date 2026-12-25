import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  CONSENT_ANSWERS,
  MARKETING_CHANNELS,
  SOURCE_LIMITS,
  type ConsentAnswer,
  type SentSource,
} from '@rawasi/marketing';

const text = (key: keyof typeof SOURCE_LIMITS, example?: string) => ({
  type: String,
  maxLength: SOURCE_LIMITS[key],
  ...(example ? { example } : {}),
});

/**
 * Where a visitor came from, as the site sends it beside a form (`rememberSource`,
 * `browserSignals`). It is read with `sentSource`, which leaves out what is wrong: nobody's message
 * is refused over the advert that brought them.
 */
export class SentSourceDto implements SentSource {
  @ApiPropertyOptional(text('utmSource', 'snapchat')) utmSource?: string;
  @ApiPropertyOptional(text('utmMedium', 'paid_social')) utmMedium?: string;
  @ApiPropertyOptional(text('utmCampaign', 'summer-2027')) utmCampaign?: string;
  @ApiPropertyOptional(text('utmTerm')) utmTerm?: string;
  @ApiPropertyOptional(text('utmContent')) utmContent?: string;
  @ApiPropertyOptional(text('gclid')) gclid?: string;
  @ApiPropertyOptional(text('gbraid')) gbraid?: string;
  @ApiPropertyOptional(text('wbraid')) wbraid?: string;
  @ApiPropertyOptional(text('fbclid')) fbclid?: string;
  @ApiPropertyOptional(text('ttclid')) ttclid?: string;
  @ApiPropertyOptional(text('scClickId')) scClickId?: string;
  @ApiPropertyOptional(text('twclid')) twclid?: string;
  @ApiPropertyOptional(text('liFatId')) liFatId?: string;
  @ApiPropertyOptional(text('referrer', 'www.google.com')) referrer?: string;
  @ApiPropertyOptional(text('landingPath', '/summer-offer')) landingPath?: string;
  @ApiPropertyOptional({
    enum: [...CONSENT_ANSWERS],
    description:
      'Whether they agreed to be measured: without it, no click’s or browser’s id is kept',
  })
  consent?: ConsentAnswer;
  @ApiPropertyOptional(text('fbp')) fbp?: string;
  @ApiPropertyOptional(text('fbc')) fbc?: string;
  @ApiPropertyOptional(text('ttp')) ttp?: string;
  @ApiPropertyOptional(text('scCookie')) scCookie?: string;
  @ApiPropertyOptional(text('gaClientId')) gaClientId?: string;
}

/** Where whoever sent something came from, as the staff read it. */
export class SourceDto {
  @ApiProperty({
    enum: [...MARKETING_CHANNELS],
    nullable: true,
    description: 'Null: nobody said',
  })
  channel: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'snapchat' }) utmSource: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'paid_social' }) utmMedium: string | null;
  @ApiProperty({ type: String, nullable: true, example: 'summer-2027' }) utmCampaign: string | null;
  @ApiProperty({ type: String, nullable: true }) utmTerm: string | null;
  @ApiProperty({ type: String, nullable: true }) utmContent: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The site that linked here' })
  referrer: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The page their visit began on' })
  landingPath: string | null;
}
