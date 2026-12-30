import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import { ago, whole } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { RecordsPage } from '@/components/records/RecordsPage';

/**
 * The addresses visitors asked for and did not find, the most asked for first: a press sends one
 * to a page of the site (`/cms/redirects/new?from=…`), and it leaves the list.
 */
export function CmsMissingPathsPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  return (
    <RecordsPage
      resource="cms-redirects"
      queryKey={keys.cms.missingPaths}
      source={api.cms.missingPaths}
      title={t('cms.missing.title')}
      subtitle={t('cms.missing.subtitle')}
      back={{ to: '/cms/redirects', label: t('cms.redirects.title') }}
      empty={t('cms.missing.empty')}
      icon="redirect"
      searchPlaceholder={t('cms.redirects.searchPlaceholder')}
      lead={{ label: t('cms.missing.path'), title: (m) => m.path }}
      columns={[
        { key: 'hits', label: t('cms.missing.hits'), cell: (m) => whole(m.hits) },
        {
          key: 'referrer',
          label: t('cms.missing.via'),
          className: 'text-muted break-all',
          cell: (m) => m.referrer && <bdi dir="ltr">{m.referrer}</bdi>,
        },
        { key: 'last', label: t('cms.missing.last'), cell: (m) => ago(m.lastSeenAt) },
      ]}
      extra={(m) =>
        can('cms-redirects:create') && (
          <ButtonLink
            to={`/cms/redirects/new?from=${encodeURIComponent(m.path)}`}
            variant="outline"
            aria-label={t('cms.missing.sendOne', { path: m.path })}
          >
            {t('cms.missing.send')}
          </ButtonLink>
        )
      }
      removeText={t('cms.missing.remove')}
    />
  );
}
