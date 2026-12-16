import type { Locale } from './locale';

/** The forms an Arabic counted noun takes after a number. */
interface ArabicNoun {
  /** After 1, 100s and 1000s: «ريال», «ألف». */
  one: string;
  /** Two: «ريالان», «ألفان». */
  two: string;
  /** Two, directly before another noun: «ألفا ريال». */
  twoBefore: string;
  /** After 3–10: «ريالات», «آلاف». */
  few: string;
  /** After 11–99: «ريالًا», «ألفًا». */
  many: string;
  /** Whether the noun is feminine, which sets the number words' gender. */
  feminine: boolean;
  /** 101 and 102 of a scale repeat it after the hundreds («مائة ألف وألف»); of money, not. */
  scale: boolean;
}

const noun = (forms: Omit<ArabicNoun, 'twoBefore' | 'scale'>, scale = false): ArabicNoun => ({
  ...forms,
  twoBefore: forms.two.replace(/ن(?= |$)/, ''),
  scale,
});

const RIYAL = noun({
  one: 'ريال سعودي',
  two: 'ريالان سعوديان',
  few: 'ريالات سعودية',
  many: 'ريالًا سعوديًا',
  feminine: false,
});
// After riyals the halalas need no «سعودية»: «…ريالًا سعوديًا، وخمسون هللةً».
const HALALA = noun({ one: 'هللة', two: 'هللتان', few: 'هللات', many: 'هللةً', feminine: true });
const HALALA_ALONE = noun({
  one: 'هللة سعودية',
  two: 'هللتان سعوديتان',
  few: 'هللات سعودية',
  many: 'هللةً سعوديةً',
  feminine: true,
});

/** Thousands, millions, billions, trillions: masculine, and repeated after 101 and 102. */
const SCALES: readonly ArabicNoun[] = [
  { one: 'ألف', two: 'ألفان', few: 'آلاف', many: 'ألفًا' },
  { one: 'مليون', two: 'مليونان', few: 'ملايين', many: 'مليونًا' },
  { one: 'مليار', two: 'ملياران', few: 'مليارات', many: 'مليارًا' },
  { one: 'تريليون', two: 'تريليونان', few: 'تريليونات', many: 'تريليونًا' },
].map((forms) => noun({ ...forms, feminine: false }, true));

// 3–10 take the opposite gender to the noun; 1 and 2 agree with it.
const FEW = {
  masculine: ['ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'],
  feminine: ['ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع', 'عشر'],
};
const TEENS = {
  masculine: ['أحد', 'اثنا', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'],
  feminine: ['إحدى', 'اثنتا', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثماني', 'تسع'],
};
const UNITS_WITH_TENS = {
  masculine: ['واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة'],
  feminine: ['إحدى', 'اثنتان', 'ثلاث', 'أربع', 'خمس', 'ست', 'سبع', 'ثمان', 'تسع'],
};
const TENS = ['عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const HUNDREDS = [
  'مائة',
  'مائتان',
  'ثلاثمائة',
  'أربعمائة',
  'خمسمائة',
  'ستمائة',
  'سبعمائة',
  'ثمانمائة',
  'تسعمائة',
];

const at = (list: readonly string[], index: number): string => list[index] ?? '';

/** The number words for 3–99, in the gender a noun of that gender needs. */
function numberWords(n: number, feminine: boolean): string {
  const gender = feminine ? 'feminine' : 'masculine';
  if (n <= 10) return at(FEW[gender], n - 3);
  if (n < 20) return `${at(TEENS[gender], n - 11)} ${feminine ? 'عشرة' : 'عشر'}`;
  const tens = at(TENS, Math.floor(n / 10) - 2);
  const units = n % 10;
  return units === 0 ? tens : `${at(UNITS_WITH_TENS[gender], units - 1)} و${tens}`;
}

/** The hundreds before a noun: «مائتا ألف». */
const hundredsBefore = (h: number): string => (h === 2 ? 'مائتا' : at(HUNDREDS, h - 1));

/**
 * `count` (1–999) of a noun. `beforeNoun`: another noun follows it directly («ألفا ريال»,
 * «أحد عشر ألف ريال»), which puts a dual or an accusative in construct.
 */
function counted(count: number, of: ArabicNoun, beforeNoun: boolean): string {
  const hundreds = Math.floor(count / 100);
  const rest = count % 100;
  if (rest === 0) return `${hundredsBefore(hundreds)} ${of.one}`;
  let tail: string;
  if (rest === 1) tail = of.one;
  else if (rest === 2) tail = beforeNoun ? of.twoBefore : of.two;
  else if (rest <= 10) tail = `${numberWords(rest, of.feminine)} ${of.few}`;
  else tail = `${numberWords(rest, of.feminine)} ${beforeNoun ? of.one : of.many}`;
  if (hundreds === 0) return tail;
  if (rest <= 2 && of.scale) return `${hundredsBefore(hundreds)} ${of.one} و${tail}`;
  return `${at(HUNDREDS, hundreds - 1)} و${tail}`;
}

function arabicRiyals(riyals: number): string {
  if (riyals === 0) return `صفر ${RIYAL.one}`;
  const groups: number[] = [];
  for (let rest = riyals; rest > 0; rest = Math.floor(rest / 1000)) groups.push(rest % 1000);
  const lowest = groups.findIndex((count) => count > 0);
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 1; i--) {
    const count = groups[i] ?? 0;
    const scale = SCALES[i - 1];
    if (count > 0 && scale) parts.push(counted(count, scale, i === lowest));
  }
  const units = groups[0] ?? 0;
  if (units > 0) parts.push(counted(units, RIYAL, false));
  const words = parts.join(' و');
  return units > 0 ? words : `${words} ${RIYAL.one}`;
}

function arabic(riyals: number, halalas: number): string {
  if (halalas === 0) return arabicRiyals(riyals);
  if (riyals === 0) return counted(halalas, HALALA_ALONE, false);
  return `${arabicRiyals(riyals)}، و${counted(halalas, HALALA, false)}`;
}

const EN_SMALL = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const EN_TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_SCALES = ['thousand', 'million', 'billion', 'trillion'];

function englishUnder1000(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const restWords =
    rest < 20
      ? at(EN_SMALL, rest)
      : `${at(EN_TENS, Math.floor(rest / 10) - 2)}${rest % 10 ? `-${at(EN_SMALL, rest % 10)}` : ''}`;
  if (hundreds === 0) return restWords;
  return `${at(EN_SMALL, hundreds)} hundred${rest ? ` ${restWords}` : ''}`;
}

function englishNumber(n: number): string {
  if (n === 0) return 'zero';
  const parts: string[] = [];
  let i = 0;
  for (let rest = n; rest > 0; rest = Math.floor(rest / 1000), i++) {
    const count = rest % 1000;
    if (count > 0)
      parts.unshift(
        i === 0 ? englishUnder1000(count) : `${englishUnder1000(count)} ${at(EN_SCALES, i - 1)}`,
      );
  }
  return parts.join(' ');
}

function english(riyals: number, halalas: number): string {
  const riyalWords = `${englishNumber(riyals)} Saudi ${riyals === 1 ? 'riyal' : 'riyals'}`;
  if (halalas === 0) return riyalWords;
  const halalaWords = `${englishNumber(halalas)} ${halalas === 1 ? 'halala' : 'halalas'}`;
  return riyals === 0 ? halalaWords : `${riyalWords} and ${halalaWords}`;
}

/**
 * An amount in halalas, in words, as invoices, receipts and contracts write it:
 * `125025` → «ألف ومائتان وخمسون ريالًا سعوديًا، وخمس وعشرون هللةً» or
 * "one thousand two hundred fifty Saudi riyals and twenty-five halalas". The Arabic keeps the
 * number–noun rules: the gender of 3–10, the dual, the plural after 3–10, the accusative after
 * 11–99, «مائة وريال», «ألفا ريال». Add the frame the document needs:
 * `فقط ${amountInWords(total)} لا غير`. Throws on a negative or fractional amount.
 */
export function amountInWords(halalas: number, locale: Locale = 'ar'): string {
  if (!Number.isSafeInteger(halalas) || halalas < 0) {
    throw new RangeError(`amountInWords takes a whole, non-negative number of halalas: ${halalas}`);
  }
  const riyals = Math.floor(halalas / 100);
  const rest = halalas % 100;
  return locale === 'ar' ? arabic(riyals, rest) : english(riyals, rest);
}
