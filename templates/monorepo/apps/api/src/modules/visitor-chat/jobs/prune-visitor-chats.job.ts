import { defineJob } from '@rawasi/nest-jobs';

/** Every night: the visitors' chats of more than 90 days ago, forgotten. */
export const PRUNE_VISITOR_CHATS = defineJob<Record<string, never>>('prune-visitor-chats', {
  attempts: 2,
});
