import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional, IsUUID } from 'class-validator';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';

export class FilterUserDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Staff holding this role' })
  @IsOptional()
  @IsUUID()
  staffRoleId?: string;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;
}
