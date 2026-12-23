import { searchKey } from '@rawasi/shared';
import { knownNames } from './known-names';
import { openWord, readWords, soundKey } from './sound';

/** «بن»، «بنت»، «آل»: in half the names, so they say nothing when there is another word. */
const PARTICLES = 'بن ابن بنت ولد آل bin ibn ben bint al el ould';
let particles: ReadonlySet<string> | undefined;

/** The words worth looking for in a text, as they are read. */
export function meantWords(text: string): string[] {
  particles ??= new Set(PARTICLES.split(' ').flatMap(readWords));
  const words = readWords(text);
  const meant = words.filter((word) => !particles!.has(word));
  return meant.length ? meant : words;
}

/** A name rarely has more, and each word is a condition the database checks. */
const MAX_WORDS = 6;

/** The letters of the last word as it was typed; none when it is a number. */
const lastLetters = (search: string): string => /[\p{L}\p{M}]+\s*$/u.exec(search)?.[0].trim() ?? '';

/** The article of a name still being typed: «الحر» and "alhar" are the start of «الحربي». */
const ARTICLE = /^(?:ال|[ae]l(?=[b-df-hjkmnp-tv-z])|al(?=[aou](?:$|[b-df-hj-np-tv-z])))(?=\p{L})/iu;

/**
 * The last word as if more of it is coming: "fati" is the start of فاطمة, not a name that ends in
 * a long ي. A digit stands for the rest, so no rule for the end of a word applies.
 */
function comingKeys(search: string, alone: boolean): string[] {
  const keysOf = (typed: string) =>
    // "ras" can be the start of Rashed as well as of Rasool
    [typed, ...(/[cdgkpstz]$/i.test(typed) ? [`${typed}h`] : [])].flatMap((start) =>
      openWord(readWords(`${start}0`).at(-1) ?? '').map((key) => key.replace(/0$/, '')),
    );
  const letters = lastLetters(search);
  const bare = letters.replace(ARTICLE, '');
  // Beside another name, one letter after the article is enough; alone, "Alam" is a name itself.
  const enough = bare !== letters && (!alone || bare.length >= (/[a-z]/i.test(bare) ? 3 : 2));
  return [
    ...keysOf(search.trimEnd()).filter((key) => key.length > 1),
    ...(enough ? keysOf(bare).filter((key) => key.length > (alone ? 1 : 0)) : []),
  ];
}

/** The keys to look for as a start, without one that another of them starts. */
function starts(keys: Iterable<string>): string[] {
  const kept: string[] = [];
  for (const key of [...keys].sort((a, b) => a.length - b.length))
    if (!kept.some((start) => key.startsWith(start))) kept.push(key);
  return kept;
}

/**
 * What no `soundKey` holds, for what is not read (Cyrillic, an emoji). Not an empty list: Prisma
 * reads `AND: [{ OR: [] }]` as every row.
 */
const NOT_THERE = '?';

export interface SoundTermsOptions {
  /**
   * Every way each word can be read, also for a name of the list: "Ali" then finds «إلياس» too,
   * and a start is enough. For a second try, when the first found nothing.
   */
  wide?: boolean;
}

/**
 * What to look for in a `soundKey` column: a list for each word typed. A row is found when, for
 * **every** list, its column contains **any** key of it (the spaces in a key count: it is the start
 * of a word, or the whole of one).
 *
 *   const found = soundTerms(search).map((keys) => ({
 *     OR: keys.map((key) => ({ soundText: { contains: key } })),
 *   }));
 *   prisma.customer.findMany({ where: { AND: found } });
 *
 * A name in the list the package has is looked up as that name, in all its spellings: "Ali" finds
 * «علي», not «إلياس». Any other word is looked up by its sound from its start, so it finds while it
 * is still being typed. Nothing typed gives no list (every row), as `searchKey` gives an empty text;
 * what it does not read (Cyrillic, an emoji) gives a key that no row has.
 */
export function soundTerms(search: string, { wide = false }: SoundTermsOptions = {}): string[][] {
  // A word typed twice is one condition, and one word: «نو نو» is not a name and the start of another.
  const words = [...new Set(meantWords(search))].slice(0, MAX_WORDS);
  if (!words.length) return searchKey(search) ? [[NOT_THERE]] : [];
  const alone = words.length === 1;
  const last = readWords(search).at(-1);
  const typed = lastLetters(search).length;

  return words.flatMap((word) => {
    const name = wide ? undefined : knownNames().keys.get(word);
    if (name) return [[...name].map((key) => ` ${key} `)];
    const coming = word === last && typed > 0;
    // The first letter or two of another name: wait for the third.
    if (coming && typed < 3 && !alone) return [];
    const keys = openWord(word);
    // Two letters start too many words, unless they are what was heard of three: "sam" for سمير.
    const long = starts([
      ...keys.filter((key) => key.length > 2),
      ...(coming && typed > 2 ? comingKeys(search, alone) : []),
    ]);
    const whole = keys.filter((key) => !long.some((start) => key.startsWith(start)));
    return [[...long.map((key) => ` ${key}`), ...whole.map((key) => ` ${key} `)]];
  });
}

/**
 * `soundTerms` when every word is a name of the list, or no row: for a guess at what was meant,
 * where the start of any word would find too much.
 */
export function nameTerms(search: string): string[][] {
  const names = meantWords(search).map((word) => knownNames().keys.get(word));
  // No word at all (Cyrillic, an emoji) is no row too: one list, with nothing to find in it.
  if (!names.length) return [[]];
  return names.map((name) => (name ? [...name].map((key) => ` ${key} `) : []));
}

/** Whether a text's `soundKey` has what `soundTerms` asks for. */
export const hasTerms = (key: string, terms: readonly (readonly string[])[]): boolean =>
  terms.every((keys) => keys.some((k) => key.includes(k)));

/** Whether a search for `search` in a `soundKey` column finds `text`: the same answer, no database. */
export function soundsLike(text: string, search: string, options?: SoundTermsOptions): boolean {
  return hasTerms(soundKey(text), soundTerms(search, options));
}
