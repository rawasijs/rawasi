import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
// rawasi:feature marketing
import { Transform } from 'class-transformer';
// rawasi:end marketing
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
// rawasi:feature marketing
import { sentSource, type SentSource } from '@rawasi/marketing';
// rawasi:end marketing
import { IsPhone, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { SUPPORTED_LOCALES, type Locale } from '@rawasi/shared';
// rawasi:feature marketing
import { SentSourceDto } from '../../marketing/conversions/dto/source.dto';
// rawasi:end marketing

export const MAX_QUESTION = 1000;

export class ChatLocaleQueryDto {
  @ApiPropertyOptional({ enum: [...SUPPORTED_LOCALES], default: 'ar' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale: Locale = 'ar';
}

export class ChatConfigDto {
  @ApiProperty() name: string;
  @ApiProperty() greeting: string;
  @ApiProperty({ type: [String] }) suggestions: string[];
  @ApiProperty({ type: String, nullable: true, description: 'The number to offer' })
  whatsapp: string | null;
  @ApiProperty({ description: 'What is said once a name and a mobile are left' }) thanks: string;
}

export class ChatStatusDto {
  @ApiProperty({
    type: ChatConfigDto,
    nullable: true,
    description: 'Null while the chat is off (or has no model, or spent its month): show nothing',
  })
  chat: ChatConfigDto | null;
}

/** The chat gone on with: only the holder of its token may. */
class InChatDto extends ChatLocaleQueryDto {
  @ApiPropertyOptional({ description: 'The page it is written on', example: '/about' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  page?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'To go on with a chat, with its `token`' })
  @IsOptional()
  @IsUUID()
  chatId?: string;

  @ApiPropertyOptional({ description: 'What the first answer gave' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  token?: string;
}

export class AskChatDto extends InChatDto {
  @ApiProperty({ minLength: 1, maxLength: MAX_QUESTION })
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_QUESTION)
  text: string;
}

/** The little form to leave a name and a mobile in, with what is known of them already. */
export class ChatContactDto {
  @ApiProperty({ type: String, nullable: true }) name: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The number they wrote' })
  phone: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'What they want, in a line' })
  about: string | null;
}

export class ChatAnswerDto {
  @ApiProperty({ format: 'uuid' }) chatId: string;
  @ApiProperty() token: string;
  @ApiProperty({ description: 'Words with `**bold**` and `[link](/path)`, never HTML' })
  text: string;
  @ApiProperty({ type: [String], description: 'What may be pressed instead of typing' })
  replies: string[];
  @ApiProperty({ description: 'Show the ways to reach a person' }) handover: boolean;
  @ApiProperty({
    type: ChatContactDto,
    nullable: true,
    description: 'Ask for a name and a mobile under the answer',
  })
  contact: ChatContactDto | null;
  @ApiProperty({ description: 'How many more questions this chat takes' }) left: number;
}

/** A name and a mobile left in the chat: a message like a form's. */
export class ChatRequestDto extends InChatDto {
  @ApiProperty({ maxLength: 100, example: 'سارة' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @ApiProperty({ type: String, example: '0551234567' })
  @IsPhone()
  phone: string;

  @ApiPropertyOptional({ maxLength: 300, description: 'What they want, in a line' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  about?: string;

  @ApiPropertyOptional({ description: 'Leave empty: a field only robots fill' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;
  // rawasi:feature marketing

  /** Whatever is wrong in it is left out: nobody's request is refused over its advert. */
  @ApiPropertyOptional({ type: SentSourceDto, description: 'Where the visitor came from' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => sentSource(value))
  @IsObject()
  source?: SentSource;
  // rawasi:end marketing
}

export class ChatRequestedDto {
  @ApiProperty({ format: 'uuid', description: 'The message it became' }) id: string;
}

/** A text of the chat in both languages; without the English, the English site shows the Arabic. */
export class ChatTextDto {
  @ApiProperty({ maxLength: 400 })
  @IsString()
  @MinLength(1)
  @MaxLength(400)
  ar: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: 400 })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  en?: string | null;
}

export class ChatSuggestionsDto {
  @ApiProperty({ type: [String], maxItems: 5 })
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(80, { each: true })
  ar: string[];

  @ApiProperty({ type: [String], maxItems: 5 })
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @MinLength(1, { each: true })
  @MaxLength(80, { each: true })
  en: string[];
}

export class UpdateChatSettingsDto {
  @ApiProperty() @IsBoolean() enabled: boolean;

  @ApiProperty({ type: ChatTextDto })
  @IsObject()
  @ValidateNested()
  @Type(() => ChatTextDto)
  name: ChatTextDto;

  @ApiProperty({ type: ChatTextDto })
  @IsObject()
  @ValidateNested()
  @Type(() => ChatTextDto)
  greeting: ChatTextDto;

  @ApiProperty({ type: ChatSuggestionsDto })
  @IsObject()
  @ValidateNested()
  @Type(() => ChatSuggestionsDto)
  suggestions: ChatSuggestionsDto;

  @ApiProperty({ maxLength: 4000, description: 'Its tone, what to stress, what to leave' })
  @IsString()
  @MaxLength(4000)
  instructions: string;

  @ApiProperty({ maxLength: 1000, description: 'When it sends a visitor to a person' })
  @IsString()
  @MaxLength(1000)
  handover: string;

  @ApiProperty({
    minimum: 0,
    maximum: 20,
    description: 'After how many questions it offers a call; 0: only when a person is needed',
  })
  @IsInt()
  @Min(0)
  @Max(20)
  askAfter: number;

  @ApiProperty({ type: ChatTextDto })
  @IsObject()
  @ValidateNested()
  @Type(() => ChatTextDto)
  thanks: ChatTextDto;

  @ApiProperty() @IsBoolean() offerWhatsapp: boolean;

  @ApiProperty({ minimum: 3, maximum: 100 }) @IsInt() @Min(3) @Max(100) questionsPerChat: number;

  @ApiProperty({ minimum: 3, maximum: 500, description: 'One visitor’s, a day' })
  @IsInt()
  @Min(3)
  @Max(500)
  questionsPerVisitor: number;

  @ApiProperty({ minimum: 10, maximum: 100_000, description: 'All visitors’ together, a day' })
  @IsInt()
  @Min(10)
  @Max(100_000)
  questionsPerDay: number;
}

export class ChatSettingsDto extends UpdateChatSettingsDto {
  @ApiProperty({ description: 'A model is set for it to answer with' }) hasModel: boolean;
}

const CHAT_KINDS = ['requested', 'handedOver'] as const;

export class ChatListQueryDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({
    enum: CHAT_KINDS,
    description: '`requested`: a mobile was left in it; `handedOver`: it was sent to a person',
  })
  @IsOptional()
  @IsIn(CHAT_KINDS)
  kind?: (typeof CHAT_KINDS)[number];
}

export class ChatRequestRefDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class VisitorChatSummaryDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ description: 'What was asked first' }) title: string;
  @ApiProperty({ enum: [...SUPPORTED_LOCALES] }) locale: string;
  @ApiProperty({ type: String, nullable: true }) page: string | null;
  @ApiProperty() questions: number;
  @ApiProperty() handedOver: boolean;
  @ApiProperty({ type: ChatRequestRefDto, nullable: true, description: 'The message it became' })
  message: ChatRequestRefDto | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() lastAt: Date;
}

export class VisitorChatMessageDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: ['visitor', 'assistant'] }) role: string;
  @ApiProperty() text: string;
  @ApiProperty() createdAt: Date;
}

export class VisitorChatDto extends VisitorChatSummaryDto {
  @ApiProperty({ type: [VisitorChatMessageDto] }) messages: VisitorChatMessageDto[];
}
