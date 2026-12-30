import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ago, SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { RecordsPage } from '@/components/records/RecordsPage';
import { sectionIcon, useSectionWords } from '../builder/words';
import { SourcesNote } from '../links/Sources';

/** The sections kept once and shown on many pages. */
export function CmsSharedSectionsPage() {
  const { t } = useTranslation();
  const words = useSectionWords();
  return (
    <RecordsPage
      resource="cms-shared-sections"
      queryKey={keys.cms.sharedSections}
      source={api.cms.sharedSections}
      to="/cms/shared-sections"
      title={t('cms.shared.title')}
      subtitle={t('cms.shared.subtitle')}
      add={t('cms.shared.add')}
      empty={t('cms.shared.empty')}
      icon="copy"
      searchPlaceholder={t('cms.shared.searchPlaceholder')}
      filters={[
        {
          kind: 'tabs',
          key: 'locale',
          label: t('cms.language'),
          all: t('cms.allLanguages'),
          options: SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) })),
        },
      ]}
      lead={{
        label: t('cms.shared.name'),
        title: (s) => s.name,
        note: (s) => words.name(s.section),
        icon: (s) => sectionIcon(s.section),
      }}
      columns={[
        { key: 'locale', label: t('cms.language'), cell: (s) => t(`cms.locales.${s.locale}`) },
        {
          key: 'updated',
          label: t('records.updated'),
          className: 'text-muted',
          cell: (s) => [s.updatedBy?.name, ago(s.updatedAt)].filter(Boolean).join(' · '),
        },
      ]}
      removeText={t('cms.shared.removeText')}
      removeNote={(s) => <StillShown id={s.id} />}
    />
  );
}

/** Why one is not deleted: the pages that show it. */
function StillShown({ id }: { id: string }) {
  const { t } = useTranslation();
  const uses = useQuery({
    queryKey: [...keys.cms.sharedSections, id],
    queryFn: () => api.cms.sharedSections.get(id),
    // It decides whether it may go: as it is now, not half a minute ago.
    staleTime: 0,
  }).data?.uses;
  if (!uses?.length) return null;
  return <SourcesNote title={t('cms.shared.stays')} sources={uses} total={uses.length} />;
}
