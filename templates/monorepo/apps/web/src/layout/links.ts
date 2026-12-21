import { useCan } from '@rawasi/react-hooks';
import type { ParseKeys } from 'i18next';
import type { Strings } from '@starter/strings';
import type { IconName } from '@/components/Icon';

/** A page's name in the menu: a key of `nav` in the strings. */
export type NavKey = Exclude<
  keyof Strings['nav'],
  | 'label'
  | 'signOut'
  | 'skip'
  | 'account'
  // The groups' names.
  | 'site'
  | 'team'
  | 'money'
  | 'workspace'
  | 'platform'
>;

export interface NavItem {
  to: string;
  key: NavKey;
  icon: IconName;
  /** Shown only to someone whose permissions open the page (the API checks again). */
  permission?: string;
}
export interface NavGroup {
  /** Its words, and what its fold is remembered by. */
  name: ParseKeys;
  icon: IconName;
  links: NavItem[];
}

/** The app's own pages, always in sight at the top of the menu: what people come for every day. */
export const LINKS: NavItem[] = [
  { to: '/', key: 'home', icon: 'dashboard' },
  // rawasi:feature assistant
  { to: '/assistant', key: 'assistant', icon: 'spark', permission: 'assistant:use' },
  // rawasi:end assistant
  // rawasi:feature whatsapp
  { to: '/whatsapp', key: 'whatsapp', icon: 'message', permission: 'whatsapp:view' },
  // rawasi:end whatsapp
  // rawasi:links — `pnpm rawasi make:page` adds each page's link above this line
];

/** The rest, folded by subject. A group with one page open to the person shows as that page. */
export const GROUPS: NavGroup[] = [
  // rawasi:feature cms
  {
    name: 'nav.site',
    icon: 'globe',
    links: [
      { to: '/cms/pages', key: 'cmsPages', icon: 'page', permission: 'cms-pages:view' },
      { to: '/cms/posts', key: 'cmsPosts', icon: 'post', permission: 'cms-posts:view' },
      {
        to: '/cms/categories',
        key: 'cmsCategories',
        icon: 'tag',
        permission: 'cms-categories:view',
      },
      { to: '/cms/media', key: 'cmsMedia', icon: 'image', permission: 'cms-media:view' },
      { to: '/cms/look', key: 'cmsLook', icon: 'palette', permission: 'cms-settings:view' },
      { to: '/cms/menus', key: 'cmsMenus', icon: 'menu', permission: 'cms-menus:view' },
      { to: '/cms/seo', key: 'cmsSeo', icon: 'search', permission: 'cms-pages:view' },
      { to: '/cms/messages', key: 'cmsMessages', icon: 'mail', permission: 'cms-messages:view' },
      {
        to: '/cms/redirects',
        key: 'cmsRedirects',
        icon: 'redirect',
        permission: 'cms-redirects:view',
      },
      {
        to: '/cms/settings',
        key: 'cmsSettings',
        icon: 'settings',
        permission: 'cms-settings:view',
      },
    ],
  },
  // rawasi:end cms
  // rawasi:feature organizations
  {
    name: 'nav.team',
    icon: 'users',
    links: [
      { to: '/members', key: 'members', icon: 'users', permission: 'members:view' },
      { to: '/teams', key: 'teams', icon: 'team', permission: 'teams:view' },
      { to: '/roles', key: 'roles', icon: 'roles', permission: 'roles:view' },
    ],
  },
  // rawasi:end organizations
  // rawasi:feature billing|invoicing
  {
    name: 'nav.money',
    icon: 'wallet',
    links: [
      // rawasi:feature invoicing
      { to: '/invoicing', key: 'invoicing', icon: 'page', permission: 'invoicing-invoices:view' },
      // rawasi:end invoicing
      // rawasi:feature billing
      { to: '/subscription', key: 'subscription', icon: 'card', permission: 'subscriptions:view' },
      // rawasi:end billing
    ],
  },
  // rawasi:end billing|invoicing
  // rawasi:feature organizations|audit
  {
    name: 'nav.workspace',
    icon: 'settings',
    links: [
      // rawasi:feature organizations
      {
        to: '/organization',
        key: 'organization',
        icon: 'building',
        permission: 'organization:view',
      },
      // rawasi:end organizations
      // rawasi:feature audit
      { to: '/audit', key: 'audit', icon: 'history', permission: 'audit:view' },
      // rawasi:end audit
    ],
  },
  // rawasi:end organizations|audit
  // rawasi:feature accounts
  // For the people who run the app: every account, the staff's roles (and every organization).
  {
    name: 'nav.platform',
    icon: 'lock',
    links: [
      // rawasi:feature organizations
      {
        to: '/platform/organizations',
        key: 'organizations',
        icon: 'building',
        permission: 'organizations:view',
      },
      // rawasi:end organizations
      { to: '/platform/users', key: 'users', icon: 'user', permission: 'users:view' },
      { to: '/platform/roles', key: 'staffRoles', icon: 'roles', permission: 'staff-roles:view' },
      // rawasi:feature notifications
      {
        to: '/platform/notifications',
        key: 'notificationLog',
        icon: 'mail',
        permission: 'notification-log:view',
      },
      // rawasi:end notifications
    ],
  },
  // rawasi:end accounts
];

/** The menu as this person sees it. */
export function useMenu(): { links: NavItem[]; groups: NavGroup[] } {
  const { can } = useCan();
  const open = (l: NavItem) => !l.permission || can(l.permission);
  return {
    links: LINKS.filter(open),
    groups: GROUPS.map((g) => ({ ...g, links: g.links.filter(open) })).filter(
      (g) => g.links.length > 0,
    ),
  };
}

/** Whether a link's page, or one inside it (`/cms/pages/…`), is the one on screen. */
export const isAt = (path: string, to: string) =>
  to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`);
