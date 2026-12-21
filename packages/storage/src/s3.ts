import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  assertSafeKey,
  contentDisposition,
  DEFAULT_SIGNED_URL_SECONDS,
  type PutOptions,
  type SignedUrlOptions,
  type StorageDriver,
} from './driver';

export interface S3DriverOptions {
  client: S3Client;
  bucket: string;
  /** Optional folder inside the bucket, so several apps can share it. */
  prefix?: string;
}

function isNotFound(e: unknown): boolean {
  const err = e as { name?: string; $metadata?: { httpStatusCode?: number } };
  return (
    err.name === 'NoSuchKey' || err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404
  );
}

/** S3 and S3-compatible stores (MinIO, R2, Spaces). Objects stay private; reads go through signed URLs. */
export class S3StorageDriver implements StorageDriver {
  constructor(private readonly options: S3DriverOptions) {}

  private key(key: string): string {
    assertSafeKey(key);
    return this.options.prefix ? `${this.options.prefix.replace(/\/$/, '')}/${key}` : key;
  }

  async put(key: string, body: Uint8Array, options: PutOptions): Promise<void> {
    await this.options.client.send(
      new PutObjectCommand({
        Bucket: this.options.bucket,
        Key: this.key(key),
        Body: body,
        ContentType: options.contentType,
        CacheControl: options.cacheControl ?? 'private, max-age=0',
      }),
    );
  }

  get(key: string): Promise<Uint8Array | null> {
    return this.read(key);
  }

  getRange(key: string, start: number, end: number): Promise<Uint8Array | null> {
    return this.read(key, `bytes=${start}-${end}`);
  }

  private async read(key: string, range?: string): Promise<Uint8Array | null> {
    try {
      const res = await this.options.client.send(
        new GetObjectCommand({
          Bucket: this.options.bucket,
          Key: this.key(key),
          ...(range ? { Range: range } : {}),
        }),
      );
      return res.Body ? await res.Body.transformToByteArray() : null;
    } catch (e) {
      if (isNotFound(e)) return null;
      throw e;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      await this.options.client.send(
        new HeadObjectCommand({ Bucket: this.options.bucket, Key: this.key(key) }),
      );
      return true;
    } catch (e) {
      if (isNotFound(e)) return false;
      throw e;
    }
  }

  async delete(key: string): Promise<void> {
    await this.options.client.send(
      new DeleteObjectCommand({ Bucket: this.options.bucket, Key: this.key(key) }),
    );
  }

  signedUrl(key: string, options: SignedUrlOptions = {}): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.options.bucket,
      Key: this.key(key),
      ...(options.downloadName
        ? { ResponseContentDisposition: contentDisposition(options.downloadName) }
        : {}),
    });
    return getSignedUrl(this.options.client, command, {
      expiresIn: options.expiresInSeconds ?? DEFAULT_SIGNED_URL_SECONDS,
    });
  }
}
