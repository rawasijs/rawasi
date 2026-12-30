import { defineJob } from '@rawasi/nest-jobs';

/** Every night: spent tokens and codes, and apps that asked to connect and nobody allowed. */
export const TIDY_CONNECTIONS = defineJob<Record<string, never>>('tidy-connections', {
  attempts: 2,
});
