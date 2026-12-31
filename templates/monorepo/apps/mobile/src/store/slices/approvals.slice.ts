import type { ApprovalRequest } from '@starter/api-types';
import { createPagedSlice } from '../paged';

export interface ApprovalsFilters {
  scope: 'waiting' | 'mine';
}

/** The requests that wait for me, or those I asked for. */
export const useApprovalsStore = createPagedSlice<ApprovalRequest, ApprovalsFilters>({
  scope: 'waiting',
});
