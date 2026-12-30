import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ButtonLink } from '@/components/Button';
import { RecordsPage } from '@/components/records/RecordsPage';
import { useBackToSettings } from '@/layout/settings';

/** Old addresses and where the site sends their visitors (301): add, change, delete. */
export function CmsRedirectsPage() {
  const { t } = useTranslation();
  return (
    <RecordsPage
      resource="cms-redirects"
      queryKey={keys.cms.redirects}
      source={api.cms.redirects}
      to="/cms/redirects"
      title={t('cms.redirects.title')}
      subtitle={
        <>
          {t('cms.redirects.subtitle')} {t('cms.redirects.note')}
        </>
      }
      back={useBackToSettings()}
      actions={
        <ButtonLink to="/cms/missing-paths" variant="outline">
          {t('cms.missing.title')}
        </ButtonLink>
      }
      add={t('cms.redirects.add')}
      empty={t('cms.redirects.empty')}
      icon="redirect"
      searchPlaceholder={t('cms.redirects.searchPlaceholder')}
      lead={{ label: t('cms.redirects.from'), title: (r) => r.fromPath }}
      columns={[
        {
          key: 'to',
          label: t('cms.redirects.to'),
          className: 'text-muted',
          cell: (r) => <bdi dir="ltr">{r.toPath}</bdi>,
        },
      ]}
      removeText={t('cms.redirects.remove.text')}
    />
  );
}
