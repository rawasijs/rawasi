import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import type { Strings } from '@starter/strings';
import type { IconName } from '@/components/Icon';
import { GROUPS, isAt, LINKS, type NavItem, type Opens } from './links';

export interface SettingsItem {
  to: string;
  /** Its name and what it sets: under `settings.items` in the strings. */
  key: keyof Strings['settings']['items'];
  icon: IconName;
  permission: Opens;
}
export interface SettingsGroup {
  key: keyof Strings['settings']['groups'];
  items: SettingsItem[];
}

/** The last of the menu, and what a page of settings goes back to. */
export const SETTINGS_LINK: NavItem = { to: '/settings', key: 'settings', icon: 'settings' };

/** Everything that is set once, in one place (`/settings`) and in the search (⌘K). */
export const SETTINGS: SettingsGroup[] = [
  // rawasi:feature organizations|payment-links|webhooks|approvals|invoicing|connections
  {
    key: 'workspace',
    items: [
      // rawasi:feature organizations
      {
        to: '/organization',
        key: 'organization',
        icon: 'building',
        permission: 'organization:view',
      },
      // rawasi:end organizations
      // rawasi:feature organizations
      { to: '/trash', key: 'trash', icon: 'trash', permission: 'trash:view' },
      // rawasi:end organizations
      // rawasi:feature billing
      { to: '/subscription', key: 'subscription', icon: 'card', permission: 'subscriptions:view' },
      // rawasi:end billing
      // rawasi:feature payment-links
      {
        to: '/payment-links/settings',
        key: 'paymentLinks',
        icon: 'card',
        permission: 'payment-link-settings:view',
      },
      // rawasi:end payment-links
      // rawasi:feature approvals
      {
        to: '/approvals/types',
        key: 'approvals',
        icon: 'steps',
        permission: 'approval-types:view',
      },
      // rawasi:end approvals
      // rawasi:feature invoicing
      {
        to: '/invoicing/settings',
        key: 'invoicing',
        icon: 'page',
        permission: 'invoicing-settings:view',
      },
      // rawasi:end invoicing
      // rawasi:feature whatsapp
      {
        to: '/whatsapp/settings',
        key: 'whatsapp',
        icon: 'whatsapp',
        permission: 'whatsapp-settings:view',
      },
      // rawasi:end whatsapp
      // rawasi:feature webhooks
      { to: '/webhooks', key: 'webhooks', icon: 'external', permission: 'webhooks:view' },
      // rawasi:end webhooks
      // rawasi:feature connections
      { to: '/connections', key: 'programs', icon: 'plug', permission: 'connections:view' },
      // rawasi:end connections
    ],
  },
  // rawasi:end organizations|payment-links|webhooks|approvals|invoicing|connections
  // rawasi:feature cms
  {
    key: 'site',
    items: [
      { to: '/cms/settings', key: 'site', icon: 'globe', permission: 'cms-settings:view' },
      { to: '/cms/look', key: 'look', icon: 'palette', permission: 'cms-look:view' },
      { to: '/cms/menus', key: 'menus', icon: 'menu', permission: 'cms-menus:view' },
      { to: '/cms/options', key: 'options', icon: 'settings', permission: 'cms-options:view' },
      { to: '/cms/words', key: 'words', icon: 'post', permission: 'cms-words:view' },
      { to: '/cms/seo', key: 'seo', icon: 'search', permission: 'cms-seo:view' },
      { to: '/cms/tracking', key: 'tracking', icon: 'chart', permission: 'cms-tracking:view' },
      // rawasi:feature marketing
      {
        to: '/marketing/connections',
        key: 'connections',
        icon: 'megaphone',
        permission: 'marketing-connections:view',
      },
      // rawasi:end marketing
      {
        to: '/cms/redirects',
        key: 'redirects',
        icon: 'redirect',
        permission: 'cms-redirects:view',
      },
    ],
  },
  // rawasi:end cms
  // rawasi:feature assistant|visitor-chat|articles
  {
    key: 'ai',
    items: [
      { to: '/ai/model', key: 'aiModel', icon: 'spark', permission: 'ai-settings:view' },
      { to: '/ai/usage', key: 'aiUsage', icon: 'wallet', permission: 'ai-usage:view' },
      // rawasi:feature visitor-chat
      {
        to: '/ai/visitor-chat',
        key: 'visitorChat',
        icon: 'message',
        permission: 'visitor-chat-settings:view',
      },
      // rawasi:end visitor-chat
    ],
  },
  // rawasi:end assistant|visitor-chat|articles
  // For the people who run the app.
  {
    key: 'system',
    items: [
      { to: '/platform/users', key: 'users', icon: 'user', permission: 'users:view' },
      { to: '/platform/roles', key: 'roles', icon: 'roles', permission: 'staff-roles:view' },
      {
        to: '/platform/integrations',
        key: 'integrations',
        icon: 'mail',
        permission: 'integrations:view',
      },
      {
        to: '/platform/trash',
        key: 'platformTrash',
        icon: 'trash',
        permission: 'platform-trash:view',
      },
      { to: '/platform/problems', key: 'problems', icon: 'alert', permission: 'problems:view' },
      // rawasi:feature connections
      // rawasi:feature organizations
      {
        to: '/platform/connections',
        key: 'staffPrograms',
        icon: 'plug',
        permission: 'platform-connections:view',
      },
      // rawasi:end organizations
      // rawasi:end connections
      // rawasi:feature notifications
      {
        to: '/platform/notifications',
        key: 'messages',
        icon: 'mail',
        permission: 'notification-log:view',
      },
      // rawasi:end notifications
      // rawasi:feature audit
      { to: '/audit', key: 'audit', icon: 'history', permission: 'audit:view' },
      // rawasi:end audit
    ],
  },
];

/** The settings this person may open. */
export function useSettings(): SettingsGroup[] {
  const { canAny } = useCan();
  const open = (i: SettingsItem) => canAny(...[i.permission].flat());
  return SETTINGS.map((g) => ({ ...g, items: g.items.filter(open) })).filter(
    (g) => g.items.length > 0,
  );
}

/** Whether the page on screen is one of the settings that the menu has no link of its own to. */
export const isSetting = (path: string) =>
  ![...LINKS, ...GROUPS.flatMap((g) => g.links)].some((l) => isAt(path, l.to)) &&
  (isAt(path, SETTINGS_LINK.to) ||
    SETTINGS.some((g) => g.items.some((item) => isAt(path, item.to))));

/** The way back to «الإعدادات» (`PageHeader`'s `back`), from a page the menu does not lead to. */
export function useBackToSettings(): { to: string; label: string } | undefined {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  return isSetting(pathname) ? { to: SETTINGS_LINK.to, label: t('nav.settings') } : undefined;
}
