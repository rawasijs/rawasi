import { defineJob } from '@rawasi/nest-jobs';

/** Every night: what was deleted 30 days ago, gone for good with its files. */
export const EMPTY_TRASH = defineJob<Record<string, never>>('empty-trash');
