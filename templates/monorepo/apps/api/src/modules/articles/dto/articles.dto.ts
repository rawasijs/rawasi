import { ApiProperty, ApiPropertyOptional, PartialType, OmitType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { IsOmittable, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { TAG_MAX_LENGTH } from '../../cms/common/cms.constants';
import { PersonRefDto } from '../../cms/common/content.dto';
import { CmsPostDto } from '../../cms/posts/dto/post.dto';
import { ISSUES, type IssueCode } from '../common/checks';
import {
  ARTICLE_LANGUAGES,
  ARTICLE_LENGTHS,
  ARTICLE_MODES,
  MOST_PLANNED,
  type ArticleLanguage,
  type ArticleLength,
  type ArticleMode,
} from '../common/plan';
import {
  ARTICLE_PROBLEMS,
  BLOCKED,
  SOURCE_PROBLEMS,
  type AiBlocked,
  type ArticleProblem,
  type SourceProblem,
} from '../common/problems';

/** As people read it: its post says whether it waits, is published or was rejected. */
export const ARTICLE_STATES = ['waiting', 'writing', 'published', 'rejected', 'failed'] as const;
export type ArticleState = (typeof ARTICLE_STATES)[number];
const ORIGINS = ['asked', 'link', 'topics', 'site'] as const;
const SOURCE_KINDS = ['link', 'topics'] as const;
/** A topic, by hand or on a source's list. */
const TOPIC_MAX = 200;

export class SaveArticlePlanDto {
  @ApiProperty({ enum: [...ARTICLE_MODES], description: 'Wait for approval, or publish by itself' })
  @IsIn(ARTICLE_MODES)
  mode: ArticleMode;

  @ApiProperty({
    type: [Number],
    description: 'Days of the week, 0 for Sunday; none: only when asked',
  })
  @IsArray()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  days: number[];

  @ApiProperty({ type: 'integer', minimum: 0, maximum: 23, description: 'In Riyadh' })
  @IsInt()
  @Min(0)
  @Max(23)
  hour: number;

  @ApiProperty({ type: 'integer', minimum: 1, maximum: MOST_PLANNED })
  @IsInt()
  @Min(1)
  @Max(MOST_PLANNED)
  perDay: number;

  @ApiProperty({
    enum: [...ARTICLE_LANGUAGES],
    description: '`both`: Arabic, and its English translation linked to it',
  })
  @IsIn(ARTICLE_LANGUAGES)
  language: ArticleLanguage;

  @ApiProperty({ enum: [...ARTICLE_LENGTHS] }) @IsIn(ARTICLE_LENGTHS) length: ArticleLength;

  @ApiProperty({ maxLength: 4000 }) @IsString() @MaxLength(4000) instructions: string;

  @ApiProperty({ type: [String], description: 'Words and phrases an article never holds' })
  @IsArray()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  @MinLength(2, { each: true })
  @MaxLength(80, { each: true })
  never: string[];

  @ApiProperty({ type: [String], description: 'Put on every article, beside its own' })
  @IsArray()
  @ArrayMaxSize(8)
  @IsString({ each: true })
  @MaxLength(TAG_MAX_LENGTH, { each: true })
  tags: string[];

  @ApiProperty({
    type: [String],
    format: 'uuid',
    description: 'The site’s pages ideas are taken from, an article each',
  })
  @IsArray()
  @ArrayMaxSize(200)
  @IsUUID(undefined, { each: true })
  pageIds: string[];

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  @ValidateIf((o: SaveArticlePlanDto) => o.categoryId !== null)
  @IsUUID()
  categoryId: string | null;

  @ApiProperty({ type: String, format: 'uuid', nullable: true, description: 'The English ones’' })
  @ValidateIf((o: SaveArticlePlanDto) => o.categoryEnId !== null)
  @IsUUID()
  categoryEnId: string | null;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description: 'Whose name they carry',
  })
  @ValidateIf((o: SaveArticlePlanDto) => o.authorId !== null)
  @IsUUID()
  authorId: string | null;
}

/** A page of the site the articles draw from. */
export class ArticlePageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() title: string;
  @ApiProperty({ enum: ['ar', 'en'] }) locale: string;
}

export class ArticlePlanDto extends SaveArticlePlanDto {
  @ApiProperty({ type: PersonRefDto, nullable: true }) category: PersonRefDto | null;
  @ApiProperty({ type: PersonRefDto, nullable: true }) categoryEn: PersonRefDto | null;
  @ApiProperty({ type: PersonRefDto, nullable: true }) author: PersonRefDto | null;
  @ApiProperty({ type: [ArticlePageDto], description: 'The pages picked, by name' })
  pages: ArticlePageDto[];
  @ApiProperty({
    enum: [...BLOCKED],
    nullable: true,
    description: 'Why nothing is written: no model is chosen, or the month’s limit is spent',
  })
  blocked: AiBlocked | null;
  @ApiProperty({ type: Date, nullable: true, description: 'When it writes next' })
  nextAt: Date | null;
  @ApiProperty({ type: 'integer', description: 'The most articles in a day' }) mostPerDay: number;
}

export class CreateArticleSourceDto {
  @ApiProperty({
    enum: [...SOURCE_KINDS],
    description: '`link`: a feed (RSS, Atom), a page, or a page that lists others',
  })
  @IsIn(SOURCE_KINDS)
  kind: (typeof SOURCE_KINDS)[number];

  @ApiProperty({ maxLength: 120 }) @IsString() @MinLength(1) @MaxLength(120) name: string;

  @ApiPropertyOptional({ maxLength: 1000, description: 'Of a link: public, https' })
  @ValidateIf((o: CreateArticleSourceDto) => o.kind === 'link')
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  url?: string;

  @ApiPropertyOptional({ type: [String], description: 'Of topics: one each' })
  @ValidateIf((o: CreateArticleSourceDto) => o.kind === 'topics')
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(300)
  @IsString({ each: true })
  @MinLength(3, { each: true })
  @MaxLength(TOPIC_MAX, { each: true })
  topics?: string[];
}

export class UpdateArticleSourceDto extends PartialType(
  OmitType(CreateArticleSourceDto, ['kind', 'url', 'topics'] as const),
  { skipNullProperties: false },
) {
  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOmittable()
  @IsString()
  @MinLength(1)
  @MaxLength(1000)
  url?: string;

  @ApiPropertyOptional({ type: [String] })
  @IsOmittable()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(300)
  @IsString({ each: true })
  @MinLength(3, { each: true })
  @MaxLength(TOPIC_MAX, { each: true })
  topics?: string[];

  @ApiPropertyOptional() @IsOmittable() @IsBoolean() isActive?: boolean;
}

export class ArticleSourceDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...SOURCE_KINDS] }) kind: (typeof SOURCE_KINDS)[number];
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) url: string | null;
  @ApiProperty({ type: [String] }) topics: string[];
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: Date, nullable: true, description: 'null: not read yet' })
  lastReadAt: Date | null;
  @ApiProperty({ type: 'integer', nullable: true, description: 'New ideas in it, when last read' })
  ideas: number | null;
  @ApiProperty({ enum: [...SOURCE_PROBLEMS], nullable: true }) problem: SourceProblem | null;
}

export class ArticleFilterDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ enum: [...ARTICLE_STATES] })
  @IsOptional()
  @IsIn(ARTICLE_STATES)
  state?: ArticleState;
}

export class ArticleIssueDto {
  @ApiProperty({ enum: [...ISSUES] }) code: IssueCode;
  @ApiProperty({ type: String, nullable: true, description: 'Which figures, words or article' })
  detail: string | null;
  @ApiProperty({ enum: ['ar', 'en'], description: 'In which of its languages' }) locale: string;
}

export class ArticleDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: [...ARTICLE_STATES] }) state: ArticleState;
  @ApiProperty({ type: String, nullable: true, description: 'Its post’s; what it is about before' })
  title: string | null;
  @ApiProperty({ enum: [...ORIGINS], nullable: true }) origin: (typeof ORIGINS)[number] | null;
  @ApiProperty({ type: String, nullable: true, description: 'The source it came from' })
  sourceName: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The outside page it is from' })
  sourceUrl: string | null;
  @ApiProperty({ description: 'Asked for by the plan, not by the button' }) planned: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'What was asked to be changed last' })
  note: string | null;
  @ApiProperty({ type: [ArticleIssueDto], description: 'What its checks found' })
  issues: ArticleIssueDto[];
  @ApiProperty({
    enum: [...ARTICLE_PROBLEMS],
    nullable: true,
    description: 'Why it was not written, or not written again',
  })
  problem: ArticleProblem | null;
  @ApiProperty({ type: String, format: 'uuid', nullable: true }) postId: string | null;
  @ApiProperty({ type: Date, nullable: true }) publishedAt: Date | null;
  @ApiProperty() askedAt: Date;
}

/** One whole, as it will be read on the site. */
export class ArticleDetailDto extends ArticleDto {
  @ApiProperty({ type: CmsPostDto, nullable: true }) post: CmsPostDto | null;
  @ApiProperty({ type: CmsPostDto, nullable: true, description: 'In the other language' })
  translation: CmsPostDto | null;
}

export class WriteArticleDto {
  @ApiPropertyOptional({ maxLength: TOPIC_MAX, description: 'None: the next idea of the sources' })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(TOPIC_MAX)
  topic?: string;
}

export class RewriteArticleDto {
  @ApiPropertyOptional({ maxLength: 1000, description: 'What to change in it' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
