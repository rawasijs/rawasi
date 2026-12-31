import { Global, Module } from '@nestjs/common';
import { ApprovalTypesController } from './approval-types.controller';
import { ApprovalTypesService } from './approval-types.service';
import { ApprovalsController } from './approvals.controller';
import { ApprovalsRegistry } from './approvals.registry';
import { ApprovalsRepository } from './approvals.repository';
import { ApprovalsService } from './approvals.service';
import { APPROVALS } from './interfaces/approvals.interface';
import { APPROVALS_REPOSITORY } from './interfaces/approvals.repository.interface';
import {
  APPROVAL_TYPES_SERVICE,
  APPROVALS_SERVICE,
} from './interfaces/approvals.service.interface';
import {
  ApprovalClosedHandler,
  ApprovalsWaitingHandler,
  ApprovalTurnHandler,
  ApprovalWaiters,
} from './jobs/approvals.handlers';

/**
 * What needs others to agree first: kinds of requests with their path, step by step, asked for by
 * people. Global: a module asks for a record of its own with `@Inject(APPROVALS)`
 * (`interfaces/approvals.interface.ts`), and the same people set its path.
 */
@Global()
@Module({
  controllers: [ApprovalTypesController, ApprovalsController],
  providers: [
    ApprovalsRegistry,
    ApprovalWaiters,
    ApprovalTurnHandler,
    ApprovalClosedHandler,
    ApprovalsWaitingHandler,
    { provide: APPROVALS, useExisting: ApprovalsRegistry },
    { provide: APPROVALS_REPOSITORY, useClass: ApprovalsRepository },
    { provide: APPROVAL_TYPES_SERVICE, useClass: ApprovalTypesService },
    { provide: APPROVALS_SERVICE, useClass: ApprovalsService },
  ],
  exports: [APPROVALS],
})
export class ApprovalsModule {}
