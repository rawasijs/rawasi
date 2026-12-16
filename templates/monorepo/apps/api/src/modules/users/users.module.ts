import { Module } from '@nestjs/common';
import { USERS_REPOSITORY } from './interfaces/users.repository.interface';
import { USERS_SERVICE } from './interfaces/users.service.interface';
import { UsersController } from './users.controller';
import { UsersRepository } from './users.repository';
import { UsersService } from './users.service';

@Module({
  controllers: [UsersController],
  providers: [
    { provide: USERS_REPOSITORY, useClass: UsersRepository },
    { provide: USERS_SERVICE, useClass: UsersService },
  ],
  // The repository too: invitations add people inside their own transaction.
  exports: [USERS_SERVICE, USERS_REPOSITORY],
})
export class UsersModule {}
