import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '@rawasi/nest-common';
import type { Localized } from '@rawasi/shared';
import { LocalizedLabelDto } from '../../platform/staff-roles/dto/staff-role-response.dto';

export class ApiResourceDto {
  @ApiProperty({ example: 'teams' }) key: string;
  @ApiProperty({ type: LocalizedLabelDto }) label: Localized;
}

export class ApiFieldDto {
  @ApiProperty({ example: 'search' }) name: string;
  @ApiProperty({ example: 'query', description: '`path`, `query`, `header` or `body`' }) in: string;
  @ApiProperty({ example: 'string' }) type: string;
  @ApiProperty() required: boolean;
  @ApiProperty({ type: String, nullable: true }) description: string | null;
}

/** One route a program with a key may call. */
export class ApiRouteDto {
  @ApiProperty({ example: 'GET' }) method: string;
  @ApiProperty({ example: '/api/v1/teams' }) path: string;
  @ApiProperty({ example: 'List the teams' }) title: string;
  @ApiProperty({ type: [String], example: ['teams:view'] }) permissions: string[];
  @ApiProperty({ type: ApiResourceDto }) resource: ApiResourceDto;
  @ApiProperty({ type: [ApiFieldDto] }) fields: ApiFieldDto[];
}

export class ApiReferenceDto {
  @ApiProperty({ example: 'https://admin.example.com/api/v1' }) url: string;
  @ApiProperty({ type: [ApiRouteDto] }) routes: ApiRouteDto[];
}

export class ConnectionCallQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'One program’s calls' })
  @IsOptional()
  @IsUUID()
  connectionId?: string;

  @ApiPropertyOptional({ description: 'Those that change something, or only those that read' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  changes?: boolean;
}

export class ConnectionCallProgramDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class ConnectionCallDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: ConnectionCallProgramDto }) connection: ConnectionCallProgramDto;
  @ApiProperty({ example: 'PATCH' }) method: string;
  @ApiProperty({ example: '/api/v1/teams/{id}' }) path: string;
  @ApiProperty({ type: ApiResourceDto, nullable: true, description: 'What it was about' })
  resource: ApiResourceDto | null;
  @ApiProperty({ type: String, nullable: true }) recordId: string | null;
  @ApiProperty({ description: 'It asked for a change, not to read' }) changes: boolean;
  @ApiProperty({ example: 200 }) status: number;
  @ApiProperty({ description: 'It was answered, not refused' }) ok: boolean;
  @ApiProperty({ description: 'How long it took, in milliseconds' }) ms: number;
  @ApiProperty() at: Date;
}
