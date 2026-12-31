import { describe, expect, it } from 'vitest';
import { assertSafeUrl, isPrivateAddress, UrlNotAllowedError } from '../safe-url';
import { SecretBox } from '../secret-box';
import { addressKey } from '../visitor';
import { generateToken, hashToken, randomDigits, safeEqual, tokenPreview } from '../tokens';
import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  otpauthUrl,
  totpCode,
  totpCodeAt,
  verifyTotp,
} from '../totp';
import {
  detectAllowedType,
  IMAGE_TYPES,
  imageSize,
  looksLikeText,
  sniffFileType,
} from '../file-type';

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1',
    '10.1.2.3',
    '172.20.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '::1',
    '::',
    'fe80::1',
    'fd00::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '64:ff9b::a9fe:a9fe',
    '2002:7f00:1::1',
    '2001:0:4136:e378:8000:63bf:3fff:fdd2',
    'fec0::1',
    'not-an-ip',
  ])('blocks %s', (ip) => {
    expect(isPrivateAddress(ip)).toBe(true);
  });
  it.each(['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111', '::ffff:8.8.8.8'])('allows %s', (ip) => {
    expect(isPrivateAddress(ip)).toBe(false);
  });
});

describe('assertSafeUrl', () => {
  const resolve = (map: Record<string, string[]>) => (host: string) =>
    map[host] ? Promise.resolve(map[host]) : Promise.reject(new Error('ENOTFOUND'));

  it('accepts a public https address', async () => {
    const url = await assertSafeUrl('https://hooks.example.com/in', {
      resolve: resolve({ 'hooks.example.com': ['93.184.216.34'] }),
    });
    expect(url.hostname).toBe('hooks.example.com');
  });
  it.each([
    ['http://hooks.example.com', 'protocol'],
    ['https://user:pw@hooks.example.com', 'credentials'],
    ['https://localhost/x', 'private'],
    ['https://169.254.169.254/latest', 'private'],
    ['https://[::1]/', 'private'],
    ['https://rebind.example.com', 'private'],
    ['https://nowhere.example.com', 'dns'],
    ['not a url', 'invalid'],
  ])('refuses %s (%s)', async (url, reason) => {
    await expect(
      assertSafeUrl(url, {
        resolve: resolve({ 'rebind.example.com': ['93.184.216.34', '10.0.0.5'] }),
      }),
    ).rejects.toMatchObject({ reason });
  });
  it('can allow http and private addresses in development', async () => {
    await expect(
      assertSafeUrl('http://localhost:3000', { allowHttp: true, allowPrivate: true }),
    ).resolves.toBeInstanceOf(URL);
  });
  it('limits ports when asked', async () => {
    await expect(
      assertSafeUrl('https://1.1.1.1:8443', { allowedPorts: [443] }),
    ).rejects.toBeInstanceOf(UrlNotAllowedError);
  });
});

describe('SecretBox', () => {
  const k1 = SecretBox.generateKey();
  const k2 = SecretBox.generateKey();
  it('seals and opens', () => {
    const box = new SecretBox({ keys: { k1 }, currentKeyId: 'k1' });
    const sealed = box.seal('sk-secret');
    expect(sealed).not.toContain('sk-secret');
    expect(box.open(sealed)).toBe('sk-secret');
  });
  it('binds a value to its context', () => {
    const box = new SecretBox({ keys: { k1 }, currentKeyId: 'k1' });
    const sealed = box.seal('x', 'webhook:1');
    expect(() => box.open(sealed, 'webhook:2')).toThrow();
  });
  it('rotates keys: opens old values and flags them for re-sealing', () => {
    const old = new SecretBox({ keys: { k1 }, currentKeyId: 'k1' }).seal('x');
    const box = new SecretBox({ keys: { k1, k2 }, currentKeyId: 'k2' });
    expect(box.open(old)).toBe('x');
    expect(box.needsReseal(old)).toBe(true);
    expect(box.needsReseal(box.seal('x'))).toBe(false);
  });
  it('takes a whole tag only, never one cut short enough to guess', () => {
    const box = new SecretBox({ keys: { k1 }, currentKeyId: 'k1' });
    const parts = box.seal('hello').split('.');
    const tag = parts.findIndex((p) => Buffer.from(p, 'base64url').length === 16);
    parts[tag] = Buffer.from(parts[tag]!, 'base64url').subarray(0, 4).toString('base64url');
    expect(() => box.open(parts.join('.'))).toThrow();
  });
  it('detects tampering', () => {
    const box = new SecretBox({ keys: { k1 }, currentKeyId: 'k1' });
    const parts = box.seal('hello').split('.');
    parts[4] = Buffer.from('jello').toString('base64url');
    expect(() => box.open(parts.join('.'))).toThrow();
  });
  it('refuses a wrong-length key', () => {
    expect(() => new SecretBox({ keys: { k1: 'c2hvcnQ=' }, currentKeyId: 'k1' })).toThrow(
      /32 bytes/,
    );
  });
});

describe('tokens', () => {
  it('generates prefixed tokens and hashes them', () => {
    const t = generateToken('pk');
    expect(t).toMatch(/^pk_[0-9A-Za-z]{40}$/);
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(generateToken('pk')).not.toBe(t);
  });
  it('previews without revealing', () => {
    expect(tokenPreview('pk_abcdefghijklmnop')).toBe('pk_ab…mnop');
  });
  it('compares in constant time', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
  it('makes numeric codes', () => {
    expect(randomDigits(6)).toMatch(/^\d{6}$/);
  });
  it('refuses a bad prefix', () => {
    expect(() => generateToken('Bad_')).toThrow();
  });
});

describe('TOTP', () => {
  // RFC 6238 test secret "12345678901234567890".
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  it('matches the RFC 6238 vectors', () => {
    expect(totpCodeAt(secret, 1, { digits: 8 })).toBe('94287082');
    expect(totpCode(secret, new Date(1111111109 * 1000), { digits: 8 })).toBe('07081804');
  });
  it('round-trips base32', () => {
    const s = generateTotpSecret();
    expect(base32Encode(base32Decode(s))).toBe(s);
  });
  it('accepts the current code and one step of drift', () => {
    const now = new Date('2026-12-14T10:00:10Z');
    const earlier = totpCode(secret, new Date(now.getTime() - 30_000));
    expect(verifyTotp(secret, totpCode(secret, now), now)).not.toBeNull();
    expect(verifyTotp(secret, earlier, now)).not.toBeNull();
  });
  it('refuses a replayed code', () => {
    const now = new Date('2026-12-14T10:00:10Z');
    const step = verifyTotp(secret, totpCode(secret, now), now);
    expect(verifyTotp(secret, totpCode(secret, now), now, { lastUsedStep: step })).toBeNull();
  });
  it('refuses junk', () => {
    expect(verifyTotp(secret, '12ab56', new Date())).toBeNull();
  });
  it('builds the authenticator link', () => {
    expect(otpauthUrl('ABC', 'a@example.invalid', 'Acme')).toBe(
      'otpauth://totp/Acme%3Aa%40example.invalid?secret=ABC&issuer=Acme&algorithm=SHA1&digits=6&period=30',
    );
  });
});

describe('file types', () => {
  const bytes = (...b: number[]) => new Uint8Array([...b, ...new Array<number>(16).fill(0)]);
  it('sniffs images and PDFs from their first bytes', () => {
    expect(sniffFileType(bytes(0xff, 0xd8, 0xff, 0xe0))?.mime).toBe('image/jpeg');
    expect(sniffFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))?.ext).toBe('png');
    expect(sniffFileType(new TextEncoder().encode('%PDF-1.7\n'))?.mime).toBe('application/pdf');
  });
  it('tells an xlsx from a plain zip', () => {
    const zip = (name: string) =>
      new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode(`....${name}`)]);
    expect(sniffFileType(zip('xl/workbook.xml'))?.ext).toBe('xlsx');
    expect(sniffFileType(zip('readme.txt'))?.ext).toBe('zip');
  });
  it('never takes SVG or HTML as an image or as text', () => {
    const svg = new TextEncoder().encode('<svg onload="alert(1)"></svg>');
    expect(detectAllowedType(svg, [...IMAGE_TYPES, 'text/plain'])).toBeNull();
  });
  it('accepts CSV only when it is plain UTF-8', () => {
    expect(detectAllowedType(new TextEncoder().encode('a,b\n1,2'), ['text/csv'])?.ext).toBe('csv');
    expect(looksLikeText(new Uint8Array([0x61, 0x00, 0x62]))).toBe(false);
  });
  it('refuses a real type that is not allowed', () => {
    expect(detectAllowedType(new TextEncoder().encode('%PDF-1.4'), IMAGE_TYPES)).toBeNull();
  });
});

describe('imageSize', () => {
  const be16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];
  const le16 = (n: number) => [n & 0xff, (n >> 8) & 0xff];
  const le24 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff];
  const text = (t: string) => [...t].map((c) => c.charCodeAt(0));
  const img = (...parts: number[][]) => new Uint8Array(parts.flat());
  const sof = (w: number, h: number) => [0xff, 0xc0, 0, 17, 8, ...be16(h), ...be16(w), 3];

  it('reads PNG, GIF and the three kinds of WebP', () => {
    const png = img(
      [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13],
      text('IHDR'),
      [0, 0, 0x07, 0x80, 0, 0, 0x04, 0x38, 8, 6, 0, 0, 0],
    );
    expect(imageSize(png)).toEqual({ width: 1920, height: 1080 });
    expect(imageSize(img(text('GIF89a'), le16(320), le16(240), [0, 0, 0]))).toEqual({
      width: 320,
      height: 240,
    });
    const riff = (kind: string, rest: number[]) =>
      img(text('RIFF'), [0, 0, 0, 0], text('WEBP'), text(kind), [0, 0, 0, 0], rest);
    expect(imageSize(riff('VP8X', [0, 0, 0, 0, ...le24(1199), ...le24(799)]))).toEqual({
      width: 1200,
      height: 800,
    });
    const bits = (800 - 1) | ((600 - 1) << 14);
    expect(
      imageSize(
        riff('VP8L', [0x2f, bits & 0xff, (bits >> 8) & 0xff, (bits >> 16) & 0xff, bits >>> 24]),
      ),
    ).toEqual({ width: 800, height: 600 });
    expect(
      imageSize(riff('VP8 ', [0, 0, 0, 0x9d, 0x01, 0x2a, ...le16(640), ...le16(480)])),
    ).toEqual({
      width: 640,
      height: 480,
    });
  });

  it('reads a JPEG, turned the way its EXIF says', () => {
    const app0 = [0xff, 0xe0, 0, 16, ...text('JFIF'), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0];
    expect(imageSize(img([0xff, 0xd8], app0, sof(4032, 3024)))).toEqual({
      width: 4032,
      height: 3024,
    });
    const exif = (orientation: number, order: 'MM' | 'II') => {
      const u16 = order === 'MM' ? be16 : le16;
      const u32 = (n: number) => (order === 'MM' ? [0, 0, ...be16(n)] : [...le16(n), 0, 0]);
      const tiff = [...text(order), ...u16(42), ...u32(8), ...u16(1)];
      const entry = [...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation), 0, 0];
      const body = [...text('Exif'), 0, 0, ...tiff, ...entry, ...u32(0)];
      return [0xff, 0xe1, ...be16(body.length + 2), ...body];
    };
    expect(imageSize(img([0xff, 0xd8], exif(6, 'MM'), sof(4032, 3024)))).toEqual({
      width: 3024,
      height: 4032,
    });
    expect(imageSize(img([0xff, 0xd8], exif(8, 'II'), sof(4032, 3024)))).toEqual({
      width: 3024,
      height: 4032,
    });
    expect(imageSize(img([0xff, 0xd8], exif(3, 'II'), sof(4032, 3024)))).toEqual({
      width: 4032,
      height: 3024,
    });
  });

  it('answers null for what is not an image it can read', () => {
    expect(imageSize(new TextEncoder().encode('%PDF-1.7\n'))).toBeNull();
    expect(imageSize(img([0xff, 0xd8, 0xff, 0xe0, 0, 0]))).toBeNull();
    expect(imageSize(img([0xff, 0xd8, 0x00, 0x00, 0, 0, 0, 0, 0, 0, 0, 0]))).toBeNull();
    expect(imageSize(img(text('GIF89a'), le16(0), le16(0), [0, 0]))).toBeNull();
    expect(imageSize(new Uint8Array())).toBeNull();
  });
});

describe('addressKey', () => {
  it('counts an IPv4 as itself and an IPv6 by the /64 one customer has', () => {
    expect(addressKey('203.0.113.7')).toBe('203.0.113.7');
    expect(addressKey('::ffff:203.0.113.7')).toBe('203.0.113.7');
    expect(addressKey('2a02:cb80:1:2::1')).toBe('2a02:cb80:1:2::/64');
    expect(addressKey('2a02:cb80:1:2:ffff::9')).toBe(addressKey('2a02:cb80:1:2::1'));
    expect(addressKey('2a02:cb80:1:3::1')).not.toBe(addressKey('2a02:cb80:1:2::1'));
    expect(addressKey(undefined)).toBe('');
  });
});
