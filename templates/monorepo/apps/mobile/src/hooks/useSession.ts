import { useMemo, useSyncExternalStore } from 'react';
import { createCan } from '@rawasi/shared';
import { permissionsIn, type SessionState } from '@starter/api-client';
// rawasi:feature organizations
import type { MyOrganization } from '@starter/api-types';
// rawasi:end organizations
import { session } from '@/services/api';

/** The signed-in person, re-read whenever the session changes. */
export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.get);
}

/**
 * What the signed-in person may do (`can('users:create')`): their staff role's keys (with
 * organizations, and their role's in the one they act in). Hides what the API would refuse; the
 * API decides.
 */
export function useCan() {
  const state = useSession();
  return useMemo(() => createCan(permissionsIn(state), state.user?.isAdmin ?? false), [state]);
}
// rawasi:feature organizations

/** The person's organizations, and the one they act in (null for someone in none). */
export function useActiveOrganization(): {
  organizations: MyOrganization[];
  active: MyOrganization | null;
} {
  const { user, organizationId } = useSession();
  const organizations = user?.organizations ?? [];
  return {
    organizations,
    active: organizations.find((o) => o.id === organizationId) ?? null,
  };
}
// rawasi:end organizations
