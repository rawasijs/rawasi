import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { normalizeDigits } from '@rawasi/shared';

/** A typed code: Arabic-Indic digits as Latin, no spaces around it. */
export const cleanCode = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? normalizeDigits(value).trim() : value;

export class TwoFactorCodeDto {
  @ApiProperty({
    example: '123456',
    description: 'The code from the authenticator app (or, to turn it off, a recovery code)',
  })
  @Transform(cleanCode)
  @IsString()
  @MinLength(6)
  @MaxLength(20)
  code: string;
}

/** What the authenticator app needs: scan `qrCode`, or type `secret`. */
export class TwoFactorSetupDto {
  @ApiProperty({ description: 'To type into the app by hand (base32)' }) secret: string;
  @ApiProperty({ example: 'otpauth://totp/…' }) otpauthUrl: string;
  @ApiProperty({ description: 'The same link as a QR code: a PNG data URL for an <img>' })
  qrCode: string;
}

export class RecoveryCodesDto {
  @ApiProperty({
    type: [String],
    example: ['k3vq7-m2xpa'],
    description: 'Shown once: each signs in once without the phone. Only their hashes are kept.',
  })
  recoveryCodes: string[];
}
