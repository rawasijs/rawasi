import { defineJob } from '@rawasi/nest-jobs';

/** Every night: the addresses nobody asked for in 90 days, forgotten. */
export const PRUNE_MISSING_PATHS = defineJob<Record<string, never>>('prune-missing-paths');
