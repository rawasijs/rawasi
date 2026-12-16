import { defineJob } from '@rawasi/nest-jobs';

/** The daily run: renewals charged to the kept cards, failed charges tried again on their day. */
export const RUN_RENEWALS = defineJob<Record<string, never>>('run-renewals', { attempts: 1 });
