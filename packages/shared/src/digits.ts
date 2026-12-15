const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';

/** Arabic-Indic and Persian digits → Latin. Everything else is left as it is. */
export function normalizeDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (d) => {
    const a = ARABIC_INDIC.indexOf(d);
    return String(a >= 0 ? a : PERSIAN.indexOf(d));
  });
}

/** How a reader likes numbers written: Latin (2,370) or Arabic-Indic (٢٬٣٧٠). */
export const DIGIT_STYLES = ['latin', 'arabic'] as const;
export type DigitStyle = (typeof DIGIT_STYLES)[number];

/**
 * Latin → Arabic-Indic, for display only: each run of digits with its separators
 * (2,370.00 → ٢٬٣٧٠٫٠٠). Text without digits is left as it is. Codes, plates and part numbers
 * never come through here.
 */
export function toArabicIndicDigits(input: string): string {
  return input.replace(/\d(?:[\d,.]*\d)?/g, (run) =>
    run.replace(/[\d,.]/g, (c) =>
      c === ',' ? '٬' : c === '.' ? '٫' : (ARABIC_INDIC[Number(c)] ?? c),
    ),
  );
}
