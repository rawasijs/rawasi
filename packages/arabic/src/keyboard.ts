import { normalizeDigits } from '@rawasi/shared';

/**
 * Each key of an English keyboard and what it types when the keyboard is on Arabic, plain and with
 * Shift: Windows' Arabic (101), the one computers in Saudi Arabia have.
 */
const KEYS =
  "`ذ qض wص eث rق tف yغ uع iه oخ pح [ج ]د aش sس dي fب gل hا jت kن lم ;ك 'ط zئ xء cؤ vر bلا nى mة ,و .ز /ظ " +
  '~\u0651 Q\u064e W\u064b E\u064f R\u064c Tلإ Yإ U‘ I÷ O× P؛ {< }> A\u0650 S\u064d D] F[ Gلأ Hأ ' +
  'J\u0640 K، L/ Z~ X\u0652 C} V{ Bلآ Nآ M’ <, >. ?؟';

const keyboard = () => {
  const keys = KEYS.split(' ').map((key) => [key.charAt(0), key.slice(1)] as const);
  return {
    arabic: new Map(keys),
    // «لا» is one key: two letters are looked for before one.
    english: keys
      .map(([english, arabic]) => [arabic, english] as const)
      .sort(([a], [b]) => b.length - a.length),
  };
};
let made: ReturnType<typeof keyboard> | undefined;

/**
 * What was meant when the keyboard was on the other language: "lpl]" → «محمد», «اثممخ» → `hello`.
 * Text with an Arabic letter becomes English, any other becomes Arabic. For a search that finds
 * nothing: look again with this.
 */
export function swapKeyboard(text: string): string {
  made ??= keyboard();
  if (/[\u0621-\u064a]/.test(text)) {
    let rest = normalizeDigits(text);
    let english = '';
    while (rest) {
      const key = made.english.find(([arabic]) => rest.startsWith(arabic));
      english += key ? key[1] : rest.charAt(0);
      rest = rest.slice(key ? key[0].length : 1);
    }
    return english;
  }
  // Caps Lock changes no Arabic letter: "LPL]" was «محمد» too.
  const keys = /[a-z]/.test(text) ? text : text.toLowerCase();
  return [...keys].map((c) => made!.arabic.get(c) ?? c).join('');
}
