import { router } from 'expo-router';
import { userStatusQuery } from '@starter/shared';
import { api } from '@/services/api';
import { PAGE_SIZE, useUsersStore, type UsersFilters } from '@/store';
import { usePagedList } from './usePagedList';
import { useCan, useSession } from './useSession';

const fetchPage = (f: UsersFilters, page: number) =>
  api.platform.users.list({
    search: f.search || undefined,
    ...userStatusQuery(f.status),
    page,
    limit: PAGE_SIZE,
  });

/** The people tab: who signs in, their role and status; search, a status view, 20 at a time. */
export function useUsersData() {
  const list = usePagedList(useUsersStore, fetchPage);
  const { can } = useCan();
  const { user: me } = useSession();
  return {
    ...list,
    meId: me?.id ?? null,
    setSearch: (search: string) => list.setFilters({ ...list.filters, search }),
    setStatus: (status: UsersFilters['status']) => list.setFilters({ ...list.filters, status }),
    canCreate: can('users:create'),
    canUpdate: can('users:update'),
    add: () => router.push('/users/form'),
    open: (id: string) => router.push({ pathname: '/users/form', params: { id } }),
  };
}
