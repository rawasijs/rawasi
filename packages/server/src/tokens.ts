import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';

const BASE62 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

/**
 * A secret for a program to hold (API key, refresh token, invite link): `<prefix>_<random>`.
 * Store only `hashToken(token)`; show the token once. The prefix tells a leaked key's origin
 * at a glance and lets secret scanners find it.
 */
export function generateToken(prefix: string, length = 40): string {
  if (!/^[a-z][a-z0-9]{1,15}$/.test(prefix)) throw new Error(`Bad token prefix: ${prefix}`);
  // Bytes 248..255 are dropped so every character is equally likely (248 = 4 × 62).
  let out = '';
  while (out.length < length) {
    for (const b of randomBytes(length * 2)) {
      if (b < 248 && out.length < length) out += BASE62[b % 62];
    }
  }
  return `${prefix}_${out}`;
}

/** SHA-256 hex: what the database keeps. Tokens are high-entropy, so no salt or bcrypt is needed. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** `acme_ab…wxyz`: enough to recognize a key in a list, never enough to use it. */
export function tokenPreview(token: string): string {
  const [prefix, secret = ''] = token.split('_', 2);
  return `${prefix}_${secret.slice(0, 2)}…${secret.slice(-4)}`;
}

/** Compares two strings in constant time (signatures, hashes). */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** A numeric one-time code (SMS, email), uniformly random. */
export function randomDigits(length = 6): string {
  let out = '';
  for (let i = 0; i < length; i++) out += String(randomInt(10));
  return out;
}
