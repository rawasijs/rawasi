import { ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { CreateUserDto } from './create-user.dto';

/** Email is the sign-in name and does not change here. A new `password` signs the person out everywhere. */
export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['email', 'roleId'] as const),
) {
  @ApiPropertyOptional({ format: 'uuid', nullable: true, type: String })
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @IsUUID()
  roleId?: string | null;

  @ApiPropertyOptional({ description: 'false: cannot sign in, and is signed out' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
