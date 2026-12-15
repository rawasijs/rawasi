import { Module } from '@nestjs/common';
import { ROLES_REPOSITORY } from './interfaces/roles.repository.interface';
import { ROLES_SERVICE } from './interfaces/roles.service.interface';
import { RolesController } from './roles.controller';
import { RolesRepository } from './roles.repository';
import { RolesService } from './roles.service';

@Module({
  controllers: [RolesController],
  providers: [
    { provide: ROLES_REPOSITORY, useClass: RolesRepository },
    { provide: ROLES_SERVICE, useClass: RolesService },
  ],
  exports: [ROLES_SERVICE],
})
export class RolesModule {}
