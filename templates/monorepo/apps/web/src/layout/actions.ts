import { useCan } from '@rawasi/react-hooks';
import type { ParseKeys } from 'i18next';
import type { IconName } from '@/components/Icon';

export interface QuickAction {
  /** Its words: under `shell.actions` in the strings. */
  name: ParseKeys;
  to: string;
  icon: IconName;
  permission?: string;
}

/** What people start most: on the home page and in the search (⌘K). Add the project's own. */
const ACTIONS: QuickAction[] = [
  // rawasi:feature cms
  {
    name: 'shell.actions.page',
    to: '/cms/pages/new',
    icon: 'page',
    permission: 'cms-pages:create',
  },
  {
    name: 'shell.actions.post',
    to: '/cms/posts/new',
    icon: 'post',
    permission: 'cms-posts:create',
  },
  // rawasi:end cms
  // rawasi:feature marketing
  {
    name: 'shell.actions.campaignPage',
    to: '/marketing/pages/new',
    icon: 'megaphone',
    permission: 'cms-pages:create',
  },
  // rawasi:end marketing
  // rawasi:feature organizations
  {
    name: 'shell.actions.invite',
    to: '/members/invite',
    icon: 'users',
    permission: 'members:create',
  },
  // rawasi:end organizations
  // rawasi:feature invoicing
  {
    name: 'shell.actions.invoice',
    to: '/invoicing/new',
    icon: 'card',
    permission: 'invoicing-invoices:create',
  },
  // rawasi:end invoicing
  // rawasi:feature accounts
  { name: 'shell.actions.password', to: '/account', icon: 'lock' },
  // rawasi:end accounts
];

export function useQuickActions(): QuickAction[] {
  const { can } = useCan();
  return ACTIONS.filter((a) => !a.permission || can(a.permission));
}
