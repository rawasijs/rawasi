import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
// rawasi:feature organizations
import { MyOrganizationDto } from '../../organizations/dto/organization.dto';
// rawasi:end organizations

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
  @ApiPropertyOptional({
    type: MeRoleDto,
    nullable: true,
    description: 'My role among the app’s staff; null for everyone else',
  })
  staffRole: MeRoleDto | null;
  @ApiProperty({
    type: [String],
    description: 'My staff role’s keys: what the UI may show; the API checks again on every call',
  })
  permissions: string[];
  // rawasi:feature organizations
  @ApiProperty({
    type: [MyOrganizationDto],
    description:
      'The organizations I belong to, the one I joined first first: send one’s id in x-organization-id to act there',
  })
  organizations: MyOrganizationDto[];
  // rawasi:end organizations
}

export class SignUpStatusDto {
  @ApiProperty({ description: 'Anyone may sign up (`SIGN_UP=open`): the apps show the way' })
  open: boolean;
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
