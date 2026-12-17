// rawasi:feature organizations|cms
import { useCan } from '@rawasi/react-hooks';
import { useQuery } from '@tanstack/react-query';
// rawasi:end organizations|cms
import { useTranslation } from 'react-i18next';
// rawasi:feature organizations|cms
import { Link } from 'react-router';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Icon, type IconName } from '@/components/Icon';
// rawasi:end organizations|cms
import { PageHeader } from '@/components/Layout';
// rawasi:feature accounts
import { useSession } from '@/features/auth/useSession';
// rawasi:end accounts
// rawasi:feature organizations
import { useActiveOrganization } from '@/features/organization/useOrganization';
// rawasi:end organizations

/**
 * The first page (with accounts: who is signed in, and the places their permissions open; with
 * organizations, in the one they act in).
 */
export function HomePage() {
  const { t } = useTranslation();
  // rawasi:feature organizations|cms
  const { can } = useCan();
  // rawasi:end organizations|cms
  // rawasi:feature accounts
  const { user } = useSession();
  // rawasi:end accounts
  // rawasi:feature organizations
  const { active } = useActiveOrganization();
  // rawasi:end organizations
  return (
    <>
      <PageHeader
        // rawasi:feature organizations
        eyebrow={active?.name}
        // rawasi:end organizations
        // The greeting by name when someone is signed in.
        title={[
          // rawasi:feature accounts
          user && t('home.greeting', { name: user.name }),
          // rawasi:end accounts
          t('home.welcome'),
        ].find(Boolean)}
        subtitle={t('home.subtitle')}
      />
      {/* rawasi:feature organizations|cms */}
      <div className="flex flex-wrap gap-4">
        {/* rawasi:end organizations|cms */}
        {/* rawasi:feature organizations */}
        {active && can('members:view') && <MembersCard />}
        {active && can('teams:view') && <TeamsCard />}
        {active && can('roles:view') && <RolesCard />}
        {/* rawasi:end organizations */}
        {/* rawasi:feature cms */}
        {can('cms-messages:view') && <SiteCard />}
        {/* rawasi:end cms */}
        {/* rawasi:feature organizations|cms */}
      </div>
      {/* rawasi:end organizations|cms */}
    </>
  );
}

// rawasi:feature organizations

/** One call per card: the list's first row is enough to read its total. */
function MembersCard() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.members, { limit: 1 }],
    queryFn: () => api.members.list({ limit: 1 }),
  });
  return (
    <PlaceCard
      to="/members"
      icon="users"
      title={t('home.members')}
      text={t('home.membersText')}
      count={q.data ? t('home.people', { count: q.data.meta.total }) : undefined}
    />
  );
}

function TeamsCard() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.teams, { limit: 1 }],
    queryFn: () => api.teams.list({ limit: 1 }),
  });
  return (
    <PlaceCard
      to="/teams"
      icon="team"
      title={t('home.teams')}
      text={t('home.teamsText')}
      count={q.data ? t('home.teamCount', { count: q.data.meta.total }) : undefined}
    />
  );
}

function RolesCard() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.roles, { limit: 1 }],
    queryFn: () => api.roles.list({ limit: 1 }),
  });
  return (
    <PlaceCard
      to="/roles"
      icon="roles"
      title={t('home.roles')}
      text={t('home.rolesText')}
      count={q.data ? t('home.roleCount', { count: q.data.meta.total }) : undefined}
    />
  );
}
// rawasi:end organizations
// rawasi:feature cms

/** The site's new contact messages: the place to look first. */
function SiteCard() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.cms.messages, { status: 'new', limit: 1 }],
    queryFn: () => api.cms.messages.list({ status: 'new', limit: 1 }),
  });
  return (
    <PlaceCard
      to="/cms/messages?status=new"
      icon="globe"
      title={t('home.site')}
      text={t('home.siteText')}
      count={q.data ? t('home.newMessages', { count: q.data.meta.total }) : undefined}
    />
  );
}
// rawasi:end cms
// rawasi:feature organizations|cms

function PlaceCard({
  to,
  icon,
  title,
  text,
  count,
}: {
  to: string;
  icon: IconName;
  title: string;
  text: string;
  count?: string;
}) {
  const { t } = useTranslation();
  return (
    <Link
      to={to}
      className="flex min-w-0 flex-[1_1_280px] flex-col gap-3 rounded-[14px] border border-line bg-surface p-5 text-ink no-underline hover:border-brand-muted"
    >
      <span className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 items-center justify-center rounded-xl bg-brand-soft text-brand"
        >
          <Icon name={icon} />
        </span>
        <span className="font-display text-lg font-semibold">{title}</span>
      </span>
      <span className="text-muted">{text}</span>
      <span className="flex items-center justify-between gap-2 text-[13px]">
        <span className="num font-semibold text-ink-2" aria-live="polite">
          {count ?? t('common.loading')}
        </span>
        <span className="flex items-center gap-1 font-semibold text-brand">
          {t('home.open')}
          <Icon name="forward" size={16} />
        </span>
      </span>
    </Link>
  );
}
// rawasi:end organizations|cms
