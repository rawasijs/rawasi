import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { MAX_PASSWORD_LENGTH } from '@rawasi/server';
import { Transform } from 'class-transformer';
import {
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { MAX_DEVICE_LENGTH } from './login.dto';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

export class StartPasskeyDto {
  @ApiProperty({ description: 'My password: whoever holds a device left open adds none' })
  @IsString()
  @MinLength(1)
  @MaxLength(MAX_PASSWORD_LENGTH)
  password: string;
}

export class PasskeyAskedDto {
  @ApiProperty({ description: 'Sent back with the device’s answer; good once, for five minutes' })
  id: string;
  @ApiProperty({
    ...{ type: 'object', additionalProperties: true },
    description: 'As the browser takes it (WebAuthn’s options, in JSON)',
  })
  options: Record<string, unknown>;
}

class PasskeyAnswerDto {
  @ApiProperty({ format: 'uuid', description: 'The `id` it was asked with' })
  @IsUUID()
  id: string;

  @ApiProperty({
    ...{ type: 'object', additionalProperties: true },
    description: 'The device’s answer, as the browser gives it (WebAuthn, in JSON)',
  })
  @IsObject()
  response: Record<string, unknown>;
}

export class AddPasskeyDto extends PasskeyAnswerDto {
  @ApiProperty({ example: 'Chrome · Android', description: 'To know it by later' })
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  @MaxLength(MAX_DEVICE_LENGTH)
  name: string;
}

export class PasskeySignInDto extends PasskeyAnswerDto {
  @ApiPropertyOptional({ example: 'Chrome · Windows' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(MAX_DEVICE_LENGTH)
  device?: string;
}

export class PasskeyDto {
  @ApiProperty() id: string;
  @ApiProperty() name: string;
  @ApiProperty() createdAt: Date;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) lastUsedAt: Date | null;
}
