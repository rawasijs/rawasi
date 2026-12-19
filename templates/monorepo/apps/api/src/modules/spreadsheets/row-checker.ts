import { searchKey } from '@rawasi/shared';
import {
  cellText,
  isRecordId,
  problemOfRule,
  readCell,
  type CellProblemCode,
  type SheetLine,
} from '@rawasi/spreadsheets';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { Sheet, SheetColumn } from './sheet';
import type { RefMatch } from './sheet-sql';

export interface RowProblem {
  /** The field's name (`dueDate`). */
  field: string;
  code: CellProblemCode;
}

export interface CheckedRow {
  line: number;
  /** The record to save, or null when anything is wrong with it. */
  data: Record<string, string | number | boolean | null> | null;
  problems: RowProblem[] | null;
  /** The row as it was in the file. */
  cells: string[];
}

/** One record by a name: its id, and how many have that name. */
export interface FoundRef {
  name: string;
  id: string;
  n: number;
}

/** Finds the records a `ref` column's cells name, a batch at a time. */
export type FindRefs = (
  column: SheetColumn,
  match: RefMatch,
  names: string[],
) => Promise<FoundRef[]>;

/** What a name turned out to be: one record, or why not. */
type Found = { id: string } | { problem: CellProblemCode };

/** Names remembered per column: a file says the same customers over and over. */
const REMEMBERED = 100_000;

/**
 * Checks a file's rows as records of a module: each cell read as its field (`readCell`), each name
 * found (one query a batch, never one a row), then the whole row by the module's create DTO: the
 * rules of `POST`, so a file brings in nothing the form would refuse.
 */
export class RowChecker {
  private readonly known = new Map<string, Map<string, Found>>();

  constructor(
    private readonly sheet: Sheet,
    /** Which column of the file each field is. */
    private readonly mapping: Readonly<Record<string, number>>,
    private readonly find: FindRefs,
  ) {}

  async check(rows: readonly SheetLine[]): Promise<CheckedRow[]> {
    await Promise.all(
      this.sheet.columns
        .filter((c) => c.ref && this.mapping[c.name] !== undefined)
        .map((c) => this.remember(c, rows)),
    );
    return rows.map((row) => this.checkRow(row));
  }

  private checkRow({ line, cells }: SheetLine): CheckedRow {
    const problems = new Map<string, CellProblemCode>();
    const values: Record<string, string | number | boolean | null> = {};
    for (const column of this.sheet.columns) {
      const at = this.mapping[column.name];
      const read = readCell(column, at === undefined ? null : cells[at]);
      if (!read.ok) {
        problems.set(column.name, read.problem);
        continue;
      }
      let value = read.value;
      if (column.ref && typeof value === 'string') {
        const found = this.known.get(column.name)?.get(value) ?? { problem: 'NOT_FOUND' };
        if ('problem' in found) {
          problems.set(column.name, found.problem);
          continue;
        }
        value = found.id;
      }
      values[column.name] = value;
    }
    const record = plainToInstance(this.sheet.dto, values) as Record<string, unknown>;
    for (const e of validateSync(record, { stopAtFirstError: true, forbidUnknownValues: false }))
      if (!problems.has(e.property))
        problems.set(e.property, problemOfRule(Object.keys(e.constraints ?? {})[0] ?? ''));
    const text = cells.map(cellText);
    if (problems.size)
      return {
        line,
        data: null,
        problems: [...problems].map(([field, code]) => ({ field, code })),
        cells: text,
      };
    // As the DTO leaves them: what it trims or rewrites is what is saved.
    const data: CheckedRow['data'] = {};
    for (const { name } of this.sheet.columns) {
      const value = record[name];
      data[name] =
        value instanceof Date ? value.toISOString() : ((value ?? null) as string | number | null);
    }
    return { line, data, problems: null, cells: text };
  }

  /** Looks up the names this batch has and no earlier one had: by id, as written, then spelled any way. */
  private async remember(column: SheetColumn, rows: readonly SheetLine[]): Promise<void> {
    let known = this.known.get(column.name);
    if (!known || known.size > REMEMBERED) {
      known = new Map();
      this.known.set(column.name, known);
    }
    const at = this.mapping[column.name]!;
    const names = new Set<string>();
    for (const row of rows) {
      const name = cellText(row.cells[at]);
      if (name && !known.has(name)) names.add(name);
    }
    const settle = (name: string, found: { id: string; n: number } | undefined) => {
      if (!found) return;
      known.set(name, found.n > 1 ? { problem: 'MORE_THAN_ONE' } : { id: found.id });
      names.delete(name);
    };
    const ids = [...names].filter(isRecordId);
    if (ids.length) {
      const found = byName(
        await this.find(
          column,
          'id',
          ids.map((id) => id.toLowerCase()),
        ),
      );
      for (const id of ids) settle(id, found.get(id.toLowerCase()));
    }
    const named = (column.ref?.by.length ?? 0) > 0;
    if (named && names.size) {
      const found = byName(await this.find(column, 'exact', [...names]));
      for (const name of [...names]) settle(name, found.get(name));
    }
    if (named && names.size) {
      const found = byName(await this.find(column, 'spelled', [...names].map(searchKey)));
      for (const name of [...names]) settle(name, found.get(searchKey(name)));
    }
    for (const name of names) known.set(name, { problem: 'NOT_FOUND' });
  }
}

const byName = (found: FoundRef[]) => new Map(found.map((f) => [f.name, f]));
