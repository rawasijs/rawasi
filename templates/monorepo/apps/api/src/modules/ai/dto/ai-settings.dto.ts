import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsOmittable } from '@rawasi/nest-common';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { AI_PROVIDERS, type AiProvider } from '../ai-model';

export class UpdateAiSettingsDto {
  @ApiProperty({
    enum: AI_PROVIDERS,
    description: '`anthropic`: Claude; `openai`: OpenAI and what speaks its format (Gemini…)',
  })
  @IsIn(AI_PROVIDERS)
  provider: AiProvider;

  @ApiProperty({ example: 'claude-opus-5-6', description: 'The model’s id at the provider' })
  @ValidateIf((d: UpdateAiSettingsDto) => d.provider !== 'none')
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  model: string;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    example: 'https://api.openai.com/v1',
    description: 'The provider’s address; needed for `openai`',
  })
  @ValidateIf((d: UpdateAiSettingsDto) => d.provider === 'openai' || (d.baseUrl ?? null) !== null)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  @MaxLength(500)
  baseUrl?: string | null;

  @ApiPropertyOptional({
    description: 'Left out: the one kept, while the provider and its address stay the same',
  })
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(500)
  apiKey?: string;

  @ApiPropertyOptional({
    example: 400,
    description:
      'US cents a million tokens read; 0 or left out: as known here, else estimated at a dear model’s',
  })
  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  priceInput?: number;

  @ApiPropertyOptional({ example: 2000, description: 'US cents a million tokens written' })
  @IsOmittable()
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  priceOutput?: number;
}

export class AiKnownPriceDto {
  @ApiProperty() model: string;
  @ApiProperty() input: number;
  @ApiProperty() output: number;
}

export class AiSettingsDto {
  @ApiProperty({ enum: AI_PROVIDERS }) provider: AiProvider;
  @ApiProperty() model: string;
  @ApiProperty({ type: String, nullable: true }) baseUrl: string | null;
  @ApiProperty({ type: String, nullable: true, description: 'The end of the key kept' })
  keyHint: string | null;
  @ApiProperty({ description: 'US cents a million tokens read; 0: none written' })
  priceInput: number;
  @ApiProperty({ description: 'US cents a million tokens written' }) priceOutput: number;
  @ApiProperty({ type: [AiKnownPriceDto], description: 'The prices known here' })
  prices: AiKnownPriceDto[];
  @ApiProperty({ description: 'Not set here yet: the server’s own settings (AI_*) are used' })
  fromServer: boolean;
}

/** Whose models to list: with the key typed, or the one kept for this same provider. */
export class ListAiModelsDto extends PickType(UpdateAiSettingsDto, [
  'provider',
  'baseUrl',
  'apiKey',
] as const) {}

export class AiModelsDto {
  @ApiProperty({ type: [String], example: ['claude-opus-5-6', 'claude-sonnet-5-6'] })
  models: string[];
}
