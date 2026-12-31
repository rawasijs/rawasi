import { useTranslation } from 'react-i18next';
import { activeTone, THEN } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { RecordsPage } from '@/components/records/RecordsPage';
import { useBackToSettings } from '@/layout/settings';

/** The kinds of requests the team may ask for, each with who agrees to it. */
export function ApprovalTypesPage() {
  const { t } = useTranslation();
  const back = useBackToSettings();
  return (
    <RecordsPage
      resource="approval-types"
      queryKey={keys.approvalTypes}
      source={api.approvals.types}
      to="/approvals/types"
      back={back}
      title={t('approvals.types.title')}
      subtitle={t('approvals.types.subtitle')}
      add={t('approvals.types.add')}
      empty={t('approvals.types.empty')}
      icon="steps"
      searchPlaceholder={t('approvals.types.searchPlaceholder')}
      lead={{
        label: t('approvals.types.name'),
        title: (x) => x.name,
        mark: (x) =>
          !x.isActive && <Chip tone={activeTone(false)}>{t('approvals.types.off')}</Chip>,
        note: (x) => x.description,
      }}
      columns={[
        {
          key: 'steps',
          label: t('approvals.types.stepsColumn'),
          className: 'text-muted',
          cell: (x) => x.steps.map((s) => s.name).join(THEN),
        },
      ]}
      removeText={t('approvals.types.removeText')}
    />
  );
}
