import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationQueryDto } from '@rawasi/nest-common';
import type { SheetFormat } from '@rawasi/spreadsheets';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  SHEET_IMPORT_STATUSES,
  type SheetImportStatus,
} from '../interfaces/spreadsheets.repository.interface';

const RESOURCE = /^[a-z][a-z0-9-]*$/;
const KINDS = [
  'string',
  'text',
  'int',
  'money',
  'boolean',
  'date',
  'datetime',
  'uuid',
  'mobile',
  'enum',
  'ref',
] as const;

/** The module a file is for: its resource in the permission catalog. */
export class SheetTargetDto {
  @ApiProperty({ example: 'invoices', description: 'The module’s resource (kebab-case)' })
  @IsString()
  @Matches(RESOURCE, { message: 'resource must be a module: invoices' })
  @MaxLength(80)
  resource: string;
}

/** A list's export: as Excel or CSV (a module's `GET /<resource>/export`, with its filters). */
export class SheetFormatDto {
  @ApiPropertyOptional({ enum: ['xlsx', 'csv'], default: 'xlsx' })
  @IsOptional()
  @IsIn(['xlsx', 'csv'])
  format: SheetFormat = 'xlsx';
}

export class SheetImportsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ example: 'invoices' })
  @IsOptional()
  @IsString()
  @Matches(RESOURCE)
  @MaxLength(80)
  resource?: string;
}

/** One field of the module and the file's column it is in, from 0. */
export class SheetColumnMatchDto {
  @ApiProperty({ example: 'dueDate' })
  @IsString()
  @MaxLength(80)
  field: string;

  @ApiProperty({ type: 'integer', minimum: 0 })
  @IsInt()
  @Min(0)
  column: number;
}

export class CheckSheetImportDto {
  @ApiProperty({ type: [SheetColumnMatchDto], description: 'A field left out stays empty' })
  @IsArray()
  @ArrayMaxSize(200)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => SheetColumnMatchDto)
  columns: SheetColumnMatchDto[];
}

export class SheetImportDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'invoices' }) resource: string;
  @ApiProperty() fileName: string;
  @ApiProperty({ description: 'Bytes' }) size: number;
  @ApiProperty({ enum: SHEET_IMPORT_STATUSES }) status: SheetImportStatus;
  @ApiProperty({ type: 'integer', description: 'How much of the file is checked, 0 to 100' })
  progress: number;
  @ApiProperty({ type: 'integer' }) validRows: number;
  @ApiProperty({ type: 'integer' }) invalidRows: number;
  @ApiProperty({ type: String, nullable: true, description: 'Why it failed: an error code' })
  error: string | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: Date, nullable: true }) finishedAt: Date | null;
}

export class SheetFieldDto {
  @ApiProperty({ example: 'dueDate' }) name: string;
  @ApiProperty({ example: 'تاريخ الاستحقاق', description: 'In the request’s language' })
  label: string;
  @ApiProperty({ enum: KINDS }) kind: (typeof KINDS)[number];
  @ApiProperty() required: boolean;
}

export class SheetPreviewRowDto {
  @ApiProperty({ type: 'integer', description: 'Its line in the file' }) line: number;
  @ApiProperty({ type: [String], description: 'A text a field, in `fields`’ order' })
  values: string[];
}

export class SheetProblemDto {
  @ApiProperty({ type: 'integer', description: 'The line in the file' }) line: number;
  @ApiProperty({ example: 'dueDate' }) field: string;
  @ApiProperty({ example: 'تاريخ الاستحقاق' }) label: string;
  @ApiProperty({ description: 'What the cell holds' }) value: string;
  @ApiProperty({ example: 'NOT_A_DATE' }) code: string;
  @ApiProperty({ description: 'In the request’s language' }) message: string;
}

/** One import, with what its screen shows at each step. */
export class SheetImportDetailDto extends SheetImportDto {
  @ApiProperty({ type: [SheetFieldDto], description: 'The module’s fields' })
  fields: SheetFieldDto[];
  @ApiProperty({ type: [String], description: 'The file’s columns' }) headers: string[];
  @ApiProperty({
    type: 'array',
    items: { type: 'array', items: { type: 'string' } },
    description: 'The file’s first rows, as text',
  })
  samples: string[][];
  @ApiProperty({ type: [SheetColumnMatchDto], description: 'Matched by name at first' })
  columns: SheetColumnMatchDto[];
  @ApiProperty({
    type: [SheetPreviewRowDto],
    description: 'Once checked: the first rows as they will be saved',
  })
  preview: SheetPreviewRowDto[];
  @ApiProperty({
    type: [SheetProblemDto],
    description: 'The first problems; the file has them all',
  })
  problems: SheetProblemDto[];
}
