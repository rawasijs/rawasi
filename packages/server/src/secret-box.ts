import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const VERSION = 'v1';
const IV_BYTES = 12;
const KEY_BYTES = 32;

export interface SecretBoxOptions {
  /** Key id → 32-byte key in base64. Keep old keys here until every value is re-sealed. */
  keys: Readonly<Record<string, string>>;
  /** The key new values are sealed with. */
  currentKeyId: string;
}

/**
 * Encrypts secrets at rest (provider keys, TOTP secrets, webhook secrets) with AES-256-GCM.
 * Each value records the key id it was sealed with, so keys rotate: add the new key, make it
 * current, re-seal at leisure, then drop the old one.
 *
 * Output: `v1.<keyId>.<iv>.<tag>.<ciphertext>` (base64url). `context` binds a value to where it
 * belongs (e.g. `webhook:<id>`), so a sealed value copied to another row fails to open.
 */
export class SecretBox {
  private readonly keys = new Map<string, Buffer>();

  constructor(private readonly options: SecretBoxOptions) {
    for (const [id, b64] of Object.entries(options.keys)) {
      if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error(`SecretBox: bad key id "${id}"`);
      const key = Buffer.from(b64, 'base64');
      if (key.length !== KEY_BYTES) throw new Error(`SecretBox: key "${id}" must be 32 bytes`);
      this.keys.set(id, key);
    }
    if (!this.keys.has(options.currentKeyId)) {
      throw new Error(`SecretBox: current key "${options.currentKeyId}" is not in keys`);
    }
  }

  /** A new random key, base64, for the environment. */
  static generateKey(): string {
    return randomBytes(KEY_BYTES).toString('base64');
  }

  seal(plaintext: string, context = ''): string {
    const id = this.options.currentKeyId;
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.keys.get(id)!, iv);
    cipher.setAAD(Buffer.from(context));
    const ct = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    return [VERSION, id, iv, cipher.getAuthTag(), ct]
      .map((p) => (typeof p === 'string' ? p : p.toString('base64url')))
      .join('.');
  }

  open(sealed: string, context = ''): string {
    const [version, id, iv, tag, ct] = sealed.split('.');
    if (version !== VERSION || !id || !iv || !tag || ct === undefined) {
      throw new Error('SecretBox: not a sealed value');
    }
    const key = this.keys.get(id);
    if (!key) throw new Error(`SecretBox: unknown key "${id}"`);
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'), {
      // Whole tags only: Node would take one cut to 4 bytes, which can be guessed.
      authTagLength: 16,
    });
    decipher.setAAD(Buffer.from(context));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(ct, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  /** The key id a value was sealed with: re-seal those not on the current key. */
  keyIdOf(sealed: string): string | null {
    const [version, id] = sealed.split('.');
    return version === VERSION && id ? id : null;
  }

  needsReseal(sealed: string): boolean {
    return this.keyIdOf(sealed) !== this.options.currentKeyId;
  }
}
