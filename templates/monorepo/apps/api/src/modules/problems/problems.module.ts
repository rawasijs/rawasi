import { Global, Module } from '@nestjs/common';
import { PROBLEMS, PROBLEMS_REPOSITORY, PROBLEMS_SERVICE } from './interfaces/problems.interface';
import { WatchServerHandler } from './jobs/watch-server.handler';
import { ProblemsController } from './problems.controller';
import { ProblemNotices } from './problems.notices';
import { ProblemsRecorder } from './problems.recorder';
import { ProblemsRepository } from './problems.repository';
import { ProblemsService } from './problems.service';

/**
 * What breaks while nobody looks: answers of 500 (`setupApp`'s `onError`), jobs that failed for
 * good (`JobsModule`'s `onRun`), pages of the web app, the nightly backups and the disk. Each is
 * kept once with how often it was met, and the staff who may see them are told. Global: any service
 * reports what it noticed with `@Inject(PROBLEMS)`.
 */
@Global()
@Module({
  controllers: [ProblemsController],
  providers: [
    ProblemNotices,
    WatchServerHandler,
    { provide: PROBLEMS, useClass: ProblemsRecorder },
    { provide: PROBLEMS_REPOSITORY, useClass: ProblemsRepository },
    { provide: PROBLEMS_SERVICE, useClass: ProblemsService },
  ],
  exports: [PROBLEMS],
})
export class ProblemsModule {}
