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
  | 'marketing'
  | 'team'
  | 'platform'
>;

/** What opens a page: a permission, or any of several. */
export type Opens = string | readonly string[];

export interface NavItem {
  to: string;
  key: NavKey;
  icon: IconName;
  /** Shown only to someone whose permissions open the page (the API checks again). */
  permission?: Opens;
}
export interface NavGroup {
  /** Its words, and what its fold is remembered by. */
  name: ParseKeys;
  icon: IconName;
  links: NavItem[];
}

/** What comes in and is answered every day, always in sight at the top of the menu. */
export const LINKS: NavItem[] = [
  { to: '/', key: 'home', icon: 'dashboard' },
  // rawasi:feature assistant
  { to: '/assistant', key: 'assistant', icon: 'spark', permission: 'assistant:use' },
  // rawasi:end assistant
  // rawasi:feature whatsapp
  { to: '/whatsapp', key: 'whatsapp', icon: 'whatsapp', permission: 'whatsapp:view' },
  // rawasi:end whatsapp
  // rawasi:feature cms
  { to: '/cms/messages', key: 'cmsMessages', icon: 'mail', permission: 'cms-messages:view' },
  // rawasi:end cms
  // rawasi:feature follow-ups
  { to: '/follow-ups', key: 'followUps', icon: 'calendar', permission: 'follow-ups:view' },
  // rawasi:end follow-ups
  // rawasi:feature payment-links
  { to: '/payment-links', key: 'paymentLinks', icon: 'card', permission: 'payment-links:view' },
  // rawasi:end payment-links
  // rawasi:feature approvals
  { to: '/approvals', key: 'approvals', icon: 'check', permission: 'approvals:view' },
  // rawasi:end approvals
  // rawasi:feature invoicing
  { to: '/invoicing', key: 'invoicing', icon: 'card', permission: 'invoicing-invoices:view' },
  // rawasi:end invoicing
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
      {
        to: '/cms/shared-sections',
        key: 'cmsShared',
        icon: 'copy',
        permission: 'cms-shared-sections:view',
      },
      { to: '/cms/posts', key: 'cmsPosts', icon: 'post', permission: 'cms-posts:view' },
      {
        to: '/cms/calendar',
        key: 'cmsCalendar',
        icon: 'calendar',
        permission: 'cms-posts:view',
      },
      // rawasi:feature articles
      { to: '/cms/articles', key: 'articles', icon: 'spark', permission: 'cms-articles:view' },
      // rawasi:end articles
      {
        to: '/cms/categories',
        key: 'cmsCategories',
        icon: 'tag',
        permission: 'cms-categories:view',
      },
      { to: '/cms/media', key: 'cmsMedia', icon: 'image', permission: 'cms-media:view' },
      { to: '/cms/forms', key: 'cmsForms', icon: 'list', permission: 'cms-forms:view' },
      // rawasi:feature visitor-chat
      {
        to: '/visitor-chat',
        key: 'visitorChat',
        icon: 'message',
        permission: 'visitor-chat:view',
      },
      // rawasi:end visitor-chat
      { to: '/cms/menus', key: 'cmsMenus', icon: 'menu', permission: 'cms-menus:view' },
      { to: '/cms/look', key: 'cmsLook', icon: 'palette', permission: 'cms-look:view' },
    ],
  },
  // rawasi:end cms
  // rawasi:feature marketing
  {
    name: 'nav.marketing',
    icon: 'megaphone',
    links: [
      {
        to: '/marketing/report',
        key: 'marketingReport',
        icon: 'chart',
        permission: 'marketing:view',
      },
      { to: '/marketing/pages', key: 'marketingPages', icon: 'page', permission: 'cms-pages:view' },
      {
        to: '/marketing/spends',
        key: 'marketingSpends',
        icon: 'wallet',
        permission: 'marketing-spends:view',
      },
    ],
  },
  // rawasi:end marketing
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
  // For the people who run the app: every organization, and every account.
  {
    name: 'nav.platform',
    icon: 'lock',
    links: [
      {
        to: '/platform/organizations',
        key: 'organizations',
        icon: 'building',
        permission: 'organizations:view',
      },
      { to: '/platform/users', key: 'users', icon: 'user', permission: 'users:view' },
    ],
  },
  // rawasi:end organizations
];

/** The menu as this person sees it. */
export function useMenu(): { links: NavItem[]; groups: NavGroup[] } {
  const { canAny } = useCan();
  const open = (l: NavItem) => !l.permission || canAny(...[l.permission].flat());
  return {
    links: LINKS.filter(open),
    groups: GROUPS.map((g) => ({ ...g, links: g.links.filter(open) })).filter(
      (g) => g.links.length > 0,
    ),
  };
}

/** The pages of the menu someone with these permissions sees, the home page aside. */
export const pagesFor = (may: (key: string) => boolean): NavItem[] =>
  [...LINKS, ...GROUPS.flatMap((g) => g.links)].filter(
    (l) => l.permission && [l.permission].flat().some(may),
  );

/** Whether a link's page, or one inside it (`/cms/pages/…`), is the one on screen. */
export const isAt = (path: string, to: string) =>
  to === '/' ? path === '/' : path === to || path.startsWith(`${to}/`);
