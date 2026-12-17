import { Module } from '@nestjs/common';
import { ORGANIZATIONS_REPOSITORY } from './interfaces/organizations.repository.interface';
import { ORGANIZATIONS_SERVICE } from './interfaces/organizations.service.interface';
import { MyOrganizationsController, OrganizationController } from './organizations.controller';
import { OrganizationsRepository } from './organizations.repository';
import { OrganizationsService } from './organizations.service';

/**
 * Organizations: the one a request acts in, a person's own (make one, leave one), and the
 * repository `@rawasi/nest-organizations` asks who may act where (see app.module.ts).
 */
@Module({
  controllers: [OrganizationController, MyOrganizationsController],
  providers: [
    { provide: ORGANIZATIONS_REPOSITORY, useClass: OrganizationsRepository },
    { provide: ORGANIZATIONS_SERVICE, useClass: OrganizationsService },
  ],
  exports: [ORGANIZATIONS_SERVICE, ORGANIZATIONS_REPOSITORY],
})
export class OrganizationsModule {}
