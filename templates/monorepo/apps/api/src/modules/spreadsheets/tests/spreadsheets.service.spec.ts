import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { JobQueue } from '@rawasi/nest-jobs';
import { IsString } from 'class-validator';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import type {
  ISpreadsheetsRepository,
  SheetImportRecord,
} from '../interfaces/spreadsheets.repository.interface';
import type { SheetCaller } from '../interfaces/spreadsheets.service.interface';
import { SheetRegistry } from '../sheet';
import { SpreadsheetsService } from '../spreadsheets.service';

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
    {
      name: 'isNew',
      column: 'is_new',
      kind: 'boolean',
      label: { ar: 'جديد', en: 'New' },
      required: true,
    },
  ],
});
const caller = (keys = ['things:create']): SheetCaller => ({
  // rawasi:feature organizations
  organizationId: 'o1',
  // rawasi:end organizations
  userId: 'u1',
  locale: 'ar',
  can: (key) => keys.includes(key),
});
const record = (over: Partial<SheetImportRecord> = {}): SheetImportRecord => ({
  id: 'i1',
  // rawasi:feature organizations
  organizationId: 'o1',
  // rawasi:end organizations
  resource: 'things',
  fileName: 'things.csv',
  size: 10,
  status: 'mapping',
  headers: ['الاسم', 'ملاحظة'],
  samples: [['أ', 'ب']],
  mapping: { name: 0 },
  progress: 0,
  validRows: 0,
  invalidRows: 0,
  error: null,
  createdAt: new Date(0),
  finishedAt: null,
  ...over,
});
const codeOf = (p: Promise<unknown>) =>
  p.then(
    () => 'no error',
    (e: { items: { code: string }[] }) => e.items[0]!.code,
  );

describe('SpreadsheetsService', () => {
  let repo: { [K in keyof ISpreadsheetsRepository]: Mock<ISpreadsheetsRepository[K]> };
  let enqueue: Mock<JobQueue['enqueue']>;
  let service: SpreadsheetsService;
  const upload = (text: string) => {
    const path = join(mkdtempSync(join(tmpdir(), 'service-')), 'upload');
    writeFileSync(path, text);
    return { path, originalname: 'things.csv', size: text.length };
  };

  beforeEach(() => {
    repo = {
      create: vi.fn((_owner, data) => Promise.resolve(record(data))),
      find: vi.fn().mockResolvedValue(record()),
      list: vi.fn(),
      move: vi.fn().mockResolvedValue(true),
      remove: vi.fn(),
      rows: vi.fn().mockResolvedValue([]),
      problemRows: vi.fn(),
      forWork: vi.fn(),
      writeFile: vi.fn(),
      clearRows: vi.fn(),
      addRows: vi.fn(),
      findRefs: vi.fn(),
      save: vi.fn(),
      dropSaved: vi.fn(),
      prune: vi.fn(),
    };
    enqueue = vi.fn().mockResolvedValue('job');
    service = new SpreadsheetsService(repo, registry, { enqueue });
  });

  it('takes a file in with its columns matched, and never leaves the upload behind', async () => {
    const file = upload('الأسم;ملاحظة\nأ;ب\n');
    const made = await service.start(caller(), 'things', file);
    expect(made).toMatchObject({
      status: 'mapping',
      headers: ['الأسم', 'ملاحظة'],
      samples: [['أ', 'ب']],
      columns: [{ field: 'name', column: 0 }],
    });
    // An unmatched yes/no is no: the screen does not ask for it.
    expect(made.fields.map((f) => [f.name, f.required])).toEqual([
      ['name', true],
      ['isNew', false],
    ]);
    expect(existsSync(file.path)).toBe(false);
    const bad = upload('%PDF-1.7');
    expect(await codeOf(service.start(caller(), 'things', bad))).toBe('SHEET_TYPE_NOT_SUPPORTED');
    expect(existsSync(bad.path)).toBe(false);
  });

  it('shows the start of a long cell, never half an emoji, which no database keeps', async () => {
    const note = `${'x'.repeat(199)}😀`;
    const made = await service.start(caller(), 'things', upload(`الاسم;ملاحظة\nأ;${note}\n`));
    expect(made.samples).toEqual([['أ', `${'x'.repeat(199)}…`]]);
  });

  it('only into a module the person may add to', async () => {
    expect(await codeOf(service.start(caller([]), 'things', upload('a')))).toBe('FORBIDDEN');
    expect(await codeOf(service.start(caller(), 'nothing', upload('a')))).toBe('NOT_FOUND');
    expect(await codeOf(service.get(caller([]), 'i1'))).toBe('FORBIDDEN');
  });

  it('checks once every required field has a column, and a column that is in the file', async () => {
    expect(await codeOf(service.check(caller(), 'i1', { columns: [] }))).toBe(
      'SHEET_COLUMNS_MISSING',
    );
    expect(
      await codeOf(service.check(caller(), 'i1', { columns: [{ field: 'name', column: 2 }] })),
    ).toBe('VALIDATION_ERROR');
    expect(enqueue).not.toHaveBeenCalled();
    await service.check(caller(), 'i1', { columns: [{ field: 'name', column: 1 }] });
    expect(repo.move).toHaveBeenCalledWith('i1', ['mapping', 'ready', 'failed'], 'checking', {
      mapping: { name: 1 },
    });
    expect(enqueue).toHaveBeenCalledTimes(1);
  });

  it('does nothing out of turn: saving twice, or giving up what is being saved', async () => {
    repo.move.mockResolvedValue(false);
    expect(await codeOf(service.confirm(caller(), 'i1'))).toBe('INVALID_TRANSITION');
    expect(enqueue).not.toHaveBeenCalled();
    repo.find.mockResolvedValue(record({ status: 'saving' }));
    expect(await codeOf(service.discard(caller(), 'i1'))).toBe('INVALID_TRANSITION');
    expect(repo.remove).not.toHaveBeenCalled();
  });

  it('says an import stopped when its work cannot be handed on', async () => {
    enqueue.mockRejectedValue(new Error('Redis away'));
    repo.find.mockResolvedValue(record({ status: 'ready', validRows: 1 }));
    await expect(service.confirm(caller(), 'i1')).rejects.toThrow('Redis away');
    expect(repo.move).toHaveBeenLastCalledWith('i1', ['saving'], 'failed', {
      error: 'SHEET_IMPORT_FAILED',
    });
  });
});
