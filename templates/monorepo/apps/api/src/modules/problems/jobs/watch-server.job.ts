import { defineJob } from '@rawasi/nest-jobs';

/** Every hour: the backups and the disk looked at, the staff told of what waits, the old forgotten. */
export const WATCH_SERVER = defineJob<Record<string, never>>('watch-server');
