export interface PutOptions {
  contentType: string;
  /** Cache-Control for the stored object (default: private, no public caching). */
  cacheControl?: string;
}

export interface SignedUrlOptions {
  /** Seconds the link works for (default 300). */
  expiresInSeconds?: number;
  /** Offer it as a download with this name (Content-Disposition: attachment). */
  downloadName?: string;
}

/** Where files live. A project picks a driver by configuration; services only see this. */
export interface StorageDriver {
  put(key: string, body: Uint8Array, options: PutOptions): Promise<void>;
  /** The file's bytes, or null when it does not exist. */
  get(key: string): Promise<Uint8Array | null>;
  exists(key: string): Promise<boolean>;
  /** Deleting a missing key is not an error. */
  delete(key: string): Promise<void>;
  /** A short-lived link to read the file without signing in. Never a permanent public URL. */
  signedUrl(key: string, options?: SignedUrlOptions): Promise<string>;
}

export const DEFAULT_SIGNED_URL_SECONDS = 300;

/** Keys are relative paths of safe segments: no `..`, no leading slash, no control characters. */
export function assertSafeKey(key: string): void {
  const ok =
    key.length > 0 &&
    key.length <= 512 &&
    !key.startsWith('/') &&
    key
      .split('/')
      .every((seg) => seg.length > 0 && seg !== '.' && seg !== '..' && /^[\w.\-=]+$/u.test(seg));
  if (!ok) throw new Error(`Unsafe storage key: ${JSON.stringify(key)}`);
}

/**
 * `Content-Disposition` for a download, with an ASCII fallback and the UTF-8 name (RFC 6266),
 * so Arabic file names survive and a name cannot break the header.
 */
export function contentDisposition(
  fileName: string,
  type: 'attachment' | 'inline' = 'attachment',
): string {
  const cleaned = fileName.replace(/[\r\n"\\/]/g, '_').trim() || 'file';
  const ascii = cleaned.replace(/[^\x20-\x7e]/g, '_');
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(cleaned)}`;
}
