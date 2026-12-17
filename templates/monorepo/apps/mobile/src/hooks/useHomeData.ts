import { useCallback, useEffect } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '@/services/api';
import { useHomeStore } from '@/store';
import { errorMessage } from '@/utils/errors';
import { useActiveOrganization, useCan, useSession } from './useSession';

/**
 * The home tab: who is signed in, the organization they act in, and how many people and roles it
 * has (one row each).
 */
export function useHomeData() {
  const { user } = useSession();
  const { active } = useActiveOrganization();
  const { can } = useCan();
  const state = useHomeStore();
  const seePeople = !!active && can('members:view');
  const seeRoles = !!active && can('roles:view');

  const load = useCallback(async () => {
    const { setStatus, setCounts, setError } = useHomeStore.getState();
    setStatus('loading');
    try {
      const [people, roles] = await Promise.all([
        seePeople ? api.members.list({ limit: 1 }) : null,
        seeRoles ? api.roles.list({ limit: 1 }) : null,
      ]);
      setCounts({ people: people?.meta.total ?? null, roles: roles?.meta.total ?? null });
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [seePeople, seeRoles]);

  useEffect(() => {
    if (useHomeStore.getState().status === 'idle') void load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      if (useHomeStore.getState().stale) void load();
    }, [load]),
  );

  return { ...state, user, organization: active, seePeople, seeRoles, reload: load };
}
