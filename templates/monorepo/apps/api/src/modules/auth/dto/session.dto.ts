import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MeRoleDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class MeDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() email: string;
  @ApiProperty() name: string;
  @ApiPropertyOptional({ nullable: true, type: String, example: '+966551234567' })
  mobile: string | null;
  @ApiProperty({ enum: ['ar', 'en'] }) locale: string;
  @ApiProperty() isAdmin: boolean;
  @ApiProperty({ description: 'Two-step sign-in is on' }) twoFactor: boolean;
  @ApiPropertyOptional({ type: MeRoleDto, nullable: true }) role: MeRoleDto | null;
  @ApiProperty({
    type: [String],
    description: 'What the UI may show; the API checks again on every call',
  })
  permissions: string[];
}

export class SessionDto {
  @ApiProperty() accessToken: string;
  @ApiProperty({ description: 'Seconds until the access token expires' }) expiresIn: number;
  @ApiProperty({ description: 'Single use: each refresh returns a new one' }) refreshToken: string;
  @ApiProperty() refreshExpiresAt: Date;
  @ApiProperty({ type: MeDto }) user: MeDto;
}

/** A signed-in device in its owner's list. */
export class DeviceSessionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: 'What the device called itself at sign-in',
  })
  device: string | null;
  @ApiProperty({ description: 'When it signed in' }) createdAt: Date;
  @ApiProperty() lastUsedAt: Date;
  @ApiProperty({ description: 'The device this request comes from' }) current: boolean;
}
