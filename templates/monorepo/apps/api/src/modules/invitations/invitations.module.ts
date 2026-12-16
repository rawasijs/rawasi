import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';
import { INVITATIONS_REPOSITORY } from './interfaces/invitations.repository.interface';
import { INVITATIONS_SERVICE } from './interfaces/invitations.service.interface';
import { InvitationsController } from './invitations.controller';
import { InvitationsRepository } from './invitations.repository';
import { InvitationsService } from './invitations.service';

@Module({
  imports: [UsersModule],
  controllers: [InvitationsController],
  providers: [
    { provide: INVITATIONS_REPOSITORY, useClass: InvitationsRepository },
    { provide: INVITATIONS_SERVICE, useClass: InvitationsService },
  ],
  exports: [INVITATIONS_SERVICE],
})
export class InvitationsModule {}
