import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { IsOmittable, IsSaudiMobile } from '@rawasi/nest-common';
import { MAX_PASSWORD_LENGTH } from '@rawasi/server';
import { MIN_PASSWORD_LENGTH } from '../../../../common/passwords';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class CreateUserDto {
  @ApiProperty({ example: 'sara@example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  email: string;

  @ApiProperty({ example: 'سارة أحمد' })
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiProperty({ minLength: MIN_PASSWORD_LENGTH, example: 'a-long-passphrase' })
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(MAX_PASSWORD_LENGTH)
  password: string;

  @ApiPropertyOptional({
    format: 'uuid',
    description: 'Their role among the app’s staff; none for a customer',
  })
  @IsOptional()
  @IsUUID()
  staffRoleId?: string;

  @ApiPropertyOptional({ enum: ['ar', 'en'], default: 'ar' })
  @IsOmittable()
  @IsIn(['ar', 'en'])
  locale?: 'ar' | 'en';

  @ApiPropertyOptional({
    example: '0551234567',
    description: 'A Saudi mobile, stored as +966…: where a password reset code can go by SMS',
  })
  @IsOptional()
  @IsSaudiMobile()
  mobile?: string;
}
