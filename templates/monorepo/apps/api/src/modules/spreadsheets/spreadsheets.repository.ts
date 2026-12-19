import { open } from 'node:fs/promises';
import { Injectable } from '@nestjs/common';
import type { Prisma, SheetImport } from '../../generated/prisma';
import { PrismaService, type Db } from '../../database/prisma.service';
import type {
  ImportOwner,
  ISpreadsheetsRepository,
  NewSheetImport,
  SheetImportRecord,
  SheetImportStatus,
  StagedRow,
} from './interfaces/spreadsheets.repository.interface';
import type { FoundRef } from './row-checker';
import type { Sheet, SheetColumn } from './sheet';
import { findRefsSql, insertRowsSql, type RefMatch } from './sheet-sql';

/** The file is kept in pieces of this size. */
const CHUNK = 1024 * 1024;
const PAGE = 1000;
/** The longest saving may take: a million rows take a minute or so. */
const SAVE_TIMEOUT = 30 * 60_000;

const toRecord = (r: SheetImport): SheetImportRecord => ({
  id: r.id,
  // rawasi:feature organizations
  organizationId: r.organizationId,
  // rawasi:end organizations
  resource: r.resource,
  fileName: r.fileName,
  size: r.size,
  status: r.status as SheetImportStatus,
  headers: r.headers as string[],
  samples: r.samples as string[][],
  mapping: r.mapping as Record<string, number>,
  progress: r.progress,
  validRows: r.validRows,
  invalidRows: r.invalidRows,
  error: r.error,
  createdAt: r.createdAt,
  finishedAt: r.finishedAt,
});

const ownedBy = (owner: ImportOwner) => ({
  // rawasi:feature organizations
  organizationId: owner.organizationId,
  // rawasi:end organizations
  createdById: owner.userId,
});

@Injectable()
export class SpreadsheetsRepository implements ISpreadsheetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async create(owner: ImportOwner, data: NewSheetImport, path: string): Promise<SheetImportRecord> {
    const made = await this.prisma.sheetImport.create({
      data: { ...ownedBy(owner), ...data, status: 'mapping' },
    });
    const file = await open(path, 'r');
    try {
      const buffer = Buffer.alloc(CHUNK);
      for (let n = 0; ; n++) {
        const { bytesRead } = await file.read(buffer, 0, CHUNK);
        if (bytesRead === 0) break;
        await this.prisma.sheetImportChunk.create({
          data: { importId: made.id, n, bytes: buffer.subarray(0, bytesRead) },
        });
      }
    } catch (e) {
      await this.remove(made.id);
      throw e;
    } finally {
      await file.close();
    }
    return toRecord(made);
  }

  async find(owner: ImportOwner, id: string): Promise<SheetImportRecord | null> {
    const row = await this.prisma.sheetImport.findFirst({ where: { id, ...ownedBy(owner) } });
    return row ? toRecord(row) : null;
  }

  async list(owner: ImportOwner, q: { resource?: string; skip: number; take: number }) {
    const where = { ...ownedBy(owner), ...(q.resource ? { resource: q.resource } : {}) };
    const [rows, total] = await Promise.all([
      this.prisma.sheetImport.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.sheetImport.count({ where }),
    ]);
    return { rows: rows.map(toRecord), total };
  }

  async move(
    id: string,
    from: readonly SheetImportStatus[],
    to: SheetImportStatus,
    data: { mapping?: Record<string, number>; error?: string | null } = {},
  ): Promise<boolean> {
    const { count } = await this.prisma.sheetImport.updateMany({
      where: { id, status: { in: [...from] } },
      data: {
        status: to,
        ...data,
        ...(to === 'checking' ? { progress: 0, validRows: 0, invalidRows: 0, error: null } : {}),
        ...(to === 'ready' ? { progress: 100 } : {}),
      },
    });
    return count > 0;
  }

  async remove(id: string): Promise<void> {
    await this.prisma.sheetImport.deleteMany({ where: { id } });
  }

  async rows(id: string, kind: 'valid' | 'invalid', take: number): Promise<StagedRow[]> {
    // Raw: «is not SQL NULL» on a JSON column, so the first rows are found by the key alone.
    return kind === 'valid'
      ? this.prisma.$queryRaw<StagedRow[]>`
          SELECT line, data, problems, cells FROM sheet_import_rows
          WHERE import_id = ${id}::uuid AND data IS NOT NULL ORDER BY line LIMIT ${take}`
      : this.page(id, 0, take);
  }

  async *problemRows(id: string): AsyncGenerator<StagedRow> {
    for (let after = 0; ;) {
      const rows = await this.page(id, after, PAGE);
      yield* rows;
      if (rows.length < PAGE) return;
      after = rows.at(-1)!.line;
    }
  }

  private page(id: string, after: number, take: number) {
    return this.prisma.$queryRaw<StagedRow[]>`
      SELECT line, data, problems, cells FROM sheet_import_rows
      WHERE import_id = ${id}::uuid AND line > ${after} AND problems IS NOT NULL
      ORDER BY line LIMIT ${take}`;
  }

  async forWork(id: string): Promise<SheetImportRecord | null> {
    const row = await this.prisma.sheetImport.findUnique({ where: { id } });
    return row ? toRecord(row) : null;
  }

  async writeFile(id: string, path: string, size: number): Promise<boolean> {
    const file = await open(path, 'w');
    let written = 0;
    try {
      for (let n = 0; written < size; n++) {
        const chunk = await this.prisma.sheetImportChunk.findUnique({
          where: { importId_n: { importId: id, n } },
        });
        if (!chunk) return false;
        await file.write(chunk.bytes);
        written += chunk.bytes.length;
      }
      return true;
    } finally {
      await file.close();
    }
  }

  async clearRows(id: string): Promise<void> {
    await this.prisma.sheetImportRow.deleteMany({ where: { importId: id } });
  }

  async addRows(
    id: string,
    rows: readonly StagedRow[],
    so: { progress: number; validRows: number; invalidRows: number },
  ): Promise<boolean> {
    // One statement, and the whole batch one parameter: many times quicker than one a value. Its
    // commit waits for no disk: rows staged again are no loss, rows lost in a crash are noticed.
    const staged = JSON.stringify(rows);
    const going = await this.prisma.$queryRaw<unknown[]>`
      WITH import AS (
        UPDATE sheet_imports
        SET progress = ${so.progress}, valid_rows = ${so.validRows}, invalid_rows = ${so.invalidRows}, updated_at = now()
        WHERE id = ${id}::uuid AND status = 'checking' RETURNING id
      ), staged AS (
        INSERT INTO sheet_import_rows (import_id, line, data, problems, cells)
        SELECT import.id, r.line, nullif(r.data, 'null'), nullif(r.problems, 'null'), nullif(r.cells, 'null')
        FROM import, jsonb_to_recordset(${staged}::jsonb) AS r(line integer, data jsonb, problems jsonb, cells jsonb)
      )
      SELECT set_config('synchronous_commit', 'off', true) FROM import`;
    return going.length > 0;
  }

  findRefs(
    // rawasi:feature organizations
    organizationId: string,
    // rawasi:end organizations
    column: SheetColumn,
    match: RefMatch,
    names: string[],
  ): Promise<FoundRef[]> {
    const { ref } = column;
    if (!ref) return Promise.resolve([]);
    return this.prisma.$queryRawUnsafe<FoundRef[]>(
      findRefsSql(ref, match),
      names,
      // rawasi:feature organizations
      organizationId,
      // rawasi:end organizations
    );
  }

  async save(
    record: SheetImportRecord,
    sheet: Sheet,
    now: Date,
    after: (tx: Db) => Promise<void>,
  ): Promise<void> {
    await this.prisma.$transaction(
      async (tx) => {
        // Held until the end: a second run of the job waits, then finds it done.
        const [row] = await tx.$queryRaw<{ status: string }[]>`
          SELECT status FROM sheet_imports WHERE id = ${record.id}::uuid FOR UPDATE`;
        if (row?.status !== 'saving') return;
        const saved = await tx.$executeRawUnsafe(
          insertRowsSql(sheet),
          record.id,
          // rawasi:feature organizations
          record.organizationId,
          // rawasi:end organizations
        );
        if (saved !== record.validRows)
          throw new Error(`Import ${record.id}: ${saved} rows of ${record.validRows}`);
        await tx.sheetImport.update({
          where: { id: record.id },
          data: { status: 'done', finishedAt: now },
        });
        await after(tx);
      },
      { timeout: SAVE_TIMEOUT, maxWait: 30_000 },
    );
  }

  async dropSaved(id: string): Promise<void> {
    await this.prisma.sheetImportChunk.deleteMany({ where: { importId: id } });
    await this.prisma.$executeRaw`
      DELETE FROM sheet_import_rows WHERE import_id = ${id}::uuid AND problems IS NULL`;
  }

  async prune(left: Date, done: Date): Promise<{ imports: number; rows: number }> {
    const imports = await this.prisma.sheetImport.deleteMany({
      where: { status: { not: 'done' }, updatedAt: { lt: left } },
    });
    const rows = await this.prisma.sheetImportRow.deleteMany({
      where: {
        import: { status: 'done', finishedAt: { lt: done } },
      } satisfies Prisma.SheetImportRowWhereInput,
    });
    return { imports: imports.count, rows: rows.count };
  }
}
