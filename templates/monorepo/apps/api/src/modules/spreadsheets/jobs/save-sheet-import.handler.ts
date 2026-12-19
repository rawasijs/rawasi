import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, PermanentJobError, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../common/clock';
import { ERROR_CODES } from '../../../common/error-codes';
import { isRawConstraintViolation } from '../../../database/prisma-errors';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import {
  SPREADSHEETS_REPOSITORY,
  type ISpreadsheetsRepository,
} from '../interfaces/spreadsheets.repository.interface';
import { SheetRegistry } from '../sheet';
import { SAVE_SHEET_IMPORT } from './sheet-import.jobs';

/**
 * Saves an import's checked rows in one transaction: all of them, or none. With the activity log,
 * one entry says how many and from which file, never one a row.
 */
@Injectable()
@HandlesJob(SAVE_SHEET_IMPORT)
export class SaveSheetImportHandler implements JobHandler<{ importId: string }> {
  constructor(
    @Inject(SPREADSHEETS_REPOSITORY) private readonly repo: ISpreadsheetsRepository,
    private readonly registry: SheetRegistry,
    @Inject(CLOCK) private readonly now: Clock,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async handle({ importId }: { importId: string }, ctx: JobContext): Promise<void> {
    const record = await this.repo.forWork(importId);
    if (record?.status !== 'saving') return;
    const sheet = this.registry.get(record.resource);
    const stop = (error: string) =>
      this.repo.move(importId, ['saving'], 'failed', { error }).then(() => undefined);
    if (!sheet) return stop(ERROR_CODES.SHEET_IMPORT_FAILED);
    try {
      await this.repo.save(record, sheet, this.now(), async (_tx) => {
        // rawasi:feature audit
        await this.audit.record(
          {
            entityType: record.resource,
            entityId: record.id,
            action: 'custom',
            description: `+ ${record.validRows} · ${record.fileName}`,
            metadata: { importId: record.id, rows: record.validRows },
            // rawasi:feature organizations
            scopeId: record.organizationId,
            // rawasi:end organizations
          },
          _tx,
        );
        // rawasi:end audit
      });
    } catch (e) {
      // A record they point at was deleted since, or one is there already: trying again is no help.
      if (isRawConstraintViolation(e)) {
        await stop(ERROR_CODES.SHEET_IMPORT_CONFLICT);
        throw new PermanentJobError(ERROR_CODES.SHEET_IMPORT_CONFLICT);
      }
      if (ctx.attempt >= SAVE_SHEET_IMPORT.attempts) await stop(ERROR_CODES.SHEET_IMPORT_FAILED);
      throw e;
    }
    await this.repo.dropSaved(importId);
  }
}
