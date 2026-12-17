import { useMemo, useSyncExternalStore } from 'react';
import { createCan } from '@rawasi/shared';
import { permissionsIn, type SessionState } from '@starter/api-client';
import type { MyOrganization } from '@starter/api-types';
import { session } from '@/services/api';

/** The signed-in person, re-read whenever the session changes. */
export function useSession(): SessionState {
  return useSyncExternalStore(session.subscribe, session.get);
}

/**
 * What the signed-in person may do where they act (`can('members:create')`): their staff role's
 * keys and their role's in the organization. Hides what the API would refuse; the API decides.
 */
export function useCan() {
  const { user, organizationId } = useSession();
  return useMemo(
    () => createCan(user ? permissionsIn(user, organizationId) : [], user?.isAdmin ?? false),
    [user, organizationId],
  );
}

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
