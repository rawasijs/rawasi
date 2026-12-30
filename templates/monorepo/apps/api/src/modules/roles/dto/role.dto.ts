import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import { IsOmittable } from '@rawasi/nest-common';
import type { Localized } from '@rawasi/shared';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateRoleDto {
  @ApiProperty({ example: 'المبيعات' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name: string;

  @ApiPropertyOptional({ example: 'Sales: deals and customers' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(300)
  description?: string;

  @ApiProperty({
    type: [String],
    example: ['members:view', 'teams:view'],
    description: 'Organization keys only (GET /roles/permissions)',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  permissions: string[];

  @ApiPropertyOptional({
    description: 'The role an invitation gives when it names none (only one role has it)',
  })
  @IsOmittable()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateRoleDto extends PartialType(CreateRoleDto, { skipNullProperties: false }) {}

export class RoleResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ nullable: true, type: String }) description: string | null;
  @ApiProperty({
    type: [String],
    description: 'What it holds (the owners’: every organization key, whatever is stored)',
  })
  permissions: string[];
  @ApiProperty({ description: 'The owners’ role: never changed or deleted' }) isOwner: boolean;
  @ApiProperty() isDefault: boolean;
  @ApiProperty({ description: 'Members holding this role' }) membersCount: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class RoleLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() isOwner: boolean;
}

/** A label in each language the app speaks. */
export class RoleLabelDto {
  @ApiProperty({ example: 'الأعضاء والدعوات' }) ar: string;
  @ApiProperty({ example: 'Members and invitations' }) en: string;
}

/** A part of the app the resources belong to, as its menu groups them. */
export class RolePermissionSectionDto {
  @ApiProperty({ example: 'team' }) key: string;
  @ApiProperty({ type: RoleLabelDto }) label: Localized;
}

/** One resource of the catalog with the keys a role in an organization may hold. */
export class RolePermissionGroupDto {
  @ApiProperty({ example: 'members' }) resource: string;
  @ApiProperty({ type: RoleLabelDto }) label: Localized;
  @ApiProperty({ type: RolePermissionSectionDto }) section: RolePermissionSectionDto;
  @ApiProperty({ type: [String], example: ['members:view', 'members:create'] }) keys: string[];
}
