import { defineJob } from '@rawasi/nest-jobs';

export interface ApprovalTurnData {
  requestId: string;
  /** The step it had come to: nobody is told of one it has left. */
  step: number;
}
/** A request came to a step: whoever decides on it is told. */
export const APPROVAL_TURN = defineJob<ApprovalTurnData>('approval-turn', { attempts: 3 });

export interface ApprovalClosedData {
  requestId: string;
}
/** Everyone agreed, someone refused, or it was withdrawn: what waited for that goes on. */
export const APPROVAL_CLOSED = defineJob<ApprovalClosedData>('approval-closed', { attempts: 5 });

/** Every morning: each person told how many wait for them. */
export const APPROVALS_WAITING = defineJob<Record<string, never>>('approvals-waiting', {
  attempts: 2,
});
