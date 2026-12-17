import { Module } from '@nestjs/common';
// rawasi:feature organizations
import { PlatformOrganizationsModule } from './organizations/platform-organizations.module';
// rawasi:end organizations
import { StaffRolesModule } from './staff-roles/staff-roles.module';
import { UsersModule } from './users/users.module';

/**
 * What only the people who run the app see, under `/platform` and platform keys: every account
 * and their own staff roles (with organizations, every organization too).
 */
@Module({
  imports: [
    // rawasi:feature organizations
    PlatformOrganizationsModule,
    // rawasi:end organizations
    UsersModule,
    StaffRolesModule,
  ],
})
export class PlatformModule {}
