const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes text placed into an HTML template. Every value from a user or a database goes through it. */
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text: string;
  if (typeof value === 'string') text = value;
  else if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint')
    text = String(value);
  else if (value instanceof Date) text = value.toISOString();
  else text = JSON.stringify(value) ?? '';
  return text.replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);
}

/**
 * A tagged template that escapes every interpolated value; wrap trusted markup in `raw()`.
 *
 *   html`<td>${customer.name}</td>${raw(rowsHtml)}`
 */
export function html(strings: TemplateStringsArray, ...values: unknown[]): string {
  return strings.reduce((out, s, i) => {
    if (i === 0) return s;
    const v = values[i - 1];
    const text =
      v instanceof RawHtml
        ? v.value
        : Array.isArray(v)
          ? v.map((x) => (x instanceof RawHtml ? x.value : escapeHtml(x))).join('')
          : escapeHtml(v);
    return out + text + s;
  }, '');
}

export class RawHtml {
  constructor(readonly value: string) {}
}

export function raw(value: string): RawHtml {
  return new RawHtml(value);
}
