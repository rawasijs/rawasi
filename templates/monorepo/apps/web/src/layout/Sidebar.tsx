import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { NavLink } from 'react-router';
import { initialsOf } from '@starter/shared';
import type { Strings } from '@starter/strings';
import { Icon, type IconName } from '@/components/Icon';
import { useSession } from '@/features/auth/useSession';
import { api, session } from '@/api/client';

/** A page's name in the menu: a key of `nav` in the strings. */
type NavKey = Exclude<keyof Strings['nav'], 'label' | 'signOut' | 'skip' | 'account'>;

/** The menu: a page shows only to someone whose permissions open it (the API checks again). */
const LINKS: { to: string; key: NavKey; icon: IconName; permission?: string }[] = [
  { to: '/', key: 'home', icon: 'dashboard' },
  { to: '/users', key: 'users', icon: 'users', permission: 'users:view' },
  { to: '/roles', key: 'roles', icon: 'roles', permission: 'roles:view' },
  { to: '/subscription', key: 'subscription', icon: 'card', permission: 'subscriptions:view' },
  // rawasi:links — `pnpm rawasi make:page` adds each page's link above this line
];

export function Sidebar() {
  const { t } = useTranslation();
  const { can } = useCan();
  const { user } = useSession();
  if (!user) return null;

  const signOut = () => {
    const token = session.refreshToken();
    session.end();
    if (token) void api.auth.logout(token).catch(() => undefined);
  };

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
      </div>
      <ul className="flex flex-wrap gap-1">
        {LINKS.filter((l) => !l.permission || can(l.permission)).map((l) => (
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
            {user.role?.name ?? t('users.noRole')}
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
    </nav>
  );
}
