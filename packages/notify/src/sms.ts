/** GSM 03.38's basic characters (one unit each) and its extension (two: escape and the character). */
const GSM7_BASIC = new Set(
  '@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&\'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà',
);
const GSM7_EXTENDED = new Set('\f^{}\\[~]|€');

export interface SmsLength {
  /** `gsm7` for Latin text the network carries as is; `ucs2` once one character is outside it (any Arabic). */
  encoding: 'gsm7' | 'ucs2';
  /** Characters as the network counts them (an extension character is two; an emoji two). */
  units: number;
  /** Messages the provider bills: 160 or 70 fit in one; longer ones are sent in parts of 153 or 67. */
  segments: number;
}

/**
 * How long an SMS is on the network, and how many messages it costs: Arabic is UCS-2, so 70
 * characters fit in one and a longer text goes in parts of 67 («رمز التحقق» and a short line
 * already make one; a paragraph makes three). Empty text is one message.
 */
export function smsLength(text: string): SmsLength {
  let gsm = 0;
  let isGsm = true;
  for (const c of text) {
    if (GSM7_BASIC.has(c)) gsm += 1;
    else if (GSM7_EXTENDED.has(c)) gsm += 2;
    else {
      isGsm = false;
      break;
    }
  }
  if (isGsm)
    return { encoding: 'gsm7', units: gsm, segments: gsm <= 160 ? 1 : Math.ceil(gsm / 153) };
  const units = text.length; // UTF-16 code units: what UCS-2 (UTF-16) carries
  return { encoding: 'ucs2', units, segments: units <= 70 ? 1 : Math.ceil(units / 67) };
}
