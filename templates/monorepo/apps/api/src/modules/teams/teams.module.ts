import { Module } from '@nestjs/common';
import { TEAMS_REPOSITORY } from './interfaces/teams.repository.interface';
import { TEAMS_SERVICE } from './interfaces/teams.service.interface';
import { TeamsController } from './teams.controller';
import { TeamsRepository } from './teams.repository';
import { TeamsService } from './teams.service';

@Module({
  controllers: [TeamsController],
  providers: [
    { provide: TEAMS_REPOSITORY, useClass: TeamsRepository },
    { provide: TEAMS_SERVICE, useClass: TeamsService },
  ],
  exports: [TEAMS_SERVICE],
})
export class TeamsModule {}
