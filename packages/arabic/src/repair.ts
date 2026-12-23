/*
 * Arabic that was saved in one encoding and read in another. The bytes are still there, so the
 * text can be brought back: write it as the encoding it was wrongly read in, then read those bytes
 * as what they are.
 */

/** The characters of bytes 0x80 to 0xFF. What windows-1252 leaves empty is read as a control. */
const WINDOWS_1252 =
  '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ' +
  '\u00a0¡¢£¤¥¦§¨©ª«¬\u00ad®¯°±²³´µ¶·¸¹º»¼½¾¿' +
  'ÀÁÂÃÄÅÆÇÈÉÊËÌÍÎÏÐÑÒÓÔÕÖ×ØÙÚÛÜÝÞß' +
  'àáâãäåæçèéêëìíîïðñòóôõö÷øùúûüýþÿ';
const WINDOWS_1256 =
  '€پ‚ƒ„…†‡ˆ‰ٹ‹Œچژڈگ‘’“”•–—ک™ڑ›œ\u200c\u200dں' +
  '\u00a0،¢£¤¥¦§¨©ھ«¬\u00ad®¯°±²³´µ¶·¸¹؛»¼½¾؟' +
  'ہءآأؤإئابةتثجحخدذرزسشصض×طظعغـفق' +
  'كàلâمنهوçèéêëىيîï\u064b\u064c\u064d\u064eô\u064f\u0650÷\u0651ù\u0652ûü\u200e\u200fے';
/** What Excel on a Mac reads a CSV file as. */
const MAC_ROMAN =
  'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü†°¢£§•¶ß®©™´¨≠ÆØ∞±≤≥¥µ∂∑∏π∫ªºΩæø¿¡¬√ƒ≈∆«»…\u00a0ÀÃÕŒœ–—“”‘’÷◊ÿŸ⁄€‹›ﬁﬂ‡·‚„‰ÂÊÁËÈÍÎÏÌÓÔ\uf8ffÒÚÛÙıˆ˜¯˘˙˚¸˝˛ˇ';

type Bytes = ReadonlyMap<string, number>;
const bytesOf = (table: string): Bytes => new Map([...table].map((c, i) => [c, 0x80 + i]));
const BYTES_1252 = /* @__PURE__ */ bytesOf(WINDOWS_1252);
const BYTES_1256 = /* @__PURE__ */ bytesOf(WINDOWS_1256);
const BYTES_MAC = /* @__PURE__ */ bytesOf(MAC_ROMAN);

/** The bytes of a text in an encoding, or `null` when it has a character the encoding lacks. */
function encode(text: string, table: Bytes): number[] | null {
  const bytes: number[] = [];
  for (const c of text) {
    const code = c.charCodeAt(0);
    // ISO-8859-1 has controls where windows-1252 has letters: they are their own bytes.
    const byte = code < 0x80 ? code : (table.get(c) ?? (code < 0xa0 ? code : undefined));
    if (byte === undefined) return null;
    bytes.push(byte);
  }
  return bytes;
}

/** Bytes read as UTF-8, or `null` when they are not. (No TextDecoder: a phone may have none.) */
function utf8(bytes: readonly number[]): string | null {
  try {
    return decodeURIComponent(bytes.map((b) => `%${b.toString(16).padStart(2, '0')}`).join(''));
  } catch {
    return null;
  }
}

const count = (text: string, letters: RegExp) => text.match(letters)?.length ?? 0;
const ARABIC = /[\u0621-\u063a\u0641-\u064a]/gu;

/** UTF-8 read as another encoding: «Ù…Ø­Ù…Ø¯», «ظ…ط­ظ…ط¯», «ŸÖÿ≠ŸÖÿØ». */
function fromUtf8(text: string, rounds = 3): string | null {
  for (const table of [BYTES_1252, BYTES_1256, BYTES_MAC]) {
    const bytes = encode(text, table);
    const read = bytes && utf8(bytes);
    if (!read || read === text) continue;
    // Broken twice: what comes out is broken text, not Arabic yet.
    const before = count(read, ARABIC) > 1 ? read : rounds > 1 && restore(read, rounds - 1);
    if (before) return before;
  }
  return null;
}

/** windows-1256 read as windows-1252: «ãÍãÏ», «ÇáÓáÇã Úáíßã». */
function from1256(text: string): string | null {
  // French and Turkish have a letter or two of these in a word; here nearly every letter is one.
  const words = text.split(/\s+/).filter((word) => /[À-ÿ]/.test(word));
  const high = count(words.join(''), /[À-ÿ]/gu);
  if (high < 3 || high < count(words.join(''), /\p{L}/gu) * 0.8) return null;
  const arabic = encode(text, BYTES_1252)
    ?.map((byte) => (byte < 0x80 ? String.fromCharCode(byte) : WINDOWS_1256.charAt(byte - 0x80)))
    .join('');
  if (!arabic || count(arabic, ARABIC) < 3) return null;
  return count(arabic, /[\u0621-\u0652]/gu) >= high * 0.9 ? arabic : null;
}

/** An Ø or an Ù with what it goes with, and one that lost it. */
const PAIR = /[ØÙ](?![ØÙÚÛ\ufffd])[\u0080-\uffff]/gu;
const LOST = /([ØÙ])(?:[?\ufffd]|(?=$|[ØÙÚÛ]|[^\u0080-\uffff]))/gu;

/**
 * Two bytes are often dropped on the way: 0x81, which windows-1252 does not have (Ù and nothing is
 * ف), and 0xAD, a hyphen no one sees (Ø and nothing is ح). Put back when most of the letters around
 * are whole: "Ø16" is a steel bar.
 */
function withLost(text: string): string | null {
  const lost = count(text, LOST);
  if (!lost || count(text, PAIR) < lost) return null;
  return text.replace(LOST, (_, lead: string) => (lead === 'Ù' ? 'Ù\u0081' : 'Ø\u00ad'));
}

function restore(text: string, rounds = 3): string | null {
  if (!/[\u0080-\uffff]/.test(text)) return null;
  const whole = withLost(text);
  return fromUtf8(text, rounds) ?? (whole && fromUtf8(whole, rounds)) ?? from1256(text);
}

function once(text: string): string | null {
  const all = restore(text);
  if (all) return all;
  // Good text beside broken text: word by word (none of these encodings changes a space).
  let repaired = false;
  const words = text.split(/([ \t\r\n]+)/).map((word) => {
    const read = restore(word);
    if (read) repaired = true;
    return read ?? word;
  });
  return repaired ? words.join('') : null;
}

/**
 * Arabic made unreadable by the wrong encoding, brought back: «Ù…Ø­Ù…Ø¯», «ظ…ط­ظ…ط¯», «ãÍãÏ» and
 * «ŸÖÿ≠ŸÖÿØ» → «محمد», also when it was broken twice. Text that is not broken comes back as it was,
 * so it can run over a whole file or an old table. «؟؟؟؟» and "????" lost their letters for good.
 */
export function repairText(text: string): string {
  let current = text;
  for (let i = 0; i < 3; i++) {
    const next = once(current);
    if (next === null || next === current) break;
    current = next;
  }
  return current;
}
