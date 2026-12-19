import { MakeError } from './write';

/** `"a=b, c.d=e"` → a map; a label may hold spaces, never a comma. */
export function parseLabels(text: string | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of (text ?? '').split(',')) {
    const at = part.indexOf('=');
    if (at < 0) {
      if (part.trim()) throw new MakeError(`"${part.trim()}" must look like field=label`);
      continue;
    }
    out.set(part.slice(0, at).trim(), part.slice(at + 1).trim());
  }
  return out;
}

/** The text between a quote in generated code and its end. */
const TEXT = "'((?:[^'\\\\]|\\\\.)*)'";
const unquote = (s: string) => s.replace(/\\(.)/g, '$1');
const inQuotes = (s: string) => s.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** Where a field's (or one of its values') label is in a `<module>.sheet.ts`: the Arabic, the English. */
function labelIn(sheet: string, key: string): RegExpExecArray | null {
  const [field, value] = key.split('.') as [string, string | undefined];
  const start = new RegExp(`name: '${field}',`).exec(sheet)?.index;
  if (start === undefined) return null;
  const next = sheet.indexOf("name: '", start + 1);
  const at = value === undefined ? start : sheet.indexOf(`value: '${value}',`, start);
  if (at < 0 || (next >= 0 && at > next)) return null;
  const label = new RegExp(`label: \\{\\s*ar: ${TEXT},\\s*en: ${TEXT}`, 'g');
  label.lastIndex = at;
  return label.exec(sheet);
}

/** The Arabic labels a module's sheet has: those written, not the English ones standing in for them. */
export function sheetLabels(sheet: string, keys: readonly string[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const key of keys) {
    const found = labelIn(sheet, key);
    if (found && found[1] !== found[2]) out.set(key, unquote(found[1]!));
  }
  return out;
}

/** The sheet with these Arabic labels in it. A field it does not have is left out. */
export function withSheetLabels(sheet: string, labels: ReadonlyMap<string, string>): string {
  let out = sheet;
  for (const [key, label] of labels) {
    const found = labelIn(out, key);
    if (!found) continue;
    const changed = found[0].replace(/ar: '(?:[^'\\]|\\.)*'/, () => `ar: '${inQuotes(label)}'`);
    out = out.slice(0, found.index) + changed + out.slice(found.index + found[0].length);
  }
  return out;
}
