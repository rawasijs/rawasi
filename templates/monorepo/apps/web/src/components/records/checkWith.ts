import type { ParseKeys } from 'i18next';
import type { z } from 'zod';
import type { Checked } from './useRecord';

/**
 * A zod schema as a record form's check: what it parsed to, or the first thing wrong with each
 * field, its message a key of the words (`z.string().min(2, 'users.form.shortName')`).
 */
export const checkWith =
  <V extends object, B>(schema: z.ZodType<B, V>) =>
  (values: V): Checked<V, B> => {
    const read = schema.safeParse(values);
    if (read.success) return { body: read.data, errors: {} };
    const errors: Checked<V, B>['errors'] = {};
    for (const issue of read.error.issues)
      errors[issue.path[0] as keyof V] ??= issue.message as ParseKeys;
    return { body: null, errors };
  };
