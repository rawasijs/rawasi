// rawasi:feature cms
import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
// rawasi:end cms
// rawasi:feature follow-ups
import { useFollowUpCounts } from '@/features/follow-ups/useFollowUp';
// rawasi:end follow-ups
import type { NavKey } from './links';

/** What waits behind a page, shown as a number beside its link in the menu. */
export function useBadges(): Partial<Record<NavKey, number>> {
  // rawasi:feature cms
  const { can } = useCan();
  const messages = useQuery({
    queryKey: [...keys.cms.messages, { status: 'new', limit: 1 }],
    queryFn: () => api.cms.messages.list({ status: 'new', limit: 1 }),
    enabled: can('cms-messages:view'),
  });
  // rawasi:end cms
  // rawasi:feature follow-ups
  const followUps = useFollowUpCounts('all');
  // rawasi:end follow-ups
  return {
    // rawasi:feature cms
    cmsMessages: messages.data?.meta.total,
    // rawasi:end cms
    // rawasi:feature follow-ups
    followUps: followUps.data?.now,
    // rawasi:end follow-ups
  };
}
