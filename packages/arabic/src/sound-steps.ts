/*
 * How a word sounds, as one list of replacements that four engines run: `soundKey` in JavaScript,
 * `rawasi_sound_key` in Postgres (SOUND_KEY_SQL), and one expression in MySQL and in MariaDB
 * (mysqlSoundKey). What the code looks for and what the database keeps then always meet.
 *
 * Arabic writes its long vowels and leaves the short ones out; English writes both and does not
 * tell them apart. So an Arabic word gives one key with its long vowels, and an English one gives a
 * key for each way it can be read: «خالد» is XALD, and "Khalid" is XALYD, XALD, XLYD and XLD. Two
 * spellings are one name when they share a key.
 *
 * On the way, a lower-case or an Arabic letter is still to be read, a CAPITAL is decided, and
 * {A|B} is a choice ({A|} is "A or nothing"), opened into separate keys at the end. In a key, A, W
 * and Y are the long vowels (A also the vowel a word begins with), E is a final -a (ة، ا، ى), X is
 * خ, C is ش, G is غ, and the other letters are themselves.
 *
 * Each word carries its own spaces (" one  two "), so " word " is a plain replacement. Strings are
 * replaced as they are, which every engine does fast. A pattern costs Postgres more (a session
 * keeps 32 compiled, and makes the others again for each row), so there are few, and each keeps to
 * what the four read alike: the longest alternative first, no lookbehind, no group or \1 inside a
 * lookahead.
 */

/** A text or a pattern, and what takes its place (`$1` for a pattern's group). */
export type Step = readonly [from: string | RegExp, to: string];

/** Every character of the first becomes the second. */
export type Letters = readonly (readonly [from: string, to: string])[];

export type Stage =
  | { letters: Letters }
  /** `stored`: only for the text a column keeps, not for what is typed in a search. */
  | { steps: readonly Step[]; times?: number; stored?: true }
  /** One space before the first word and one after the last. */
  | 'edges';

/** The parts of the patterns: what may stand between two words, Latin consonants, a short vowel. */
const GAP = '(?:  )?';
const C = 'b-df-hj-np-tv-z';
/** Two consonants a word ends in (Aladl), a y being a vowel there. */
const CC = '[b-df-hj-np-tv-xz]{2} ';
const V = '(?:ou|oo|a|e|i|o|u)';
/** The end of الدين: -din, -deen, -dine, -dyn. */
const DIN = '(?:ee|ea|ie|i|y)ne? ';

const pattern = (source: string) => new RegExp(source, 'gu');
const each = (from: readonly string[], to: string): Step[] => from.map((f) => [f, to]);

// Functions, not lists: a site that takes one other function of the package leaves them all out.

/** Lower case, accents dropped (the ones that say another letter are in `clean`), Latin digits. */
const plainLetters = (): Letters => [
  ...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((c) => [c, c.toLowerCase()] as const),
  ['ÀÁÂÃÄÅĀĂàáâãäåāă', 'a'],
  ['ÈÉÊËĒèéêëē', 'e'],
  ['ÌÍÎÏĪİìíîïīı', 'i'],
  ['ÒÓÔÕÖØŌòóôõöøō', 'o'],
  ['ÙÚÛÜŪùúûüū', 'u'],
  ['Ýýÿ', 'y'],
  ['ĐḌđḍ', 'd'],
  ['ḤḥĦħ', 'h'],
  ['Ǧǧ', 'j'],
  ['Ññ', 'n'],
  ['ṢṣÇç', 's'],
  ['Ṭṭ', 't'],
  ['ẒẓŽž', 'z'],
  ...[...'0123456789'].map((d, i) => ['٠١٢٣٤٥٦٧٨٩'[i]! + '۰۱۲۳۴۵۶۷۸۹'[i]!, d] as const),
  // letters Arabic borrowed, and the Persian and Urdu shapes of its own
  ['ٱ', 'ا'],
  ['پ', 'ب'],
  ['ٹ', 'ت'],
  ['چڜ', 'ش'],
  ['ڈ', 'د'],
  ['ڑ', 'ر'],
  ['ژ', 'ز'],
  ['ڤ', 'ف'],
  ['ڨ', 'ق'],
  ['کگڭ', 'ك'],
  ['ں', 'ن'],
  ['ۀہھە', 'ه'],
  ['ۆۇ', 'و'],
  ['یے', 'ي'],
];

const clean = (): readonly Step[] => [
  ...each(['Š', 'š', 'Ş', 'ş'], 'sh'),
  ...each(['Ḫ', 'ḫ', 'Ḵ', 'ẖ'], 'kh'),
  ...each(['Ġ', 'ġ', 'Ğ', 'ğ'], 'gh'),
  ...each(['Ḏ', 'ḏ'], 'dh'),
  ...each(['Ṯ', 'ṯ'], 'th'),
  // accents, tashkeel, tatweel, invisible characters, and the marks written for ع and ء
  [
    /[\u0300-\u036f\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff'\u0060\u00b4\u02bb\u02bc\u02be\u02bf\u2018\u2019]/gu,
    '',
  ],
  [/[^a-z0-9\u0621-\u064a]+/gu, '  '],
  // a word longer than any name, cut: each word can become 64 keys of its length
  [/([^ ]{32})[^ ]+/gu, '$1'],
];

const arabic = (): readonly Step[] => [
  // one name, two spellings
  [' عبده ', ' عبدو '],
  [' طه ', ' طها '],
  ['رحمان ', 'رحمن '],
  [' ابرهيم ', ' ابراهيم '],
  [' اسمعيل ', ' اسماعيل '],
  [' اسحق ', ' اسحاق '],
  [' هرون ', ' هارون '],
  [' يحي ', ' يحيى '],
  // ي written for a final ى
  ...['مصطف', 'موس', 'عيس', 'يحي', 'ليل', 'سلو', 'نجو', 'بشر', 'من', 'هد', 'لم', 'نه', 'سلم'].map(
    (name): Step => [` ${name}ي `, ` ${name}ى `],
  ),
  // two words that are one name, together as they are written apart
  [' عبد  ', ' عبد'],
  ['  الله ', 'الله '],
  ['  الدين ', 'الدين '],
  [' با  ', ' با'],
  [/ [اأ]بو(?=[\u0621-\u064a]{3})/gu, ' ابو  '],
  // the article
  ...each([' ال  ', ' آل  ', ' أل  '], ' '),
  ...['هام', 'ياس', 'ماس', 'اء', 'ينا'].map((name): Step => [` ال${name} `, ` ءل${name} `]),
  [/ ال(?=[\u0621-\u064a]{3})/gu, ' '],
  // two letters after it are a name (البر، العز) or the rest of one (الين)
  [/ ال(?=[\u0621-\u064a]{2} )/gu, ' {AL|}'],
  [' {AL|}ع', ' A{L|}'],
  [' عبدال', ' عبدل'],
  ['الدين ', 'لدين '],
  ...each(['عبدلاله ', 'عبدلإله ', 'عبدلأله '], 'عبدLALAH '),
  ...each(['الله ', 'لله '], 'LAH '),
  // how a word ends
  ['ى ', '{E|Y} '],
  ...each(['اة ', 'اه '], 'A{T|H|} '),
  ['ة ', 'E '],
  ['ه ', '{E|H} '],
  ...each(['اء ', 'ا ', 'أ ', 'آ '], 'E '),
  ['اع ', '{A|E} '],
  ['ع ', '{|E|Y} '],
  // how it begins
  ...each([' عا', ' عآ'], ' AA'),
  ...each([' ا', ' أ', ' إ', ' آ', ' ء', ' ع'], ' A'),
  // between: English drops ع and the hamza, and hears some letters in two ways
  ...each(['ع', 'ء'], ''),
  ['ؤ', '{W|}'],
  ['ئ', '{Y|}'],
  ['ث', '{T|S}'],
  ...each(['ذ', 'ض', 'ظ'], '{D|Z}'),
  ['ق', '{K|G}'],
];

const arabicLetters = (): Letters => [
  ['اأإآ', 'A'],
  ['ىي', 'Y'],
  ['و', 'W'],
  ['ب', 'B'],
  ['تةط', 'T'],
  ['ج', 'J'],
  ['حه', 'H'],
  ['خ', 'X'],
  ['د', 'D'],
  ['ر', 'R'],
  ['ز', 'Z'],
  ['سص', 'S'],
  ['ش', 'C'],
  ['غ', 'G'],
  ['ف', 'F'],
  ['ك', 'K'],
  ['ل', 'L'],
  ['م', 'M'],
  ['ن', 'N'],
];

const latin = (): readonly Step[] => [
  // one name, two spellings
  ...each([' mohd ', ' muhd ', ' mhd ', ' md '], ' mohamed '),
  [' sheik ', ' sheikh '],
  [' shaik ', ' shaikh '],
  ...each([' mutaib ', ' mutayb '], ' muteb '),
  ['moneim ', 'monem '],
  [' ba  ', ' ba'],
  ['  ud  din ', 'uddin '],
  // عبد ال…: Abdul, Abdel, Abd Al-, Abdur-R…, Abdus-S…
  [
    pattern(
      ` (?:[ae]l)?ab(?:e?d${GAP}${V}?l${GAP}(?=[a-z]{2})|d${GAP}${V}(?:` +
        ['sh', 's', 'n', 'd', 'r', 'z', 't'].map((c) => `${c}${GAP}(?=${c})`).join('|') +
        '|(?=ra[hzs]|re[hz]|roz)))',
    ),
    ' ABDL',
  ],
  ...each([' ABDLallah ', ' ABDLalla ', ' ABDLlah ', ' ABDLla ', ' ABDLah '], ' ABDLLAH '),
  ...each([' ABDLelah ', ' ABDLilah ', ' ABDLellah ', ' ABDLillah '], ' ABDLALAH '),
  // … الله: Saadallah, Nasrullah
  [pattern(`([a-z]{3})${GAP}[aou]ll+ah? `), '$1LAH '],
  // … الدين: Nour El-Din, Saifuddin, Salaheddine
  [pattern(` al(?:aa|ae|au|a)?${GAP}(?:[aeu]l${GAP}d|[aeu]?dd|[aeu]d)${DIN}`), ' ALALDYN '],
  [pattern(`([a-z]{2})${GAP}(?:[aeiou]{0,2}l${GAP}dd?|[aeiou]dd)${DIN}`), '$1LDYN '],
  [/([a-z]{3})[ue]d(?:ee|i)ne? /gu, '$1LDYN '],
  // أبو written with its name: Aboubakr
  [pattern(` ab(?:ou|oo|o|u)${GAP}(?=[${C}][a-z]{3})`), ' abu  '],
  // the article: apart (Al Otaibi, As-Sudais), then written with its name where the rest can be a
  // name of its own (Alotaibi, Elmasry, Assudais, but not Ali, Alaa or Elias)
  ...['sh', 'dh', 'th', 's', 'n', 'd', 'r', 'z', 't'].flatMap((c) =>
    each([` a${c}  ${c}`, ` u${c}  ${c}`], ` ${c}`),
  ),
  // آل الشيخ: both go. In any other name an "al" after the article is the name's own, and is marked
  // to stay: Al Alyani (العلياني)
  ...each([' al  alsh', ' alalsh'], ' sh'),
  ...each([' al  al', ' el  al'], ' -al'),
  ...each([' al  el', ' el  el'], ' -el'),
  ...each([' aal  ', ' al  ', ' el  ', ' ul  '], ' '),
  [' alali ', ' ali '],
  [
    pattern(
      ' (?:a(?:sh(?=sh[a-z]{4})|' +
        ['s', 'n', 'd', 'r', 'z', 't'].map((c) => `${c}(?=${c}[a-z]{5})`).join('|') +
        ')|[ae]l(?=[bcdfghjkmnpqrstvwxyz][a-z]{3})' +
        `|al(?=l[aeiou][${C}][a-z]{3}|l[ae]i[${C}][a-z]|[aou][${C}][a-z]{2}|[ao]u[${C}][a-z]` +
        `|[aou]${CC}|e(?:i|[b-df-hj-np-tv-wz])[a-z]{2}|i(?:ss|br|dr|sm))` +
        `|el(?=[ao](?:[${C}][a-z]{2}|${CC})))`,
    ),
    ' ',
  ],
  // three letters after it are a name (Elbaz) or the rest of one (Elham)
  [/ [ae]l(?=[bcdfghjkmnpqrstvwxyz][a-z]{2} )/gu, ' {AL|}'],
  [' -', ' '],
];

/** «الرحمن» finds «عبدالرحمن» too: its second part is kept as a word of its own. */
const parts = (): readonly Step[] => [[/ ABDL([^ ]{3,})/gu, ' ABDL$1  $1']];

const latinSounds = (): readonly Step[] => [
  ...each([' amr ', ' amro ', ' amrou ', ' amru '], ' AMRW '),
  // the long a of زياد and سعاد: after another vowel, in the last syllable
  [/ ([^ aeiouy]+)(?:[aeiou]?y|i)a(?=[^aeiouy ]+ )/gu, ' $1YA'],
  [/(?:ou|o|u)a(?=[^aeiouy ]+ )/gu, '{W|}A'],
  // a letter written twice is one, but Mashhour is ش then ه
  ...['c', 'd', 'g', 'k', 's', 't'].map((c): Step => [`${c}hh`, `${c}hH`]),
  [pattern(`([${C}])\\1+`), '$1'],
  // two letters, one sound
  ['kh', 'X'],
  ['gh', 'G'],
  ['tch', 'C'],
  ['sch', 'C'],
  ['sh', '{C|SH}'],
  ['ch', 'C'],
  ['th', '{T|D|S|TH}'],
  ['dh', '{D|Z|DH}'],
  ['zh', '{ZH|Z}'],
  ['ph', 'F'],
  ['dj', 'J'],
  ['ck', 'K'],
  ['ce', 'se'],
  ['ci', 'si'],
  ['cy', 'sy'],
  // how a word begins
  ...['a', 'e', 'i'].map((v): Step => [` ou${v}`, ` w${v}`]),
  ...each([' aa', ' a'], ' A{A|}'),
  ...each([' e', ' i'], ' A{Y|}'),
  ...each([' o', ' u'], ' A{W|}'),
  // how it ends
  ['ea ', '{YE|Y|E} '],
  ['iyah ', 'Yah '],
  ['iya ', 'Ya '],
  ['iah ', 'Yah '],
  ['ia ', 'Ya '],
  // Wahat Alnada: the t of a ة before another word
  ...each(['at ', 'At '], '{AT|T|E} '),
  ...each(['aah ', 'ah ', 'Ah ', 'eh '], '{E|H|AH} '),
  ...each(['aa ', 'a '], 'E '),
  ...each(['iey ', 'iei ', 'iy ', 'ie ', 'ey ', 'ei ', 'ee ', 'ii ', 'i ', 'y '], 'Y '),
  ...each(['ou ', 'oo ', 'ow ', 'uw ', 'o ', 'u '], 'W '),
  ['e ', '{|E} '],
  // between: a vowel may be long (written in Arabic) or short (not written)
  ...each(['aou', 'aoo', 'au', 'ao'], '{A|}W'),
  ...each(['oo', 'uu'], 'W'),
  [/ ([^ Aaeiou]+)ou/gu, ' $1{W|}'],
  ['ou', 'W'],
  ...each(['ee', 'ii', 'ie', 'ei'], 'Y'),
  ['ai', '{A|}Y'],
  ...each(['aa', 'a'], '{A|}'),
  ...each(['e', 'i'], '{Y|}'),
  ...each(['o', 'u'], '{W|}'),
  // one letter, two sounds
  ['v', '{F|W}'],
  ['x', 'KS'],
  ['g', '{G|J}'],
  ['q', '{K|G}'],
];

const latinLetters = (): Letters => [
  ['bp', 'B'],
  ['ck', 'K'],
  ...[...'dfhjlmnrstwyz'].map((c) => [c, c.toUpperCase()] as const),
];

/** From a text to its words, their choices still closed: " Khalid " to " X{A|}L{Y|}D ". */
export const readStages = (): readonly Stage[] => [
  { letters: plainLetters() },
  { steps: clean() },
  'edges',
  { steps: arabic() },
  { letters: arabicLetters() },
  { steps: latin() },
  { steps: parts(), stored: true },
  { steps: latinSounds() },
  { letters: latinLetters() },
];

/** The choices opened, one key for each: " X{A|}LD " to " XALD XLD ". */
export const openStages = (): readonly Stage[] => [
  // six choices a word, 64 keys at most; past them the first way is kept
  { steps: [[/([^ ]*)\{([^ {}|]*)\|([^ {}]*)\}([^ ]*)/gu, '$1$2$4 $1{$3}$4']], times: 6 },
  {
    steps: [
      [/\{[A-Z]\|\}/gu, ''],
      [/\|[^ {}]*/gu, ''],
      ['{', ''],
      ['}', ''],
      [/([B-Z])\1+/gu, '$1'],
      ['  ', ' '],
      ['  ', ' '],
    ],
  },
];
