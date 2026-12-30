import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { WORD_KEY, WORD_MAX, WORDS_MAX } from '../words';

/** An empty one is none. */
const blankIsNull = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

/** A word the site says by itself, as the staff wrote it. */
export class CmsWordDto {
  @ApiProperty({
    example: 'blog.readMore',
    description: 'Its place in the site’s words (`packages/strings/src/site.ts`)',
  })
  key: string;
  @ApiProperty({ type: String, nullable: true, description: 'Null: the site’s own' })
  ar: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'Null: the site’s own' })
  en: string | null;
}

export class ChangeCmsWordDto {
  @ApiProperty({ example: 'blog.readMore' })
  @IsString()
  @MaxLength(100)
  @Matches(WORD_KEY)
  key: string;

  @ApiPropertyOptional({
    ...{ type: String, nullable: true, maxLength: WORD_MAX },
    description:
      'Null: the site’s own again. What the site puts in, `{{name}}`, stays in it: one without is not used',
  })
  @IsOptional()
  @Transform(blankIsNull)
  @IsString()
  @MaxLength(WORD_MAX)
  ar?: string | null;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: WORD_MAX })
  @IsOptional()
  @Transform(blankIsNull)
  @IsString()
  @MaxLength(WORD_MAX)
  en?: string | null;
}

export class UpdateCmsWordsDto {
  @ApiProperty({ type: [ChangeCmsWordDto], description: 'Only the words to change' })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(WORDS_MAX)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ChangeCmsWordDto)
  words: ChangeCmsWordDto[];
}
