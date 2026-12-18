import { S3Client } from '@aws-sdk/client-s3';
import { LocalDiskDriver, MemoryStorageDriver, type StorageDriver } from '@rawasi/storage';
import { S3StorageDriver } from '@rawasi/storage/s3';
import type { Env } from '../config/env';

/**
 * Where uploaded files are kept (`STORAGE_DRIVER`): a folder, an S3-compatible bucket, or memory
 * (tests). Each feature that keeps files makes its driver here; services see only the driver.
 * `publicBaseUrl`: where the local driver's signed links point (unused when files are served by
 * the API itself).
 */
export function storageDriver(env: Env, publicBaseUrl = ''): StorageDriver {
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
      return new LocalDiskDriver({
        root: env.STORAGE_DIR,
        publicBaseUrl,
        signingSecret: env.JWT_SECRET,
      });
  }
}
