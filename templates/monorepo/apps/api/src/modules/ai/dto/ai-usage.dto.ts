import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { AI_FEATURE_KEYS, type AiFeature } from '../ai-features';

const MOST = 100_000_000;

export class AiFeatureLimitDto {
  @ApiProperty({
    type: String,
    example: 'trial',
    description: 'One of those `GET /ai/usage` lists',
  })
  @IsIn(AI_FEATURE_KEYS)
  feature: AiFeature;

  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Halalas a month; 0 stops it; null: only the whole app’s limit',
  })
  @ValidateIf((d: AiFeatureLimitDto) => d.limit !== null)
  @IsInt()
  @Min(0)
  @Max(MOST)
  limit: number | null;
}

export class UpdateAiLimitsDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    example: 30_000,
    description: 'The whole app’s, halalas a month; null for none',
  })
  @ValidateIf((d: UpdateAiLimitsDto) => d.total !== null)
  @IsInt()
  @Min(0)
  @Max(MOST)
  total: number | null;

  @ApiProperty({ type: [AiFeatureLimitDto], description: 'One left out stays as it is' })
  @IsArray()
  @ArrayMaxSize(AI_FEATURE_KEYS.length)
  @ArrayUnique((f: AiFeatureLimitDto) => f?.feature)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => AiFeatureLimitDto)
  features: AiFeatureLimitDto[];
}

export class AiFeatureUsageDto extends AiFeatureLimitDto {
  @ApiProperty({ description: 'The times it called the model this month' }) requests: number;
  @ApiProperty({ description: 'Tokens in and out' }) tokens: number;
  @ApiProperty({ description: 'What it cost, about, in halalas, the estimate included' })
  cost: number;
  @ApiProperty({
    description: 'Of `cost`, the part of a model whose price nobody wrote, taken at a dear model’s',
  })
  estimated: number;
}

export class AiUsageDayDto {
  @ApiProperty({ example: '2027-01-15' }) day: string;
  @ApiProperty({ description: 'Halalas' }) cost: number;
}

export class AiUsageDto {
  @ApiProperty({ example: '2027-01' }) month: string;
  @ApiProperty({ type: Number, nullable: true, description: 'Halalas a month; null for none' })
  total: number | null;
  @ApiProperty({ description: 'What this month cost, about, in halalas, the estimate included' })
  cost: number;
  @ApiProperty({ description: 'Of `cost`, the part of a model whose price nobody wrote' })
  estimated: number;
  @ApiProperty({ type: [AiFeatureUsageDto] }) features: AiFeatureUsageDto[];
  @ApiProperty({ type: [AiUsageDayDto], description: 'The last thirty days, today the last' })
  days: AiUsageDayDto[];
}
