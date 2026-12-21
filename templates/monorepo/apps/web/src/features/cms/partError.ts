import { isHttpError } from '@rawasi/http';
import i18n from '@/i18n';
import { fieldError } from '@/lib/errors';

/** What is wrong with a field of a body or a menu: the API's reason in the admin's words. */
export function partError(error: unknown, field: string): string | undefined {
  const found = isHttpError(error) ? error.errors.find((e) => e.field === field) : undefined;
  const reason = found?.meta?.reason;
  const key = `cms.reasons.${typeof reason === 'string' ? reason : ''}`;
  return i18n.t(key, { defaultValue: '' }) || fieldError(error, field);
}
