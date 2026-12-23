import { searchKey } from '@rawasi/shared';
import { knownNames } from './known-names';
import { splitName } from './names';
import { openWord } from './sound';
import { meantWords } from './sound-search';

/** "ALOTAIBI, MOHAMMED", "ALOTAIBI/MOHAMMED": the last name before the first (not «م/ خالد»). */
const LAST_FIRST = /^([\p{L}\p{M}\s'-]{3,})[,،/](.+)$/u;

function ordersOf(name: string): string[] {
  const [, last, first] = LAST_FIRST.exec(name) ?? [];
  return first ? [name, `${first} ${last}`] : [name];
}

/** The keys of each word of a name, without its title and its «بن». */
function wordKeys(name: string): string[][] {
  return meantWords(splitName(name).join(' ')).map((word) => [
    ...(knownNames().keys.get(word) ?? openWord(word)),
  ]);
}

/** What an initial can stand for: K is Kamal or Khalid, S is Saad or Shaikha. */
const INITIALS: Readonly<Record<string, string>> = { K: 'KX', S: 'SC' };
const begins = (initial: string, key: string) =>
  (INITIALS[initial] ?? initial).includes(key.charAt(0));

const sameWord = (a: readonly string[], b: readonly string[]): boolean =>
  a.some((x) =>
    b.some((y) => (x.length === 1 ? begins(x, y) : y.length === 1 ? begins(y, x) : x === y)),
  );

function samePerson(a: readonly string[][], b: readonly string[][]): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (!short.length) return false;
  if (short.length === 1) return long.length === 1 && sameWord(short[0]!, long[0]!);
  if (!sameWord(short[0]!, long[0]!) || !sameWord(short.at(-1)!, long.at(-1)!)) return false;
  // The middle names of the shorter, in their order among the longer's.
  let at = 1;
  return short.slice(1, -1).every((word) => {
    while (at < long.length - 1 && !sameWord(word, long[at]!)) at++;
    return at++ < long.length - 1;
  });
}

/**
 * Whether two names can be one person's, across Arabic and English: «محمد عبدالله العتيبي» with
 * "MOHAMMED A ALOTAIBI" or "Alotaibi, Mohammed". Their first names and their last ones are the
 * same, and the shorter one has no middle name the longer lacks. For what a person then confirms
 * (a transfer's sender beside a customer, two records that may be one), never as proof of who
 * someone is.
 */
export function sameName(a: string, b: string): boolean {
  if (searchKey(a) === searchKey(b)) return searchKey(a) !== '';
  return ordersOf(a).some((x) => ordersOf(b).some((y) => samePerson(wordKeys(x), wordKeys(y))));
}
