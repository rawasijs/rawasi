import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
// rawasi:feature accounts
import { initialsOf } from '@starter/shared';
// rawasi:end accounts
import type { Strings } from '@starter/strings';
import { Icon, type IconName } from '@/components/Icon';
// rawasi:feature accounts
import { useSession } from '@/features/auth/useSession';
// rawasi:feature organizations
import { OrganizationSwitcher } from '@/features/organization/OrganizationSwitcher';
import { useActiveOrganization } from '@/features/organization/useOrganization';
// rawasi:end organizations
import { api, session } from '@/api/client';
// rawasi:end accounts
// rawasi:feature notifications
import { NotificationBell } from '@/features/notifications/NotificationBell';
// rawasi:end notifications

/** A page's name in the menu: a key of `nav` in the strings. */
type NavKey = Exclude<
  keyof Strings['nav'],
  'label' | 'signOut' | 'skip' | 'account' | 'site' | 'platform'
>;
type NavLink = { to: string; key: NavKey; icon: IconName; permission?: string };

/**
 * The menu: a page with a permission shows only to someone whose permissions open it (the API
 * checks again). These are the app's pages (with organizations, the one the person acts in now),
 * a generated module's too.
 */
const LINKS: NavLink[] = [
  { to: '/', key: 'home', icon: 'dashboard' },
  // rawasi:feature organizations
  { to: '/members', key: 'members', icon: 'users', permission: 'members:view' },
  { to: '/teams', key: 'teams', icon: 'team', permission: 'teams:view' },
  { to: '/roles', key: 'roles', icon: 'roles', permission: 'roles:view' },
  // rawasi:end organizations
  // rawasi:feature billing
  { to: '/subscription', key: 'subscription', icon: 'card', permission: 'subscriptions:view' },
  // rawasi:end billing
  // rawasi:feature organizations
  { to: '/organization', key: 'organization', icon: 'building', permission: 'organization:view' },
  // rawasi:end organizations
  // rawasi:feature audit
  { to: '/audit', key: 'audit', icon: 'history', permission: 'audit:view' },
  // rawasi:end audit
  // rawasi:feature invoicing
  { to: '/invoicing', key: 'invoicing', icon: 'page', permission: 'invoicing-invoices:view' },
  // rawasi:end invoicing
  // rawasi:feature assistant
  { to: '/assistant', key: 'assistant', icon: 'spark', permission: 'assistant:use' },
  // rawasi:end assistant
  // rawasi:feature whatsapp
  { to: '/whatsapp', key: 'whatsapp', icon: 'message', permission: 'whatsapp:view' },
  // rawasi:end whatsapp
  // rawasi:links — `pnpm rawasi make:page` adds each page's link above this line
];

// rawasi:feature accounts

/** For the people who run the app: every account, the staff's roles (and every organization). */
const PLATFORM_LINKS: NavLink[] = [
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
];
// rawasi:end accounts
// rawasi:feature cms

/** The site's content (the CMS), in a group of its own. */
const SITE_LINKS: NavLink[] = [
  { to: '/cms/pages', key: 'cmsPages', icon: 'page', permission: 'cms-pages:view' },
  { to: '/cms/posts', key: 'cmsPosts', icon: 'post', permission: 'cms-posts:view' },
  { to: '/cms/categories', key: 'cmsCategories', icon: 'tag', permission: 'cms-categories:view' },
  { to: '/cms/media', key: 'cmsMedia', icon: 'image', permission: 'cms-media:view' },
  { to: '/cms/menus', key: 'cmsMenus', icon: 'menu', permission: 'cms-menus:view' },
  { to: '/cms/messages', key: 'cmsMessages', icon: 'message', permission: 'cms-messages:view' },
  { to: '/cms/redirects', key: 'cmsRedirects', icon: 'redirect', permission: 'cms-redirects:view' },
  { to: '/cms/settings', key: 'cmsSettings', icon: 'settings', permission: 'cms-settings:view' },
];
// rawasi:end cms

export function Sidebar() {
  const { t } = useTranslation();
  const { can } = useCan();
  // rawasi:feature accounts
  const { user } = useSession();
  // rawasi:feature organizations
  const { active } = useActiveOrganization();
  // rawasi:end organizations
  if (!user) return null;
  // The role shown under the name (with organizations, first the one where the person acts).
  const roles = [
    // rawasi:feature organizations
    active?.role.name,
    // rawasi:end organizations
    user.staffRole?.name,
  ];

  const signOut = () => {
    const token = session.refreshToken();
    session.end();
    if (token) void api.auth.logout(token).catch(() => undefined);
  };
  // rawasi:end accounts

  return (
    <nav aria-label={t('nav.label')} className="flex w-full flex-col gap-5 px-3.5 pt-5 pb-4">
      <div className="flex items-center gap-2.5 px-1.5">
        <span
          aria-hidden="true"
          className="flex size-[38px] shrink-0 items-center justify-center rounded-[11px] bg-brand text-white"
        >
          <Icon name="logo" size={22} />
        </span>
        <span className="font-display text-xl leading-tight font-bold">{t('app.name')}</span>
        {/* rawasi:feature notifications */}
        <NotificationBell className="ms-auto" />
        {/* rawasi:end notifications */}
      </div>
      {/* rawasi:feature organizations */}
      <OrganizationSwitcher />
      {/* rawasi:end organizations */}
      <Links links={LINKS.filter((l) => !l.permission || can(l.permission))} />
      {/* rawasi:feature accounts */}
      <Group title={t('nav.platform')} links={PLATFORM_LINKS} />
      {/* rawasi:feature cms */}
      <Group title={t('nav.site')} links={SITE_LINKS} />
      {/* rawasi:end cms */}
      <div className="flex items-center gap-2.5 border-t border-line px-1.5 pt-3.5">
        <span
          aria-hidden="true"
          className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand"
        >
          {initialsOf(user.name)}
        </span>
        <NavLink
          to="/account"
          aria-label={`${t('nav.account')}: ${user.name}`}
          className={({ isActive }) =>
            `flex min-w-0 flex-1 flex-col rounded-[10px] px-1.5 py-1 no-underline ${isActive ? 'bg-brand-soft' : 'hover:bg-sunken'}`
          }
        >
          <span className="truncate text-sm font-semibold text-ink">{user.name}</span>
          <span className="truncate text-[12.5px] text-faint">
            {roles.find(Boolean) ?? t('users.noRole')}
          </span>
        </NavLink>
        <button
          type="button"
          onClick={signOut}
          aria-label={t('nav.signOut')}
          title={t('nav.signOut')}
          className="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-muted hover:bg-sunken"
        >
          <Icon name="logout" />
        </button>
      </div>
      {/* rawasi:end accounts */}
    </nav>
  );
}
// rawasi:feature accounts

/** A titled group of links, shown when the person may open one of them. */
function Group({ title, links }: { title: string; links: NavLink[] }) {
  const { can } = useCan();
  const open = links.filter((l) => !l.permission || can(l.permission));
  if (open.length === 0) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <h2 className="px-3 text-[12px] font-semibold text-faint">{title}</h2>
      <Links links={open} />
    </div>
  );
}
// rawasi:end accounts

function Links({ links }: { links: NavLink[] }) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-wrap gap-1">
      {links.map((l) => (
        <li key={l.key} className="flex-[1_1_160px]">
          <NavLink
            to={l.to}
            end={l.to === '/'}
            className={({ isActive }) =>
              `flex min-h-11 items-center gap-2.5 rounded-[10px] px-3 text-[14.5px] no-underline ${isActive ? 'bg-brand-soft font-semibold text-brand' : 'font-medium text-ink-2 hover:bg-sunken'}`
            }
          >
            <Icon name={l.icon} />
            {t(`nav.${l.key}`)}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}
