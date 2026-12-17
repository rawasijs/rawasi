import type { Member } from '@starter/api-types';
import { createPagedSlice } from '../paged';

export interface MembersFilters {
  search: string;
}

/** The organization's people: searched by name or email. */
export const useMembersStore = createPagedSlice<Member, MembersFilters>({ search: '' });
