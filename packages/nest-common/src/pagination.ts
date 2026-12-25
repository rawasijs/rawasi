import { applyDecorators, type Type as ClassType } from '@nestjs/common';
import { ApiExtraModels, ApiOkResponse, ApiPropertyOptional, getSchemaPath } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { normalizeDigits, PAGINATION, SEARCH_MAX_LENGTH } from '@rawasi/shared';

/** The last page there can be: further, its offset is more than a database counts to. */
const MAX_PAGE = 2_147_483_647;

/** `page` (1-based, default 1) and `limit` (default 20, max 100). Every list's filter DTO extends this. */
export class PaginationQueryDto {
  @ApiPropertyOptional({ type: Number, minimum: 1, default: PAGINATION.DEFAULT_PAGE })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE)
  page: number = PAGINATION.DEFAULT_PAGE;

  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: PAGINATION.MAX_LIMIT,
    default: PAGINATION.DEFAULT_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PAGINATION.MAX_LIMIT)
  limit: number = PAGINATION.DEFAULT_LIMIT;

  get skip(): number {
    return (this.page - 1) * this.limit;
  }
}

/**
 * What a service's `list()` takes: the filter DTO's fields as a plain object (no `skip` getter),
 * so a job or another service can call it without building the DTO, and the controller still
 * passes the validated DTO as it is.
 */
export type ListQuery<T extends PaginationQueryDto> = Omit<T, 'skip'>;

/** Adds `search`: trimmed, Arabic-Indic digits made Latin, empty treated as absent. */
export class SearchPaginationQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ type: String, maxLength: SEARCH_MAX_LENGTH })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeDigits(value).trim() || undefined : value,
  )
  @IsString()
  @MaxLength(SEARCH_MAX_LENGTH)
  search?: string;
}

/**
 * A dropdown's query: 15 per page, `search`, and `includeIds` (comma-separated) so the current
 * selection shows even when it is not on the first page.
 */
export class LookupQueryDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({
    type: Number,
    minimum: 1,
    maximum: PAGINATION.MAX_LIMIT,
    default: PAGINATION.LOOKUP_LIMIT,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PAGINATION.MAX_LIMIT)
  override limit: number = PAGINATION.LOOKUP_LIMIT;

  @ApiPropertyOptional({ type: String, description: 'Comma-separated ids to include first' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string'
      ? value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : value,
  )
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  includeIds?: string[];
}

/** The same, for records whose ids are uuids: a uuid column cannot be asked for anything else. */
export class UuidLookupQueryDto extends LookupQueryDto {
  @IsUUID(undefined, { each: true })
  override includeIds?: string[] = undefined;
}

/** Swagger for a `{ data: Model[], meta }` response. */
export function ApiPaginatedResponse(model: ClassType<unknown>, description?: string) {
  return applyDecorators(
    ApiExtraModels(model),
    ApiOkResponse({
      description,
      schema: {
        type: 'object',
        required: ['data', 'meta'],
        properties: {
          data: { type: 'array', items: { $ref: getSchemaPath(model) } },
          meta: {
            type: 'object',
            required: ['total', 'page', 'limit', 'totalPages'],
            properties: {
              total: { type: 'integer' },
              page: { type: 'integer' },
              limit: { type: 'integer' },
              totalPages: { type: 'integer' },
            },
          },
        },
      },
    }),
  );
}
