import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { LookupQueryDto, PaginationQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** What an address of the site is: one of its own pages, a contact, an entry, a file or feed. */
export const LINK_KINDS = ['own', 'contact', 'page', 'post', 'category', 'site'] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

/** Whether visitors find it: `closed` in the site's options, `missing` when nothing is there. */
export const LINK_STATES = ['open', 'scheduled', 'draft', 'archived', 'closed', 'missing'] as const;
export type LinkState = (typeof LINK_STATES)[number];

/** Where a link to it stands. */
export const LINK_SOURCES = [
  'home',
  'menu',
  'look',
  'consent',
  'redirect',
  'page',
  'post',
  'shared',
] as const;
export type LinkSourceKind = (typeof LINK_SOURCES)[number];

/** A page of the site, by its title: what a link shows in the admin in place of its address. */
export class LinkTargetDto {
  @ApiProperty({ example: '/من-نحن', description: 'Its address, in letters, as links compare' })
  path: string;
  @ApiProperty({ enum: [...LINK_KINDS] }) kind: LinkKind;
  @ApiProperty({ type: String, nullable: true, description: 'Null for a contact, a file, nothing' })
  title: string | null;
  @ApiProperty({ enum: [...LINK_STATES], description: 'Whether visitors find it' })
  state: LinkState;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES], nullable: true, type: String })
  locale: string | null;
  @ApiProperty({
    ...{ type: String, format: 'uuid', nullable: true },
    description: 'The page, the post or the category',
  })
  id: string | null;
}

/** A picker's: 15 at a time. What a link opens now is `GET /cms/links/target`, not an id. */
export class LinkLookupQueryDto extends OmitType(LookupQueryDto, ['includeIds']) {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale: Locale = 'ar';
}

export class LinkPathQueryDto {
  @ApiProperty({ example: '/من-نحن', description: 'A path on the site, as it is in a link' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  path: string;
}

export class LinkSourcesQueryDto extends PaginationQueryDto {
  @ApiProperty({ example: '/من-نحن', description: 'A path on the site, as it is in a link' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  path: string;
}

export class LinkSourceDto {
  @ApiProperty({
    enum: [...LINK_SOURCES],
    description:
      '`home`: the home page shows it; `look`: a button of the header or the footer; `consent`: what the site asks its visitors; `shared`: a shared section',
  })
  kind: LinkSourceKind;
  @ApiProperty({
    ...{ type: String, nullable: true },
    description: 'The entry’s title, the link’s words, a redirect’s old address',
  })
  title: string | null;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES], nullable: true, type: String })
  locale: string | null;
  @ApiProperty({ enum: ['header', 'footer'], nullable: true, type: String })
  place: string | null;
  @ApiProperty({
    ...{ type: String, format: 'uuid', nullable: true },
    description: 'The page, the post, the shared section or the redirect',
  })
  id: string | null;
}

export class BrokenLinkDto {
  @ApiProperty({ type: LinkTargetDto }) target: LinkTargetDto;
  @ApiProperty({ type: [LinkSourceDto], description: 'Where visitors meet it: the first few' })
  sources: LinkSourceDto[];
  @ApiProperty({ description: 'All the places it is in' }) sourcesCount: number;
}
