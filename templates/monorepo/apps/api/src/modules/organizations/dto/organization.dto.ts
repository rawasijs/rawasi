import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { IsOmittable } from '@rawasi/nest-common';
import { normalizeDigits } from '@rawasi/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
/** Digits as people type them (spaces, Arabic-Indic digits): kept as Latin digits only. */
const digits = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? normalizeDigits(value).replace(/[\s-]/g, '') : value;

export class CreateOrganizationDto {
  @ApiProperty({ example: 'مؤسسة الرواسي التجارية' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ enum: ['ar', 'en'], default: 'ar' })
  @IsOptional()
  @IsIn(['ar', 'en'])
  locale?: 'ar' | 'en';

  @ApiPropertyOptional({
    example: '1010123456',
    nullable: true,
    type: String,
    description: 'The commercial registration number: 10 digits',
  })
  @IsOptional()
  @Transform(digits)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\d{10}$/, { message: 'crNumber must be 10 digits' })
  crNumber?: string | null;

  @ApiPropertyOptional({
    example: '310123456700003',
    nullable: true,
    type: String,
    description: 'The VAT registration number: 15 digits, starting and ending with 3',
  })
  @IsOptional()
  @Transform(digits)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^3\d{13}3$/, { message: 'vatNumber must be 15 digits starting and ending with 3' })
  vatNumber?: string | null;
}

export class UpdateOrganizationDto {
  @ApiPropertyOptional({ example: 'مؤسسة الرواسي التجارية' })
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ enum: ['ar', 'en'] })
  @IsOmittable()
  @IsIn(['ar', 'en'])
  locale?: 'ar' | 'en';

  @ApiPropertyOptional({ example: '1010123456', nullable: true, type: String })
  @IsOptional()
  @Transform(digits)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^\d{10}$/, { message: 'crNumber must be 10 digits' })
  crNumber?: string | null;

  @ApiPropertyOptional({ example: '310123456700003', nullable: true, type: String })
  @IsOptional()
  @Transform(digits)
  @ValidateIf((_, v) => v !== null)
  @Matches(/^3\d{13}3$/, { message: 'vatNumber must be 15 digits starting and ending with 3' })
  vatNumber?: string | null;
}

export class OrganizationResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ['ar', 'en'] }) locale: string;
  @ApiPropertyOptional({ nullable: true, type: String }) crNumber: string | null;
  @ApiPropertyOptional({ nullable: true, type: String }) vatNumber: string | null;
  @ApiProperty({ description: 'False while the people who run the app have suspended it' })
  isActive: boolean;
  @ApiProperty() membersCount: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

/** One's place in an organization. */
export class MembershipRoleDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() isOwner: boolean;
}

/** An organization I belong to: my role there and what I may do there. */
export class MyOrganizationDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'False while it is suspended: its routes refuse its members' })
  isActive: boolean;
  @ApiProperty({ type: MembershipRoleDto }) role: MembershipRoleDto;
  @ApiProperty({
    type: [String],
    description: 'The organization keys I hold there (my staff role’s count too)',
  })
  permissions: string[];
}
