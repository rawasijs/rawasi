import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '@rawasi/nest-common';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { PROBLEM_SOURCES, type ProblemSource } from '../common/problem-of';
import { BACKUP_ERRORS, type BackupError } from '../common/server-health';

export const PROBLEM_STATES = ['open', 'resolved'] as const;

export class ProblemsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: PROBLEM_STATES, default: 'open' })
  @IsOptional()
  @IsIn(PROBLEM_STATES)
  state?: (typeof PROBLEM_STATES)[number];

  @ApiPropertyOptional({ enum: PROBLEM_SOURCES })
  @IsOptional()
  @IsIn(PROBLEM_SOURCES)
  source?: ProblemSource;
}

export class ProblemResolverDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class ProblemDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ enum: PROBLEM_SOURCES }) source: ProblemSource;
  @ApiProperty({ example: 'GET /api/v1/invoices/:id', description: 'A route, a job or a page' })
  place: string;
  @ApiProperty({
    example: 'TypeError',
    description: 'The error’s kind, or a code of the server’s own checks (BACKUP_LATE)',
  })
  name: string;
  @ApiProperty() message: string;
  @ApiProperty({ description: 'How many times it was met' }) count: number;
  @ApiProperty({ type: String, nullable: true, description: 'The last request it was met in' })
  requestId: string | null;
  @ApiProperty({ format: 'date-time' }) firstAt: Date;
  @ApiProperty({ format: 'date-time' }) lastAt: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) resolvedAt: Date | null;
  @ApiProperty({
    type: ProblemResolverDto,
    nullable: true,
    description: 'Null for a check of the server that passes again by itself',
  })
  resolvedBy: ProblemResolverDto | null;
}

export class ProblemDetailDto extends ProblemDto {
  @ApiProperty({ type: String, nullable: true, description: 'The calls it happened in' })
  stack: string | null;
}

/** An error that broke a page of the web app. */
export class ReportPageErrorDto {
  @ApiProperty({ example: '/members' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  path: string;

  @ApiProperty({ example: 'TypeError' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty()
  @IsString()
  @MaxLength(2000)
  message: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  stack?: string;
}

export class BackupHealthDto {
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) lastAt: Date | null;
  @ApiProperty({ description: 'The size of the last one, in bytes' }) bytes: number;
  @ApiProperty({ description: 'How many are kept on the server' }) count: number;
  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description: 'When one was last loaded into a database of its own, to know that it works',
  })
  restoreTriedAt: Date | null;
  @ApiProperty({ description: 'Whether a copy goes off the server' }) offsite: boolean;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) offsiteAt: Date | null;
  @ApiProperty({ enum: BACKUP_ERRORS, nullable: true, type: String }) error: BackupError | null;
}

export class DiskHealthDto {
  @ApiProperty({ description: 'Bytes left' }) free: number;
  @ApiProperty({ description: 'Bytes in all' }) total: number;
  @ApiProperty() low: boolean;
}

export class ServerHealthDto {
  @ApiProperty({ description: 'Whether this server takes backups itself (BACKUP_STATUS_FILE)' })
  backups: boolean;
  @ApiProperty({ type: BackupHealthDto, nullable: true, description: 'Null before the first one' })
  backup: BackupHealthDto | null;
  @ApiProperty({ type: DiskHealthDto, nullable: true }) disk: DiskHealthDto | null;
}
