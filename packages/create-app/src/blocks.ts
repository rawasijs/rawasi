import { CreateAppError } from './errors';

export interface Blocks {
  /** What the markers name: `app` for `rawasi:app web` … `rawasi:app-end web`. */
  word: string;
  /** The names a block may carry; anything else is a typo, refused. */
  names: readonly string[];
  /** Whether a block of these names (`a|b`: any of them) stays. */
  keep: (names: readonly string[]) => boolean;
  /** A kept block's line as the project gets it (default: as it is). */
  line?: (line: string, names: readonly string[]) => string;
  /** For the message of a marker out of place. */
  file?: string;
}

/**
 * A file's text with its `rawasi:<word> <name>` … `rawasi:<word>-end <name>` blocks settled (in any
 * comment, each marker alone on its line): the lines between stay or go, the markers go either way,
 * and two blank lines left behind become one. Blocks of one word do not nest.
 */
export function settleBlocks(text: string, o: Blocks): string {
  const { word, file = 'the file' } = o;
  const marker = (end: string) =>
    new RegExp(`rawasi:${word}${end} ([a-z]+(?:\\|[a-z]+)*)\\s*(?:-->|\\*/)?\\s*$`);
  const [starts, ends] = [marker(''), marker('-end')];
  const out: string[] = [];
  let open: { name: string; names: string[]; line: number } | undefined;
  text.split('\n').forEach((line, i) => {
    const start = starts.exec(line)?.[1];
    const end = ends.exec(line)?.[1];
    if (start) {
      if (open)
        throw new CreateAppError(`${file}:${i + 1}: rawasi:${word} ${start} inside ${open.name}`);
      const names = start.split('|');
      const unknown = names.find((n) => !o.names.includes(n));
      if (unknown) throw new CreateAppError(`${file}:${i + 1}: ${unknown} is not an ${word}`);
      open = { name: start, names, line: i + 1 };
      return;
    }
    if (end) {
      if (open?.name !== end)
        throw new CreateAppError(`${file}:${i + 1}: rawasi:${word}-end ${end} without its start`);
      open = undefined;
      return;
    }
    if (!open) out.push(line);
    else if (o.keep(open.names)) out.push(o.line ? o.line(line, open.names) : line);
  });
  if (open)
    throw new CreateAppError(`${file}:${open.line}: rawasi:${word} ${open.name} never ends`);
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}
