import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { MAX_PASSWORD_LENGTH } from '@rawasi/server';
import { cleanCode } from './two-factor.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** What a device calls itself in the person's list of signed-in devices. */
export const MAX_DEVICE_LENGTH = 100;

export class LoginDto {
  @ApiProperty({ example: 'admin@example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: 'a-long-passphrase' })
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_PASSWORD_LENGTH)
  password: string;

  @ApiPropertyOptional({
    example: '123456',
    description:
      'With two-step sign-in on: the code from the authenticator app, or a recovery code. Without it the answer is MFA_REQUIRED.',
  })
  @IsOptional()
  @Transform(cleanCode)
  @IsString()
  @MinLength(6)
  @MaxLength(20)
  code?: string;

  @ApiPropertyOptional({
    example: 'Chrome · Windows',
    description: 'What this device calls itself, for the list of signed-in devices',
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_DEVICE_LENGTH)
  device?: string;
}

export class RefreshDto {
  @ApiProperty({ example: 'rt_…' })
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  refreshToken: string;
}
