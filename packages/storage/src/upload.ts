import { createHash, randomUUID } from 'node:crypto';
import { detectAllowedType } from '@rawasi/server';
import type { StorageDriver } from './driver';

/** Why an upload was refused; map `code` to the API error with the same name. */
export class UploadRejectedError extends Error {
  constructor(
    readonly code: 'FILE_TOO_LARGE' | 'FILE_TYPE_NOT_ALLOWED',
    readonly meta: Record<string, unknown>,
  ) {
    super(code);
    this.name = 'UploadRejectedError';
  }
}

export interface StoreUploadInput {
  body: Uint8Array;
  /** MIME types accepted, checked against the bytes (never the client's MIME or file name). */
  allowedTypes: readonly string[];
  maxBytes: number;
  /** Folder for the key, e.g. `merchants/<id>/media`. */
  keyPrefix: string;
  now?: Date;
}

export interface StoredFile {
  key: string;
  mime: string;
  ext: string;
  size: number;
  /** SHA-256 hex of the bytes, for integrity checks and duplicate detection. */
  sha256: string;
}

/**
 * Checks an upload by its content and stores it under a new random key
 * (`<prefix>/<yyyy>/<mm>/<uuid>.<ext>`), so a client never chooses the key or the type.
 */
export async function storeUpload(
  driver: StorageDriver,
  input: StoreUploadInput,
): Promise<StoredFile> {
  if (input.body.byteLength > input.maxBytes) {
    throw new UploadRejectedError('FILE_TOO_LARGE', { maxBytes: input.maxBytes });
  }
  const type = detectAllowedType(input.body, input.allowedTypes);
  if (!type) {
    throw new UploadRejectedError('FILE_TYPE_NOT_ALLOWED', { allowed: input.allowedTypes });
  }
  const now = input.now ?? new Date();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  const prefix = input.keyPrefix.replace(/^\/+|\/+$/g, '');
  const key = `${prefix}/${now.getUTCFullYear()}/${month}/${randomUUID()}.${type.ext}`;
  await driver.put(key, input.body, { contentType: type.mime });
  return {
    key,
    mime: type.mime,
    ext: type.ext,
    size: input.body.byteLength,
    sha256: createHash('sha256').update(input.body).digest('hex'),
  };
}
