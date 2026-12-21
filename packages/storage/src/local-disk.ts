import { createHmac } from 'node:crypto';
import { mkdir, open, readFile, rm, stat, writeFile, type FileHandle } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { safeEqual } from '@rawasi/server';
import {
  assertSafeKey,
  contentDisposition,
  DEFAULT_SIGNED_URL_SECONDS,
  type PutOptions,
  type SignedUrlOptions,
  type StorageDriver,
} from './driver';

export interface LocalDiskOptions {
  /** Folder the files live in. */
  root: string;
  /** Where the app serves files, e.g. `https://api.example.com/api/files`. */
  publicBaseUrl: string;
  /** Secret that signs download links (32+ characters). */
  signingSecret: string;
  now?: () => Date;
}

/**
 * Files in a folder: development, tests and single-server installations. The app serves them
 * from `publicBaseUrl` after `verifySignedUrl` passes.
 */
export class LocalDiskDriver implements StorageDriver {
  private readonly root: string;

  constructor(private readonly options: LocalDiskOptions) {
    if (options.signingSecret.length < 32)
      throw new Error('LocalDiskDriver: signingSecret must be 32+ characters');
    this.root = resolve(options.root);
  }

  private path(key: string): string {
    assertSafeKey(key);
    const full = resolve(join(this.root, key));
    if (!full.startsWith(this.root + sep)) throw new Error('Unsafe storage key');
    return full;
  }

  async put(key: string, body: Uint8Array, _options: PutOptions): Promise<void> {
    const full = this.path(key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, body);
  }

  async get(key: string): Promise<Uint8Array | null> {
    try {
      return new Uint8Array(await readFile(this.path(key)));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw e;
    }
  }

  async getRange(key: string, start: number, end: number): Promise<Uint8Array | null> {
    let file: FileHandle;
    try {
      file = await open(this.path(key), 'r');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw e;
    }
    try {
      const part = new Uint8Array(end - start + 1);
      const { bytesRead } = await file.read(part, 0, part.length, start);
      return part.subarray(0, bytesRead);
    } finally {
      await file.close();
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      return (await stat(this.path(key))).isFile();
    } catch {
      return false;
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.path(key), { force: true });
  }

  private sign(key: string, expires: number, name: string): string {
    return createHmac('sha256', this.options.signingSecret)
      .update(`${key}\n${expires}\n${name}`)
      .digest('hex');
  }

  signedUrl(key: string, options: SignedUrlOptions = {}): Promise<string> {
    assertSafeKey(key);
    const now = (this.options.now ?? (() => new Date()))();
    const expires =
      Math.floor(now.getTime() / 1000) + (options.expiresInSeconds ?? DEFAULT_SIGNED_URL_SECONDS);
    const name = options.downloadName ?? '';
    const params = new URLSearchParams({
      expires: String(expires),
      sig: this.sign(key, expires, name),
    });
    if (name) params.set('name', name);
    const base = this.options.publicBaseUrl.replace(/\/$/, '');
    return Promise.resolve(
      `${base}/${key.split('/').map(encodeURIComponent).join('/')}?${params.toString()}`,
    );
  }

  /**
   * For the route that serves files: checks the link and returns what to send, or null (answer 404,
   * never saying whether the file exists).
   */
  verifySignedUrl(
    key: string,
    query: { expires?: string; sig?: string; name?: string },
  ): { key: string; contentDisposition?: string } | null {
    try {
      assertSafeKey(key);
    } catch {
      return null;
    }
    const expires = Number(query.expires);
    const now = Math.floor((this.options.now ?? (() => new Date()))().getTime() / 1000);
    if (!Number.isInteger(expires) || expires < now || !query.sig) return null;
    const name = query.name ?? '';
    if (!safeEqual(this.sign(key, expires, name), query.sig)) return null;
    return name ? { key, contentDisposition: contentDisposition(name) } : { key };
  }
}
