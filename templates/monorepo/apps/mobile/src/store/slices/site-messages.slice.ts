import type { CmsMessage } from '@starter/api-types';
import { createPagedSlice } from '../paged';

export interface SiteMessagesFilters {
  status: '' | 'new';
}

/** What visitors sent from the site: all of it, or what nobody opened yet. */
export const useSiteMessagesStore = createPagedSlice<CmsMessage, SiteMessagesFilters>({
  status: '',
});
