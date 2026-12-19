import { writeFileSync } from 'node:fs';
import type { JobContext } from '@rawasi/nest-jobs';
import { IsString } from 'class-validator';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type { Env } from '../../../config/env';
import { Prisma } from '../../../generated/prisma';
import type {
  ISpreadsheetsRepository,
  SheetImportRecord,
} from '../interfaces/spreadsheets.repository.interface';
import { CheckSheetImportHandler } from '../jobs/check-sheet-import.handler';
import { PruneSheetImportsHandler } from '../jobs/prune-sheet-imports.handler';
import { SaveSheetImportHandler } from '../jobs/save-sheet-import.handler';
import { SheetRegistry } from '../sheet';

class CreateThingDto {
  @IsString() name: string;
}
const registry = new SheetRegistry();
registry.add({
  resource: 'things',
  table: 'things',
  dto: CreateThingDto,
  columns: [
    {
      name: 'name',
      column: 'name',
      kind: 'string',
      label: { ar: 'الاسم', en: 'Name' },
      required: true,
    },
  ],
});
const NOW = new Date('2026-12-19T00:00:00Z');
const ctx = (attempt = 1): JobContext => ({ id: 'j', name: 'job', attempt, requestId: 'r' });
const record = (over: Partial<SheetImportRecord> = {}): SheetImportRecord => ({
  id: 'i1',
  // rawasi:feature organizations
  organizationId: 'o1',
  // rawasi:end organizations
  resource: 'things',
  fileName: 'things.csv',
  size: 10,
  status: 'checking',
  headers: ['name'],
  samples: [],
  mapping: { name: 0 },
  progress: 0,
  validRows: 0,
  invalidRows: 0,
  error: null,
  createdAt: NOW,
  finishedAt: null,
  ...over,
});

describe('the import jobs', () => {
  let repo: { [K in keyof ISpreadsheetsRepository]: Mock<ISpreadsheetsRepository[K]> };
  const file = (text: string) =>
    repo.writeFile.mockImplementation((_id, path) => {
      writeFileSync(path, text);
      return Promise.resolve(true);
    });
  const check = (max = 100) =>
    new CheckSheetImportHandler(repo, registry, {
      IMPORT_MAX_ROWS: max,
    } as Env);

  beforeEach(() => {
    repo = {
      create: vi.fn(),
      find: vi.fn(),
      list: vi.fn(),
      move: vi.fn().mockResolvedValue(true),
      remove: vi.fn(),
      rows: vi.fn(),
      problemRows: vi.fn(),
      forWork: vi.fn().mockResolvedValue(record()),
      writeFile: vi.fn(),
      clearRows: vi.fn(),
      addRows: vi.fn().mockResolvedValue(true),
      findRefs: vi.fn(),
      save: vi.fn(),
      dropSaved: vi.fn(),
      prune: vi.fn().mockResolvedValue({ imports: 1, rows: 2 }),
    };
  });

  it('stages every row with its line, keeping the cells of the first good ones to show', async () => {
    file(
      `name\n${Array.from({ length: 1500 }, (_, i) => (i === 3 ? ',' : `n${i}`)).join('\n')}\n,x`,
    );
    await check(2000).handle({ importId: 'i1' }, ctx());
    expect(repo.clearRows).toHaveBeenCalledBefore(repo.addRows);
    const batches = repo.addRows.mock.calls;
    expect(batches.map(([, rows]) => rows.length)).toEqual([1000, 499]);
    expect(batches[1]![2]).toMatchObject({ validRows: 1499, invalidRows: 0 });
    expect(batches[0]![1].filter((r) => r.cells)).toHaveLength(10);
    expect(batches[1]![1].at(-1)).toMatchObject({ line: 1501, data: { name: 'n1499' } });
    expect(repo.move).toHaveBeenLastCalledWith('i1', ['checking'], 'ready');
  });

  it('tells the person when the file itself is wrong, and does not try again', async () => {
    file('name\na\nb\nc');
    await check(2).handle({ importId: 'i1' }, ctx());
    expect(repo.move).toHaveBeenLastCalledWith('i1', ['checking'], 'failed', {
      error: 'SHEET_TOO_MANY_ROWS',
    });
  });

  it('tries again after a fault of ours, and says so after the last try', async () => {
    file('name\na');
    repo.addRows.mockRejectedValue(new Error('database away'));
    await expect(check().handle({ importId: 'i1' }, ctx(1))).rejects.toThrow('database away');
    expect(repo.move).not.toHaveBeenCalled();
    await expect(check().handle({ importId: 'i1' }, ctx(3))).rejects.toThrow();
    expect(repo.move).toHaveBeenCalledWith('i1', ['checking'], 'failed', {
      error: 'SHEET_IMPORT_FAILED',
    });
  });

  it('stops once the import is given up, and does nothing for one that moved on', async () => {
    file('name\na');
    repo.addRows.mockResolvedValue(false);
    await check().handle({ importId: 'i1' }, ctx());
    expect(repo.move).not.toHaveBeenCalled();
    repo.forWork.mockResolvedValue(record({ status: 'done' }));
    repo.writeFile.mockClear();
    await check().handle({ importId: 'i1' }, ctx());
    expect(repo.writeFile).not.toHaveBeenCalled();
  });

  describe('saving', () => {
    // rawasi:feature audit
    const audit = { record: vi.fn() };
    // rawasi:end audit
    const save = () =>
      new SaveSheetImportHandler(
        repo,
        registry,
        () => NOW,
        // rawasi:feature audit
        audit,
        // rawasi:end audit
      );
    beforeEach(() => {
      repo.forWork.mockResolvedValue(record({ status: 'saving', validRows: 5 }));
    });

    it('saves in one transaction, then lets the file and rows go', async () => {
      repo.save.mockImplementation((_record, _sheet, _now, after) => after('tx' as never));
      await save().handle({ importId: 'i1' }, ctx());
      expect(repo.save).toHaveBeenCalledBefore(repo.dropSaved);
      // rawasi:feature audit
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({ entityType: 'things', description: '+ 5 · things.csv' }),
        'tx',
      );
      // rawasi:end audit
    });

    it('stops for good when the database refuses a row, and keeps trying otherwise', async () => {
      const refused = new Prisma.PrismaClientKnownRequestError('raw', {
        code: 'P2010',
        clientVersion: 'x',
        meta: { code: '23503' },
      });
      repo.save.mockRejectedValue(refused);
      await expect(save().handle({ importId: 'i1' }, ctx())).rejects.toThrow(
        'SHEET_IMPORT_CONFLICT',
      );
      expect(repo.move).toHaveBeenCalledWith('i1', ['saving'], 'failed', {
        error: 'SHEET_IMPORT_CONFLICT',
      });
      repo.move.mockClear();
      repo.save.mockRejectedValue(new Error('connection lost'));
      await expect(save().handle({ importId: 'i1' }, ctx(1))).rejects.toThrow('connection lost');
      expect(repo.move).not.toHaveBeenCalled();
    });
  });

  it('prunes what was left halfway for two days, and refused rows after a week', async () => {
    await new PruneSheetImportsHandler(repo, () => NOW).handle({}, ctx());
    expect(repo.prune).toHaveBeenCalledWith(
      new Date('2026-12-17T00:00:00Z'),
      new Date('2026-12-12T00:00:00Z'),
    );
  });
});
