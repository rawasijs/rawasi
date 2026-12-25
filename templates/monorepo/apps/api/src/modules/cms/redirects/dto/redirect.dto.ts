import { ApiProperty, PartialType } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { LinkTargetDto } from '../../links/dto/link.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateCmsRedirectDto {
  @ApiProperty({
    example: '/about-us.html',
    description: 'A path on the site; its query is ignored',
  })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  fromPath: string;

  @ApiProperty({ example: '/من-نحن', description: 'A path on the site, or an address elsewhere' })
  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  toPath: string;
}

export class UpdateCmsRedirectDto extends PartialType(CreateCmsRedirectDto, {
  skipNullProperties: false,
}) {}

export class CmsRedirectDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() fromPath: string;
  @ApiProperty() toPath: string;
  @ApiProperty({
    type: LinkTargetDto,
    nullable: true,
    description: 'What it opens on the site; null for an address elsewhere',
  })
  target: LinkTargetDto | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}
