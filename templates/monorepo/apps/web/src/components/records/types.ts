import type { ReactNode } from 'react';
// rawasi:feature spreadsheets
import type { SheetFormat } from '@starter/api-types';
// rawasi:end spreadsheets
import type { IconName } from '@/components/Icon';
import type { LookupPage } from './lookup';

/** What a list asks the API: the page, the search and the filters it shows. */
export type ListQuery = Record<string, string | number | boolean | undefined>;

/** A module's routes as the list uses them (`api.cities`). */
export interface Source<T> {
  list(query: ListQuery): Promise<{ data: T[]; meta: { total: number } }>;
  /** Left out where the list deletes nothing. */
  remove?(id: string): Promise<unknown>;
  // rawasi:feature spreadsheets
  export?(query: ListQuery & { format: SheetFormat }): Promise<Blob>;
  // rawasi:end spreadsheets
}

export interface Column<T> {
  key: string;
  label: string;
  cell: (row: T) => ReactNode;
  /** On a phone, where a row is a card: its label before it, alone, or left out. */
  phone?: 'label' | 'bare' | 'hide';
  className?: string;
}

export type Filter =
  | {
      kind: 'tabs';
      key: string;
      label: string;
      /** No filter, where «الكل» alone does not say of what (a second row of tabs). */
      all?: string;
      /**
       * One is always chosen, this one until another is: the days a list's figures are of. It
       * hides no row, so it is not «تصفية»: there is no «الكل», and nothing to clear.
       */
      usual?: string;
      options: { value: string; label: string }[];
    }
  /** One of a fixed list too long for tabs. */
  | {
      kind: 'select';
      key: string;
      label: string;
      all: string;
      options: { value: string; label: string }[];
    }
  /** One record of another list (a customer), by a picker. */
  | {
      kind: 'lookup';
      key: string;
      label: string;
      all: string;
      resource: string;
      /** Its route, where it is not the module's `/lookup`. */
      read?: LookupPage;
      /** The filter it is inside (a region's cities): shut until that one is chosen. */
      within?: { key: string; locked: string };
    }
  /** Shown on the site, or not yet (`isPublished`). */
  | { kind: 'published' };

/** The first cell of a row: who or what it is, and the link to its page. */
export interface Lead<T> {
  label: string;
  title: (row: T) => string;
  /** Beside the title: a chip. */
  mark?: (row: T) => ReactNode;
  /** Under it, smaller. */
  note?: (row: T) => ReactNode;
  /** A picture of it, or null for its icon. */
  picture?: (row: T) => string | null;
  icon?: (row: T) => IconName;
}
