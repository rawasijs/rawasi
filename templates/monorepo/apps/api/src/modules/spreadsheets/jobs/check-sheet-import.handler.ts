import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { readSheet, SheetFileError } from '@rawasi/spreadsheets';
import { ERROR_CODES } from '../../../common/error-codes';
import { ENV, type Env } from '../../../config/env';
import {
  SPREADSHEETS_REPOSITORY,
  type ISpreadsheetsRepository,
  type SheetImportRecord,
} from '../interfaces/spreadsheets.repository.interface';
import { RowChecker } from '../row-checker';
import { SheetRegistry, type Sheet } from '../sheet';
import { CHECK_SHEET_IMPORT } from './sheet-import.jobs';

/** Rows read, checked and staged at a time: few enough that the API answers others in between. */
const BATCH = 1000;
/** The good rows whose cells are kept beside their records, to show. */
export const PREVIEW_ROWS = 10;

/**
 * Reads an import's file row by row, checks each as a record of its module and stages it: its
 * record, or its problems. Nothing reaches the module's table here. A second try starts over.
 */
@Injectable()
@HandlesJob(CHECK_SHEET_IMPORT)
export class CheckSheetImportHandler implements JobHandler<{ importId: string }> {
  constructor(
    @Inject(SPREADSHEETS_REPOSITORY) private readonly repo: ISpreadsheetsRepository,
    private readonly registry: SheetRegistry,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ importId }: { importId: string }, ctx: JobContext): Promise<void> {
    const record = await this.repo.forWork(importId);
    if (record?.status !== 'checking') return;
    const sheet = this.registry.get(record.resource);
    const dir = await mkdtemp(join(tmpdir(), 'sheet-import-'));
    try {
      // No such module any more, or the file went with a database crash: upload it again.
      const path = join(dir, 'file');
      if (!sheet || !(await this.repo.writeFile(importId, path, record.size)))
        return await this.fail(importId, ERROR_CODES.SHEET_IMPORT_FAILED);
      await this.checkFile(record, sheet, path);
    } catch (e) {
      // The file's own fault: told to its person, not tried again.
      if (e instanceof SheetFileError) return await this.fail(importId, e.code);
      if (ctx.attempt >= CHECK_SHEET_IMPORT.attempts)
        await this.fail(importId, ERROR_CODES.SHEET_IMPORT_FAILED);
      throw e;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }

  private async checkFile(record: SheetImportRecord, sheet: Sheet, path: string): Promise<void> {
    await this.repo.clearRows(record.id);
    const checker = new RowChecker(sheet, record.mapping, (column, match, names) =>
      this.repo.findRefs(
        // rawasi:feature organizations
        record.organizationId,
        // rawasi:end organizations
        column,
        match,
        names,
      ),
    );
    let validRows = 0;
    let invalidRows = 0;
    // One batch is staged while the next is read and checked.
    let staging = Promise.resolve(true);
    const file = readSheet(path, { batchSize: BATCH, maxRows: this.env.IMPORT_MAX_ROWS });
    for await (const { rows, progress } of file) {
      const checked = await checker.check(rows);
      const staged = checked.map((row) => {
        if (row.problems) {
          invalidRows++;
          return row;
        }
        return ++validRows > PREVIEW_ROWS ? { ...row, cells: null } : row;
      });
      // Discarded meanwhile: nobody waits for the rest.
      if (!(await staging)) return;
      staging = this.repo.addRows(record.id, staged, {
        // 100 is for a file checked to its end.
        progress: Math.min(99, Math.floor(progress * 100)),
        validRows,
        invalidRows,
      });
      staging.catch(() => undefined);
    }
    if (!(await staging)) return;
    await this.repo.move(record.id, ['checking'], 'ready');
  }

  private async fail(id: string, error: string): Promise<void> {
    await this.repo.move(id, ['checking'], 'failed', { error });
  }
}
