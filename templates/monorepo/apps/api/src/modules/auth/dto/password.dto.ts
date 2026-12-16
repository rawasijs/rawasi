import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { IsSaudiMobile } from '@rawasi/nest-common';
import { MAX_PASSWORD_LENGTH } from '@rawasi/server';
import { normalizeDigits } from '@rawasi/shared';
import { MIN_PASSWORD_LENGTH } from '../../../common/passwords';

const lower = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

/** Where the reset code goes: the email, or the mobile, of the account (one of them). */
export class ForgotPasswordDto {
  @ApiPropertyOptional({ example: 'sara@example.com', description: 'Or `mobile`' })
  @ValidateIf((o: ForgotPasswordDto) => o.mobile === undefined)
  @Transform(lower)
  @IsEmail()
  @MaxLength(254)
  email?: string;

  @ApiPropertyOptional({ example: '0551234567', description: 'Or `email`; stored as +966…' })
  @ValidateIf((o: ForgotPasswordDto) => o.email === undefined)
  @IsSaudiMobile()
  mobile?: string;
}

export class ResetPasswordDto extends ForgotPasswordDto {
  @ApiProperty({ example: '123456', description: 'The code that was sent (Arabic digits too)' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizeDigits(value).replace(/\s/g, '') : value,
  )
  @Matches(/^\d{6}$/, { message: 'code must be the 6 digits that were sent' })
  code: string;

  @ApiProperty({ minLength: MIN_PASSWORD_LENGTH, example: 'a-new-long-passphrase' })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(MAX_PASSWORD_LENGTH)
  password: string;
}

export class ChangePasswordDto {
  @ApiProperty({ example: 'the-current-passphrase' })
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_PASSWORD_LENGTH)
  currentPassword: string;

  @ApiProperty({ minLength: MIN_PASSWORD_LENGTH, example: 'a-new-long-passphrase' })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(MAX_PASSWORD_LENGTH)
  newPassword: string;
}
