import { useTranslation } from 'react-i18next';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';

/** The forms the staff build. One is deleted from its own page, which says what shows it. */
export function CmsFormsPage() {
  const { t } = useTranslation();
  return (
    <RecordsPage
      resource="cms-forms"
      queryKey={keys.cms.forms}
      source={{ list: api.cms.forms.list }}
      to="/cms/forms"
      title={t('cms.forms.title')}
      subtitle={t('cms.forms.subtitle')}
      add={t('cms.forms.add')}
      empty={t('cms.forms.empty')}
      icon="list"
      searchPlaceholder={t('cms.forms.searchPlaceholder')}
      lead={{
        label: t('cms.forms.name'),
        title: (f) => f.name,
        mark: (f) => f.isContact && <Chip tone="brand">{t('cms.forms.isContact')}</Chip>,
      }}
      columns={[
        {
          key: 'questions',
          label: t('cms.forms.questions'),
          className: 'num text-muted',
          cell: (f) => t('cms.forms.count', { count: f.fieldsCount }),
        },
        {
          key: 'messages',
          label: t('nav.cmsMessages'),
          className: 'num text-muted',
          cell: (f) => t('cms.forms.brought', { count: f.messagesCount }),
        },
        {
          key: 'updated',
          label: t('records.updated'),
          className: 'whitespace-nowrap text-muted',
          cell: (f) => ago(f.updatedAt),
        },
      ]}
    />
  );
}
