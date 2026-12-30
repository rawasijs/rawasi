import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import type { Connection } from '@starter/api-types';
import { ago, instantDate } from '@starter/shared';
import { ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import { useBackToSettings } from '@/layout/settings';
import { levelOf } from './access';
import { useKind } from './kinds';
import { useConnectInfo } from './useConnectInfo';

/** Claude, ChatGPT, Gemini and other systems: those that work here now, and the ways to add one. */
export function ProgramsPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const kind = useKind();
  const back = useBackToSettings();
  const groups = useConnectInfo(kind).data?.grantable ?? [];
  return (
    <RecordsPage<Connection>
      resource={kind.resource}
      queryKey={kind.queryKey}
      source={{ list: kind.api.list }}
      to={kind.to}
      title={t(kind.title)}
      subtitle={t(kind.subtitle)}
      back={back}
      add={t('connections.form.add')}
      empty={t('connections.empty')}
      icon="plug"
      searchPlaceholder={t('connections.search')}
      actions={
        <>
          <ButtonLink to={`${kind.to}/calls`} variant="secondary" icon="history">
            {t('connections.calls.title')}
          </ButtonLink>
          <ButtonLink to={`${kind.to}/api`} variant="secondary" icon="list">
            {t('connections.api.title')}
          </ButtonLink>
          {can(`${kind.resource}:create`) && (
            <ButtonLink to={`${kind.to}/connect`} variant="outline" icon="plug">
              {t('connections.guide')}
            </ButtonLink>
          )}
        </>
      }
      lead={{
        label: t('connections.program'),
        title: (c) => c.name,
        icon: (c) => (c.kind === 'key' ? 'key' : 'plug'),
        mark: (c) => c.isStopped && <Chip tone="stone">{t('connections.stopped')}</Chip>,
      }}
      columns={[
        { key: 'person', label: t('connections.person'), cell: (c) => <bdi>{c.person.name}</bdi> },
        {
          key: 'access',
          label: t('connections.access'),
          cell: (c) => t(`connections.levels.${levelOf(c.permissions, groups)}`),
        },
        {
          key: 'used',
          label: t('connections.used'),
          className: 'text-muted',
          cell: (c) => (c.lastUsedAt ? ago(c.lastUsedAt) : t('connections.never')),
        },
        {
          key: 'ends',
          label: t('connections.ends'),
          className: 'text-muted',
          cell: (c) => (c.expiresAt ? instantDate(c.expiresAt) : t('connections.endsNever')),
        },
      ]}
    />
  );
}
