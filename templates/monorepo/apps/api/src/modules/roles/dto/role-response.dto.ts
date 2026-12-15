import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Localized } from '@rawasi/shared';

export class RoleResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ nullable: true, type: String }) description: string | null;
  @ApiProperty({ type: [String] }) permissions: string[];
  @ApiProperty() isDefault: boolean;
  @ApiProperty({ description: 'People holding this role' }) usersCount: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class RoleLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

/** A label in each language the app speaks. */
export class LocalizedLabelDto {
  @ApiProperty({ example: 'المستخدمون' }) ar: string;
  @ApiProperty({ example: 'Users' }) en: string;
}

export class PermissionResourceDto {
  @ApiProperty({ example: 'users' }) resource: string;
  @ApiProperty({ type: LocalizedLabelDto }) label: Localized;
  @ApiProperty({ type: [String], example: ['users:view', 'users:create'] }) keys: string[];
}
