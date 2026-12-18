import type { InAppNotification } from '@starter/api-types';
import { createPagedSlice } from '../paged';

export interface NotificationsFilters {
  unread: boolean;
}

/** My notifications: all of them, or the unread only. */
export const useNotificationsStore = createPagedSlice<InAppNotification, NotificationsFilters>({
  unread: false,
});
