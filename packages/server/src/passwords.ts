import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from 'node:crypto';

const scrypt = (password: string, salt: Buffer, keylen: number, options: ScryptOptions) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCb(password, salt, keylen, options, (err, key) => (err ? reject(err) : resolve(key))),
  );

/** Cost: 2^15 × 8 × 128 bytes = 32 MiB per hash, about 50–100 ms. Raised over time, never lowered. */
export const PASSWORD_HASH_PARAMS = { log2N: 15, r: 8, p: 1 } as const;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;
/** Passwords longer than this are refused (hashing an unbounded input is a denial of service). */
export const MAX_PASSWORD_LENGTH = 256;

const options = (log2N: number, r: number, p: number): ScryptOptions => ({
  N: 2 ** log2N,
  r,
  p,
  maxmem: 2 * 128 * 2 ** log2N * r + 1024 * 1024,
});

/**
 * A password hash to store: `scrypt$15$8$1$<salt>$<hash>` (base64), from Node's own scrypt, so
 * no native module. The parameters travel with the hash, so raising the cost later still
 * verifies old hashes (`needsRehash` says when to re-save one at the next sign-in).
 */
export async function hashPassword(password: string): Promise<string> {
  if (password.length === 0 || password.length > MAX_PASSWORD_LENGTH)
    throw new RangeError(`A password must be 1–${MAX_PASSWORD_LENGTH} characters`);
  const { log2N, r, p } = PASSWORD_HASH_PARAMS;
  const salt = randomBytes(SALT_LENGTH);
  const key = await scrypt(password.normalize('NFKC'), salt, KEY_LENGTH, options(log2N, r, p));
  return ['scrypt', log2N, r, p, salt.toString('base64'), key.toString('base64')].join('$');
}

function parse(stored: string) {
  const m = /^scrypt\$(\d{1,2})\$(\d{1,2})\$(\d{1,2})\$([A-Za-z0-9+/=]+)\$([A-Za-z0-9+/=]+)$/.exec(
    stored,
  );
  if (!m) return null;
  const [log2N, r, p] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (log2N < 10 || log2N > 20 || r < 1 || r > 32 || p < 1 || p > 16) return null;
  return { log2N, r, p, salt: Buffer.from(m[4]!, 'base64'), key: Buffer.from(m[5]!, 'base64') };
}

/** True when the password matches the stored hash. Compares in constant time; a malformed hash is false. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const h = parse(stored);
  if (!h || password.length > MAX_PASSWORD_LENGTH || h.key.length === 0) return false;
  const key = await scrypt(
    password.normalize('NFKC'),
    h.salt,
    h.key.length,
    options(h.log2N, h.r, h.p),
  );
  return timingSafeEqual(key, h.key);
}

/** True when a hash was made with a lower cost than today's: hash the password again after it verifies. */
export function needsRehash(stored: string): boolean {
  const h = parse(stored);
  const now = PASSWORD_HASH_PARAMS;
  return !h || h.log2N < now.log2N || h.r < now.r || h.p < now.p;
}
