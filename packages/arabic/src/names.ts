import type { NameEntry } from './name-list';
import { arabicLetters, englishLetters, knownNames } from './known-names';
import { openWord, readWords } from './sound';

const setOf = (words: string): ReadonlySet<string> => new Set(words.split(' '));

/** Words that belong to the one after them: عبد الله، أبو بكر، بن سلمان، آل سعود، Abdul Rahman. */
const BEFORE = /* @__PURE__ */ setOf(
  'عبد ابو ابا ابي ام بن ابن بنت ولد ال با ذو ' +
    'abd abdul abdel abdal abdur abder abdus abdes abduz abdun abdush ' +
    'abu abou aboo um umm oum bin ibn ben bint bent ould al el ul ba',
);
/** Words that belong to the one before them: سعد الله، نور الدين، Nour Eldin. */
const AFTER = /* @__PURE__ */ setOf(
  'الله الدين allah ullah ' +
    'din deen dine uddin eddin eddine eldin eldine eldeen aldin aldine aldeen uldin',
);
/** The article as it is heard: As-Sudais, Ar Rashid. */
const HEARD = /^a(sh|[sndrzt])$/;
const TITLES = /* @__PURE__ */ setOf(
  'dr mr mrs ms miss eng prof sheikh ' +
    'الدكتور الدكتوره دكتور دكتوره المهندس المهندسه الاستاذ الاستاذه الشيخ',
);
/** «د. محمد»، «د محمد»، «أ.د/ سعد»، «م.خالد», "Dr.Ahmed" (but "J. Smith" is a name). */
const SHORT_TITLE =
  /^\s*(?:(?:[\u0621-\u064a]{1,2}|dr|mrs?|ms|eng|prof)[./]\s*|[\u0621-\u064a]\s+)+(?=[^\s./])/i;

/** A word of a name to compare with the sets above. */
const plain = (word: string): string =>
  /[\u0621-\u064a]/.test(word) ? arabicLetters(word) : englishLetters(word);

interface Part {
  start: number;
  end: number;
}

/** Where the parts of a name are in its text. */
export function namePartsAt(name: string): Part[] {
  const title = SHORT_TITLE.exec(name)?.[0].length ?? 0;
  const words = [...name.slice(title).matchAll(/[^\s,،؛;]+/gu)].map((m) => ({
    start: title + m.index,
    end: title + m.index + m[0].length,
    plain: plain(m[0]),
  }));
  while (words.length > 1 && TITLES.has(words[0]!.plain)) words.shift();

  const heard = (i: number) => {
    const letter = HEARD.exec(words[i]!.plain)?.[1];
    return !!letter && !!words[i + 1]?.plain.startsWith(letter);
  };
  const parts: Part[] = [];
  for (let i = 0; i < words.length; i++) {
    const start = words[i]!.start;
    while (i + 1 < words.length && (BEFORE.has(words[i]!.plain) || heard(i))) i++;
    // the words after it: «الله», or «El» with «Din» after it
    for (;;) {
      const [one, two] = [words[i + 1]?.plain, words[i + 2]?.plain];
      if (one && AFTER.has(one) && !/^d/.test(one)) i += 1;
      else if (one && two && /^(?:[aeu]l|[ue]d)$/.test(one) && /^d/.test(two) && AFTER.has(two))
        i += 2;
      else if (one === 'العابدين' && words[i]!.plain === 'زين') i += 1;
      else break;
    }
    parts.push({ start, end: words[i]!.end });
  }
  return parts;
}

/**
 * The parts of a person's name, a name of two words kept as one: «عبد الله بن محمد آل سعود» →
 * `['عبد الله', 'بن محمد', 'آل سعود']`, "Abdul Rahman Nour El-Din" → `['Abdul Rahman',
 * 'Nour El-Din']`. A title before it («د. », "Dr.") is left out.
 */
export function splitName(name: string): string[] {
  return namePartsAt(name).map(({ start, end }) => name.slice(start, end).replace(/\s+/g, ' '));
}

/** What to call the person by: «عبد الله محمد العتيبي» → «عبد الله», not «عبد». */
export function firstName(name: string): string {
  return splitName(name)[0] ?? '';
}

/** The first and the last: «محمد بن سلمان بن عبدالعزيز آل سعود» → «محمد آل سعود». */
export function shortName(name: string): string {
  const parts = splitName(name);
  return parts.length > 2 ? `${parts[0]} ${parts.at(-1)}` : parts.join(' ');
}

const NOT_A_NAME = /* @__PURE__ */ setOf('بن ابن بنت ولد ال bin ibn ben bint bent ould al el ul');

/** «ال» before a name, but not in «الهام» or «الياس», where it is the name's own. */
const ARTICLE = /^ال(?!(?:هام|ياس|ماس|اء|ينا)$)(?=[\u0621-\u0652]{3})/;

/** The letter a part is known by: «ع» for «العتيبي» and «س» for «آل سعود». */
function initialOf(part: string): string {
  const words = part.split(/[\s-]+/).filter(Boolean);
  const own = words.find((word) => !NOT_A_NAME.has(plain(word))) ?? words.at(-1) ?? '';
  const word = own.normalize('NFKC').replace(ARTICLE, '');
  return /[\p{L}\p{N}]/u.exec(word)?.[0].toUpperCase() ?? '';
}

/**
 * The letters for a picture's place, of the first and the last name: «عبد الله محمد العتيبي» →
 * «ع ع» (apart, so they do not join into a word), "Abdullah Al-Otaibi" → `AO`. Empty when the text
 * has no letter.
 */
export function nameInitials(name: string): string {
  const parts = splitName(name);
  const letters = (parts.length > 1 ? [parts[0]!, parts.at(-1)!] : parts)
    .map(initialOf)
    .filter(Boolean);
  return letters.join(letters.some((c) => /[\u0621-\u064a]/.test(c)) ? ' ' : '');
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** Alotaibi, Al-Jawhara, Al Ahsa: without its article. */
const withoutAl = (english: string) => capital(english.replace(/^Al[- ]?/, ''));

const ARABIC_ARTICLE = /^ال(?=[\u0621-\u064a]{3})/;
const PARTICLES_IN_ENGLISH: ReadonlyMap<string, string> = /* @__PURE__ */ new Map([
  ['بن', 'bin '],
  ['ابن', 'Ibn '],
  ['بنت', 'bint '],
  ['ولد', 'Ould '],
  ['ال', 'Al '],
  ['ابو', 'Abu '],
  ['ام', 'Umm '],
]);
const PARTICLES_IN_ARABIC: ReadonlyMap<string, string> = /* @__PURE__ */ new Map([
  ['bin', 'بن '],
  ['ben', 'بن '],
  ['ibn', 'ابن '],
  ['bint', 'بنت '],
  ['bent', 'بنت '],
  ['ould', 'ولد '],
  ['abu', 'أبو '],
  ['abou', 'أبو '],
  ['aboo', 'أبو '],
  ['um', 'أم '],
  ['umm', 'أم '],
  ['oum', 'أم '],
]);

function englishOf(part: string): string | null {
  const { arabic, readings } = knownNames();
  const letters = arabicLetters(part);
  const entry = arabic.get(letters);
  if (entry) return entry.english[0];

  const [first = '', ...rest] = part.split(' ');
  const particle = PARTICLES_IN_ENGLISH.get(arabicLetters(first));
  if (particle && rest.length) {
    const name = englishOf(rest.join(' '));
    return name && particle + name;
  }
  if (letters.startsWith('ابو') && letters.length > 5) {
    const name = englishOf(letters.slice(3));
    if (name) return `Abu ${name}`;
  }

  // «الناصر» from «ناصر», «عتيبي» from «العتيبي»
  const article = ARABIC_ARTICLE.test(letters);
  const other = arabic.get(article ? letters.slice(2) : `ال${letters}`);
  if (other) return article ? `Al${other.english[0].toLowerCase()}` : withoutAl(other.english[0]);
  // «شيما» for «شيماء», «عبدالرحمان»
  const [word = '', ...more] = readWords(part);
  const same = more.length
    ? undefined
    : readings.get(word)?.find((e) => ARABIC_ARTICLE.test(arabicLetters(e.arabic)) === article);
  return same?.english[0] ?? null;
}

/** The English spelling's article, when the rest is read the same without it (not in "Ali"). */
function hasEnglishArticle(letters: string, word: string): boolean {
  const bare = letters.replace(/^(?:[ae]l|a(?=sh?sh|ss|nn|dd|rr|zz|tt))/, '');
  return bare !== letters && readWords(bare)[0] === word;
}

function arabicOf(part: string): string | null {
  const { english, readings, sounds } = knownNames();
  const letters = englishLetters(part);
  const written = english.get(letters)?.[0];
  if (written) return written.arabic;

  const [first = '', ...rest] = part.split(' ');
  const particle = PARTICLES_IN_ARABIC.get(englishLetters(first));
  if (particle && rest.length) {
    const name = arabicOf(rest.join(' '));
    return name && particle + name;
  }

  const [word = '', ...more] = readWords(part);
  if (!word || more.length) return null;
  const article = hasEnglishArticle(letters, word);
  const has = (e: NameEntry) => ARABIC_ARTICLE.test(arabicLetters(e.arabic));
  const pick = (names: readonly NameEntry[]) => names.find((e) => has(e) === article) ?? names[0];
  let entry = pick(readings.get(word) ?? []);
  if (!entry) {
    // A spelling that is not listed: the name it sounds like, when there is only one.
    const heard = new Set(openWord(word).flatMap((key) => sounds.get(key) ?? []));
    const bare = new Set(
      [...heard].map((e) => arabicLetters(e.arabic).replace(ARABIC_ARTICLE, '')),
    );
    if (bare.size !== 1) return null;
    entry = pick([...heard]);
  }
  if (!entry) return null;
  if (has(entry) === article) return entry.arabic;
  return article ? `ال${entry.arabic}` : entry.arabic.slice(2);
}

/** Longer than any name: not one, and each part of it would be looked up. */
const TOO_LONG = 300;

function eachPart(name: string, of: (part: string) => string | null): string | null {
  if (name.length > TOO_LONG) return null;
  const parts = splitName(name).map(of);
  return parts.length && parts.every((part) => part !== null) ? parts.join(' ') : null;
}

/**
 * The usual English spelling of an Arabic name, to fill a field a person can then correct:
 * «عبد الله محمد العتيبي» → `Abdullah Mohammed Alotaibi`. `null` when one of its names is not in
 * the list: a guess would be wrong more often than it helps. A passport's spelling is its holder's
 * own: a suggestion, never a conversion.
 */
export function suggestEnglishName(name: string): string | null {
  return /[a-z]/i.test(name) ? null : eachPart(name, englishOf);
}

/** The Arabic of a name written in English: "Mohammed Al-Otaibi" → «محمد العتيبي», or `null`. */
export function suggestArabicName(name: string): string | null {
  return /[\u0621-\u064a]/.test(name) ? null : eachPart(name, arabicOf);
}
