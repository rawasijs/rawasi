import { createHmac, randomBytes } from 'node:crypto';
import { safeEqual } from './tokens';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32.indexOf(ch);
    if (idx < 0) throw new Error('Invalid base32');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export interface TotpOptions {
  /** Seconds per step (default 30). */
  step?: number;
  /** Code length (default 6). */
  digits?: number;
  algorithm?: 'sha1' | 'sha256' | 'sha512';
}

/** A new secret (20 random bytes, base32) for an authenticator app. Seal it before storing. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function totpStep(now: Date, step = 30): number {
  return Math.floor(now.getTime() / 1000 / step);
}

/** The RFC 6238 code for a step. */
export function totpCodeAt(secret: string, stepNumber: number, options: TotpOptions = {}): string {
  const digits = options.digits ?? 6;
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(stepNumber));
  const mac = createHmac(options.algorithm ?? 'sha1', base32Decode(secret))
    .update(counter)
    .digest();
  const offset = mac[mac.length - 1]! & 0xf;
  const bin = (mac.readUInt32BE(offset) & 0x7fffffff) % 10 ** digits;
  return String(bin).padStart(digits, '0');
}

export function totpCode(secret: string, now: Date, options: TotpOptions = {}): string {
  return totpCodeAt(secret, totpStep(now, options.step), options);
}

export interface VerifyTotpOptions extends TotpOptions {
  /** Steps accepted either side of now, for clock drift (default 1). */
  window?: number;
  /** The last step accepted for this user: a code is never accepted twice. */
  lastUsedStep?: number | null;
}

/**
 * Checks a code. Returns the matched step (store it as `lastUsedStep`) or null. A code from a
 * step at or before `lastUsedStep` is refused, so a seen code cannot be replayed.
 */
export function verifyTotp(
  secret: string,
  code: string,
  now: Date,
  options: VerifyTotpOptions = {},
): number | null {
  const digits = options.digits ?? 6;
  const clean = code.replace(/\s/g, '');
  if (!new RegExp(`^\\d{${digits}}$`).test(clean)) return null;
  const current = totpStep(now, options.step);
  const window = options.window ?? 1;
  for (let s = current - window; s <= current + window; s++) {
    const last = options.lastUsedStep;
    if (last !== undefined && last !== null && s <= last) continue;
    if (safeEqual(totpCodeAt(secret, s, options), clean)) return s;
  }
  return null;
}

/** The `otpauth://` link an authenticator app reads from a QR code. */
export function otpauthUrl(secret: string, account: string, issuer: string): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30',
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
