import { ApiProperty, ApiPropertyOptional, PartialType, PickType } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';
import { CreateUserDto } from '../../platform/users/dto/create-user.dto';

export class FilterInvitationDto extends SearchPaginationQueryDto {}

export class CreateInvitationDto extends PickType(CreateUserDto, ['email'] as const) {
  @ApiPropertyOptional({
    format: 'uuid',
    description: 'One of this organization’s roles; default: its default role',
  })
  @IsOptional()
  @IsUUID()
  roleId?: string;

  @ApiPropertyOptional({ enum: ['ar', 'en'], default: 'ar', description: 'The email’s language' })
  @IsOptional()
  @IsIn(['ar', 'en'])
  locale?: 'ar' | 'en';
}

export class InvitationTokenDto {
  @ApiProperty({ example: 'inv_…', description: 'From the link in the email' })
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  token: string;
}

/**
 * Accepting: someone with no account yet writes their name and password (and a mobile if they
 * like); someone who signs in with the invited email already sends the token alone.
 */
export class AcceptInvitationDto extends PartialType(
  PickType(CreateUserDto, ['name', 'password', 'mobile'] as const),
) {
  @ApiProperty({ example: 'inv_…', description: 'From the link in the email' })
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  token: string;
}
