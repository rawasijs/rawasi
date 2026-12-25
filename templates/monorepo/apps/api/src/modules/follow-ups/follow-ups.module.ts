import { Global, Module } from '@nestjs/common';
import { FollowUpsController } from './follow-ups.controller';
import { FollowUpsRepository } from './follow-ups.repository';
import { FollowUpsService } from './follow-ups.service';
import { FollowedRecordsService } from './followed-records.service';
import { FOLLOW_UPS } from './interfaces/follow-ups.interface';
import { FOLLOW_UPS_REPOSITORY } from './interfaces/follow-ups.repository.interface';
import { FOLLOW_UPS_SERVICE } from './interfaces/follow-ups.service.interface';
import { FollowUpAssignedHandler } from './jobs/follow-up-assigned.handler';
import { FollowUpsDueHandler } from './jobs/follow-ups-due.handler';

/**
 * Who goes back to each record the team answers, on which day, and what was said and decided
 * (`subjects.ts` says how each kind of record is read).
 *
 * Global, like the activity log: any module hands its records to the team with
 * `@Inject(FOLLOW_UPS) followUps: IFollowUps` (`interfaces/follow-ups.interface.ts`).
 */
@Global()
@Module({
  controllers: [FollowUpsController],
  providers: [
    { provide: FOLLOW_UPS, useClass: FollowedRecordsService },
    { provide: FOLLOW_UPS_SERVICE, useClass: FollowUpsService },
    { provide: FOLLOW_UPS_REPOSITORY, useClass: FollowUpsRepository },
    FollowUpAssignedHandler,
    FollowUpsDueHandler,
  ],
  exports: [FOLLOW_UPS],
})
export class FollowUpsModule {}
