import type { Db } from '../../../database/prisma.service';
import type { CheckedRow, FoundRef, RowProblem } from '../row-checker';
import type { Sheet, SheetColumn } from '../sheet';
import type { RefMatch } from '../sheet-sql';

export const SPREADSHEETS_REPOSITORY = Symbol('SPREADSHEETS_REPOSITORY');

/**
 * Where an import is: its columns wait to be matched (`mapping`), its rows are being checked
 * (`checking`), they wait for the person's word (`ready`), they are being saved (`saving`), they
 * are saved (`done`), or it stopped (`failed`: match the columns again).
 */
export const SHEET_IMPORT_STATUSES = [
  'mapping',
  'checking',
  'ready',
  'saving',
  'done',
  'failed',
] as const;
export type SheetImportStatus = (typeof SHEET_IMPORT_STATUSES)[number];

/** Whose an import is: its person's. */
export interface ImportOwner {
  // rawasi:feature organizations
  organizationId: string;
  // rawasi:end organizations
  userId: string;
}

export interface SheetImportRecord {
  id: string;
  // rawasi:feature organizations
  organizationId: string;
  // rawasi:end organizations
  resource: string;
  fileName: string;
  size: number;
  status: SheetImportStatus;
  headers: string[];
  samples: string[][];
  mapping: Record<string, number>;
  progress: number;
  validRows: number;
  invalidRows: number;
  error: string | null;
  createdAt: Date;
  finishedAt: Date | null;
}

export interface NewSheetImport {
  resource: string;
  fileName: string;
  size: number;
  headers: string[];
  samples: string[][];
  mapping: Record<string, number>;
}

/** A row as it was staged: its record, or its problems. */
export interface StagedRow {
  line: number;
  data: CheckedRow['data'];
  problems: RowProblem[] | null;
  cells: string[] | null;
}

export interface ISpreadsheetsRepository {
  /** Keeps the import and its file (at `path`). */
  create(owner: ImportOwner, data: NewSheetImport, path: string): Promise<SheetImportRecord>;
  find(owner: ImportOwner, id: string): Promise<SheetImportRecord | null>;
  list(
    owner: ImportOwner,
    q: { resource?: string; skip: number; take: number },
  ): Promise<{ rows: SheetImportRecord[]; total: number }>;
  /** Moves it on only from one of `from`: false when it is no longer there (someone else moved it). */
  move(
    id: string,
    from: readonly SheetImportStatus[],
    to: SheetImportStatus,
    data?: { mapping?: Record<string, number>; error?: string | null },
  ): Promise<boolean>;
  /** Takes the import away, with its file and rows. */
  remove(id: string): Promise<void>;
  /** The first rows with a record, or with problems, in the file's order. */
  rows(id: string, kind: 'valid' | 'invalid', take: number): Promise<StagedRow[]>;
  /** Every row with problems, in the file's order, read a page at a time. */
  problemRows(id: string): AsyncIterable<StagedRow>;

  /** For the jobs: the import, whoever's it is. */
  forWork(id: string): Promise<SheetImportRecord | null>;
  /** Writes the file it was uploaded as to `path`; false when part of it is gone. */
  writeFile(id: string, path: string, size: number): Promise<boolean>;
  clearRows(id: string): Promise<void>;
  /** Stages checked rows and how far the check is; false once the import is gone or stopped. */
  addRows(
    id: string,
    rows: readonly StagedRow[],
    so: { progress: number; validRows: number; invalidRows: number },
  ): Promise<boolean>;
  findRefs(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    column: SheetColumn,
    match: RefMatch,
    names: string[],
  ): Promise<FoundRef[]>;
  /**
   * Saves every staged record at once and marks the import done, with what `after` writes in the
   * same transaction; nothing when it is not `saving` any more. Throws (and saves nothing) unless
   * exactly its valid rows went in.
   */
  save(
    record: SheetImportRecord,
    sheet: Sheet,
    now: Date,
    after: (tx: Db) => Promise<void>,
  ): Promise<void>;
  /** After saving: the file and the rows saved go; the refused rows stay to download. */
  dropSaved(id: string): Promise<void>;
  /** Imports nobody finished since `left`, and the refused rows of those finished before `done`. */
  prune(left: Date, done: Date): Promise<{ imports: number; rows: number }>;
}
