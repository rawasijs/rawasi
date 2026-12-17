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
  @ApiProperty({ example: 'الأعضاء والدعوات' }) ar: string;
  @ApiProperty({ example: 'Members and invitations' }) en: string;
}

/** One resource of the catalog, for a role editor's permission picker. */
export class PermissionResourceDto {
  @ApiProperty({ example: 'members' }) resource: string;
  @ApiProperty({ type: LocalizedLabelDto }) label: Localized;
  @ApiProperty({ type: [String], example: ['members:view', 'members:create'] }) keys: string[];
  @ApiProperty({
    description: 'Held only by the app’s staff (the site, every organization), never in one',
  })
  platform: boolean;
}
