import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';
import {
  CONSENT_MODES,
  TAG_CODES,
  tagCodeIn,
  type ConsentMode,
  type TagCode,
} from '@rawasi/marketing';
import { Code } from '../../common/code.decorator';
import { LinkTargetDto } from '../../links/dto/link.dto';
import { LocalizedTextDto } from '../../settings/dto/settings.dto';

const trimOrNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

/** A platform's code, alone or inside the snippet it gives to paste. */
const Tag = (key: TagCode) => Code(TAG_CODES[key], (pasted) => tagCodeIn(key, pasted));

/**
 * What the site's owner connects: each platform's id, and the labels some count a moment under
 * (`…Lead`: a message sent; `…Contact`: WhatsApp or a call). @rawasi/marketing knows more of them
 * (`TAG_CODES`), for a project whose visitors do more.
 */
export class TrackingCodesDto {
  @Tag('ga4') ga4?: string | null;
  @Tag('gtm') gtm?: string | null;
  @Tag('googleAds') googleAds?: string | null;
  @Tag('googleAdsLead') googleAdsLead?: string | null;
  @Tag('googleAdsContact') googleAdsContact?: string | null;
  @Tag('metaPixel') metaPixel?: string | null;
  @Tag('snapPixel') snapPixel?: string | null;
  @Tag('tiktokPixel') tiktokPixel?: string | null;
  @Tag('clarity') clarity?: string | null;
  @Tag('xPixel') xPixel?: string | null;
  @Tag('xLead') xLead?: string | null;
  @Tag('linkedin') linkedin?: string | null;
  @Tag('linkedinLead') linkedinLead?: string | null;
}

/** How visitors are asked before anything measures them. */
export class TrackingConsentDto {
  @ApiProperty({
    enum: [...CONSENT_MODES],
    description:
      '`ask`: nothing measures them before they agree; `notice`: until they refuse; `off`: they are not asked',
  })
  @IsIn(CONSENT_MODES)
  mode: ConsentMode;

  @ApiPropertyOptional({
    type: LocalizedTextDto,
    nullable: true,
    description: 'What the bar says; null: the site’s own words',
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  text?: LocalizedTextDto | null;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'The privacy page' })
  @IsOptional()
  @Transform(trimOrNull)
  @IsString()
  @MaxLength(2000)
  link?: string | null;
}

export class UpdateCmsTrackingDto {
  @ApiProperty({ type: TrackingCodesDto })
  @ValidateNested()
  @Type(() => TrackingCodesDto)
  codes: TrackingCodesDto;

  @ApiProperty({ type: TrackingConsentDto })
  @ValidateNested()
  @Type(() => TrackingConsentDto)
  consent: TrackingConsentDto;
}

/** What measures the site's visitors, and how they are asked. */
export class CmsTrackingDto extends UpdateCmsTrackingDto {
  @ApiProperty({ type: [LinkTargetDto], description: 'What the privacy page’s link opens' })
  links: LinkTargetDto[];
}
