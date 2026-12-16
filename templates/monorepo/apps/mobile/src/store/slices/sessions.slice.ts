import type { DeviceSession } from '@starter/api-types';
import { createPagedSlice } from '../paged';

/** My devices have no filters: the list is all of them, last used first. */
export type DevicesFilters = Record<string, never>;

/** The devices signed in to my account. */
export const useSessionsStore = createPagedSlice<DeviceSession, DevicesFilters>({});
