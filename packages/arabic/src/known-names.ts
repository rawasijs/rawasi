import { searchKey } from '@rawasi/shared';
import { nameEntries, type NameEntry } from './name-list';
import { openWord, readWords } from './sound';

export interface KnownNames {
  /** By how a spelling is read (`readWords`): the keys that find every spelling of its name. */
  keys: ReadonlyMap<string, ReadonlySet<string>>;
  /** By how a spelling is read: the names read so, the more common first. */
  readings: ReadonlyMap<string, readonly NameEntry[]>;
  /** By a key of the Arabic spelling. */
  sounds: ReadonlyMap<string, readonly NameEntry[]>;
  arabic: ReadonlyMap<string, NameEntry>;
  english: ReadonlyMap<string, readonly NameEntry[]>;
}

/** An Arabic spelling to look up by: hamza, ة and ى folded, no spaces. */
export const arabicLetters = (text: string): string => searchKey(text).replaceAll(' ', '');

/** An English spelling to look up by: its letters only, lower case. */
export const englishLetters = (text: string): string =>
  text
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

let known: KnownNames | undefined;

/** The names list, made ready to look up the first time a search or a suggestion needs it. */
export function knownNames(): KnownNames {
  known ??= read();
  return known;
}

function read(): KnownNames {
  const keys = new Map<string, Set<string>>();
  const readings = new Map<string, NameEntry[]>();
  const sounds = new Map<string, NameEntry[]>();
  const arabic = new Map<string, NameEntry>();
  const english = new Map<string, NameEntry[]>();
  const add = (map: Map<string, NameEntry[]>, key: string, entry: NameEntry) => {
    const list = map.get(key);
    if (!list) map.set(key, [entry]);
    else if (!list.includes(entry)) list.push(entry);
  };

  // All at once, a number between two spellings: each is one word, and one reading of the whole
  // list costs far less than one for each.
  const entries = nameEntries();
  const words = readWords(entries.map((e) => [e.arabic, ...e.english].join(' 0 ')).join(' 0 '));
  const spellings = words.filter((word) => word !== '0')[Symbol.iterator]();
  const next = () => spellings.next().value ?? '';

  for (const entry of entries) {
    const spoken = next();
    const own = new Set(openWord(spoken));
    for (const key of own) add(sounds, key, entry);
    const written = [spoken];
    for (const spelling of entry.english) {
      const word = next();
      written.push(word);
      add(english, englishLetters(spelling), entry);
      // A spelling the rules hear as another name (Jizan): one of its keys, so it is found too.
      const heard = openWord(word);
      if (!heard.some((key) => own.has(key))) own.add(heard[0]!);
    }
    arabic.set(arabicLetters(entry.arabic), entry);
    for (const word of written) {
      add(readings, word, entry);
      const all = keys.get(word) ?? new Set();
      for (const key of own) all.add(key);
      keys.set(word, all);
    }
  }
  return { keys, readings, sounds, arabic, english };
}
