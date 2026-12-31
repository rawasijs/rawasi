// rawasi:feature cms|approvals
import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
// rawasi:end cms|approvals
// rawasi:feature follow-ups
import { useFollowUpCounts } from '@/features/follow-ups/useFollowUp';
// rawasi:end follow-ups
import type { NavKey } from './links';

/** What waits behind a page, shown as a number beside its link in the menu. */
export function useBadges(): Partial<Record<NavKey, number>> {
  // rawasi:feature cms|approvals
  const { can } = useCan();
  // rawasi:end cms|approvals
  // rawasi:feature cms
  const messages = useQuery({
    queryKey: [...keys.cms.messages, { status: 'new', limit: 1 }],
    queryFn: () => api.cms.messages.list({ status: 'new', limit: 1 }),
    enabled: can('cms-messages:view'),
  });
  // rawasi:end cms
  // rawasi:feature follow-ups
  const followUps = useFollowUpCounts('all');
  // rawasi:end follow-ups
  // rawasi:feature approvals
  const approvals = useQuery({
    queryKey: [...keys.approvals, 'counts'],
    queryFn: () => api.approvals.counts(),
    enabled: can('approvals:view'),
  });
  // rawasi:end approvals
  return {
    // rawasi:feature cms
    cmsMessages: messages.data?.meta.total,
    // rawasi:end cms
    // rawasi:feature follow-ups
    followUps: followUps.data?.now,
    // rawasi:end follow-ups
    // rawasi:feature approvals
    approvals: approvals.data?.waiting,
    // rawasi:end approvals
  };
}
