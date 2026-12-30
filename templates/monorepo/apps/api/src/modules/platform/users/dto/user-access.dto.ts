import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsBoolean, IsString, IsUUID, ValidateIf } from 'class-validator';

/** What a person may do, in full: it replaces what was there. */
export class SetUserAccessDto {
  @ApiProperty({
    description: 'Everything, whatever the rest says: only an administrator gives it',
  })
  @IsBoolean()
  isAdmin: boolean;

  @ApiProperty({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Their staff role, the base; null for none',
  })
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  staffRoleId: string | null;

  @ApiProperty({ type: [String], description: 'Keys given to them besides their role’s' })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  granted: string[];

  @ApiProperty({
    type: [String],
    description: 'Keys taken from them whatever their role gives; none of them also in `granted`',
  })
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  denied: string[];
}

export class AccessRoleDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ type: [String] }) permissions: string[];
}

export const ACCESS_LOCKS = ['self', 'above'] as const;
export type AccessLock = (typeof ACCESS_LOCKS)[number];

export class UserAccessDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
  @ApiProperty() isAdmin: boolean;
  @ApiPropertyOptional({ type: AccessRoleDto, nullable: true }) staffRole: AccessRoleDto | null;
  @ApiProperty({ type: [String] }) granted: string[];
  @ApiProperty({ type: [String] }) denied: string[];
  @ApiProperty({
    type: [String],
    description: 'What they end up with: the role’s keys and `granted`, less `denied`',
  })
  permissions: string[];
  @ApiProperty({
    type: [String],
    description: 'The keys the reader may give or take: the ones they hold',
  })
  grantable: string[];
  @ApiPropertyOptional({
    enum: ACCESS_LOCKS,
    nullable: true,
    type: String,
    description:
      'Why the reader cannot change it: it is their own (`self`), or the person holds more than they do (`above`)',
  })
  locked: AccessLock | null;
}
