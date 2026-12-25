import { defineJob } from '@rawasi/nest-jobs';

export interface FollowUpAssignedData {
  followUpId: string;
  /** Who it was given to: told only while it is still theirs. */
  assigneeId: string;
}

/** Someone was given a record to follow up: they are told. */
export const FOLLOW_UP_ASSIGNED = defineJob<FollowUpAssignedData>('follow-up-assigned', {
  attempts: 3,
});

/** Every morning: each person told how many wait for them that day. */
export const FOLLOW_UPS_DUE = defineJob<Record<string, never>>('follow-ups-due', { attempts: 2 });
