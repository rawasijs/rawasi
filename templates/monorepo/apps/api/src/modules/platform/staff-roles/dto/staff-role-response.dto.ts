import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Localized } from '@rawasi/shared';

export class StaffRoleResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ nullable: true, type: String }) description: string | null;
  @ApiProperty({ type: [String] }) permissions: string[];
  @ApiProperty({ description: 'Staff holding this role' }) usersCount: number;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class StaffRoleLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

/** A label in each language the app speaks. */
export class LocalizedLabelDto {
  @ApiProperty({ example: 'كل الحسابات' }) ar: string;
  @ApiProperty({ example: 'All accounts' }) en: string;
}

/** A part of the app the resources belong to, as its menu groups them. */
export class PermissionSectionDto {
  @ApiProperty({ example: 'team' }) key: string;
  @ApiProperty({ type: LocalizedLabelDto }) label: Localized;
}

/** One resource of the catalog, for a role editor's permission picker. */
export class PermissionResourceDto {
  @ApiProperty({ example: 'users' }) resource: string;
  @ApiProperty({ type: LocalizedLabelDto }) label: Localized;
  @ApiProperty({ type: PermissionSectionDto }) section: PermissionSectionDto;
  @ApiProperty({ type: [String], example: ['users:view', 'users:create'] }) keys: string[];
  @ApiProperty({ description: 'Held only by the app’s staff (never through a role elsewhere)' })
  platform: boolean;
}
