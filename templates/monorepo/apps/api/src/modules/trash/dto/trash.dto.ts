import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class TrashQueryDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ example: 'cms-pages', description: 'One kind of record: its resource' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  type?: string;
}

export class TrashPersonDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class TrashItemDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'cms-pages' }) type: string;
  @ApiProperty({
    description: 'The kind of record in the caller’s language',
    example: 'صفحات الموقع',
  })
  typeLabel: string;
  @ApiProperty({ description: 'The record’s own id, which it comes back with' }) entityId: string;
  @ApiProperty({ description: 'What people know it by' }) title: string;
  @ApiProperty({ format: 'date-time' }) deletedAt: Date;
  @ApiProperty({ type: TrashPersonDto, nullable: true }) deletedBy: TrashPersonDto | null;
  @ApiProperty({ format: 'date-time', description: 'When it goes for good by itself' })
  expiresAt: Date;
  @ApiProperty({ description: 'Whether the caller may restore it, or delete it for good' })
  editable: boolean;
}

export class TrashTypeDto {
  @ApiProperty({ example: 'cms-pages' }) type: string;
  @ApiProperty({ example: 'صفحات الموقع' }) label: string;
  @ApiProperty() count: number;
}
