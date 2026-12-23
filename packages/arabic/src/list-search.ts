import { searchKey } from '@rawasi/shared';
import { swapKeyboard } from './keyboard';
import { namePartsAt } from './names';
import { soundKey } from './sound';
import { hasTerms, nameTerms, soundTerms } from './sound-search';

/** Between two texts while they are read together: a word no text has. */
const BETWEEN = '9070309070';

/** `soundKey` of many texts, read as one: for a list it costs a small part of one by one. */
function soundKeys(texts: readonly string[]): string[] {
  const keys = soundKey(texts.map((text) => text || '0').join(` ${BETWEEN} `)).split(BETWEEN);
  return texts.map((text, i) => (text ? ` ${keys[i]?.trim()} ` : ' '));
}

/** How well an item answers a search, the best first. */
const RANK = {
  /** One of its texts is what was typed. */
  same: 0,
  starts: 1,
  /** A word in it starts so. */
  wordStarts: 2,
  /** Every word typed starts a word in it, in any order. */
  wordsStart: 3,
  sounds: 4,
  /** In the middle of a word: "ali" in "Khalid". */
  inside: 5,
} as const;

/**
 * A search over a list that is already in memory (a picker, a command menu, the rows of a page):
 *
 *   const find = listSearch(customers, (c) => [c.name, c.nameEn, c.phone]);
 *   find('khaled'); // «خالد العتيبي», "Khalid Omar"…
 *
 * What is typed is found whatever its hamza, ة, tashkeel or digits, as `searchKey` finds it: the
 * whole text first, then its start, then the start of a word. After those come the names that sound
 * like it, in the other language too, then what is inside a word. Items that answer alike keep
 * their order. When there is none, it looks for what was meant: the same keys with the keyboard on
 * the other language ("lpl]" → «محمد»), then every way the words can be read.
 *
 * It prepares the list once: make it once for a list (`useMemo`), and call it for each letter
 * typed. For what is in a database, use `soundTerms`.
 */
export function listSearch<T>(
  items: readonly T[],
  textOf: (item: T) => string | null | undefined | readonly (string | null | undefined)[],
): (search: string, limit?: number) => T[] {
  const texts = items.map((item) => [textOf(item)].flat().filter((text) => !!text) as string[]);
  const spelled = texts.map((all) => all.map(searchKey));
  let sounds: string[] | undefined;

  const find = (search: string, terms: readonly string[][]): { item: T; rank: number }[] => {
    const typed = searchKey(search);
    const words = typed.split(' ');
    sounds ??= soundKeys(texts.map((all) => all.join(' ')));
    const rankOf = (own: readonly string[], sound: string): number | null => {
      const text = ` ${own.join('  ')}`;
      if (own.includes(typed)) return RANK.same;
      if (own.some((one) => one.startsWith(typed))) return RANK.starts;
      if (text.includes(` ${typed}`)) return RANK.wordStarts;
      if (words.every((word) => text.includes(` ${word}`))) return RANK.wordsStart;
      if (hasTerms(sound, terms)) return RANK.sounds;
      return words.every((word) => text.includes(word)) ? RANK.inside : null;
    };
    return items.flatMap((item, i) => {
      const rank = rankOf(spelled[i]!, sounds![i]!);
      return rank === null ? [] : [{ item, rank }];
    });
  };

  return (search, limit = Infinity) => {
    if (!searchKey(search)) return items.slice(0, limit);
    const meant = swapKeyboard(search);
    let found = find(search, soundTerms(search));
    if (!found.length && searchKey(meant)) found = find(meant, nameTerms(meant));
    if (!found.length) found = find(search, soundTerms(search, { wide: true }));
    return found
      .sort((a, b) => a.rank - b.rank)
      .slice(0, limit)
      .map(({ item }) => item);
  };
}

export interface HighlightPart {
  text: string;
  /** Whether this part is what was searched for. */
  match: boolean;
}

interface Range {
  start: number;
  end: number;
}

/** Where the words of a search are in a text: as they are spelled, or the names that sound so. */
function matchesIn(text: string, search: string, termsOf: (word: string) => string[][]): Range[] {
  // The text as it is searched, and for each of its letters where it came from.
  let spelled = '';
  const from: number[] = [];
  let at = 0;
  for (const c of text) {
    // Between two letters, so a space is not trimmed: «أ» → «ا», a tashkeel → nothing.
    const key = searchKey(`x${c}x`).slice(1, -1);
    for (let i = 0; i < key.length; i++) from.push(at);
    spelled += key;
    at += c.length;
  }
  from.push(text.length);

  const spelledSo = (typed: string): Range[] => {
    const found: Range[] = [];
    for (let i = spelled.indexOf(typed); i !== -1; i = spelled.indexOf(typed, i + typed.length))
      found.push({ start: from[i]!, end: from[i + typed.length]! });
    return found;
  };
  let parts: readonly Range[] | undefined;
  let sounds: readonly string[] = [];
  const soundsSo = (word: string): Range[] => {
    if (!parts) {
      parts = namePartsAt(text);
      sounds = soundKeys(parts.map(({ start, end }) => text.slice(start, end)));
    }
    const terms = termsOf(word);
    return parts.filter((_, i) => hasTerms(sounds[i]!, terms));
  };

  const typed = searchKey(search);
  if (!typed) return [];
  const phrase = spelledSo(typed);
  if (phrase.length) return phrase;
  return typed.split(' ').flatMap((word) => {
    const found = spelledSo(word);
    return found.length ? found : soundsSo(word);
  });
}

/** Ranges in their order, the ones that meet made one. */
function joined(ranges: readonly Range[]): Range[] {
  const all: Range[] = [];
  for (const { start, end } of [...ranges].sort((a, b) => a.start - b.start)) {
    const before = all.at(-1);
    if (before && start <= before.end) before.end = Math.max(before.end, end);
    else all.push({ start, end });
  }
  return all;
}

/**
 * A text cut into the parts that answer a search and the parts that do not, to draw with `<mark>`:
 * `highlight('أحمد العُتيبي', 'احمد')` → `[{ text: 'أحمد', match: true }, { text: ' العُتيبي',
 * match: false }]`. The text stays as it was written, tashkeel and all; joined again, the parts are
 * the text. A name found by its sound («محمد» for "mohamed") is marked whole. For the rows
 * `listSearch` finds, and the ones found with `soundTerms`.
 */
export function highlight(text: string, search: string): HighlightPart[] {
  const written = text.normalize('NFC');
  let marked = matchesIn(written, search, soundTerms);
  if (!marked.length) marked = matchesIn(written, swapKeyboard(search), nameTerms);

  const parts: HighlightPart[] = [];
  const cut = (start: number, end: number, match: boolean) => {
    if (end > start) parts.push({ text: written.slice(start, end), match });
  };
  let done = 0;
  for (const { start, end } of joined(marked)) {
    cut(done, start, false);
    cut(start, end, true);
    done = end;
  }
  cut(done, written.length, false);
  return parts;
}
