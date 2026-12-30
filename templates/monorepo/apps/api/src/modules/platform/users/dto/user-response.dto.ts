import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UserRoleDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
}

// rawasi:feature organizations
/** An organization an account belongs to, and its role there. */
export class UserOrganizationDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty({ description: 'Its role’s name there' }) role: string;
  @ApiProperty() isOwner: boolean;
}
// rawasi:end organizations

export class UserResponseDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() email: string;
  @ApiProperty() name: string;
  @ApiProperty() isActive: boolean;
  @ApiProperty() isAdmin: boolean;
  @ApiProperty({ enum: ['ar', 'en'] }) locale: string;
  @ApiPropertyOptional({ nullable: true, type: String, example: '+966551234567' })
  mobile: string | null;
  @ApiProperty({ description: 'Two-step sign-in is on' }) twoFactor: boolean;
  @ApiPropertyOptional({
    type: UserRoleDto,
    nullable: true,
    description: 'Their role among the app’s staff; null for everyone else',
  })
  staffRole: UserRoleDto | null;
  @ApiProperty({
    description: 'How many permissions were given to them or taken from them, besides their role',
  })
  ownPermissions: number;
  // rawasi:feature organizations
  @ApiProperty({ type: [UserOrganizationDto] }) organizations: UserOrganizationDto[];
  // rawasi:end organizations
  @ApiPropertyOptional({ nullable: true, type: Date }) lastLoginAt: Date | null;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
}

export class UserLookupDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() email: string;
}
