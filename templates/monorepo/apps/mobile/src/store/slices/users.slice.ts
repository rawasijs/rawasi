import type { User } from '@starter/api-types';
import type { UserStatus } from '@starter/shared';
import { createPagedSlice } from '../paged';

export interface UsersFilters {
  search: string;
  status: UserStatus;
}

/** The people who sign in: searched by name or email, one status view at a time. */
export const useUsersStore = createPagedSlice<User, UsersFilters>({ search: '', status: 'all' });
