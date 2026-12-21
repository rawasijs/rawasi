import {
  assertSafeKey,
  type PutOptions,
  type SignedUrlOptions,
  type StorageDriver,
} from './driver';

/** In memory, for unit tests of services that store files. */
export class MemoryStorageDriver implements StorageDriver {
  readonly files = new Map<string, { body: Uint8Array; contentType: string }>();

  put(key: string, body: Uint8Array, options: PutOptions): Promise<void> {
    assertSafeKey(key);
    this.files.set(key, { body, contentType: options.contentType });
    return Promise.resolve();
  }
  get(key: string): Promise<Uint8Array | null> {
    return Promise.resolve(this.files.get(key)?.body ?? null);
  }
  getRange(key: string, start: number, end: number): Promise<Uint8Array | null> {
    return Promise.resolve(this.files.get(key)?.body.subarray(start, end + 1) ?? null);
  }
  exists(key: string): Promise<boolean> {
    return Promise.resolve(this.files.has(key));
  }
  delete(key: string): Promise<void> {
    this.files.delete(key);
    return Promise.resolve();
  }
  signedUrl(key: string, options: SignedUrlOptions = {}): Promise<string> {
    return Promise.resolve(`memory://${key}?expires=${options.expiresInSeconds ?? 300}`);
  }
}
