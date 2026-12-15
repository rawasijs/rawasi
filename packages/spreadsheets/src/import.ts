export interface RowError {
  /** The line in the file a person sees (header is line 1). */
  line: number;
  field?: string;
  message: string;
}

export type RowResult<T> =
  { ok: true; value: T } | { ok: false; errors: { field?: string; message: string }[] };

export interface ValidatedImport<T> {
  valid: { line: number; value: T }[];
  errors: RowError[];
}

/**
 * Checks every row of an import and reports each problem with its line, so a person can fix the
 * file and send it again. Nothing is saved here: save `valid` only when `errors` is empty, or
 * save the valid rows and return the errors, as the feature decides.
 */
export function validateRows<R, T>(
  rows: readonly R[],
  validate: (row: R, index: number) => RowResult<T>,
): ValidatedImport<T> {
  const out: ValidatedImport<T> = { valid: [], errors: [] };
  rows.forEach((row, i) => {
    const line = i + 2;
    const r = validate(row, i);
    if (r.ok) out.valid.push({ line, value: r.value });
    else out.errors.push(...r.errors.map((e) => ({ line, ...e })));
  });
  return out;
}

/** Headers the file is missing, compared case- and space-insensitively. */
export function missingHeaders(headers: readonly string[], required: readonly string[]): string[] {
  const have = new Set(headers.map((h) => h.trim().toLowerCase()));
  return required.filter((r) => !have.has(r.trim().toLowerCase()));
}
