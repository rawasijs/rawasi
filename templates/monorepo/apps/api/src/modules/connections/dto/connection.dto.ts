import { ApiProperty, ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import type { Localized } from '@rawasi/shared';
import {
  LocalizedLabelDto,
  PermissionSectionDto,
} from '../../platform/staff-roles/dto/staff-role-response.dto';

/** The days a key made here may work. */
export const KEY_DAYS = [30, 90, 365] as const;

export class CreateConnectionDto {
  @ApiProperty({ example: 'Gemini CLI', description: 'What the team calls it' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @ApiProperty({
    type: [String],
    example: ['teams:view', 'teams:update'],
    description: 'Of what GET /connections/info offers',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @IsString({ each: true })
  permissions: string[];

  @ApiPropertyOptional({
    enum: KEY_DAYS,
    description: 'The days it works; left out, until it is ended',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsIn(KEY_DAYS)
  days?: number;
}

export class UpdateConnectionDto extends PartialType(
  PickType(CreateConnectionDto, ['name', 'permissions'] as const),
  { skipNullProperties: false },
) {}

/** Whom a program acts for. */
export class ConnectionPersonDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class ConnectionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({
    enum: ['key', 'oauth'],
    description: '`key`: a token made here; `oauth`: an app that signed in',
  })
  kind: 'key' | 'oauth';
  @ApiProperty({ type: ConnectionPersonDto, description: 'Whom it acts for' })
  person: ConnectionPersonDto;
  @ApiProperty({ description: 'It acts for me: only I may let it do more' }) isMine: boolean;
  @ApiProperty({
    description: 'It is refused: its person may no longer act here (their account, or they left)',
  })
  isStopped: boolean;
  @ApiProperty({ type: [String] }) permissions: string[];
  @ApiProperty({ type: String, nullable: true, description: 'The end of its token' })
  hint: string | null;
  @ApiProperty({ type: Date, nullable: true }) expiresAt: Date | null;
  @ApiProperty({ type: Date, nullable: true }) lastUsedAt: Date | null;
  @ApiProperty() createdAt: Date;
}

export class ConnectionLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class ConnectionMadeDto extends ConnectionDto {
  @ApiProperty({ description: 'Shown this once: only its hash is kept' }) token: string;
}

/** One resource of the catalogue, less what only a person may hold. */
export class GrantableDto {
  @ApiProperty({ example: 'teams' }) resource: string;
  @ApiProperty({ type: LocalizedLabelDto }) label: Localized;
  @ApiProperty({ type: PermissionSectionDto }) section: PermissionSectionDto;
  @ApiProperty({ type: [String], example: ['teams:view', 'teams:create'] }) keys: string[];
}

export class ConnectInfoDto {
  @ApiProperty({
    example: 'https://admin.example.com/api/v1/mcp',
    description: 'What a program is given to connect: the MCP server',
  })
  url: string;
  @ApiProperty({ example: 'admin-example-com', description: 'What a program calls this server' })
  name: string;
  @ApiProperty({ type: [GrantableDto], description: 'What this person may allow a program' })
  grantable: GrantableDto[];
}
