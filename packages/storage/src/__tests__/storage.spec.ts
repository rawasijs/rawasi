import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { S3Client } from '@aws-sdk/client-s3';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { assertSafeKey, contentDisposition } from '../driver';
import { LocalDiskDriver } from '../local-disk';
import { MemoryStorageDriver } from '../memory';
import { storeUpload, UploadRejectedError } from '../upload';
import { S3StorageDriver } from '../s3';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const SECRET = 'x'.repeat(32);

describe('keys and names', () => {
  it.each(['../etc/passwd', '/abs', 'a//b', 'a/./b', 'a b', ''])('refuses key %j', (key) => {
    expect(() => assertSafeKey(key)).toThrow();
  });
  it('accepts a normal key', () => {
    expect(() => assertSafeKey('m/2026/12/abc-1.png')).not.toThrow();
  });
  it('keeps an Arabic download name and cannot break the header', () => {
    expect(contentDisposition('فاتورة "1".pdf')).toBe(
      `attachment; filename="______ _1_.pdf"; filename*=UTF-8''${encodeURIComponent('فاتورة _1_.pdf')}`,
    );
  });
});

describe('LocalDiskDriver', () => {
  let root: string;
  let driver: LocalDiskDriver;
  const now = new Date('2026-12-14T00:00:00Z');

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'storage-'));
    driver = new LocalDiskDriver({
      root,
      publicBaseUrl: 'https://api.example.com/files/',
      signingSecret: SECRET,
      now: () => now,
    });
  });
  afterAll(() => rm(root, { recursive: true, force: true }));

  it('puts, gets, checks and deletes', async () => {
    await driver.put('a/b.png', PNG, { contentType: 'image/png' });
    expect(await driver.exists('a/b.png')).toBe(true);
    expect(await driver.get('a/b.png')).toEqual(PNG);
    await driver.delete('a/b.png');
    expect(await driver.get('a/b.png')).toBeNull();
    await expect(driver.delete('a/b.png')).resolves.toBeUndefined();
  });

  it('reads a part of a file: the bytes asked for, as far as it goes', async () => {
    await driver.put('film.mp4', PNG, { contentType: 'video/mp4' });
    expect(await driver.getRange('film.mp4', 2, 4)).toEqual(PNG.slice(2, 5));
    expect(await driver.getRange('film.mp4', 9, 500)).toEqual(PNG.slice(9));
    expect(await driver.getRange('missing.mp4', 0, 4)).toBeNull();
    const memory = new MemoryStorageDriver();
    await memory.put('film.mp4', PNG, { contentType: 'video/mp4' });
    expect(await memory.getRange('film.mp4', 2, 4)).toEqual(PNG.slice(2, 5));
    expect(await memory.getRange('missing.mp4', 2, 4)).toBeNull();
  });

  it('signs links that verify until they expire', async () => {
    const url = new URL(
      await driver.signedUrl('a/b.png', { expiresInSeconds: 60, downloadName: 'صورة.png' }),
    );
    expect(url.pathname).toBe('/files/a/b.png');
    const q = Object.fromEntries(url.searchParams) as Record<string, string>;
    expect(driver.verifySignedUrl('a/b.png', q)?.contentDisposition).toContain('filename*=');
    expect(driver.verifySignedUrl('a/c.png', q)).toBeNull();
    expect(driver.verifySignedUrl('a/b.png', { ...q, name: 'other.png' })).toBeNull();
    const later = new LocalDiskDriver({
      root,
      publicBaseUrl: 'https://x',
      signingSecret: SECRET,
      now: () => new Date(now.getTime() + 61_000),
    });
    expect(later.verifySignedUrl('a/b.png', q)).toBeNull();
  });

  it('refuses a short secret', () => {
    expect(
      () => new LocalDiskDriver({ root, publicBaseUrl: 'x', signingSecret: 'short' }),
    ).toThrow();
  });
});

describe('storeUpload', () => {
  it('stores by content under a new key', async () => {
    const driver = new MemoryStorageDriver();
    const file = await storeUpload(driver, {
      body: PNG,
      allowedTypes: ['image/png'],
      maxBytes: 1000,
      keyPrefix: '/merchants/m1/media/',
      now: new Date('2026-03-05T00:00:00Z'),
    });
    expect(file.key).toMatch(/^merchants\/m1\/media\/2026\/03\/[0-9a-f-]{36}\.png$/);
    expect(file).toMatchObject({ mime: 'image/png', size: PNG.length });
    expect(driver.files.get(file.key)?.contentType).toBe('image/png');
  });
  it('refuses a file over the size cap', async () => {
    await expect(
      storeUpload(new MemoryStorageDriver(), {
        body: PNG,
        allowedTypes: ['image/png'],
        maxBytes: 5,
        keyPrefix: 'x',
      }),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE', meta: { maxBytes: 5 } });
  });
  it('refuses content of another type whatever it claims', async () => {
    const html = new TextEncoder().encode('<html><script>1</script></html>');
    await expect(
      storeUpload(new MemoryStorageDriver(), {
        body: html,
        allowedTypes: ['image/png', 'text/plain'],
        maxBytes: 999,
        keyPrefix: 'x',
      }),
    ).rejects.toBeInstanceOf(UploadRejectedError);
  });
});

describe('S3StorageDriver', () => {
  const client = new S3Client({
    region: 'me-south-1',
    credentials: { accessKeyId: 'AKIAEXAMPLE', secretAccessKey: 'example-secret' },
  });
  const driver = new S3StorageDriver({ client, bucket: 'files', prefix: 'app1' });

  it('puts private objects under the prefix', async () => {
    const send = vi.spyOn(client, 'send').mockResolvedValue({} as never);
    await driver.put('a/b.png', PNG, { contentType: 'image/png' });
    const input = (send.mock.calls[0]?.[0] as unknown as { input: Record<string, unknown> }).input;
    expect(input).toMatchObject({
      Bucket: 'files',
      Key: 'app1/a/b.png',
      ContentType: 'image/png',
      CacheControl: 'private, max-age=0',
    });
    send.mockRestore();
  });
  it('asks S3 for the part of a file wanted, not the whole of it', async () => {
    const send = vi
      .spyOn(client, 'send')
      .mockResolvedValue({ Body: { transformToByteArray: () => Promise.resolve(PNG) } } as never);
    expect(await driver.getRange('film.mp4', 100, 199)).toEqual(PNG);
    const input = (send.mock.calls[0]?.[0] as unknown as { input: Record<string, unknown> }).input;
    expect(input).toMatchObject({ Key: 'app1/film.mp4', Range: 'bytes=100-199' });
    send.mockRestore();
  });
  it('returns null and false for a missing object', async () => {
    const send = vi
      .spyOn(client, 'send')
      .mockRejectedValue(Object.assign(new Error('x'), { name: 'NoSuchKey' }));
    expect(await driver.get('a/missing.png')).toBeNull();
    send.mockRejectedValue(Object.assign(new Error('x'), { $metadata: { httpStatusCode: 404 } }));
    expect(await driver.exists('a/missing.png')).toBe(false);
    send.mockRestore();
  });
  it('rethrows other errors', async () => {
    const send = vi.spyOn(client, 'send').mockRejectedValue(new Error('AccessDenied'));
    await expect(driver.get('a/b.png')).rejects.toThrow('AccessDenied');
    send.mockRestore();
  });
  it('signs a short-lived download link', async () => {
    const url = new URL(
      await driver.signedUrl('a/b.png', { expiresInSeconds: 120, downloadName: 'r.pdf' }),
    );
    expect(url.hostname.startsWith('files.')).toBe(true);
    expect(url.pathname).toBe('/app1/a/b.png');
    expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
    expect(url.searchParams.get('response-content-disposition')).toContain('r.pdf');
  });
});
