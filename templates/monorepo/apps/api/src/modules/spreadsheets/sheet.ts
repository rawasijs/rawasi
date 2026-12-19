import { Injectable, type Provider } from '@nestjs/common';
import type { Locale } from '@rawasi/shared';
import type { SheetField } from '@rawasi/spreadsheets';
import { PERMISSION_CATALOG } from '../../common/permissions';

/** One field of a module as a column of its files, and where it is kept. */
export interface SheetColumn extends SheetField {
  /** Its column in the table: `due_date`. */
  column: string;
  /** For `enum`: its type in Postgres (`InvoiceStatus`). */
  enumType?: string;
  /** For `ref`: where its record is looked for, by name. */
  ref?: SheetRef;
}

export interface SheetRef {
  /** `customers` */
  table: string;
  /** The columns a record is known by: `['name']`, a person's `['name', 'email']`. */
  by: readonly string[];
  /**
   * Whose records: every one of the app's, or, with organizations, the organization's own, or
   * (people) its members.
   */
  scope: 'app' | 'organization' | 'member';
}

/**
 * A module's records as a file: its columns and their headers. Declared once in
 * `<module>.sheet.ts` (`pnpm rawasi make:module` writes it) and put in the module's providers with
 * `sheetProvider`; imports, exports and the template all follow it.
 */
export interface Sheet {
  /** The module's resource: its permissions, its name in the catalog, `?resource=`. */
  resource: string;
  table: string;
  /** Each row passes the same rules as `POST /<resource>`: those of its create DTO. */
  dto: new () => object;
  columns: readonly SheetColumn[];
}

/** The modules whose records come and go as files. */
@Injectable()
export class SheetRegistry {
  private readonly sheets = new Map<string, Sheet>();

  add(sheet: Sheet): Sheet {
    this.sheets.set(sheet.resource, sheet);
    return sheet;
  }

  get(resource: string): Sheet | undefined {
    return this.sheets.get(resource);
  }
}

/** Puts a module's sheet in the registry: in its `providers`, `sheetProvider(INVOICES_SHEET)`. */
export const sheetProvider = (sheet: Sheet): Provider => ({
  provide: `SHEET:${sheet.resource}`,
  inject: [SheetRegistry],
  useFactory: (registry: SheetRegistry) => registry.add(sheet),
});

/** What the sheet is called: its resource's name in the permission catalog. */
export const sheetTitle = (sheet: Pick<Sheet, 'resource'>, locale: Locale): string =>
  PERMISSION_CATALOG.find((r) => r.resource === sheet.resource)?.label[locale] ?? sheet.resource;
