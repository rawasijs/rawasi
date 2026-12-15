import { useMemo, useSyncExternalStore } from 'react';
import { createCan } from '@rawasi/shared';
import type { SessionState } from '@starter/api-client';
import { session } from '@/services/api';

/** The signed-in person, re-read whenever the session changes. */
export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.get);
}

/**
 * What the signed-in person may do (`can('users:create')`): hides what the API would refuse;
 * the API still decides.
 */
export function useCan() {
  const { user } = useSession();
  return useMemo(() => createCan(user?.permissions ?? [], user?.isAdmin ?? false), [user]);
}
