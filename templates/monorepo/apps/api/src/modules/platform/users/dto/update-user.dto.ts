import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Equals, IsBoolean, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { IsOmittable, IsSaudiMobile } from '@rawasi/nest-common';
import { CreateUserDto } from './create-user.dto';

/** Email is the sign-in name and does not change here. A new `password` signs the person out everywhere. */
export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['email', 'staffRoleId', 'mobile'] as const),
  { skipNullProperties: false },
) {
  @ApiPropertyOptional({
    format: 'uuid',
    nullable: true,
    type: String,
    description: 'Their staff role; null takes it away',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  staffRoleId?: string | null;

  @ApiPropertyOptional({
    example: '0551234567',
    nullable: true,
    type: String,
    description: 'null removes it',
  })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsSaudiMobile()
  mobile?: string | null;

  @ApiPropertyOptional({ description: 'false: cannot sign in, and is signed out' })
  @IsOmittable()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    enum: [false],
    description:
      'false turns their two-step sign-in off (a lost phone): only the person turns it on',
  })
  @IsOmittable()
  @Equals(false, { message: 'twoFactor can only be turned off here' })
  twoFactor?: false;
}
