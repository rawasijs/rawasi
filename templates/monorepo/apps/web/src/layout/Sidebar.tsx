import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useLocation } from 'react-router';
// rawasi:feature accounts
import { initialsOf } from '@starter/shared';
// rawasi:end accounts
import { Icon } from '@/components/Icon';
// rawasi:feature accounts
import { useSession } from '@/features/auth/useSession';
// rawasi:feature organizations
import { OrganizationSwitcher } from '@/features/organization/OrganizationSwitcher';
import { useActiveOrganization } from '@/features/organization/useOrganization';
// rawasi:end organizations
import { api, session } from '@/api/client';
// rawasi:end accounts
import { usePreference } from '@/lib/preference';
import { Brand } from './Brand';
import { isAt, useMenu, type NavGroup, type NavItem } from './links';
import { useBadges } from './useBadges';

const ROW =
  'flex min-h-[42px] w-full items-center gap-3 rounded-[10px] px-3 text-start text-[14.5px] no-underline';
const REST = 'font-medium text-nav-muted hover:bg-nav-raised hover:text-nav-ink';
const HERE = 'bg-nav-raised font-semibold text-nav-ink';

/**
 * The menu (its pages in `links.ts`): the app's own pages, then the rest in groups that fold, the
 * one holding the current page open. As a rail it is icons only; a group opens it again.
 */
export function Sidebar({
  rail = false,
  onRail,
  onNavigate,
}: {
  rail?: boolean;
  /** Folds it to a rail or opens it; left out where it cannot (the phone's drawer). */
  onRail?: (rail: boolean) => void;
  /** A page was chosen: the drawer closes. */
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const { links, groups } = useMenu();
  const badges = useBadges();
  const { pathname } = useLocation();
  const [folds, setFolds] = usePreference<Record<string, boolean>>('app.menu', {});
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

  const item = (l: NavItem) => (
    <MenuLink key={l.key} link={l} rail={rail} badge={badges[l.key]} onClick={onNavigate} />
  );
  return (
    <nav
      aria-label={t('nav.label')}
      className="flex h-full flex-col gap-3 overflow-y-auto bg-nav px-3 py-4 text-nav-ink [scrollbar-width:none]"
    >
      <div className={`flex items-center gap-3 px-1.5 pb-1 ${rail ? 'justify-center' : ''}`}>
        <Brand rail={rail} />
      </div>
      {/* rawasi:feature organizations */}
      {!rail && <OrganizationSwitcher />}
      {/* rawasi:end organizations */}
      <ul className="flex flex-col gap-0.5">
        {links.map(item)}
        {groups.map((g) => {
          if (g.links.length === 1) return item(g.links[0]!);
          const here = g.links.some((l) => isAt(pathname, l.to));
          const open = !rail && (folds[g.name] ?? here);
          return (
            <Group
              key={g.name}
              group={g}
              open={open}
              here={here}
              rail={rail}
              badge={g.links.reduce((sum, l) => sum + (badges[l.key] ?? 0), 0)}
              onToggle={() => {
                setFolds({ ...folds, [g.name]: rail || !open });
                if (rail) onRail?.(false);
              }}
            >
              {g.links.map(item)}
            </Group>
          );
        })}
      </ul>
      <div className="mt-auto flex flex-col gap-1 border-t border-nav-raised pt-3">
        {/* rawasi:feature accounts */}
        <div className={`flex items-center gap-1 ${rail ? 'flex-col' : ''}`}>
          <NavLink
            to="/account"
            onClick={onNavigate}
            aria-label={`${t('nav.account')}: ${user.name}`}
            title={rail ? user.name : undefined}
            className={({ isActive }) =>
              `flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] p-1.5 no-underline ${isActive ? HERE : 'text-nav-ink hover:bg-nav-raised'}`
            }
          >
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-nav-raised text-[13px] font-semibold"
            >
              {initialsOf(user.name)}
            </span>
            {!rail && (
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold">{user.name}</span>
                <span className="truncate text-[13px] text-nav-muted">
                  {roles.find(Boolean) ?? t('users.noRole')}
                </span>
              </span>
            )}
          </NavLink>
          <button
            type="button"
            onClick={signOut}
            aria-label={t('nav.signOut')}
            title={t('nav.signOut')}
            className="flex size-11 shrink-0 items-center justify-center rounded-[10px] text-nav-muted hover:bg-nav-raised hover:text-nav-ink"
          >
            <Icon name="logout" />
          </button>
        </div>
        {/* rawasi:end accounts */}
        {onRail && (
          <button
            type="button"
            onClick={() => onRail(!rail)}
            aria-label={t(rail ? 'shell.widen' : 'shell.fold')}
            title={rail ? t('shell.widen') : undefined}
            className={`${ROW} ${REST} ${rail ? 'justify-center' : ''}`}
          >
            <Icon name="rail" />
            {!rail && t('shell.fold')}
          </button>
        )}
      </div>
    </nav>
  );
}

function Badge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span className="num min-w-[22px] rounded-full bg-nav-ink px-1.5 text-center text-[13px] leading-[22px] font-bold text-nav">
      {count > 99 ? '99+' : count}
    </span>
  );
}

function MenuLink({
  link,
  rail,
  badge,
  onClick,
}: {
  link: NavItem;
  rail: boolean;
  badge?: number;
  onClick?: () => void;
}) {
  const { t } = useTranslation();
  const name = t(`nav.${link.key}`);
  return (
    <li>
      <NavLink
        to={link.to}
        end={link.to === '/'}
        onClick={onClick}
        aria-label={rail ? name : undefined}
        title={rail ? name : undefined}
        className={({ isActive }) =>
          `${ROW} ${isActive ? HERE : REST} ${rail ? 'justify-center' : ''}`
        }
      >
        <Icon name={link.icon} />
        {!rail && <span className="min-w-0 flex-1">{name}</span>}
        {!rail && <Badge count={badge} />}
      </NavLink>
    </li>
  );
}

function Group({
  group,
  open,
  here,
  rail,
  badge,
  onToggle,
  children,
}: {
  group: NavGroup;
  open: boolean;
  here: boolean;
  rail: boolean;
  badge: number;
  onToggle: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const id = useId();
  const name = t(group.name);
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={rail ? name : undefined}
        title={rail ? name : undefined}
        // Closed on the current page, it says where that page is.
        className={`${ROW} ${here && !open ? HERE : REST} ${rail ? 'justify-center' : ''}`}
      >
        <Icon name={group.icon} />
        {!rail && <span className="min-w-0 flex-1">{name}</span>}
        {!rail && !open && <Badge count={badge} />}
        {!rail && <Icon name="down" size={16} className={open ? 'rotate-180' : ''} />}
      </button>
      {open && (
        <ul
          id={id}
          className="ms-5 mt-0.5 mb-1.5 flex flex-col gap-0.5 border-s border-nav-raised ps-2.5"
        >
          {children}
        </ul>
      )}
    </li>
  );
}
