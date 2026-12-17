import { Module } from '@nestjs/common';
import { STAFF_ROLES_REPOSITORY } from './interfaces/staff-roles.repository.interface';
import { STAFF_ROLES_SERVICE } from './interfaces/staff-roles.service.interface';
import { StaffRolesController } from './staff-roles.controller';
import { StaffRolesRepository } from './staff-roles.repository';
import { StaffRolesService } from './staff-roles.service';

@Module({
  controllers: [StaffRolesController],
  providers: [
    { provide: STAFF_ROLES_REPOSITORY, useClass: StaffRolesRepository },
    { provide: STAFF_ROLES_SERVICE, useClass: StaffRolesService },
  ],
  exports: [STAFF_ROLES_SERVICE],
})
export class StaffRolesModule {}
