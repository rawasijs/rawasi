import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsObject,
  IsOptional,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { IsOmittable } from '@rawasi/nest-common';
import { OPTION_PAGES, type OptionPageKey } from '../../common/site-pages';
import { LocalizedTextDto } from '../../settings/dto/settings.dto';

/** Words of the site's own the staff may put theirs in place of; null: the site's own. */
const Words = (description: string) => (target: object, key: string) => {
  ApiProperty({ type: LocalizedTextDto, nullable: true, description })(target, key);
  IsOptional()(target, key);
  ValidateNested()(target, key);
  Type(() => LocalizedTextDto)(target, key);
};

export class SitePageOptionDto {
  @ApiProperty({ enum: [...OPTION_PAGES] }) @IsIn(OPTION_PAGES) key: OptionPageKey;
  @ApiProperty({ description: 'Closed: its address has nothing, and the menus leave it out' })
  @IsBoolean()
  enabled: boolean;
  @Words('Its title; null: the site’s own') title: LocalizedTextDto | null;
  @Words('The line under it; null: the site’s own') intro: LocalizedTextDto | null;
}

export class WhatsappButtonDto {
  @ApiProperty({ description: 'Shown on every page while the settings have a number' })
  @IsBoolean()
  enabled: boolean;
  @Words('What it says') label: LocalizedTextDto | null;
  @Words('The message it starts') message: LocalizedTextDto | null;
}

export class SiteButtonsDto {
  @ApiProperty({ type: WhatsappButtonDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => WhatsappButtonDto)
  whatsapp: WhatsappButtonDto;
}

export class SiteClosedDto {
  @ApiProperty({ description: 'Visitors read this instead of the site (503); previews still open' })
  @IsBoolean()
  enabled: boolean;
  @Words('The sign’s title') title: LocalizedTextDto | null;
  @Words('What it says under it') text: LocalizedTextDto | null;
}

export class ContactOptionDto {
  @ApiProperty({
    ...{ type: String, format: 'uuid', nullable: true },
    description: 'The form of the staff’s the contact page shows; null: the site’s own',
  })
  @IsOptional()
  @IsUUID()
  formId: string | null = null;
}

/** What the staff choose of the site besides its content: whole, each part at its usual or theirs. */
export class CmsOptionsDto {
  @ApiProperty({ type: [SitePageOptionDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => SitePageOptionDto)
  pages: SitePageOptionDto[];

  @ApiProperty({ type: SiteButtonsDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => SiteButtonsDto)
  buttons: SiteButtonsDto;

  @ApiProperty({ type: SiteClosedDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => SiteClosedDto)
  closed: SiteClosedDto;

  @ApiProperty({ type: ContactOptionDto })
  @IsOmittable()
  @ValidateNested()
  @Type(() => ContactOptionDto)
  contact: ContactOptionDto;
}
