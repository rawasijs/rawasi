import { ApiProperty, ApiPropertyOptional, PickType } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { SearchPaginationQueryDto } from '@rawasi/nest-common';
import { CreateUserDto } from '../../users/dto/create-user.dto';

export class FilterInvitationDto extends SearchPaginationQueryDto {}

export class CreateInvitationDto extends PickType(CreateUserDto, ['email'] as const) {
  @ApiPropertyOptional({ format: 'uuid', description: 'Default: the default role' })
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

/** The invitee's own name, password and (optionally) mobile; the email is the invitation's. */
export class AcceptInvitationDto extends PickType(CreateUserDto, [
  'name',
  'password',
  'mobile',
] as const) {
  @ApiProperty({ example: 'inv_…', description: 'From the link in the email' })
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  token: string;
}
