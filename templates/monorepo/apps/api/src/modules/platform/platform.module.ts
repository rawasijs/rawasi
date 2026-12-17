import { Module } from '@nestjs/common';
import { PlatformOrganizationsModule } from './organizations/platform-organizations.module';
import { StaffRolesModule } from './staff-roles/staff-roles.module';
import { UsersModule } from './users/users.module';

/**
 * What only the people who run the app see, under `/platform` and platform keys: every
 * organization, every account, and their own staff roles.
 */
@Module({
  imports: [PlatformOrganizationsModule, UsersModule, StaffRolesModule],
})
export class PlatformModule {}
