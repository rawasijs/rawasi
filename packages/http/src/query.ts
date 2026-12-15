export type QueryValue =
  string | number | boolean | Date | null | undefined | readonly (string | number)[];

/**
 * `{ page: 2, status: ['a', 'b'], search: '' }` → `page=2&status=a&status=b`. Empty strings,
 * null and undefined are left out, so a cleared filter disappears from the URL.
 */
export function toQueryString(query: Record<string, QueryValue> | undefined): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      for (const v of value as readonly (string | number)[]) params.append(key, String(v));
    } else if (value instanceof Date) {
      params.append(key, value.toISOString());
    } else {
      params.append(key, String(value));
    }
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}
