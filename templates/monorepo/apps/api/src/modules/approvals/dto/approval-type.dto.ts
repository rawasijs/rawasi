import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export const APPROVER_TYPES = ['user', 'role'] as const;
export const STEPS_MAX = 10;
export const APPROVERS_MAX = 20;
/** Halalas: ten thousand million riyals. */
export const AMOUNT_MAX = 1_000_000_000_000;

export class ApproverRefDto {
  @ApiProperty({ enum: APPROVER_TYPES })
  @IsIn(APPROVER_TYPES)
  type: 'user' | 'role';

  @ApiProperty({ format: 'uuid', description: 'The person’s account, or the role' })
  @IsUUID()
  id: string;
}

export class ApproverDto extends ApproverRefDto {
  @ApiProperty({ type: String, nullable: true, description: 'Null when it is not there any more' })
  name: string | null;
}

export class ApproverOptionDto extends ApproverRefDto {
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true, description: 'A person’s role' })
  note: string | null;
}

export class SaveApprovalStepDto {
  @ApiProperty({ example: 'المدير المباشر' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ type: [ApproverRefDto], minItems: 1, maxItems: APPROVERS_MAX })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(APPROVERS_MAX)
  @ArrayUnique((a: ApproverRefDto | null) => a?.id)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ApproverRefDto)
  approvers: ApproverRefDto[];

  @ApiPropertyOptional({ default: 1, description: 'How many of them must agree' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(APPROVERS_MAX)
  required: number = 1;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Only for requests over this amount (halalas); null for every one',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(AMOUNT_MAX)
  above?: number | null;
}

export class ApprovalStepDto extends OmitType(SaveApprovalStepDto, ['approvers', 'above']) {
  @ApiProperty({ type: [ApproverDto] }) approvers: ApproverDto[];
  @ApiProperty({ type: Number, nullable: true }) above: number | null;
}

export class CreateApprovalTypeDto {
  @ApiProperty({ example: 'طلب شراء' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ type: String, nullable: true, description: 'What to write in it' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @ApiPropertyOptional({
    type: String,
    nullable: true,
    description: 'A kind of record of the app’s own that needs it; null for one people ask for',
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  kind?: string | null;

  @ApiPropertyOptional({ default: false, description: 'Whoever asks writes an amount' })
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  asksAmount?: boolean;

  @ApiProperty({ type: [SaveApprovalStepDto], minItems: 1, maxItems: STEPS_MAX })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(STEPS_MAX)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => SaveApprovalStepDto)
  steps: SaveApprovalStepDto[];

  @ApiPropertyOptional({ default: true })
  @ValidateIf((_, v) => v !== undefined)
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateApprovalTypeDto extends PartialType(
  OmitType(CreateApprovalTypeDto, ['kind', 'name', 'steps']),
  { skipNullProperties: false },
) {
  @ApiPropertyOptional()
  @ValidateIf((_, v) => v !== undefined)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ type: [SaveApprovalStepDto], minItems: 1, maxItems: STEPS_MAX })
  @ValidateIf((_, v) => v !== undefined)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(STEPS_MAX)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => SaveApprovalStepDto)
  steps?: SaveApprovalStepDto[];
}

export class ApprovalTypesQueryDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ type: Boolean, description: 'Only what I may ask for now' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  active?: boolean;
}

export class ApprovalTypeDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
  @ApiProperty({ type: String, nullable: true }) kind: string | null;
  @ApiProperty() asksAmount: boolean;
  @ApiProperty({ type: [ApprovalStepDto] }) steps: ApprovalStepDto[];
  @ApiProperty() isActive: boolean;
  @ApiProperty({ format: 'date-time' }) createdAt: Date;
  @ApiProperty({ format: 'date-time' }) updatedAt: Date;
}

export class ApprovalKindDto {
  @ApiProperty({ example: 'payment-refunds' }) kind: string;
  @ApiProperty({ description: 'In the caller’s language' }) label: string;
  @ApiProperty() hasAmount: boolean;
}
