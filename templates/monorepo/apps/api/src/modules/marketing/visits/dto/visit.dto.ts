import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { CLICK_KINDS, SOURCE_LIMITS, type ClickKind, type CountedSource } from '@rawasi/marketing';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';

const Word = (key: 'utmSource' | 'utmMedium' | 'utmCampaign' | 'referrer', example: string) => {
  const maxLength = SOURCE_LIMITS[key];
  return (target: object, name: string) => {
    ApiPropertyOptional({ type: String, maxLength, example })(target, name);
    IsOptional()(target, name);
    IsString()(target, name);
    MaxLength(maxLength)(target, name);
  };
};

/** What brought a visit, as it may be told of anyone: never the click's own id. */
export class CountedSourceDto implements CountedSource {
  @Word('utmSource', 'snapchat') utmSource?: string;
  @Word('utmMedium', 'paid_social') utmMedium?: string;
  @Word('utmCampaign', 'summer-2027') utmCampaign?: string;
  @Word('referrer', 'www.google.com') referrer?: string;

  @ApiPropertyOptional({ enum: [...CLICK_KINDS], description: 'Whose click it was' })
  @IsOptional()
  @IsIn(CLICK_KINDS)
  click?: ClickKind;
}

/** Where something was seen or pressed, and what brought whoever did. */
class OnThePageDto {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'The page of the CMS; left out on the site’s own (its blog, its contact page)',
  })
  @IsOptional()
  @IsUUID()
  pageId?: string;

  @ApiPropertyOptional({ type: CountedSourceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => CountedSourceDto)
  source?: CountedSourceDto;
}

export class RecordMarketingVisitDto extends OnThePageDto {
  @ApiProperty({ description: 'The visit begins here' })
  @IsBoolean()
  isNew: boolean;

  @ApiProperty({ description: 'The first time this visit sees this page' })
  @IsBoolean()
  isNewToPage: boolean;
}

/** WhatsApp, or the phone’s number, pressed on the site. */
export class RecordMarketingContactDto extends OnThePageDto {}
