import { useCallback, useEffect } from 'react';
import { useFocusEffect } from 'expo-router';
import { api } from '@/services/api';
import { useHomeStore } from '@/store';
import { errorMessage } from '@/utils/errors';
import { useCan, useSession } from './useSession';

/** The home tab: who is signed in, and how many people and roles there are (one row each). */
export function useHomeData() {
  const { user } = useSession();
  const { can } = useCan();
  const state = useHomeStore();
  const seePeople = can('users:view');
  const seeRoles = can('roles:view');

  const load = useCallback(async () => {
    const { setStatus, setCounts, setError } = useHomeStore.getState();
    setStatus('loading');
    try {
      const [people, roles] = await Promise.all([
        seePeople ? api.platform.users.list({ limit: 1 }) : null,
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

  return { ...state, user, seePeople, seeRoles, reload: load };
}
