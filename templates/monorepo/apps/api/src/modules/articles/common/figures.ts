/** A number written in an article, or in what it was written from. */
export interface Figure {
  /** As it was written. */
  shown: string;
  value: number;
  /** A small whole number beside no unit: «3 خطوات» counts what is on the page, and claims nothing. */
  counts: boolean;
}

const plain = (text: string): string =>
  text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/[\u064B-\u0652\u0640\u200E\u200F\u2066-\u2069]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();

const words = (list: string) => new Set(plain(list).split(' '));
/** Beside one of these a number says something of the world, however small. */
const UNITS = words(
  'سنة سنوات سنين عام أعوام عاما شهر أشهر شهور شهرا أسبوع أسابيع أسبوعا يوم أيام يوما ساعة ساعات ' +
    'دولار دولارات ريال ريالات جنيه يورو درهم بالمئة بالمائة درجة درجات نقطة نقاط ' +
    'year years month months week weeks day days hour hours dollar dollars riyal riyals pound pounds ' +
    'euro euros percent points usd sar gbp eur cad aud % $ £ €',
);
/** What a number after it measures, with no unit of its own. */
const MEASURES = words('معدل المعدل بمعدل نسبة بنسبة النسبة سعر السعر بسعر $ £ €');
const TIMES: Record<string, number> = Object.fromEntries([
  ...['مئة', 'مائة', 'hundred'].map((w) => [plain(w), 100] as const),
  ...['ألف', 'آلاف', 'ألفا', 'thousand', 'k'].map((w) => [plain(w), 1e3] as const),
  ...['مليون', 'ملايين', 'million'].map((w) => [plain(w), 1e6] as const),
]);
/** Numbers in words, from three (one and two are in the grammar). */
const SPELT: Record<string, number> = Object.fromEntries(
  (
    [
      [3, 'ثلاث ثلاثة three'],
      [4, 'أربع أربعة four'],
      [5, 'خمس خمسة five'],
      [6, 'ست ستة six'],
      [7, 'سبع سبعة seven'],
      [8, 'ثمان ثمانية ثماني eight'],
      [9, 'تسع تسعة nine'],
      [10, 'عشر عشرة ten'],
      [20, 'عشرون عشرين twenty'],
      [30, 'ثلاثون ثلاثين thirty'],
      [40, 'أربعون أربعين forty'],
      [50, 'خمسون خمسين fifty'],
      [60, 'ستون ستين sixty'],
      [70, 'سبعون سبعين seventy'],
      [80, 'ثمانون ثمانين eighty'],
      [90, 'تسعون تسعين ninety'],
    ] as const
  ).flatMap(([n, list]) =>
    plain(list)
      .split(' ')
      .map((w) => [w, n] as const),
  ),
);

// A code («B2», «MP4») is no number; a number is digits with their marks; the rest are words.
const PIECES = /[a-z]+\d[a-z\d]*|\d+(?:[.,٬٫]\d+)*|\p{L}+|[%$£€–-]/gu;
const DIGITS = /^\d/;

/** The number digits say: «20,000», «6.5», «6,5»; null when they say none («1.2.3»). */
function valueOf(digits: string): number | null {
  const whole = /^\d{1,3}([,٬]\d{3})+(\.\d+)?$/.test(digits)
    ? digits.replace(/[,٬]/g, '')
    : digits.replace(/[٫,]/, '.');
  const n = Number(whole);
  return Number.isNaN(n) ? null : n;
}

/** Every number in a text, in digits or in words, «20 ألف» as twenty thousand. */
export function figuresIn(text: string): Figure[] {
  const pieces = plain(text).match(PIECES) ?? [];
  return pieces.flatMap((piece, i): Figure[] => {
    const digits = DIGITS.test(piece);
    // «وثلاث», «بخمسة»: the word with what is joined to it taken off.
    const spelt = SPELT[piece] ?? SPELT[piece.replace(/^[وبل]/u, '')];
    const said = digits ? valueOf(piece) : (spelt ?? null);
    if (said === null) return [];
    let next = i + 1;
    // «15-20 ألف»: both ends are thousands.
    if (/^[–-]$/.test(pieces[next] ?? '') && DIGITS.test(pieces[next + 1] ?? '')) next += 2;
    const times = TIMES[pieces[next] ?? ''];
    const after = pieces.slice(next, next + (times ? 3 : 2));
    const before = pieces.slice(Math.max(0, i - 2), i);
    const measured =
      times !== undefined || after.some((p) => UNITS.has(p)) || before.some((p) => MEASURES.has(p));
    // A word alone («عشر نصائح») counts; only one that measures is a figure.
    if (!digits && !measured) return [];
    return [
      {
        shown: times ? `${piece} ${pieces[next]!}` : piece,
        value: said * (times ?? 1),
        counts: !measured && Number.isInteger(said) && said <= 10,
      },
    ];
  });
}

/** The article's numbers that nothing it was written from says, each once. */
export function unknownFigures(article: string, facts: string): string[] {
  const known = new Set(figuresIn(facts).map((f) => f.value));
  // «15.000» is fifteen thousand to whoever writes it so.
  for (const [, a, b] of plain(facts).matchAll(/(?<![\d.,])(\d{1,3})\.(\d{3})(?![\d.,])/g))
    known.add(Number(`${a}${b}`));
  return [
    ...new Set(
      figuresIn(article)
        .filter((f) => !f.counts && !known.has(f.value))
        .map((f) => f.shown),
    ),
  ];
}
