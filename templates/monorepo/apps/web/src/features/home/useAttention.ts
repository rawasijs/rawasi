// rawasi:feature organizations|cms|invoicing|approvals
import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
// rawasi:end organizations|cms|invoicing|approvals
// rawasi:feature accounts
import { useTranslation } from 'react-i18next';
import { useSession } from '@/features/auth/useSession';
// rawasi:end accounts
import type { IconName } from '@/components/Icon';
// rawasi:feature follow-ups
import { useFollowUpCounts } from '@/features/follow-ups/useFollowUp';
// rawasi:end follow-ups

export interface Waiting {
  key: string;
  icon: IconName;
  title: string;
  /** Where it is dealt with, and what the link there says. */
  to: string;
  action: string;
}

/**
 * What waits for this person, the most pressing first; only what their permissions let them deal
 * with. Add the project's own: one `limit: 1` list is enough to count by its `meta.total`.
 */
export function useAttention(): Waiting[] {
  const waiting: Waiting[] = [];
  // rawasi:feature accounts
  const { t } = useTranslation();
  const { user } = useSession();
  // rawasi:end accounts
  // rawasi:feature organizations|cms|invoicing|approvals
  const { can } = useCan();
  // rawasi:end organizations|cms|invoicing|approvals
  // rawasi:feature billing
  const billing = useQuery({
    queryKey: keys.subscription,
    queryFn: () => api.subscriptions.mine(),
    enabled: can('subscriptions:view'),
  });
  if (['past_due', 'incomplete'].includes(billing.data?.subscription?.status ?? ''))
    waiting.push({
      key: 'payment',
      icon: 'card',
      title: t('home.waiting.payment'),
      to: '/subscription',
      action: t('home.waiting.pay'),
    });
  // rawasi:end billing
  // rawasi:feature follow-ups
  const mine = useFollowUpCounts('me');
  if (mine.data?.now)
    waiting.push({
      key: 'follow-ups',
      icon: 'calendar',
      title: t('home.waiting.followUps', { count: mine.data.now }),
      to: '/follow-ups?assignee=me',
      action: t('home.waiting.answer'),
    });
  // rawasi:end follow-ups
  // rawasi:feature approvals
  const approvals = useQuery({
    queryKey: [...keys.approvals, 'counts'],
    queryFn: () => api.approvals.counts(),
    enabled: can('approvals:view'),
  });
  if (approvals.data?.waiting)
    waiting.push({
      key: 'approvals',
      icon: 'check',
      title: t('home.waiting.approvals', { count: approvals.data.waiting }),
      to: '/approvals',
      action: t('home.waiting.decide'),
    });
  // rawasi:end approvals
  // rawasi:feature cms
  const messages = useQuery({
    queryKey: [...keys.cms.messages, { status: 'new', limit: 1 }],
    queryFn: () => api.cms.messages.list({ status: 'new', limit: 1 }),
    enabled: can('cms-messages:view'),
  });
  if (messages.data?.meta.total)
    waiting.push({
      key: 'messages',
      icon: 'mail',
      title: t('home.waiting.messages', { count: messages.data.meta.total }),
      to: '/cms/messages?status=new',
      action: t('home.waiting.read'),
    });
  // rawasi:end cms
  // rawasi:feature marketing
  const platforms = useQuery({
    queryKey: [...keys.marketing, 'connections'],
    queryFn: () => api.marketing.connections.list(),
    enabled: can('marketing-connections:view'),
  });
  // A token that lapsed: the adverts go on without what they are measured by.
  const refused = platforms.data?.filter((p) => p.enabled && p.failed > 0) ?? [];
  if (refused.length)
    waiting.push({
      key: 'platforms',
      icon: 'megaphone',
      title: t('home.waiting.refused', { count: refused.length }),
      to:
        refused.length === 1
          ? `/marketing/connections/${refused[0]!.provider}`
          : '/marketing/connections',
      action: t('home.waiting.reconnect'),
    });
  // rawasi:end marketing
  // rawasi:feature invoicing
  const drafts = useQuery({
    queryKey: [...keys.invoicing, 'list', { status: 'draft', limit: 1 }],
    queryFn: () => api.invoicing.list({ status: 'draft', limit: 1 }),
    enabled: can('invoicing-invoices:issue'),
  });
  if (drafts.data?.meta.total)
    waiting.push({
      key: 'drafts',
      icon: 'page',
      title: t('home.waiting.drafts', { count: drafts.data.meta.total }),
      to: '/invoicing?status=draft',
      action: t('home.waiting.review'),
    });
  // rawasi:end invoicing
  // rawasi:feature organizations
  const invitations = useQuery({
    queryKey: [...keys.invitations, { limit: 1 }],
    queryFn: () => api.invitations.list({ limit: 1 }),
    enabled: can('members:view'),
  });
  if (invitations.data?.meta.total)
    waiting.push({
      key: 'invitations',
      icon: 'users',
      title: t('home.waiting.invitations', { count: invitations.data.meta.total }),
      to: '/members',
      action: t('home.waiting.follow'),
    });
  // rawasi:end organizations
  // rawasi:feature accounts
  if (user && !user.twoFactor)
    waiting.push({
      key: 'two-factor',
      icon: 'lock',
      title: t('home.waiting.twoFactor'),
      to: '/account',
      action: t('home.waiting.enable'),
    });
  // rawasi:end accounts
  return waiting;
}
