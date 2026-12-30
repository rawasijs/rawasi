import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/** An address visitors asked for and the site does not have. */
export class CmsMissingPathDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: '/old-services' }) path: string;
  @ApiProperty({ description: 'How many times it was asked for' }) hits: number;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'The last page that led there, without its query',
  })
  referrer: string | null;
  @ApiProperty() firstSeenAt: Date;
  @ApiProperty() lastSeenAt: Date;
}

export class RecordMissingPathDto {
  @ApiProperty({ example: '/old-services', maxLength: 2000 })
  @IsString()
  @MaxLength(2000)
  path: string;

  @ApiPropertyOptional({
    example: 'https://example.com/links',
    maxLength: 2000,
    description: 'The page that led there',
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  referrer?: string;
}
