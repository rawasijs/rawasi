import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { IsOmittable, SearchPaginationQueryDto } from '@rawasi/nest-common';
import {
  CreateOrganizationDto,
  OrganizationResponseDto,
} from '../../../organizations/dto/organization.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class FilterPlatformOrganizationDto extends SearchPaginationQueryDto {
  @ApiPropertyOptional({ type: Boolean, description: 'false: the suspended ones' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @IsBoolean()
  isActive?: boolean;
}

/** A new organization, taken on by the people who run the app, with its first owner. */
export class CreatePlatformOrganizationDto extends CreateOrganizationDto {
  @ApiProperty({
    example: 'owner@example.com',
    description:
      'Its first owner: added at once when the email signs in already, else invited by email',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  ownerEmail: string;
}

export class UpdatePlatformOrganizationDto {
  @ApiPropertyOptional({ example: 'مؤسسة الرواسي التجارية' })
  @IsOmittable()
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({
    description: 'false suspends it: its members are kept out at once; true lets them back',
  })
  @IsOmittable()
  @IsBoolean()
  isActive?: boolean;
}

export class OrganizationOwnerDto {
  @ApiProperty() name: string;
  @ApiProperty() email: string;
}

/** An organization as the people who run the app see it. */
export class PlatformOrganizationDto extends OrganizationResponseDto {
  @ApiProperty({ type: [OrganizationOwnerDto] }) owners: OrganizationOwnerDto[];
}
