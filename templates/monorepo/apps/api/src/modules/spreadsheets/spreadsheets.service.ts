import { rm } from 'node:fs/promises';
import { HttpStatus, Inject, Injectable, type StreamableFile } from '@nestjs/common';
import { JOB_QUEUE, type JobDefinition, type JobQueue } from '@rawasi/nest-jobs';
import { cutText, paginated } from '@rawasi/shared';
import {
  cellProblemText,
  cellText,
  fieldText,
  matchColumns,
  sheetChunks,
  sheetHead,
  SheetFileError,
  templateChunks,
  type SheetField,
} from '@rawasi/spreadsheets';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { uploadedName } from '../../common/uploaded-name';
import type {
  CheckSheetImportDto,
  SheetImportDetailDto,
  SheetImportDto,
  SheetImportsQueryDto,
  SheetProblemDto,
} from './dto/spreadsheets.dto';
import {
  SPREADSHEETS_REPOSITORY,
  type ISpreadsheetsRepository,
  type SheetImportRecord,
  type SheetImportStatus,
  type StagedRow,
} from './interfaces/spreadsheets.repository.interface';
import type {
  ISpreadsheetsService,
  SheetCaller,
  UploadedSheet,
} from './interfaces/spreadsheets.service.interface';
import { PREVIEW_ROWS } from './jobs/check-sheet-import.handler';
import { CHECK_SHEET_IMPORT, SAVE_SHEET_IMPORT } from './jobs/sheet-import.jobs';
import { SheetRegistry, sheetTitle, type Sheet } from './sheet';
import { fileResponse } from './sheet-file';

/** The rows of the file shown while its columns are matched. */
const SAMPLE_ROWS = 5;
/** The rows with problems shown on the screen; the file has them all. */
const PROBLEM_ROWS = 50;
const SHOWN_TEXT = 200;

const cut = (text: string) => (text.length > SHOWN_TEXT ? `${cutText(text, SHOWN_TEXT)}…` : text);

const summary = (r: SheetImportRecord): SheetImportDto => ({
  id: r.id,
  resource: r.resource,
  fileName: r.fileName,
  size: r.size,
  status: r.status,
  progress: r.progress,
  validRows: r.validRows,
  invalidRows: r.invalidRows,
  error: r.error,
  createdAt: r.createdAt,
  finishedAt: r.finishedAt,
});

@Injectable()
export class SpreadsheetsService implements ISpreadsheetsService {
  constructor(
    @Inject(SPREADSHEETS_REPOSITORY) private readonly repo: ISpreadsheetsRepository,
    private readonly registry: SheetRegistry,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
  ) {}

  template(caller: SheetCaller, resource: string): StreamableFile {
    const sheet = this.sheetFor(caller, resource);
    const name = sheetTitle(sheet, caller.locale);
    return fileResponse(templateChunks(name, sheet.columns, caller.locale), name, 'xlsx');
  }

  async start(
    caller: SheetCaller,
    resource: string,
    file: UploadedSheet | undefined,
  ): Promise<SheetImportDetailDto> {
    try {
      const sheet = this.sheetFor(caller, resource);
      if (!file?.size)
        throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'Choose a file', {
          field: 'file',
        });
      const { headers, rows } = await sheetHead(file.path, SAMPLE_ROWS);
      const record = await this.repo.create(
        caller,
        {
          resource,
          fileName: cut(uploadedName(file.originalname)),
          size: file.size,
          headers: headers.map((h) => cut(cellText(h))),
          samples: rows.map((r) => r.cells.map((c) => cut(cellText(c)))),
          mapping: matchColumns(headers, sheet.columns),
        },
        file.path,
      );
      return await this.detail(caller, sheet, record);
    } catch (e) {
      if (e instanceof SheetFileError)
        throw AppError.of(HttpStatus.BAD_REQUEST, ERROR_CODES[e.code], 'This file cannot be read', {
          field: 'file',
          meta: e.meta,
        });
      throw e;
    } finally {
      if (file) await rm(file.path, { force: true });
    }
  }

  async list(caller: SheetCaller, q: SheetImportsQueryDto) {
    const { rows, total } = await this.repo.list(caller, {
      resource: q.resource,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<SheetImportDto>(rows.map(summary), total, q.page, q.limit);
  }

  async get(caller: SheetCaller, id: string): Promise<SheetImportDetailDto> {
    const { record, sheet } = await this.find(caller, id);
    return this.detail(caller, sheet, record);
  }

  async check(
    caller: SheetCaller,
    id: string,
    dto: CheckSheetImportDto,
  ): Promise<SheetImportDetailDto> {
    const { record, sheet } = await this.find(caller, id);
    const mapping: Record<string, number> = {};
    for (const { field, column } of dto.columns) {
      if (!sheet.columns.some((c) => c.name === field) || column >= record.headers.length)
        throw AppError.of(
          HttpStatus.BAD_REQUEST,
          ERROR_CODES.VALIDATION_ERROR,
          'No such field or column',
          { field: 'columns', meta: { field, column } },
        );
      mapping[field] = column;
    }
    const missing = sheet.columns.filter(
      // An unmatched yes/no is no.
      (c) => c.required && c.kind !== 'boolean' && mapping[c.name] === undefined,
    );
    if (missing.length)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.SHEET_COLUMNS_MISSING,
        'Match every required field to a column',
        {
          field: 'columns',
          meta: { fields: missing.map((c) => c.name) },
        },
      );
    await this.go(record, ['mapping', 'ready', 'failed'], 'checking', CHECK_SHEET_IMPORT, mapping);
    return this.get(caller, id);
  }

  async confirm(caller: SheetCaller, id: string): Promise<SheetImportDetailDto> {
    const { record } = await this.find(caller, id);
    if (record.status === 'ready' && record.validRows === 0) throw this.notNow(record);
    await this.go(record, ['ready'], 'saving', SAVE_SHEET_IMPORT);
    return this.get(caller, id);
  }

  async problems(caller: SheetCaller, id: string): Promise<StreamableFile> {
    const { record, sheet } = await this.find(caller, id);
    if (!['ready', 'done'].includes(record.status)) throw this.notNow(record);
    const en = caller.locale === 'en';
    const column = (name: string, label: string): SheetField => ({
      name,
      kind: 'text',
      label: { ar: label, en: label },
    });
    const rows = this.repo.problemRows(id);
    async function* records() {
      for await (const row of rows)
        yield {
          ...Object.fromEntries((row.cells ?? []).map((c, i) => [`c${i}`, c])),
          line: row.line,
          problems: problemsOf(sheet, row, record.mapping, caller.locale)
            .map((p) => `${p.label}: ${p.message}`)
            .join(en ? '; ' : '؛ '),
        };
    }
    const name = `${en ? 'Rows to fix' : 'صفوف تحتاج إصلاح'} - ${sheetTitle(sheet, caller.locale)}`;
    return fileResponse(
      sheetChunks({
        format: 'xlsx',
        name: en ? 'Rows to fix' : 'صفوف تحتاج إصلاح',
        // The file's own columns first: fixed, it goes back in as it is.
        fields: [
          ...record.headers.map((h, i) => column(`c${i}`, h)),
          column('problems', en ? 'What to fix' : 'ما يحتاج إصلاح'),
          { ...column('line', en ? 'Line' : 'السطر'), kind: 'int' },
        ],
        rows: records(),
        locale: caller.locale,
      }),
      name,
      'xlsx',
    );
  }

  async discard(caller: SheetCaller, id: string): Promise<void> {
    const { record } = await this.find(caller, id);
    if (record.status === 'saving') throw this.notNow(record);
    await this.repo.remove(id);
  }

  /** Moves the import on and hands its work to the background. */
  private async go(
    record: SheetImportRecord,
    from: SheetImportStatus[],
    to: SheetImportStatus,
    job: JobDefinition<{ importId: string }>,
    mapping?: Record<string, number>,
  ): Promise<void> {
    if (!(await this.repo.move(record.id, from, to, mapping ? { mapping } : {})))
      throw this.notNow(record);
    try {
      await this.jobs.enqueue(job, { importId: record.id });
    } catch (e) {
      await this.repo.move(record.id, [to], 'failed', { error: ERROR_CODES.SHEET_IMPORT_FAILED });
      throw e;
    }
  }

  private notNow(record: SheetImportRecord) {
    return AppError.of(
      HttpStatus.CONFLICT,
      ERROR_CODES.INVALID_TRANSITION,
      'This cannot be done to the import now',
      { meta: { status: record.status } },
    );
  }

  /** The module's sheet, for someone who may add to it. */
  private sheetFor(caller: SheetCaller, resource: string): Sheet {
    const sheet = this.registry.get(resource);
    if (!sheet)
      throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No module takes files by this name');
    if (!caller.can(`${resource}:create`))
      throw AppError.of(
        HttpStatus.FORBIDDEN,
        ERROR_CODES.FORBIDDEN,
        'You do not have permission to do this',
        { meta: { required: [`${resource}:create`] } },
      );
    return sheet;
  }

  private async find(caller: SheetCaller, id: string) {
    const record = await this.repo.find(caller, id);
    if (!record) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Import not found');
    return { record, sheet: this.sheetFor(caller, record.resource) };
  }

  private async detail(
    caller: SheetCaller,
    sheet: Sheet,
    record: SheetImportRecord,
  ): Promise<SheetImportDetailDto> {
    const checked = record.status === 'ready' || record.status === 'done';
    const [valid, invalid] = checked
      ? await Promise.all([
          record.status === 'ready' ? this.repo.rows(record.id, 'valid', PREVIEW_ROWS) : [],
          this.repo.rows(record.id, 'invalid', PROBLEM_ROWS),
        ])
      : [[], []];
    return {
      ...summary(record),
      fields: sheet.columns.map((c) => ({
        name: c.name,
        label: c.label[caller.locale],
        kind: c.kind,
        required: Boolean(c.required) && c.kind !== 'boolean',
      })),
      headers: record.headers,
      samples: record.samples,
      columns: Object.entries(record.mapping).map(([field, column]) => ({ field, column })),
      preview: valid.map((row) => ({
        line: row.line,
        // As it will be saved (an id is shown by the name the file gave).
        values: sheet.columns.map((c) =>
          cut(
            c.ref
              ? (row.cells?.[record.mapping[c.name] ?? -1] ?? '')
              : fieldText(c, row.data?.[c.name], caller.locale),
          ),
        ),
      })),
      problems: invalid.flatMap((row) => problemsOf(sheet, row, record.mapping, caller.locale)),
    };
  }
}

/** A refused row's problems in words, each with its cell. */
function problemsOf(
  sheet: Sheet,
  row: StagedRow,
  mapping: Readonly<Record<string, number>>,
  locale: SheetCaller['locale'],
): SheetProblemDto[] {
  return (row.problems ?? []).map(({ field, code }) => {
    const column = sheet.columns.find((c) => c.name === field);
    return {
      line: row.line,
      field,
      label: column?.label[locale] ?? field,
      value: cut(row.cells?.[mapping[field] ?? -1] ?? ''),
      code,
      message: cellProblemText(code, locale, column),
    };
  });
}
