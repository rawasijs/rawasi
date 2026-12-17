import { Module } from '@nestjs/common';
import { MEMBERS_REPOSITORY } from './interfaces/members.repository.interface';
import { MEMBERS_SERVICE } from './interfaces/members.service.interface';
import { MembersController } from './members.controller';
import { MembersRepository } from './members.repository';
import { MembersService } from './members.service';

@Module({
  controllers: [MembersController],
  providers: [
    { provide: MEMBERS_REPOSITORY, useClass: MembersRepository },
    { provide: MEMBERS_SERVICE, useClass: MembersService },
  ],
  exports: [MEMBERS_SERVICE],
})
export class MembersModule {}
