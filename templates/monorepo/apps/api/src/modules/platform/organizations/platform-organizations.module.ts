import { Module } from '@nestjs/common';
import { InvitationsModule } from '../../invitations/invitations.module';
import { OrganizationsModule } from '../../organizations/organizations.module';
import { PLATFORM_ORGANIZATIONS_REPOSITORY } from './interfaces/platform-organizations.repository.interface';
import { PLATFORM_ORGANIZATIONS_SERVICE } from './interfaces/platform-organizations.service.interface';
import { PlatformOrganizationsController } from './platform-organizations.controller';
import { PlatformOrganizationsRepository } from './platform-organizations.repository';
import { PlatformOrganizationsService } from './platform-organizations.service';

@Module({
  imports: [OrganizationsModule, InvitationsModule],
  controllers: [PlatformOrganizationsController],
  providers: [
    { provide: PLATFORM_ORGANIZATIONS_REPOSITORY, useClass: PlatformOrganizationsRepository },
    { provide: PLATFORM_ORGANIZATIONS_SERVICE, useClass: PlatformOrganizationsService },
  ],
})
export class PlatformOrganizationsModule {}
