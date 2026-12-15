import { describe, expect, it } from 'vitest';
import { hashPassword, MAX_PASSWORD_LENGTH, needsRehash, verifyPassword } from '../passwords';

describe('passwords', () => {
  it('hashes with a fresh salt and verifies', async () => {
    const a = await hashPassword('كلمة سر 123');
    const b = await hashPassword('كلمة سر 123');
    expect(a).toMatch(/^scrypt\$15\$8\$1\$/);
    expect(a).not.toBe(b);
    expect(await verifyPassword('كلمة سر 123', a)).toBe(true);
    expect(await verifyPassword('كلمة سر 124', a)).toBe(false);
  });

  it('treats a malformed or foreign hash as no match', async () => {
    expect(await verifyPassword('x', '$2b$10$abcdefghijklmnopqrstuv')).toBe(false);
    expect(await verifyPassword('x', 'scrypt$99$8$1$AA==$AA==')).toBe(false);
    expect(
      await verifyPassword('x'.repeat(MAX_PASSWORD_LENGTH + 1), 'scrypt$15$8$1$AA==$AA=='),
    ).toBe(false);
  });

  it('refuses empty and overlong passwords', async () => {
    await expect(hashPassword('')).rejects.toThrow(RangeError);
    await expect(hashPassword('x'.repeat(MAX_PASSWORD_LENGTH + 1))).rejects.toThrow(RangeError);
  });

  it('asks for a rehash of an older, cheaper or foreign hash', async () => {
    const old = 'scrypt$14$8$1$' + Buffer.alloc(16).toString('base64') + '$';
    expect(needsRehash(old + 'AA==')).toBe(true);
    expect(needsRehash(await hashPassword('p'))).toBe(false);
    expect(needsRehash('$2b$10$x')).toBe(true);
  });
});
