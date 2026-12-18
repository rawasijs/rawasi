import type { StorageDriver } from '@rawasi/storage';
import type { Env } from '../../../config/env';
import { storageDriver as driverFor } from '../../../storage/storage-driver';

/** Where the media library's files are kept (`STORAGE_DRIVER`). Services see only the driver. */
export const CMS_STORAGE = Symbol('CMS_STORAGE');

/** Its signed links are unused: the site reads files from /site/media. */
export function storageDriver(env: Env): StorageDriver {
  return driverFor(env, env.MEDIA_BASE_URL);
}
