import { engine } from '../../database/engine';
import type { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type { StagedRow } from './interfaces/spreadsheets.repository.interface';
import type { Sheet, SheetRef } from './sheet';
import { mysqlSheets } from './sheet-sql.mysql';
import { postgresqlSheets } from './sheet-sql.postgresql';

/** How a name in a file is compared with a record's: as it is, however it is spelled, or its id. */
export type RefMatch = 'exact' | 'spelled' | 'id';

/** How far a check is. */
export interface CheckProgress {
  progress: number;
  validRows: number;
  invalidRows: number;
}

/**
 * What an import asks the database for in bulk, a million rows in a minute or so: each engine has
 * its own way of saying it (`sheet-sql.postgresql.ts`, `sheet-sql.mysql.ts`).
 */
export interface SheetSql {
  /**
   * Stages checked rows and says how far the check is, together; false (and nothing staged) once
   * the import is gone or no longer being checked.
   */
  stage(
    prisma: PrismaService,
    importId: string,
    rows: readonly StagedRow[],
    so: CheckProgress,
  ): Promise<boolean>;

  /**
   * Saves an import's checked rows as records, all in this one statement: every one or none.
   * rawasi:feature organizations
   * They belong to the organization.
   * rawasi:end organizations
   * A list shows the newest first, so each is made a moment before the one above it in the file:
   * the list reads in the file's order.
   */
  insertRows(
    sheet: Sheet,
    importId: string,
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
  ): Prisma.Sql;

  /**
   * The records these names name, one row per name: `{ name, id, n }`, `n` how many have it.
   * rawasi:feature organizations
   * Only those the organization may point at.
   * rawasi:end organizations
   */
  findRefs(
    ref: SheetRef,
    match: RefMatch,
    names: readonly string[],
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
  ): Prisma.Sql;
}

export const sheetSql = (): SheetSql => (engine() === 'mysql' ? mysqlSheets : postgresqlSheets);
