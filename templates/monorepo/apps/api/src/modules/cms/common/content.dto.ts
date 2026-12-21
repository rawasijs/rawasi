import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsOptional, Min } from 'class-validator';
import {
  CONTENT_STATUSES,
  PUBLISH_STATES,
  SECTION_GROUNDS,
  SECTION_SCREENS,
  SECTION_SPACES,
  type SectionData,
} from '@rawasi/cms';

// The blocks of a body, as the API documents them (the apps' types come from here). The API
// checks them with `validateBlocks` (@rawasi/cms), not field by field.

export class HeadingBlockDto {
  @ApiProperty({ enum: ['heading'] }) type: 'heading';
  @ApiProperty({ enum: [2, 3, 4], type: Number }) level: 2 | 3 | 4;
  @ApiProperty({ maxLength: 300 }) text: string;
}

export class ParagraphBlockDto {
  @ApiProperty({ enum: ['paragraph'] }) type: 'paragraph';
  @ApiProperty({ description: '`**bold**`, `*italic*`, `[a link](/about)`', maxLength: 20_000 })
  text: string;
}

export class ListBlockDto {
  @ApiProperty({ enum: ['list'] }) type: 'list';
  @ApiProperty({ enum: ['bullet', 'number'] }) style: 'bullet' | 'number';
  @ApiProperty({ type: [String] }) items: string[];
}

export class QuoteBlockDto {
  @ApiProperty({ enum: ['quote'] }) type: 'quote';
  @ApiProperty() text: string;
  @ApiPropertyOptional() cite?: string;
}

export class ImageBlockDto {
  @ApiProperty({ enum: ['image'] }) type: 'image';
  @ApiProperty({ format: 'uuid', description: 'An image in the media library' }) mediaId: string;
  @ApiPropertyOptional({ description: 'Instead of the image’s own alt text' }) alt?: string;
  @ApiPropertyOptional() caption?: string;
}

export class VideoBlockDto {
  @ApiProperty({ enum: ['video'] }) type: 'video';
  @ApiProperty({ description: 'A YouTube or Vimeo address' }) url: string;
  @ApiPropertyOptional() caption?: string;
}

export class ButtonBlockDto {
  @ApiProperty({ enum: ['button'] }) type: 'button';
  @ApiProperty() label: string;
  @ApiProperty({ description: 'A path on the site, or an address elsewhere' }) href: string;
}

export class DividerBlockDto {
  @ApiProperty({ enum: ['divider'] }) type: 'divider';
}

export class FaqItemDto {
  @ApiProperty() question: string;
  @ApiProperty() answer: string;
}

export class FaqBlockDto {
  @ApiProperty({ enum: ['faq'] }) type: 'faq';
  @ApiProperty({ type: [FaqItemDto] }) items: FaqItemDto[];
}

export class SectionStyleDto {
  @ApiProperty({ enum: [...SECTION_GROUNDS] }) ground: (typeof SECTION_GROUNDS)[number];
  @ApiProperty({ enum: [...SECTION_SPACES] }) space: (typeof SECTION_SPACES)[number];
  @ApiProperty({ enum: [...SECTION_SCREENS] }) screens: (typeof SECTION_SCREENS)[number];
  @ApiProperty({ type: String, nullable: true, description: 'What `#anchor` links go to' })
  anchor: string | null;
  @ApiProperty({ description: 'Kept, not shown: it may be unfinished' }) hidden: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) from: string | null;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) to: string | null;
}

export class SectionBlockDto {
  @ApiProperty({ enum: ['section'] }) type: 'section';
  @ApiProperty({ example: 'scenes', description: 'One of GET /cms/sections' }) section: string;
  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Its fields, as GET /cms/sections describes them',
  })
  data: SectionData;
  @ApiProperty({ type: SectionStyleDto }) style: SectionStyleDto;
  @ApiPropertyOptional({
    type: 'object',
    additionalProperties: true,
    description:
      'What phones show instead (words, links, files): the shape of `data`, only what differs',
  })
  phone?: SectionData;
}

export const BLOCK_DTOS = [
  HeadingBlockDto,
  ParagraphBlockDto,
  ListBlockDto,
  QuoteBlockDto,
  ImageBlockDto,
  VideoBlockDto,
  ButtonBlockDto,
  DividerBlockDto,
  FaqBlockDto,
  SectionBlockDto,
];

export type BlockDto =
  | HeadingBlockDto
  | ParagraphBlockDto
  | ListBlockDto
  | QuoteBlockDto
  | ImageBlockDto
  | VideoBlockDto
  | ButtonBlockDto
  | DividerBlockDto
  | FaqBlockDto
  | SectionBlockDto;

/**
 * A body's `blocks` in Swagger: an array of any block type. The controllers that send or take
 * blocks register their schemas (`@ApiExtraModels(...BLOCK_DTOS)`).
 */
export function ApiBlocks(options: { required?: boolean } = {}) {
  return applyDecorators(
    ApiProperty({
      required: options.required ?? true,
      type: 'array',
      items: { oneOf: BLOCK_DTOS.map((d) => ({ $ref: getSchemaPath(d) })) },
    }),
  );
}

/** A file in the media library, as anything that shows it needs it. */
export class MediaRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ description: 'Where the file is read from (MEDIA_BASE_URL)' }) url: string;
  @ApiProperty() name: string;
  @ApiProperty({ example: 'image/jpeg' }) mime: string;
  @ApiProperty() alt: string;
  @ApiProperty({ type: Number, nullable: true }) width: number | null;
  @ApiProperty({ type: Number, nullable: true }) height: number | null;
  @ApiProperty({ type: String, nullable: true, description: 'A film’s first frame' })
  poster: string | null;
}

export class PersonRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

/** The same page (or post) in another language, as the editor shows it. */
export class TranslationRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ['ar', 'en'] }) locale: string;
  @ApiProperty() slug: string;
  @ApiProperty() title: string;
  @ApiProperty({ enum: [...CONTENT_STATUSES] }) status: string;
}

/** A page or post before a save. */
export class RevisionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ description: 'The version it was' }) version: number;
  @ApiProperty() title: string;
  @ApiProperty({ type: PersonRefDto, nullable: true }) author: PersonRefDto | null;
  @ApiProperty({ description: 'When this version was saved' }) createdAt: Date;
}

export class PreviewLinkDto {
  @ApiProperty({ description: 'The site’s preview address, the token in it' }) url: string;
  @ApiProperty() expiresAt: Date;
}

/** Publishing now, at a time ahead (scheduled), or with an earlier date. */
export class PublishDto {
  @ApiPropertyOptional({
    description: 'Default: now (or the date it had, when it was published before)',
  })
  @IsOptional()
  @IsDateString()
  publishedAt?: string;
}

/** The version the editor has: restoring over a newer one is refused. */
export class RestoreRevisionDto {
  @ApiProperty()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  version: number;
}

export const STATE_PROPERTY = { enum: [...PUBLISH_STATES], description: 'As people read it' };
export const STATUS_PROPERTY = { enum: [...CONTENT_STATUSES] };
