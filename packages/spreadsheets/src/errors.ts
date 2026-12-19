/** Why a whole file cannot be read (a single bad cell is a `CellProblem`, with its line). */
export const SHEET_FILE_ERROR_CODES = {
  /** Not a sheet this reads: an old `.xls`, a PDF, an image. */
  SHEET_TYPE_NOT_SUPPORTED: 'SHEET_TYPE_NOT_SUPPORTED',
  /** A workbook with a password. */
  SHEET_LOCKED: 'SHEET_LOCKED',
  /** Damaged, or cut short (`meta.why`). */
  SHEET_UNREADABLE: 'SHEET_UNREADABLE',
  /** Nothing in it, not even a header. */
  SHEET_EMPTY: 'SHEET_EMPTY',
  /** More rows than allowed (`meta.maxRows`). */
  SHEET_TOO_MANY_ROWS: 'SHEET_TOO_MANY_ROWS',
  /** More columns than allowed (`meta.maxColumns`). */
  SHEET_TOO_MANY_COLUMNS: 'SHEET_TOO_MANY_COLUMNS',
  /** It unpacks to more than any real sheet (`meta.maxBytes`). */
  SHEET_TOO_LARGE: 'SHEET_TOO_LARGE',
} as const;
export type SheetFileErrorCode = keyof typeof SHEET_FILE_ERROR_CODES;

export class SheetFileError extends Error {
  override readonly name = 'SheetFileError';
  constructor(
    readonly code: SheetFileErrorCode,
    readonly meta: Record<string, unknown> = {},
  ) {
    super(code);
  }
}
