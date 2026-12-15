import { useSyncExternalStore } from 'react';
import type { SessionState } from '@starter/api-client';
import { session } from '@/api/client';

/** The signed-in person, re-read whenever the session changes. */
export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.get);
}
