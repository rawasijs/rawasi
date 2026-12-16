import { S3Client } from '@aws-sdk/client-s3';
import { LocalDiskDriver, MemoryStorageDriver, type StorageDriver } from '@rawasi/storage';
import { S3StorageDriver } from '@rawasi/storage/s3';
import type { Env } from '../../../config/env';

/** Where the media library's files are kept (`STORAGE_DRIVER`). Services see only the driver. */
export const CMS_STORAGE = Symbol('CMS_STORAGE');

export function storageDriver(env: Env): StorageDriver {
  switch (env.STORAGE_DRIVER) {
    case 'memory':
      return new MemoryStorageDriver();
    case 's3': {
      const credentials =
        env.S3_ACCESS_KEY_ID && env.S3_SECRET_ACCESS_KEY
          ? { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY }
          : undefined;
      const client = new S3Client({
        region: env.S3_REGION ?? 'auto',
        // R2, MinIO and the like: their own address, buckets in the path.
        ...(env.S3_ENDPOINT ? { endpoint: env.S3_ENDPOINT, forcePathStyle: true } : {}),
        ...(credentials ? { credentials } : {}),
      });
      return new S3StorageDriver({ client, bucket: env.S3_BUCKET!, prefix: env.S3_PREFIX });
    }
    default:
      // Its signed links are unused: the site reads files from /site/media.
      return new LocalDiskDriver({
        root: env.STORAGE_DIR,
        publicBaseUrl: env.MEDIA_BASE_URL,
        signingSecret: env.JWT_SECRET,
      });
  }
}
