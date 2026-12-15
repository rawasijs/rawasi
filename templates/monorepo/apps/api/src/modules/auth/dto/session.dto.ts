import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class MeRoleDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

export class MeDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() email: string;
  @ApiProperty() name: string;
  @ApiProperty({ enum: ['ar', 'en'] }) locale: string;
  @ApiProperty() isAdmin: boolean;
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
