import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { AUDIT_ACTIONS } from '@rawasi/audit';
import { PaginationQueryDto } from '@rawasi/nest-common';

export class AuditQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'roles', description: 'The kind of record (its resource)' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  entityType?: string;

  @ApiPropertyOptional({ description: 'One record’s history' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  entityId?: string;

  @ApiPropertyOptional({ description: 'What one person did' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  actorId?: string;

  @ApiPropertyOptional({ enum: AUDIT_ACTIONS })
  @IsOptional()
  @IsIn(AUDIT_ACTIONS)
  action?: string;
}

/** A field's value in a change: whatever the record held. */
const VALUE = {
  nullable: true,
  oneOf: [
    { type: 'string' },
    { type: 'number' },
    { type: 'boolean' },
    { type: 'array', items: {} },
    { type: 'object', additionalProperties: true },
  ],
};

export class AuditChangeDto {
  @ApiProperty({ example: 'name' })
  field: string;

  @ApiPropertyOptional({ ...VALUE, description: 'Before (`[redacted]` for a secret)' })
  from?: unknown;

  @ApiPropertyOptional({ ...VALUE, description: 'After (`[redacted]` for a secret)' })
  to?: unknown;
}

export class AuditEntryDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'roles' })
  entityType: string;

  @ApiProperty({ example: 'الأدوار والصلاحيات', description: 'What that kind of record is called' })
  entityLabel: string;

  @ApiProperty()
  entityId: string;

  @ApiProperty({ enum: AUDIT_ACTIONS, example: 'updated' })
  action: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({ type: [AuditChangeDto], description: 'What an update changed' })
  changes: AuditChangeDto[];

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    nullable: true,
    description: 'The record as it was made or deleted',
  })
  snapshot: Record<string, unknown> | null;

  @ApiProperty({ enum: ['user', 'api-key', 'system'] })
  actorType: string;

  @ApiProperty()
  actorId: string;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The person’s name: who did it, or whom a program did it for',
  })
  actorName: string | null;
  // rawasi:feature connections

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The connected program that did it for them, when one did',
  })
  via: string | null;
  // rawasi:end connections

  @ApiProperty({ type: String, format: 'date-time' })
  at: Date;
}

/** A kind of record in a picker (`GET /audit/entity-types`). */
export class AuditTypeOptionDto {
  @ApiProperty({ example: 'cities', description: 'The resource' }) id: string;
  @ApiProperty({ example: 'المدن' }) label: string;
}
