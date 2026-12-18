import { defineJob } from '@rawasi/nest-jobs';

/** Every night: read notifications after 90 days, and the delivery log after 180, removed. */
export const PRUNE_NOTIFICATIONS = defineJob<Record<string, never>>('prune-notifications');
