import { toDecimalString, type Halalas } from './money';

/** The five fields ZATCA's phase-1 QR carries for a simplified tax invoice. */
export interface ZatcaQrInput {
  sellerName: string;
  /** The 15-digit VAT registration number. */
  vatNumber: string;
  /** When the invoice was issued (ISO 8601). */
  timestamp: Date | string;
  /** Invoice total including VAT, in halalas. */
  totalWithVat: Halalas;
  /** VAT total, in halalas. */
  vatTotal: Halalas;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** UTF-8 bytes of a string (no TextEncoder: this module runs on every platform the package targets). */
function utf8(text: string): number[] {
  const out: number[] = [];
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else
      out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return out;
}

function base64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a = 0, b = 0, c = 0] = [bytes[i], bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!;
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63]! : '=';
    out += i + 2 < bytes.length ? B64[n & 63]! : '=';
  }
  return out;
}

/**
 * The QR payload of a simplified tax invoice: tags 1–5 (seller, VAT number, time, total, VAT)
 * as TLV in UTF-8, base64-encoded. Put the string in a QR code as it is. (Phase-2 integration
 * adds signed tags and is done by the e-invoicing provider, not here.)
 */
export function zatcaQr(input: ZatcaQrInput): string {
  if (!/^3\d{13}3$/.test(input.vatNumber))
    throw new Error('VAT number must be 15 digits, starting and ending with 3');
  const time = typeof input.timestamp === 'string' ? new Date(input.timestamp) : input.timestamp;
  if (Number.isNaN(time.getTime())) throw new Error('Invalid invoice timestamp');
  const values = [
    input.sellerName,
    input.vatNumber,
    time.toISOString().replace(/\.\d{3}Z$/, 'Z'),
    toDecimalString(input.totalWithVat),
    toDecimalString(input.vatTotal),
  ];
  const parts: number[] = [];
  values.forEach((v, i) => {
    const bytes = utf8(v);
    if (bytes.length > 255) throw new Error(`QR field ${i + 1} is too long`);
    parts.push(i + 1, bytes.length, ...bytes);
  });
  return base64(new Uint8Array(parts));
}
