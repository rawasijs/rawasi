import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { PageHeader } from '@/components/Layout';
import { ErrorState, Skeleton } from '@/components/States';
import { useBackToSettings } from '@/layout/settings';
import { ServiceForm } from './ServiceForm';

/** Who sends the app's emails and texts, and takes its payments: set here, and tried before anyone counts on it. */
export function IntegrationsPage() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: keys.integrations, queryFn: api.integrations.list });
  return (
    <>
      <PageHeader
        back={useBackToSettings()}
        title={t('integrations.title')}
        subtitle={t('integrations.subtitle')}
      />
      {q.isPending ? (
        <Skeleton rows={6} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="flex flex-col gap-6">
          {q.data.map((s) => (
            <ServiceForm key={s.service} settings={s} />
          ))}
        </div>
      )}
    </>
  );
}
