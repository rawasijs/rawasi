import { router } from 'expo-router';
import { api } from '@/services/api';
import { PAGE_SIZE, useMembersStore, type MembersFilters } from '@/store';
import { usePagedList } from './usePagedList';
import { useCan, useSession } from './useSession';

const fetchPage = (f: MembersFilters, page: number) =>
  api.members.list({ search: f.search || undefined, page, limit: PAGE_SIZE });

/** The people tab: the organization's members and their role; search, 20 at a time. */
export function useMembersData() {
  const list = usePagedList(useMembersStore, fetchPage);
  const { can } = useCan();
  const { user: me } = useSession();
  return {
    ...list,
    meId: me?.id ?? null,
    setSearch: (search: string) => list.setFilters({ ...list.filters, search }),
    canInvite: can('members:create'),
    // Someone may change a member when they may change roles or let people go (never themselves).
    canChange: can('members:update') || can('members:delete'),
    invite: () => router.push('/members/invite'),
    open: (id: string) => router.push({ pathname: '/members/form', params: { id } }),
  };
}
